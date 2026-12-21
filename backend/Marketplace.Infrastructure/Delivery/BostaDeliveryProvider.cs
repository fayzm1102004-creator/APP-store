using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Marketplace.Application.Common;
using Marketplace.Application.DTOs.Delivery;
using Marketplace.Application.Interfaces;
using Marketplace.Domain.Enums;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace Marketplace.Infrastructure.Delivery;

/// <summary>
/// Production Bosta v2 delivery adapter (https://app.bosta.co/api/v2).
/// Supports live shipment creation, real-time tracking sync, official AWB PDF download,
/// shipment termination, and connection health testing — with safe fallback to FakeDeliveryProvider
/// when Bosta is not configured.
/// </summary>
public class BostaDeliveryProvider : IDeliveryProvider
{
    private readonly HttpClient _httpClient;
    private readonly IConfiguration _configuration;
    private readonly ILogger<BostaDeliveryProvider> _logger;
    private readonly FakeDeliveryProvider _fallback;

    private readonly string _provider;
    private readonly string _apiUrl;
    private readonly string? _apiKey;
    private readonly string? _webhookSecret;
    private readonly string? _webhookUrl;

    public BostaDeliveryProvider(
        HttpClient httpClient,
        IConfiguration configuration,
        ILogger<BostaDeliveryProvider> logger,
        FakeDeliveryProvider fallback)
    {
        _httpClient = httpClient;
        _configuration = configuration;
        _logger = logger;
        _fallback = fallback;

        _provider = configuration["Delivery:Provider"] ?? "Fake";
        _apiUrl = configuration["Delivery:BostaApiUrl"]
            ?? configuration["Bosta:ApiUrl"]
            ?? "https://app.bosta.co";
        _apiKey = configuration["Delivery:BostaApiKey"]
            ?? configuration["Bosta:ApiKey"];
        _webhookSecret = configuration["Bosta:WebhookSecret"]
            ?? configuration["Bosta__WebhookSecret"];
        _webhookUrl = configuration["Delivery:BostaWebhookUrl"]
            ?? configuration["Bosta:WebhookUrl"];
    }

    public bool IsBostaActive =>
        string.Equals(_provider, "Bosta", StringComparison.OrdinalIgnoreCase) &&
        !string.IsNullOrWhiteSpace(_apiKey);

    public CarrierConnectionStatusDto GetConfigurationStatus()
    {
        var hasKey = !string.IsNullOrWhiteSpace(_apiKey);
        string? masked = null;
        if (hasKey && _apiKey!.Length >= 4)
        {
            masked = $"••••{_apiKey[^4..]}";
        }
        else if (hasKey)
        {
            masked = "••••";
        }

        return new CarrierConnectionStatusDto
        {
            Provider = IsBostaActive ? "Bosta" : _provider,
            IsLive = IsBostaActive,
            ApiUrl = _apiUrl.TrimEnd('/'),
            HasApiKey = hasKey,
            MaskedApiKey = masked,
            HasWebhookSecret = !string.IsNullOrWhiteSpace(_webhookSecret),
            WebhookPath = "/api/webhooks/bosta",
            ConnectionOk = false,
            Message = IsBostaActive
                ? "Bosta v2 credentials configured. Run Test Connection to verify live API access."
                : "Bosta is not active. Set Delivery__Provider=Bosta and Delivery__BostaApiKey in environment variables.",
            CheckedAtUtc = DateTime.UtcNow
        };
    }

