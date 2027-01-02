using Marketplace.Application.DTOs.Delivery;
using Marketplace.Application.DTOs.Notifications;
using Marketplace.Application.DTOs.Orders;
using Marketplace.Application.DTOs.Returns;
using Marketplace.Application.Interfaces;
using Marketplace.Application.Services;
using Marketplace.Domain.Entities;
using Marketplace.Domain.Enums;
using Marketplace.Infrastructure.Data;
using Marketplace.Infrastructure.Delivery;
using Marketplace.Infrastructure.Repositories;
using Marketplace.Infrastructure.Security;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace Marketplace.Tests;

/// <summary>
/// Regression tests for:
/// 1. Authoritative COD amount (items + shipping - coupon/wallet) sent to the delivery carrier.
/// 2. CommissionRate and CommissionAmount snapshot persisted on Shipment at delivery settlement
///    and reused by ReturnService even when Marketplace:CommissionRate changes later.
/// Runs strictly against PostgreSQL TEST_DB (*_test).
/// </summary>
public class CommissionAndCodSyncPgTests
{
    private sealed class SpyDeliveryProvider : IDeliveryProvider
    {
        private readonly FakeDeliveryProvider _inner = new();
        public List<CreateCarrierShipmentRequest> CapturedRequests { get; } = new();

        public Task<IReadOnlyList<DeliveryCityDto>> GetCitiesAsync(string? query = null) => _inner.GetCitiesAsync(query);
        public Task<IReadOnlyList<PickupPointDto>> GetPickupPointsAsync(string? city = null) => _inner.GetPickupPointsAsync(city);
        public Task<IReadOnlyList<PudoPointDto>> GetPudoPointsAsync(string? city = null, double? lat = null, double? lng = null) => _inner.GetPudoPointsAsync(city, lat, lng);
        public Task<PickupPointDto?> GetPickupPointByIdAsync(string pickupPointId) => _inner.GetPickupPointByIdAsync(pickupPointId);
        public Task<bool> IsValidCityAsync(string city) => _inner.IsValidCityAsync(city);
        public Task<DeliveryTariffQuoteDto> CalculateTariffAsync(DeliveryTariffRequest request) => _inner.CalculateTariffAsync(request);
        public Task<ShipmentStatus> GetShipmentStatusAsync(string trackingNumber) => _inner.GetShipmentStatusAsync(trackingNumber);
        public Task<CarrierTrackingDetailsDto> GetTrackingDetailsAsync(string trackingNumber) => _inner.GetTrackingDetailsAsync(trackingNumber);
        public Task<CarrierAwbResult> GetAwbPdfAsync(string trackingNumber) => _inner.GetAwbPdfAsync(trackingNumber);
        public Task<bool> CancelShipmentAsync(string trackingNumber) => _inner.CancelShipmentAsync(trackingNumber);
        public Task<CarrierConnectionStatusDto> TestConnectionAsync() => _inner.TestConnectionAsync();
        public Task<CarrierPickupResultDto> RequestPickupAsync(CarrierPickupRequestDto request) => _inner.RequestPickupAsync(request);
        public Task<CarrierReturnShipmentResult> CreateReturnShipmentAsync(CreateReturnShipmentRequest request) => _inner.CreateReturnShipmentAsync(request);

        public Task<CarrierShipmentCreationResult> CreateShipmentAsync(CreateCarrierShipmentRequest request)
        {
            CapturedRequests.Add(request);
            return _inner.CreateShipmentAsync(request);
        }
    }

    private sealed class NoopPasswordHasher : IPasswordHasher
    {
        public string Hash(string password) => password;
        public bool Verify(string password, string hash) => password == hash;
        public bool NeedsRehash(string hash) => false;
    }

