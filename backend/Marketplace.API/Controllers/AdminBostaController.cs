using Marketplace.Application.DTOs.Delivery;
using Marketplace.Application.Interfaces;
using Marketplace.Domain.Enums;
using Marketplace.Infrastructure.Delivery;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Marketplace.API.Controllers;

[ApiController]
[Route("api/admin/bosta")]
[Authorize(Roles = "Admin")]
public class AdminBostaController : ControllerBase
{
    private readonly BostaDeliveryProvider _bostaProvider;
    private readonly IDeliveryProvider _activeDeliveryProvider;
    private readonly IUnitOfWork _uow;
    private readonly ILogger<AdminBostaController> _logger;

    public AdminBostaController(
        BostaDeliveryProvider bostaProvider,
        IDeliveryProvider activeDeliveryProvider,
        IUnitOfWork uow,
        ILogger<AdminBostaController> logger)
    {
        _bostaProvider = bostaProvider;
        _activeDeliveryProvider = activeDeliveryProvider;
        _uow = uow;
        _logger = logger;
    }

    /// <summary>
    /// Returns current Bosta integration configuration status (never exposes raw API keys or secrets).
    /// </summary>
    [HttpGet("status")]
    [ProducesResponseType(typeof(CarrierConnectionStatusDto), StatusCodes.Status200OK)]
    public ActionResult<CarrierConnectionStatusDto> GetStatus()
    {
        return Ok(_bostaProvider.GetConfigurationStatus());
    }