    public async Task<CarrierConnectionStatusDto> TestConnectionAsync()
    {
        var status = GetConfigurationStatus();
        if (string.IsNullOrWhiteSpace(_apiKey))
        {
            status.ConnectionOk = false;
            status.Message = "Missing Bosta API Key (Delivery__BostaApiKey).";
            return status;
        }

        try
        {
            using var httpRequest = new HttpRequestMessage(HttpMethod.Get, $"{_apiUrl.TrimEnd('/')}/api/v2/cities");
            httpRequest.Headers.TryAddWithoutValidation("Authorization", _apiKey);

            using var response = await _httpClient.SendAsync(httpRequest);
            if (response.IsSuccessStatusCode)
            {
                var content = await response.Content.ReadAsStringAsync();
                int? citiesCount = null;
                try
                {
                    using var doc = JsonDocument.Parse(content);
                    if (doc.RootElement.TryGetProperty("data", out var data) &&
                        data.TryGetProperty("list", out var list) &&
                        list.ValueKind == JsonValueKind.Array)
                    {
                        citiesCount = list.GetArrayLength();
                    }
                    else if (doc.RootElement.TryGetProperty("data", out var dataArr) &&
                             dataArr.ValueKind == JsonValueKind.Array)
                    {
                        citiesCount = dataArr.GetArrayLength();
                    }
                }
                catch
                {
                    // Non-fatal: HTTP 200 already proves valid API credentials
                }

                status.ConnectionOk = true;
                status.CitiesCount = citiesCount;
                status.Message = IsBostaActive
                    ? "Connected to Bosta API v2 successfully (Live Mode Active)."
                    : "Bosta API Key is valid! Set Delivery__Provider=Bosta to switch from Mock to Live Mode.";
                return status;
            }

            status.ConnectionOk = false;
            status.Message = $"Bosta API returned HTTP {(int)response.StatusCode} ({response.StatusCode}). Verify your API key and environment URL.";
            return status;
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Bosta TestConnectionAsync failed.");
            status.ConnectionOk = false;
            status.Message = "Unable to reach Bosta API endpoint. Check network connectivity and Delivery__BostaApiUrl.";
            return status;
        }
    }

    public Task<IReadOnlyList<DeliveryCityDto>> GetCitiesAsync(string? query = null)
        => _fallback.GetCitiesAsync(query);

    public Task<IReadOnlyList<PickupPointDto>> GetPickupPointsAsync(string? city = null)
        => _fallback.GetPickupPointsAsync(city);

    public Task<IReadOnlyList<PudoPointDto>> GetPudoPointsAsync(string? city = null, double? lat = null, double? lng = null)
        => _fallback.GetPudoPointsAsync(city, lat, lng);

    public Task<PickupPointDto?> GetPickupPointByIdAsync(string pickupPointId)
        => _fallback.GetPickupPointByIdAsync(pickupPointId);

    public Task<bool> IsValidCityAsync(string city)
        => _fallback.IsValidCityAsync(city);

    public Task<DeliveryTariffQuoteDto> CalculateTariffAsync(DeliveryTariffRequest request)
        => _fallback.CalculateTariffAsync(request);

