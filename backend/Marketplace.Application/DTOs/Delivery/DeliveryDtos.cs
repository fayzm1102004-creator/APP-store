using Marketplace.Application.DTOs.Orders;
using Marketplace.Domain.Enums;

namespace Marketplace.Application.DTOs.Delivery;

public class DeliveryCityDto
{
    public string Name { get; set; } = string.Empty;
    public string Region { get; set; } = string.Empty;
}


public class PudoPointDto
{
    public string Id { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public string Governorate { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public string WorkHours { get; set; } = string.Empty;
    public string Type { get; set; } = "SmartLocker";
    public double Latitude { get; set; }
    public double Longitude { get; set; }
    public double? DistanceKm { get; set; }
    public decimal DiscountAmount { get; set; } = 15.00m;
}

public class PickupPointDto
{
    public string Id { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public string WorkHours { get; set; } = string.Empty;
}

public class DeliveryTariffRequest
{
    public string FromCity { get; set; } = string.Empty;
    public string ToCity { get; set; } = string.Empty;
    public DeliveryMethod DeliveryMethod { get; set; } = DeliveryMethod.Pickup;
    public int TotalWeightGrams { get; set; }
    public int? LengthCm { get; set; }
    public int? WidthCm { get; set; }
    public int? HeightCm { get; set; }
}

public class DeliveryTariffQuoteDto
{
    public decimal Cost { get; set; }
    public int EtaMinDays { get; set; }
    public int EtaMaxDays { get; set; }
}

public class CreateCarrierShipmentRequest
{
    public int SellerId { get; set; }
    public string FromCity { get; set; } = string.Empty;
    public string ToCity { get; set; } = string.Empty;
    public DeliveryMethod DeliveryMethod { get; set; }
    public string? RecipientName { get; set; }
    public string? RecipientPhone { get; set; }
    public string? AddressFirstLine { get; set; }
    public string? BuildingNumber { get; set; }
    public string? Floor { get; set; }
    public string? Apartment { get; set; }
    public decimal CodAmount { get; set; }
    public string? OrderReference { get; set; }
    public int ItemsCount { get; set; } = 1;
    public string? Description { get; set; }
    public bool AllowToOpenPackage { get; set; } = true;
    public string? PickupAddressFirstLine { get; set; }
    public string? SellerContactName { get; set; }
    public string? SellerContactPhone { get; set; }
    public string? PickupPointId { get; set; }
    public int TotalWeightGrams { get; set; }
}

public class CarrierConnectionStatusDto
{
    public string Provider { get; set; } = "Fake";
    public bool IsLive { get; set; }
    public string ApiUrl { get; set; } = "https://app.bosta.co";
    public bool HasApiKey { get; set; }
    public string? MaskedApiKey { get; set; }
    public bool HasWebhookSecret { get; set; }
    public string WebhookPath { get; set; } = "/api/webhooks/bosta";
    public bool ConnectionOk { get; set; }
    public int? CitiesCount { get; set; }
    public string Message { get; set; } = string.Empty;
    public DateTime CheckedAtUtc { get; set; } = DateTime.UtcNow;
}

public class CarrierTrackingDetailsDto
{
    public string TrackingNumber { get; set; } = string.Empty;
    public ShipmentStatus Status { get; set; } = ShipmentStatus.Created;
    public string? RawState { get; set; }
    public string? CourierName { get; set; }
    public string? CourierPhone { get; set; }
    public bool IsLive { get; set; }
}

public class CarrierAwbResult
{
    public bool Success { get; set; }
    public string TrackingNumber { get; set; } = string.Empty;
    public string? PdfBase64 { get; set; }
    public string ContentType { get; set; } = "application/pdf";
    public string FileName { get; set; } = "bosta-awb.pdf";
    public string? ErrorMessage { get; set; }
}

public class CarrierPickupRequestDto
{
    public DateTime? ScheduledDate { get; set; }
    public string ScheduledTimeSlot { get; set; } = "10:00 to 13:00";
    public string ContactName { get; set; } = string.Empty;
    public string ContactPhone { get; set; } = string.Empty;
    public string? City { get; set; }
    public string? AddressFirstLine { get; set; }
    public int NumberOfPackages { get; set; } = 1;
    public string? Notes { get; set; }
}

public class CarrierPickupResultDto
{
    public bool Success { get; set; }
    public string? PickupId { get; set; }
    public string? ScheduledDate { get; set; }
    public string? ScheduledTimeSlot { get; set; }
    public bool IsLive { get; set; }
    public string Message { get; set; } = string.Empty;
}

public class CreateReturnShipmentRequest
{
    public int OriginalShipmentId { get; set; }
    public string OriginalTrackingNumber { get; set; } = string.Empty;
    public string BuyerCity { get; set; } = string.Empty;
    public string BuyerAddressFirstLine { get; set; } = string.Empty;
    public string BuyerName { get; set; } = string.Empty;
    public string BuyerPhone { get; set; } = string.Empty;
    public string SellerCity { get; set; } = string.Empty;
    public string SellerAddressFirstLine { get; set; } = string.Empty;
    public string SellerName { get; set; } = string.Empty;
    public string SellerPhone { get; set; } = string.Empty;
    public string? Reason { get; set; }
}

public class CarrierReturnShipmentResult
{
    public bool Success { get; set; }
    public string? ReverseTrackingNumber { get; set; }
    public bool IsLive { get; set; }
    public string Message { get; set; } = string.Empty;
}

public class CarrierShipmentCreationResult
{
    public string TrackingNumber { get; set; } = string.Empty;
    public decimal DeliveryCost { get; set; }
    public int EtaMinDays { get; set; }
    public int EtaMaxDays { get; set; }
    public ShipmentStatus Status { get; set; } = ShipmentStatus.Created;
}

public class DeliveryQuoteRequest
{
    public List<OrderItemRequest> Items { get; set; } = new();
    public string DeliveryMethod { get; set; } = "Pickup";
    public string? City { get; set; }
    public string? DestinationCity { get; set; }
    public string? Governorate { get; set; }
    public string? PickupPointId { get; set; }
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }

    public string? EffectiveCity =>
        !string.IsNullOrWhiteSpace(City) ? City.Trim() :
        !string.IsNullOrWhiteSpace(DestinationCity) ? DestinationCity.Trim() :
        !string.IsNullOrWhiteSpace(Governorate) ? Governorate.Trim() : null;
}

public class ParcelItemQuoteDto
{
    public int ProductId { get; set; }
    public string ProductName { get; set; } = string.Empty;
    public int Quantity { get; set; }
    public decimal UnitPrice { get; set; }
    public int WeightGrams { get; set; }
}

public class SellerParcelQuoteDto
{
    public int SellerId { get; set; }
    public string SellerName { get; set; } = string.Empty;
    public string DispatchCity { get; set; } = string.Empty;
    public string DestinationCity { get; set; } = string.Empty;
    public int TotalWeightGrams { get; set; }
    public decimal ItemsSubtotal { get; set; }
    public decimal DeliveryCost { get; set; }
    public int EtaMinDays { get; set; }
    public int EtaMaxDays { get; set; }
    public List<ParcelItemQuoteDto> Items { get; set; } = new();
}

public class DeliveryQuoteResponse
{
    public string DeliveryMethod { get; set; } = string.Empty;
    public string DestinationCity { get; set; } = string.Empty;
    public string? PickupPointId { get; set; }
    public List<SellerParcelQuoteDto> Parcels { get; set; } = new();
    public decimal ItemsSubtotal { get; set; }
    public decimal TotalDeliveryCost { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal FreeShippingThreshold { get; set; } = 1000m;
    public bool IsFreeShippingApplied { get; set; } = false;
}