    /// <summary>
    /// Tests live connectivity with Bosta API v2 using configured environment credentials.
    /// </summary>
    [HttpPost("test-connection")]
    [ProducesResponseType(typeof(CarrierConnectionStatusDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CarrierConnectionStatusDto>> TestConnection()
    {
        var result = await _bostaProvider.TestConnectionAsync();
        return Ok(result);
    }

    /// <summary>
    /// Syncs a shipment's live status and courier details directly from Bosta API v2.
    /// </summary>
    [HttpPost("shipments/{shipmentId:int}/sync")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> SyncShipment(int shipmentId)
    {
        var shipment = await _uow.Shipments.GetByIdAsync(shipmentId);
        if (shipment == null)
        {
            return NotFound(new { error = $"Shipment #{shipmentId} not found." });
        }

        if (string.IsNullOrWhiteSpace(shipment.TrackingNumber))
        {
            return BadRequest(new { error = "Shipment does not have a tracking number yet." });
        }

        var tracking = await _activeDeliveryProvider.GetTrackingDetailsAsync(shipment.TrackingNumber);

        shipment.Status = tracking.Status;
        if (!string.IsNullOrWhiteSpace(tracking.CourierName))
            shipment.CourierName = tracking.CourierName;
        if (!string.IsNullOrWhiteSpace(tracking.CourierPhone))
            shipment.CourierPhone = tracking.CourierPhone;
        if (tracking.Status == ShipmentStatus.Delivered && !shipment.DeliveredAt.HasValue)
            shipment.DeliveredAt = DateTime.UtcNow;

        await _uow.SaveChangesAsync();

        _logger.LogInformation(
            "Admin synced shipment #{ShipmentId} ({Tracking}) -> {Status} (Live={IsLive})",
            shipment.Id,
            shipment.TrackingNumber,
            shipment.Status,
            tracking.IsLive);

        return Ok(new
        {
            shipmentId = shipment.Id,
            trackingNumber = shipment.TrackingNumber,
            status = shipment.Status.ToString(),
            rawState = tracking.RawState,
            courierName = shipment.CourierName,
            courierPhone = shipment.CourierPhone,
            isLive = tracking.IsLive
        });
    }

    /// <summary>
    /// Downloads the official Bosta AWB PDF for a shipment.
    /// </summary>
    [HttpGet("shipments/{shipmentId:int}/awb")]
    [ProducesResponseType(typeof(CarrierAwbResult), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> DownloadAwb(int shipmentId)
    {
        var shipment = await _uow.Shipments.GetByIdAsync(shipmentId);
        if (shipment == null)
        {
            return NotFound(new { error = $"Shipment #{shipmentId} not found." });
        }

        if (string.IsNullOrWhiteSpace(shipment.TrackingNumber))
        {
            return BadRequest(new { error = "Shipment does not have a tracking number yet." });
        }

        var awb = await _activeDeliveryProvider.GetAwbPdfAsync(shipment.TrackingNumber);
        if (!awb.Success || string.IsNullOrWhiteSpace(awb.PdfBase64))
        {
            return BadRequest(new { error = awb.ErrorMessage ?? "Unable to fetch Bosta AWB PDF." });
        }

        return Ok(awb);
    }

    /// <summary>
    /// Cancels/terminates a shipment on Bosta API v2 and marks it Cancelled locally.
    /// </summary>
    [HttpPost("shipments/{shipmentId:int}/cancel")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> CancelShipment(int shipmentId)
    {
        var shipment = await _uow.Shipments.GetByIdAsync(shipmentId);
        if (shipment == null)
        {
            return NotFound(new { error = $"Shipment #{shipmentId} not found." });
        }

        if (shipment.Status == ShipmentStatus.Delivered)
        {
            return BadRequest(new { error = "Delivered shipments cannot be cancelled." });
        }

        if (string.IsNullOrWhiteSpace(shipment.TrackingNumber))
        {
            return BadRequest(new { error = "Shipment does not have a tracking number." });
        }

        var cancelled = await _activeDeliveryProvider.CancelShipmentAsync(shipment.TrackingNumber);
        if (!cancelled)
        {
            return BadRequest(new { error = "Bosta rejected the cancellation request. Check shipment state on Bosta." });
        }

        shipment.Status = ShipmentStatus.Cancelled;
        await _uow.SaveChangesAsync();

        _logger.LogInformation("Admin cancelled shipment #{ShipmentId} ({Tracking}) on Bosta.", shipment.Id, shipment.TrackingNumber);

        return Ok(new
        {
            shipmentId = shipment.Id,
            trackingNumber = shipment.TrackingNumber,
            status = shipment.Status.ToString()
        });
    }

    /// <summary>
    /// Schedules a Bosta courier pickup request (POST /api/v2/pickups).
    /// </summary>
    [HttpPost("pickups")]
    [ProducesResponseType(typeof(CarrierPickupResultDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<CarrierPickupResultDto>> RequestPickup([FromBody] CarrierPickupRequestDto request)
    {
        if (request == null)
        {
            return BadRequest(new { error = "Pickup request body is required." });
        }

        var result = await _activeDeliveryProvider.RequestPickupAsync(request);
        if (!result.Success)
        {
            return BadRequest(new { error = result.Message, result });
        }

        return Ok(result);
    }

    /// <summary>
    /// Creates a Bosta reverse return pickup shipment (type = 25) to collect a return from the buyer and deliver to the seller.
    /// </summary>
    [HttpPost("shipments/{shipmentId:int}/create-return")]
    [ProducesResponseType(typeof(CarrierReturnShipmentResult), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<CarrierReturnShipmentResult>> CreateReturnPickup(int shipmentId, [FromBody] AdminCreateBostaReturnRequest? body = null)
    {
        var shipment = await _uow.Shipments.GetByIdAsync(shipmentId);
        if (shipment == null)
        {
            return NotFound(new { error = $"Shipment #{shipmentId} not found." });
        }

        var order = await _uow.Orders.GetByIdAsync(shipment.OrderId);
        var sellerProfile = (await _uow.SellerProfiles.FindAsync(sp => sp.UserId == shipment.SellerId)).FirstOrDefault();
        var sellerUser = await _uow.Users.GetByIdAsync(shipment.SellerId);

        var buyerCity = !string.IsNullOrWhiteSpace(order?.City)
            ? order.City
            : (!string.IsNullOrWhiteSpace(order?.Governorate) ? order.Governorate : "القاهرة");
        var buyerAddressLine = !string.IsNullOrWhiteSpace(order?.StreetBuilding)
            ? order.StreetBuilding
            : (!string.IsNullOrWhiteSpace(order?.Area) ? order.Area : buyerCity);

        var returnRequest = new CreateReturnShipmentRequest
        {
            OriginalShipmentId = shipment.Id,
            OriginalTrackingNumber = shipment.TrackingNumber,
            BuyerCity = buyerCity,
            BuyerAddressFirstLine = buyerAddressLine,
            BuyerName = !string.IsNullOrWhiteSpace(order?.RecipientName) ? order.RecipientName : "Customer",
            BuyerPhone = !string.IsNullOrWhiteSpace(order?.RecipientPhone) ? order.RecipientPhone : "01000000000",
            SellerCity = sellerProfile?.DispatchCity ?? "القاهرة",
            SellerAddressFirstLine = sellerProfile?.DispatchAddress ?? sellerProfile?.DispatchCity ?? "القاهرة",
            SellerName = sellerUser?.Name ?? "Seller",
            SellerPhone = sellerProfile?.ContactPhone ?? "01000000000",
            Reason = body?.Reason
        };

        var result = await _activeDeliveryProvider.CreateReturnShipmentAsync(returnRequest);
        if (!result.Success)
        {
            return BadRequest(new { error = result.Message, result });
        }

        _logger.LogInformation(
            "Admin created Bosta reverse return shipment {ReverseTracking} for shipment #{ShipmentId}.",
            result.ReverseTrackingNumber,
            shipment.Id);

        return Ok(result);
    }
}

public class AdminCreateBostaReturnRequest
{
    public string? Reason { get; set; }
}