    public async Task<CarrierShipmentCreationResult> CreateShipmentAsync(CreateCarrierShipmentRequest request)
    {
        var quote = await _fallback.CalculateTariffAsync(new DeliveryTariffRequest
        {
            FromCity = request.FromCity,
            ToCity = request.ToCity,
            DeliveryMethod = request.DeliveryMethod,
            TotalWeightGrams = request.TotalWeightGrams
        });

        if (!IsBostaActive)
        {
            _logger.LogInformation("[Bosta Mock] Creating delivery via fallback provider.");
            return await _fallback.CreateShipmentAsync(request);
        }

        try
        {
            var (firstName, lastName) = SplitName(request.RecipientName);
            var bostaCity = MapToBostaCityName(request.ToCity);
            var firstLine = !string.IsNullOrWhiteSpace(request.AddressFirstLine)
                ? request.AddressFirstLine!.Trim()
                : (request.PickupPointId ?? request.ToCity);

            var payload = new Dictionary<string, object?>
            {
                ["type"] = 10, // Package Delivery
                ["specs"] = new
                {
                    packageType = "Parcel",
                    size = request.TotalWeightGrams > 5000 ? "LARGE" : "MEDIUM",
                    packageDetails = new
                    {
                        itemsCount = Math.Max(1, request.ItemsCount),
                        description = string.IsNullOrWhiteSpace(request.Description)
                            ? "Marketplace Order Parcel"
                            : request.Description
                    }
                },
                ["allowToOpenPackage"] = request.AllowToOpenPackage,
                ["dropOffAddress"] = new
                {
                    city = bostaCity,
                    firstLine,
                    buildingNumber = request.BuildingNumber ?? string.Empty,
                    floor = request.Floor ?? string.Empty,
                    apartment = request.Apartment ?? string.Empty
                },
                ["receiver"] = new
                {
                    firstName,
                    lastName,
                    phone = string.IsNullOrWhiteSpace(request.RecipientPhone) ? "01000000000" : request.RecipientPhone.Trim()
                },
                ["cod"] = request.CodAmount > 0 ? Math.Round(request.CodAmount, 2) : 0m
            };

            if (!string.IsNullOrWhiteSpace(request.PickupAddressFirstLine))
            {
                var pickupCity = MapToBostaCityName(request.FromCity);
                payload["pickupAddress"] = new
                {
                    city = pickupCity,
                    firstLine = request.PickupAddressFirstLine.Trim()
                };
                payload["returnAddress"] = new
                {
                    city = pickupCity,
                    firstLine = request.PickupAddressFirstLine.Trim()
                };
            }

            if (!string.IsNullOrWhiteSpace(request.OrderReference))
            {
                payload["businessReference"] = request.OrderReference;
            }
            if (!string.IsNullOrWhiteSpace(_webhookUrl))
            {
                payload["webhookUrl"] = _webhookUrl;
            }

            using var httpRequest = new HttpRequestMessage(HttpMethod.Post, $"{_apiUrl.TrimEnd('/')}/api/v2/deliveries");
            httpRequest.Headers.TryAddWithoutValidation("Authorization", _apiKey);
            httpRequest.Content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");

            using var response = await _httpClient.SendAsync(httpRequest);
            if (response.IsSuccessStatusCode)
            {
                var content = await response.Content.ReadAsStringAsync();
                using var doc = JsonDocument.Parse(content);
                var trackingNumber = ExtractTrackingNumber(doc.RootElement);
                if (!string.IsNullOrWhiteSpace(trackingNumber))
                {
                    _logger.LogInformation("Successfully created live Bosta v2 delivery. Tracking: {TrackingNumber}", trackingNumber);
                    return new CarrierShipmentCreationResult
                    {
                        TrackingNumber = trackingNumber,
                        DeliveryCost = quote.Cost,
                        Status = ShipmentStatus.Created,
                        EtaMinDays = quote.EtaMinDays,
                        EtaMaxDays = quote.EtaMaxDays
                    };
                }
            }

            _logger.LogWarning("Bosta API v2 returned status {StatusCode} during CreateShipmentAsync. Falling back safely.", response.StatusCode);
            return await _fallback.CreateShipmentAsync(request);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Bosta API v2 CreateShipmentAsync failed. Falling back safely to local provider.");
            return await _fallback.CreateShipmentAsync(request);
        }
    }

    public async Task<ShipmentStatus> GetShipmentStatusAsync(string trackingNumber)
    {
        var details = await GetTrackingDetailsAsync(trackingNumber);
        return details.Status;
    }

    public async Task<CarrierTrackingDetailsDto> GetTrackingDetailsAsync(string trackingNumber)
    {
        if (!IsBostaActive)
        {
            return await _fallback.GetTrackingDetailsAsync(trackingNumber);
        }

        try
        {
            using var httpRequest = new HttpRequestMessage(
                HttpMethod.Get,
                $"{_apiUrl.TrimEnd('/')}/api/v2/deliveries/business/{Uri.EscapeDataString(trackingNumber)}");
            httpRequest.Headers.TryAddWithoutValidation("Authorization", _apiKey);

            using var response = await _httpClient.SendAsync(httpRequest);
            if (response.IsSuccessStatusCode)
            {
                var content = await response.Content.ReadAsStringAsync();
                using var doc = JsonDocument.Parse(content);
                var data = doc.RootElement.TryGetProperty("data", out var d) ? d : doc.RootElement;

                string? rawState = null;
                int? stateCode = null;
                if (data.TryGetProperty("state", out var stateEl))
                {
                    if (stateEl.ValueKind == JsonValueKind.Object)
                    {
                        if (stateEl.TryGetProperty("code", out var codeEl) && codeEl.TryGetInt32(out var c))
                            stateCode = c;
                        if (stateEl.TryGetProperty("value", out var valEl))
                            rawState = valEl.GetString();
                    }
                    else if (stateEl.ValueKind == JsonValueKind.String)
                    {
                        rawState = stateEl.GetString();
                    }
                }

                string? courierName = null;
                string? courierPhone = null;
                if (data.TryGetProperty("courier", out var courierEl) && courierEl.ValueKind == JsonValueKind.Object)
                {
                    if (courierEl.TryGetProperty("fullName", out var fn)) courierName = fn.GetString();
                    else if (courierEl.TryGetProperty("name", out var n)) courierName = n.GetString();
                    if (courierEl.TryGetProperty("phone", out var ph)) courierPhone = ph.GetString();
                }

                return new CarrierTrackingDetailsDto
                {
                    TrackingNumber = trackingNumber,
                    Status = MapBostaState(stateCode, rawState),
                    RawState = rawState ?? stateCode?.ToString(),
                    CourierName = courierName,
                    CourierPhone = courierPhone,
                    IsLive = true
                };
            }

            return await _fallback.GetTrackingDetailsAsync(trackingNumber);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to fetch tracking details from Bosta v2 for {Tracking}.", trackingNumber);
            return await _fallback.GetTrackingDetailsAsync(trackingNumber);
        }
    }

