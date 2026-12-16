using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Marketplace.Application.Common;
using Marketplace.Application.Interfaces;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Marketplace.Infrastructure.Notifications;

/// <summary>
/// SMS and OTP sender for the ZADX SMS API (https://smsapi.zadx.net/api/v1).
/// Credentials (ApiKey, ApiSecret) must be supplied via user-secrets or environment variables
/// and are never logged.
/// </summary>
public class ZadxSmsSender : ISmsSender
{
    private const string DefaultBaseUrl = "https://smsapi.zadx.net/api/v1";

    private static readonly JsonSerializerOptions SerializerOptions = new()
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
    };

    private readonly HttpClient _httpClient;
    private readonly SmsSettings _settings;
    private readonly IFakeMessageStore? _messageStore;
    private readonly ILogger<ZadxSmsSender> _logger;

    public ZadxSmsSender(
        HttpClient httpClient,
        IOptions<SmsSettings> settings,
        ILogger<ZadxSmsSender> logger,
        IFakeMessageStore? messageStore = null)
    {
        _httpClient = httpClient;
        _settings = settings.Value;
        _logger = logger;
        _messageStore = messageStore;
    }

    public Task SendVerificationSmsAsync(string toPhone, string code, TimeSpan expiry, CancellationToken cancellationToken = default)
    {
        _messageStore?.RecordCode(toPhone, code, "Verify");
        return SendOtpInternalAsync(toPhone, code, "Verification", cancellationToken);
    }

    public Task SendPasswordResetSmsAsync(string toPhone, string code, TimeSpan expiry, CancellationToken cancellationToken = default)
    {
        _messageStore?.RecordCode(toPhone, code, "ResetPassword");
        return SendOtpInternalAsync(toPhone, code, "PasswordReset", cancellationToken);
    }

    public Task SendSmsAsync(string toPhone, string message, CancellationToken cancellationToken = default)
    {
        var senderId = ResolveSenderId();
        var payload = new ZadxSmsRequest(
            To: toPhone,
            Message: message,
            SenderId: senderId);

        return PostJsonAsync("/sms/send", payload, toPhone, "Generic", cancellationToken);
    }

    private Task SendOtpInternalAsync(string toPhone, string code, string messageType, CancellationToken cancellationToken)
    {
        var senderId = ResolveSenderId();
        var locale = string.IsNullOrWhiteSpace(_settings.Locale) ? "ar" : _settings.Locale.Trim();

        var payload = new ZadxOtpRequest(
            To: toPhone,
            Otp: code,
            TemplateId: _settings.TemplateId,
            SenderId: senderId,
            Locale: locale);

        return PostJsonAsync("/otp/send", payload, toPhone, messageType, cancellationToken);
    }

    private string? ResolveSenderId()
    {
        var candidate = !string.IsNullOrWhiteSpace(_settings.NtraSenderId)
            ? _settings.NtraSenderId
            : _settings.SenderId;

        return string.IsNullOrWhiteSpace(candidate) ? null : candidate.Trim();
    }

    private async Task PostJsonAsync<TPayload>(
        string relativeEndpoint,
        TPayload payload,
        string toPhone,
        string messageType,
        CancellationToken cancellationToken)
    {
        if (!_settings.Enabled)
        {
            _logger.LogWarning("ZADX SMS dispatch ({Type}) skipped: Sms:Enabled is false.", messageType);
            return;
        }

        if (string.IsNullOrWhiteSpace(_settings.ApiKey) || string.IsNullOrWhiteSpace(_settings.ApiSecret))
        {
            _logger.LogWarning("ZADX SMS dispatch ({Type}) skipped: Sms:ApiKey or Sms:ApiSecret is missing.", messageType);
            return;
        }

        var baseUrl = string.IsNullOrWhiteSpace(_settings.BaseUrl)
            ? (string.IsNullOrWhiteSpace(_settings.GatewayUrl) ? DefaultBaseUrl : _settings.GatewayUrl)
            : _settings.BaseUrl;

        var endpointUri = new Uri($"{baseUrl.TrimEnd('/')}{relativeEndpoint}");
        var jsonBody = JsonSerializer.Serialize(payload, SerializerOptions);
        var rawBodyBytes = Encoding.UTF8.GetBytes(jsonBody);

        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, endpointUri);
            request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
            request.Headers.TryAddWithoutValidation("X-Api-Key", _settings.ApiKey);
            request.Headers.TryAddWithoutValidation("X-Api-Secret", _settings.ApiSecret);
            request.Headers.TryAddWithoutValidation("Idempotency-Key", Guid.NewGuid().ToString());

            if (_settings.UseSignedRequests)
            {
                AddHmacSignatureHeaders(request, endpointUri, rawBodyBytes, _settings.ApiSecret);
            }

            request.Content = new ByteArrayContent(rawBodyBytes);
            request.Content.Headers.ContentType = new MediaTypeHeaderValue("application/json");

            using var response = await _httpClient.SendAsync(request, cancellationToken);
            var responseBody = await response.Content.ReadAsStringAsync(cancellationToken);

            if (!response.IsSuccessStatusCode)
            {
                var errorCode = ExtractErrorCode(responseBody);
                _logger.LogWarning(
                    "ZADX SMS dispatch ({Type}) to {Phone} failed with HTTP {StatusCode} (error_code: {ErrorCode}).",
                    messageType,
                    LogMasking.MaskPhone(toPhone),
                    (int)response.StatusCode,
                    errorCode ?? "unknown");
                return;
            }

            _logger.LogInformation(
                "ZADX SMS ({Type}) accepted for {Phone} with HTTP {StatusCode}.",
                messageType,
                LogMasking.MaskPhone(toPhone),
                (int)response.StatusCode);
        }
        catch (Exception ex)
        {
            // Never throw or leak secrets; keep auth flow resilient.
            _logger.LogWarning(
                ex,
                "ZADX SMS dispatch ({Type}) to {Phone} threw an exception. Request handled safely.",
                messageType,
                LogMasking.MaskPhone(toPhone));
        }
    }

    private static void AddHmacSignatureHeaders(
        HttpRequestMessage request,
        Uri endpointUri,
        byte[] rawBodyBytes,
        string apiSecret)
    {
        var timestamp = DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString();
        var bodyDigestHex = Convert.ToHexString(SHA256.HashData(rawBodyBytes)).ToLowerInvariant();
        var pathWithoutQuery = endpointUri.AbsolutePath;
        var canonical = $"POST\n{pathWithoutQuery}\n{timestamp}\n{bodyDigestHex}";

        var secretBytes = Encoding.UTF8.GetBytes(apiSecret);
        var canonicalBytes = Encoding.UTF8.GetBytes(canonical);
        var signatureBase64 = Convert.ToBase64String(HMACSHA256.HashData(secretBytes, canonicalBytes));

        request.Headers.TryAddWithoutValidation("X-Timestamp", timestamp);
        request.Headers.TryAddWithoutValidation("X-Signature", $"sha256={signatureBase64}");
    }

    private static string? ExtractErrorCode(string responseBody)
    {
        if (string.IsNullOrWhiteSpace(responseBody))
        {
            return null;
        }

        try
        {
            using var doc = JsonDocument.Parse(responseBody);
            if (doc.RootElement.TryGetProperty("error", out var errorObj) &&
                errorObj.ValueKind == JsonValueKind.Object &&
                errorObj.TryGetProperty("code", out var codeEl))
            {
                return codeEl.GetString();
            }
        }
        catch (JsonException)
        {
            // Ignore non-JSON error bodies
        }

        return null;
    }

    private sealed record ZadxOtpRequest(
        [property: JsonPropertyName("to")] string To,
        [property: JsonPropertyName("otp")] string Otp,
        [property: JsonPropertyName("template_id")] int? TemplateId,
        [property: JsonPropertyName("sender_id")] string? SenderId,
        [property: JsonPropertyName("locale")] string? Locale);

    private sealed record ZadxSmsRequest(
        [property: JsonPropertyName("to")] string To,
        [property: JsonPropertyName("message")] string Message,
        [property: JsonPropertyName("sender_id")] string? SenderId);
}