    private sealed class NoopNotificationService : INotificationService
    {
        public Task RegisterDeviceTokenAsync(int userId, RegisterDeviceTokenRequest request) => Task.CompletedTask;
        public Task<bool> UnregisterDeviceTokenAsync(int userId, string deviceToken) => Task.FromResult(true);
        public Task<int> PurgeOldReadNotificationsAsync(int retentionDays = 90) => Task.FromResult(0);
        public Task NotifyOrderPlacedAsync(int orderId) => Task.CompletedTask;
        public Task NotifyShipmentStatusChangedAsync(int shipmentId, ShipmentStatus status) => Task.CompletedTask;
        public Task NotifyReturnResolvedAsync(int returnId, ReturnStatus status) => Task.CompletedTask;
        public Task NotifyPayoutProcessedAsync(int payoutId, PayoutStatus status) => Task.CompletedTask;
        public Task<NotificationsListResponse> GetUserNotificationsAsync(int userId, int page = 1, int pageSize = 30)
            => Task.FromResult(new NotificationsListResponse { Items = new List<UserNotificationResponse>(), Page = 1, PageSize = 30, TotalCount = 0 });
        public Task<bool> MarkAsReadAsync(int userId, int notificationId) => Task.FromResult(true);
        public Task<int> MarkAllAsReadAsync(int userId) => Task.FromResult(0);
        public Task<int> GetUnreadCountAsync(int userId) => Task.FromResult(0);
        public Task CreateNotificationAsync(int userId, string titleAr, string titleEn, string bodyAr, string bodyEn, string type, string? referenceId = null) => Task.CompletedTask;
    }