    public async Task<CarrierAwbResult> GetAwbPdfAsync(string trackingNumber)
    {
        if (!IsBostaActive)
        {
            return await _fallback.GetAwbPdfAsync(trackingNumber);
        }

        try
        {
            // Step 1: Resolve Bosta internal _id from trackingNumber
            string deliveryId = trackingNumber;
            using (var lookupReq = new HttpRequestMessage(
                HttpMethod.Get,
                $"{_apiUrl.TrimEnd('/')}/api/v2/deliveries/business/{Uri.EscapeDataString(trackingNumber)}"))
            {
                lookupReq.Headers.TryAddWithoutValidation("Authorization", _apiKey);
                using var lookupRes = await _httpClient.SendAsync(lookupReq);
                if (lookupRes.IsSuccessStatusCode)
                {
                    var lookupBody = await lookupRes.Content.ReadAsStringAsync();
                    using var lookupDoc = JsonDocument.Parse(lookupBody);
                    var data = lookupDoc.RootElement.TryGetProperty("data", out var d) ? d : lookupDoc.RootElement;
                    if (data.TryGetProperty("_id", out var idEl) && !string.IsNullOrWhiteSpace(idEl.GetString()))
                    {
                        deliveryId = idEl.GetString()!;
                    }
                }
            }

            // Step 2: Request AWB PDF from Bosta v2
            using var awbReq = new HttpRequestMessage(
                HttpMethod.Get,
                $"{_apiUrl.TrimEnd('/')}/api/v2/deliveries/awb/{Uri.EscapeDataString(deliveryId)}?requestedAwbType=A6&lang=ar");
            awbReq.Headers.TryAddWithoutValidation("Authorization", _apiKey);

            using var awbRes = await _httpClient.SendAsync(awbReq);
            if (!awbRes.IsSuccessStatusCode)
            {
                return new CarrierAwbResult
                {
                    Success = false,
                    TrackingNumber = trackingNumber,
                    ErrorMessage = $"Bosta AWB request failed with HTTP {(int)awbRes.StatusCode}."
                };
            }

            var contentType = awbRes.Content.Headers.ContentType?.MediaType ?? "application/json";
            if (contentType.Contains("pdf", StringComparison.OrdinalIgnoreCase))
            {
                var pdfBytes = await awbRes.Content.ReadAsByteArrayAsync();
                return new CarrierAwbResult
                {
                    Success = true,
                    TrackingNumber = trackingNumber,
                    PdfBase64 = Convert.ToBase64String(pdfBytes),
                    FileName = $"bosta-awb-{trackingNumber}.pdf"
                };
            }

            var body = await awbRes.Content.ReadAsStringAsync();
            using var doc = JsonDocument.Parse(body);
            string? base64 = null;
            if (doc.RootElement.TryGetProperty("data", out var dataEl))
            {
                if (dataEl.ValueKind == JsonValueKind.String)
                    base64 = dataEl.GetString();
                else if (dataEl.ValueKind == JsonValueKind.Object && dataEl.TryGetProperty("data", out var nested))
                    base64 = nested.GetString();
            }

            if (string.IsNullOrWhiteSpace(base64))
            {
                return new CarrierAwbResult
                {
                    Success = false,
                    TrackingNumber = trackingNumber,
                    ErrorMessage = "Bosta AWB response did not contain PDF data."
                };
            }

            return new CarrierAwbResult
            {
                Success = true,
                TrackingNumber = trackingNumber,
                PdfBase64 = base64,
                FileName = $"bosta-awb-{trackingNumber}.pdf"
            };
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to download Bosta AWB PDF for {Tracking}.", trackingNumber);
            return new CarrierAwbResult
            {
                Success = false,
                TrackingNumber = trackingNumber,
                ErrorMessage = "Failed to download Bosta AWB PDF."
            };
        }
    }

    public async Task<CarrierPickupResultDto> RequestPickupAsync(CarrierPickupRequestDto request)
    {
        var scheduledDate = (request.ScheduledDate ?? DateTime.UtcNow.AddDays(1)).ToString("yyyy-MM-dd");
        var timeSlot = string.IsNullOrWhiteSpace(request.ScheduledTimeSlot)
            ? "10:00 to 13:00"
            : request.ScheduledTimeSlot.Trim();

        if (!IsBostaActive)
        {
            return await _fallback.RequestPickupAsync(request);
        }

        try
        {
            var payload = new Dictionary<string, object?>
            {
                ["scheduledDate"] = scheduledDate,
                ["scheduledTimeSlot"] = timeSlot,
                ["contactPerson"] = new
                {
                    name = string.IsNullOrWhiteSpace(request.ContactName) ? "Marketplace Warehouse" : request.ContactName.Trim(),
                    phone = string.IsNullOrWhiteSpace(request.ContactPhone) ? "01000000000" : request.ContactPhone.Trim()
                },
                ["noOfPackages"] = Math.Max(1, request.NumberOfPackages),
                ["notes"] = string.IsNullOrWhiteSpace(request.Notes)
                    ? "Marketplace seller parcels pickup"
                    : request.Notes.Trim()
            };

            if (!string.IsNullOrWhiteSpace(request.AddressFirstLine))
            {
                payload["pickupAddress"] = new
                {
                    city = MapToBostaCityName(request.City ?? "القاهرة"),
                    firstLine = request.AddressFirstLine.Trim()
                };
            }

            using var httpRequest = new HttpRequestMessage(HttpMethod.Post, $"{_apiUrl.TrimEnd('/')}/api/v2/pickups");
            httpRequest.Headers.TryAddWithoutValidation("Authorization", _apiKey);
            httpRequest.Content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");

            using var response = await _httpClient.SendAsync(httpRequest);
            var body = await response.Content.ReadAsStringAsync();

            if (response.IsSuccessStatusCode)
            {
                string? pickupId = null;
                try
                {
                    using var doc = JsonDocument.Parse(body);
                    var data = doc.RootElement.TryGetProperty("data", out var d) ? d : doc.RootElement;
                    if (data.TryGetProperty("puid", out var puidEl)) pickupId = puidEl.GetString();
                    else if (data.TryGetProperty("_id", out var idEl)) pickupId = idEl.GetString();
                }
                catch
                {
                    // Non-fatal
                }

                _logger.LogInformation("Scheduled live Bosta v2 pickup {PickupId} for {Date} ({Slot}).", pickupId, scheduledDate, timeSlot);
                return new CarrierPickupResultDto
                {
                    Success = true,
                    PickupId = pickupId ?? "SCHEDULED",
                    ScheduledDate = scheduledDate,
                    ScheduledTimeSlot = timeSlot,
                    IsLive = true,
                    Message = $"Bosta courier pickup scheduled for {scheduledDate} ({timeSlot})."
                };
            }

            _logger.LogWarning("Bosta pickup request returned HTTP {StatusCode}.", response.StatusCode);
            return new CarrierPickupResultDto
            {
                Success = false,
                ScheduledDate = scheduledDate,
                ScheduledTimeSlot = timeSlot,
                IsLive = true,
                Message = $"Bosta pickup request failed with HTTP {(int)response.StatusCode}. Ensure your business pickup location is verified in Bosta."
            };
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Bosta RequestPickupAsync failed.");
            return new CarrierPickupResultDto
            {
                Success = false,
                ScheduledDate = scheduledDate,
                ScheduledTimeSlot = timeSlot,
                IsLive = true,
                Message = "Unable to schedule Bosta pickup due to network error."
            };
        }
    }