    private static IConfiguration BuildConfig(decimal commissionRate = 0.10m, bool couponsEnabled = false, bool requireCodEscrow = false) =>
        new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Features:EnableWallet"] = "true",
            ["Features:EnableVendorPayouts"] = "true",
            ["Features:EnableCoupons"] = couponsEnabled ? "true" : "false",
            ["Features:EnableOnlinePayments"] = "false",
            ["Auth:RequireVerification"] = "false",
            ["Orders:MaxCodRefusals"] = "3",
            ["Orders:FreeShippingThreshold"] = "1000",
            ["Marketplace:CommissionRate"] = commissionRate.ToString(System.Globalization.CultureInfo.InvariantCulture),
            ["Marketplace:RequireCodEscrowHold"] = requireCodEscrow ? "true" : "false"
        }).Build();

    private static async Task<(User buyer, User seller, Product product)> SeedBuyerSellerProductAsync(AppDbContext db, decimal price = 200m)
    {
        var tag = Guid.NewGuid().ToString("N")[..8];
        var buyer = new User
        {
            Email = $"cod_buyer_{tag}@test.eg",
            Phone = $"010{Random.Shared.Next(10000000, 99999999)}",
            Name = $"Buyer {tag}",
            Role = UserRole.Buyer,
            PasswordHash = "hash",
            EmailVerifiedAt = DateTime.UtcNow
        };
        var seller = new User
        {
            Email = $"cod_seller_{tag}@test.eg",
            Phone = $"011{Random.Shared.Next(10000000, 99999999)}",
            Name = $"Seller {tag}",
            Role = UserRole.Seller,
            PasswordHash = "hash",
            EmailVerifiedAt = DateTime.UtcNow
        };
        db.Users.AddRange(buyer, seller);
        await db.SaveChangesAsync();

        var category = await db.Categories.FirstOrDefaultAsync();
        if (category == null)
        {
            category = new Category { Key = $"cat_{tag}", IconName = "tag", NameAr = "تجريبي", NameEn = "TestCat", IsActive = true };
            db.Categories.Add(category);
            await db.SaveChangesAsync();
        }

        var product = new Product
        {
            SellerId = seller.Id,
            CategoryId = category.Id,
            Name = $"Product {tag}",
            Description = "Test",
            Price = price,
            Stock = 10,
            WeightGrams = 500
        };
        db.Products.Add(product);
        await db.SaveChangesAsync();

        return (buyer, seller, product);
    }

    [PgFact]
    public async Task CreateOrder_SendsFinalCodAmountIncludingShippingToCarrier()
    {
        await using var db = PgTestDb.CreateContext();
        db.AssertSafeForDestructiveOperations();
        await db.Database.MigrateAsync();

        var (buyer, _, product) = await SeedBuyerSellerProductAsync(db, price: 200m);
        var spy = new SpyDeliveryProvider();
        var orderService = new OrderService(new UnitOfWork(db), spy, BuildConfig(), new NoopNotificationService());

        var response = await orderService.CreateOrderAsync(buyer.Id, new CreateOrderRequest
        {
            DeliveryMethod = "Courier",
            PaymentMethod = "OnReceipt",
            RecipientName = "Test Buyer",
            RecipientPhone = "01012345678",
            City = "القاهرة",
            Governorate = "القاهرة",
            Area = "مدينة نصر",
            StreetBuilding = "شارع عباس العقاد 10",
            Items = new List<OrderItemRequest>
            {
                new() { ProductId = product.Id, Quantity = 1 }
            }
        });

        Assert.Single(spy.CapturedRequests);
        var shipment = await db.Shipments.FirstAsync(s => s.OrderId == response.Id);
        Assert.True(shipment.DeliveryCost > 0m, "Expected non-zero delivery cost below free shipping threshold.");
        Assert.Equal(200m + shipment.DeliveryCost, shipment.CodAmount);
        Assert.Equal(shipment.CodAmount, spy.CapturedRequests[0].CodAmount);
    }

    [PgFact]
    public async Task CreateOrder_WithCoupon_SendsDiscountedCodAmountToCarrier()
    {
        await using var db = PgTestDb.CreateContext();
        db.AssertSafeForDestructiveOperations();
        await db.Database.MigrateAsync();

        var (buyer, seller, product) = await SeedBuyerSellerProductAsync(db, price: 300m);
        var code = "COD" + Guid.NewGuid().ToString("N")[..6].ToUpperInvariant();
        db.Coupons.Add(new Coupon
        {
            Code = code,
            SellerId = seller.Id,
            DiscountType = DiscountType.FixedAmount,
            DiscountValue = 50m,
            MinOrderSubtotal = 100m,
            MaxUsage = 10,
            PerUserLimit = 2,
            IsActive = true,
            ExpiresAt = DateTime.UtcNow.AddDays(5)
        });
        await db.SaveChangesAsync();

        var spy = new SpyDeliveryProvider();
        var orderService = new OrderService(new UnitOfWork(db), spy, BuildConfig(couponsEnabled: true), new NoopNotificationService());

        var response = await orderService.CreateOrderAsync(buyer.Id, new CreateOrderRequest
        {
            DeliveryMethod = "Courier",
            PaymentMethod = "OnReceipt",
            RecipientName = "Test Buyer",
            RecipientPhone = "01012345678",
            City = "القاهرة",
            Governorate = "القاهرة",
            Area = "المعادي",
            StreetBuilding = "شارع 9",
            CouponCode = code,
            Items = new List<OrderItemRequest>
            {
                new() { ProductId = product.Id, Quantity = 1 }
            }
        });

        Assert.Single(spy.CapturedRequests);
        var shipment = await db.Shipments.FirstAsync(s => s.OrderId == response.Id);
        Assert.Equal(300m + shipment.DeliveryCost - 50m, shipment.CodAmount);
        Assert.Equal(shipment.CodAmount, spy.CapturedRequests[0].CodAmount);
    }

    [PgFact]
    public async Task ProcessShipmentDelivered_SnapshotsCommission_AndReturnUsesHistoricalRate()
    {
        await using var db = PgTestDb.CreateContext();
        db.AssertSafeForDestructiveOperations();
        await db.Database.MigrateAsync();

        var (buyer, seller, product) = await SeedBuyerSellerProductAsync(db, price: 200m);
        var notifications = new NoopNotificationService();
        var uow = new UnitOfWork(db);

        // 1. Create order & deliver shipment at 10% commission (direct settlement for test)
        var orderService = new OrderService(uow, new FakeDeliveryProvider(), BuildConfig(commissionRate: 0.10m, requireCodEscrow: false), notifications);
        var orderResp = await orderService.CreateOrderAsync(buyer.Id, new CreateOrderRequest
        {
            DeliveryMethod = "Courier",
            PaymentMethod = "OnReceipt",
            RecipientName = "Test Buyer",
            RecipientPhone = "01012345678",
            City = "القاهرة",
            Governorate = "القاهرة",
            Area = "الدقي",
            StreetBuilding = "شارع التحرير",
            Items = new List<OrderItemRequest>
            {
                new() { ProductId = product.Id, Quantity = 1 }
            }
        });

        var shipment = await db.Shipments.Include(s => s.Items).FirstAsync(s => s.OrderId == orderResp.Id);
        shipment.Status = ShipmentStatus.Delivered;
        shipment.DeliveredAt = DateTime.UtcNow;
        await db.SaveChangesAsync();

        var walletService10 = new WalletService(uow, BuildConfig(commissionRate: 0.10m, requireCodEscrow: false), notifications, new NoopPasswordHasher(), new TotpService());
        await walletService10.ProcessShipmentDeliveredAsync(shipment.Id);

        db.ChangeTracker.Clear();
        var updatedShipment = await db.Shipments.FirstAsync(s => s.Id == shipment.Id);
        Assert.Equal(0.10m, updatedShipment.CommissionRate);
        Assert.Equal(20.00m, updatedShipment.CommissionAmount);

        var walletBeforeReturn = await db.VendorWallets.FirstAsync(w => w.SellerId == seller.Id);
        Assert.Equal(180.00m, walletBeforeReturn.Balance);

        // 2. Later, global commission changes to 25%. Return MUST still use historical 10% (deduct 180, NOT 150).
        var returnService25 = new ReturnService(new UnitOfWork(db), notifications, BuildConfig(commissionRate: 0.25m));
        var orderItem = await db.OrderItems.FirstAsync(i => i.ShipmentId == shipment.Id);
        var createdReturn = await returnService25.CreateReturnAsync(buyer.Id, new CreateReturnRequest
        {
            OrderItemId = orderItem.Id,
            Reason = "Test return after rate change",
            Category = "Standard14Day"
        });

        await returnService25.ResolveReturnAsync(seller.Id, createdReturn.Id, new ResolveReturnRequest
        {
            Status = "Completed",
            ConfirmItemReceived = true
        });

        db.ChangeTracker.Clear();
        var walletAfterReturn = await db.VendorWallets.FirstAsync(w => w.SellerId == seller.Id);
        Assert.Equal(0.00m, walletAfterReturn.Balance);
    }

    [PgFact]
    public async Task GetPlatformStats_ReturnsRealCommissionAndUnsettledCodTotals()
    {
        await using var db = PgTestDb.CreateContext();
        db.AssertSafeForDestructiveOperations();
        await db.Database.MigrateAsync();

        var cfg = BuildConfig(commissionRate: 0.12m, requireCodEscrow: true);
        var adminService = new AdminService(new UnitOfWork(db), cfg);
        var before = await adminService.GetPlatformStatsAsync();

        var (buyer, _, product) = await SeedBuyerSellerProductAsync(db, price: 250m);
        var notifications = new NoopNotificationService();
        var orderService = new OrderService(new UnitOfWork(db), new FakeDeliveryProvider(), cfg, notifications);
        var orderResp = await orderService.CreateOrderAsync(buyer.Id, new CreateOrderRequest
        {
            DeliveryMethod = "Courier",
            PaymentMethod = "OnReceipt",
            RecipientName = "Finance Buyer",
            RecipientPhone = "01012345678",
            City = "القاهرة",
            Governorate = "القاهرة",
            Area = "المهندسين",
            StreetBuilding = "شارع جامعة الدول",
            Items = new List<OrderItemRequest>
            {
                new() { ProductId = product.Id, Quantity = 1 }
            }
        });

        var shipment = await db.Shipments.FirstAsync(s => s.OrderId == orderResp.Id);
        shipment.Status = ShipmentStatus.Delivered;
        shipment.DeliveredAt = DateTime.UtcNow;
        await db.SaveChangesAsync();

        var walletService = new WalletService(new UnitOfWork(db), cfg, notifications, new NoopPasswordHasher(), new TotpService());
        await walletService.ProcessShipmentDeliveredAsync(shipment.Id);

        var after = await adminService.GetPlatformStatsAsync();
        Assert.Equal(0.12m, after.CommissionRate);
        Assert.Equal(before.TotalPlatformCommission + 30.00m, after.TotalPlatformCommission);
        Assert.Equal(before.MonthlyPlatformCommission + 30.00m, after.MonthlyPlatformCommission);
        Assert.Equal(before.UnsettledCodCount + 1, after.UnsettledCodCount);
        Assert.Equal(before.UnsettledCodTotal + shipment.CodAmount, after.UnsettledCodTotal);
        Assert.Equal(before.TotalSellerPendingBalance + 220.00m, after.TotalSellerPendingBalance);
    }
}