    public async Task<CarrierReturnShipmentResult> CreateReturnShipmentAsync(CreateReturnShipmentRequest request)
    {
        if (!IsBostaActive)
        {
            return await _fallback.CreateReturnShipmentAsync(request);
        }

        try
        {
            var (firstName, lastName) = SplitName(request.BuyerName);
            var payload = new Dictionary<string, object?>
            {
                ["type"] = 25, // Customer Return Pickup (CRP)
                ["specs"] = new
                {
                    packageType = "Parcel",
                    size = "MEDIUM",
                    packageDetails = new
                    {
                        itemsCount = 1,
                        description = string.IsNullOrWhiteSpace(request.Reason)
                            ? $"Return for shipment #{request.OriginalShipmentId}"
                            : $"Return: {request.Reason}"
                    }
                },
                ["pickupAddress"] = new
                {
                    city = MapToBostaCityName(request.BuyerCity),
                    firstLine = string.IsNullOrWhiteSpace(request.BuyerAddressFirstLine)
                        ? request.BuyerCity
                        : request.BuyerAddressFirstLine.Trim()
                },
                ["dropOffAddress"] = new
                {
                    city = MapToBostaCityName(request.SellerCity),
                    firstLine = string.IsNullOrWhiteSpace(request.SellerAddressFirstLine)
                        ? request.SellerCity
                        : request.SellerAddressFirstLine.Trim()
                },
                ["receiver"] = new
                {
                    firstName,
                    lastName,
                    phone = string.IsNullOrWhiteSpace(request.BuyerPhone) ? "01000000000" : request.BuyerPhone.Trim()
                },
                ["businessReference"] = $"RET-{request.OriginalShipmentId}"
            };

            if (!string.IsNullOrWhiteSpace(_webhookUrl))
            {
                payload["webhookUrl"] = _webhookUrl;
            }

            using var httpRequest = new HttpRequestMessage(HttpMethod.Post, $"{_apiUrl.TrimEnd('/')}/api/v2/deliveries");
            httpRequest.Headers.TryAddWithoutValidation("Authorization", _apiKey);
            httpRequest.Content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");

            using var response = await _httpClient.SendAsync(httpRequest);
            if (response.IsSuccessStatusCode)
            {
                var content = await response.Content.ReadAsStringAsync();
                using var doc = JsonDocument.Parse(content);
                var trackingNumber = ExtractTrackingNumber(doc.RootElement);
                if (!string.IsNullOrWhiteSpace(trackingNumber))
                {
                    _logger.LogInformation("Created live Bosta v2 return pickup {Tracking} for shipment #{Id}.", trackingNumber, request.OriginalShipmentId);
                    return new CarrierReturnShipmentResult
                    {
                        Success = true,
                        ReverseTrackingNumber = trackingNumber,
                        IsLive = true,
                        Message = $"Bosta reverse pickup created ({trackingNumber})."
                    };
                }
            }

            return new CarrierReturnShipmentResult
            {
                Success = false,
                IsLive = true,
                Message = $"Bosta reverse pickup failed with HTTP {(int)response.StatusCode}."
            };
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Bosta CreateReturnShipmentAsync failed for shipment #{Id}.", request.OriginalShipmentId);
            return new CarrierReturnShipmentResult
            {
                Success = false,
                IsLive = true,
                Message = "Failed to create Bosta reverse return shipment."
            };
        }
    }

    public async Task<bool> CancelShipmentAsync(string trackingNumber)
    {
        if (!IsBostaActive)
        {
            return await _fallback.CancelShipmentAsync(trackingNumber);
        }

        try
        {
            using var httpRequest = new HttpRequestMessage(
                HttpMethod.Delete,
                $"{_apiUrl.TrimEnd('/')}/api/v2/deliveries/business/{Uri.EscapeDataString(trackingNumber)}/terminate");
            httpRequest.Headers.TryAddWithoutValidation("Authorization", _apiKey);

            using var response = await _httpClient.SendAsync(httpRequest);
            if (response.IsSuccessStatusCode)
            {
                _logger.LogInformation("Successfully terminated shipment {TrackingNumber} on Bosta v2.", trackingNumber);
                return true;
            }

            _logger.LogWarning("Bosta terminate returned HTTP {StatusCode} for {TrackingNumber}.", response.StatusCode, trackingNumber);
            return false;
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Bosta cancellation failed for {TrackingNumber}.", trackingNumber);
            return false;
        }
    }

    /// <summary>
    /// Verifies Bosta HMAC-SHA256 signature using constant-time comparison.
    /// </summary>
    public static bool VerifyWebhookSignature(string rawBody, string receivedSignature, string webhookSecret)
    {
        if (string.IsNullOrWhiteSpace(rawBody) || string.IsNullOrWhiteSpace(receivedSignature) || string.IsNullOrWhiteSpace(webhookSecret))
            return false;

        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(webhookSecret));
        var hash = hmac.ComputeHash(Encoding.UTF8.GetBytes(rawBody));
        var hexHash = Convert.ToHexString(hash).ToLowerInvariant();

        var receivedBytes = Encoding.UTF8.GetBytes(receivedSignature.ToLowerInvariant());
        var computedBytes = Encoding.UTF8.GetBytes(hexHash);

        return receivedBytes.Length == computedBytes.Length &&
               CryptographicOperations.FixedTimeEquals(receivedBytes, computedBytes);
    }

    private static (string FirstName, string LastName) SplitName(string? fullName)
    {
        if (string.IsNullOrWhiteSpace(fullName))
            return ("Customer", "Marketplace");

        var parts = fullName.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length == 1)
            return (parts[0], parts[0]);

        return (parts[0], string.Join(' ', parts.Skip(1)));
    }

    private static string MapToBostaCityName(string city)
    {
        var gov = EgyptianGovernorates.Find(city);
        return gov?.NameEn ?? (string.IsNullOrWhiteSpace(city) ? "Cairo" : city.Trim());
    }

    private static string? ExtractTrackingNumber(JsonElement root)
    {
        if (root.TryGetProperty("data", out var data) && data.ValueKind == JsonValueKind.Object)
        {
            if (data.TryGetProperty("trackingNumber", out var tn) && !string.IsNullOrWhiteSpace(tn.GetString()))
                return tn.GetString();
        }
        if (root.TryGetProperty("trackingNumber", out var rootTn) && !string.IsNullOrWhiteSpace(rootTn.GetString()))
            return rootTn.GetString();

        return null;
    }

    private static ShipmentStatus MapBostaState(int? code, string? rawState)
    {
        if (code.HasValue)
        {
            return code.Value switch
            {
                10 or 11 => ShipmentStatus.Created,
                20 or 21 or 22 or 23 or 24 => ShipmentStatus.HandedToCarrier,
                25 or 30 or 40 or 41 => ShipmentStatus.InTransit,
                45 => ShipmentStatus.Delivered,
                46 or 47 or 60 => ShipmentStatus.Returned,
                48 or 49 => ShipmentStatus.Cancelled,
                _ => ShipmentStatus.InTransit
            };
        }

        var normalized = (rawState ?? string.Empty).Trim().ToUpperInvariant().Replace(' ', '_');
        return normalized switch
        {
            "DELIVERED" => ShipmentStatus.Delivered,
            "RETURNED" or "RETURNED_TO_BUSINESS" => ShipmentStatus.Returned,
            "CANCELLED" or "TERMINATED" => ShipmentStatus.Cancelled,
            "IN_TRANSIT" or "OUT_FOR_DELIVERY" or "HEADING_TO_CUSTOMER" => ShipmentStatus.InTransit,
            "PICKED_UP" or "PACKAGE_RECEIVED" => ShipmentStatus.HandedToCarrier,
            _ => ShipmentStatus.Created
        };
    }
}
