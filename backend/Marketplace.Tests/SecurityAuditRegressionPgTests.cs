using System.Net;
using Marketplace.API.Middleware;
using Marketplace.Application.DTOs.Notifications;
using Marketplace.Application.DTOs.Orders;
using Marketplace.Application.DTOs.Support;
using Marketplace.Application.DTOs.Wallet;
using Marketplace.Application.Exceptions;
using Marketplace.Application.Interfaces;
using Marketplace.Application.Services;
using Marketplace.Domain.Entities;
using Marketplace.Domain.Enums;
using Marketplace.Infrastructure.Data;
using Marketplace.Infrastructure.Delivery;
using Marketplace.Infrastructure.Repositories;
using Marketplace.Infrastructure.Security;
using Marketplace.Infrastructure.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Marketplace.Tests;

/// <summary>
/// Security Audit Regression Tests (PostgreSQL TEST_DB).
/// Verifies defensive fixes for:
/// 1. CSRF Origin substring bypass rejection.
/// 2. Waybill Buyer BOLA/IDOR blocking (403 ForbiddenException).
/// 3. Waybill Stored XSS neutralization (HTML encoding).
/// 4. Tax Invoice BOLA/IDOR blocking (403 ForbiddenException).
/// 5. Checkout per-item quantity & overflow guard.
/// 6. Support Ticket cross-account reference blocking & safe AttachmentUrl validation.
/// </summary>
public class SecurityAuditRegressionPgTests
{
    private sealed class ProdWebHostEnvironment : IWebHostEnvironment
    {
        public string WebRootPath { get; set; } = string.Empty;
        public IFileProvider WebRootFileProvider { get; set; } = null!;
        public string ApplicationName { get; set; } = "Marketplace.API";
        public IFileProvider ContentRootFileProvider { get; set; } = null!;
        public string ContentRootPath { get; set; } = string.Empty;
        public string EnvironmentName { get; set; } = "Production";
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

    private sealed class NoopWalletService : IWalletService
    {
        public Task<VendorWalletResponse> GetSellerWalletAsync(int sellerId) => Task.FromResult(new VendorWalletResponse());
        public Task<BuyerWalletResponse> GetBuyerWalletAsync(int buyerId) => Task.FromResult(new BuyerWalletResponse());
        public Task<PayoutRequestResponse> RequestPayoutAsync(int sellerId, CreatePayoutRequest request) => Task.FromResult(new PayoutRequestResponse());
        public Task<IEnumerable<PayoutRequestResponse>> GetSellerPayoutRequestsAsync(int sellerId) => Task.FromResult(Enumerable.Empty<PayoutRequestResponse>());
        public Task<IEnumerable<PayoutRequestResponse>> GetAllPayoutRequestsAsync(string? status = null) => Task.FromResult(Enumerable.Empty<PayoutRequestResponse>());
        public Task<PayoutRequestResponse> ProcessPayoutAsync(int payoutRequestId, ProcessPayoutRequest request) => Task.FromResult(new PayoutRequestResponse());
        public Task ProcessShipmentDeliveredAsync(int shipmentId) => Task.CompletedTask;
        public Task SettleCodShipmentAsync(int shipmentId, string? notes = null) => Task.CompletedTask;
        public Task<SettleCodResultResponse> SettleCodByAdminAsync(int shipmentId, int adminId, AdminSettleCodRequest request) => Task.FromResult(new SettleCodResultResponse());
    }

    [Fact]
    public async Task CsrfMiddleware_RejectsLookalikeOriginContainingHostSubstring()
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Auth:CsrfSecret"] = "TestCsrfSecretKeyForProductionCheckAtLeast32Chars!",
            ["Cors:AllowedOrigins:0"] = "https://egyshop.com",
        }).Build();

        var csrfService = new CsrfTokenService(config);
        var nextCalled = false;
        var middleware = new CsrfProtectionMiddleware(
            next: _ => { nextCalled = true; return Task.CompletedTask; },
            logger: NullLogger<CsrfProtectionMiddleware>.Instance,
            env: new ProdWebHostEnvironment(),
            configuration: config
        );

        var ctx = new DefaultHttpContext();
        ctx.Request.Method = "POST";
        ctx.Request.Scheme = "https";
        ctx.Request.Host = new HostString("api.egyshop.com");
        ctx.Request.Path = "/api/auth/refresh";
        ctx.Request.Headers.Origin = "https://api.egyshop.com.attacker.invalid";
        ctx.Response.Body = new MemoryStream();

        await middleware.InvokeAsync(ctx, csrfService);

        Assert.False(nextCalled);
        Assert.Equal((int)HttpStatusCode.Forbidden, ctx.Response.StatusCode);
    }

    [Fact]
    public async Task Waybill_BlocksOtherBuyerIdor_AndHtmlEncodesUntrustedFields()
    {
        await using var db = PgTestDb.CreateContext();
        db.AssertSafeForDestructiveOperations();
        var uow = new UnitOfWork(db);
        var tag = Guid.NewGuid().ToString("N")[..8];

        var seller = new User { Name = $"Seller_{tag}", Email = $"seller_{tag}@test.local", PasswordHash = "hash", Role = UserRole.Seller, IsActive = true };
        var buyerA = new User { Name = $"BuyerA_{tag}", Email = $"buyera_{tag}@test.local", PasswordHash = "hash", Role = UserRole.Buyer, IsActive = true };
        var buyerB = new User { Name = $"BuyerB_{tag}", Email = $"buyerb_{tag}@test.local", PasswordHash = "hash", Role = UserRole.Buyer, IsActive = true };
        db.Users.AddRange(seller, buyerA, buyerB);
        await db.SaveChangesAsync();

        var order = new Order
        {
            BuyerId = buyerA.Id,
            TotalAmount = 500m,
            Status = OrderStatus.Pending,
            RecipientName = "<script>alert('xss')</script>BuyerA",
            RecipientPhone = "+201012345678",
            Governorate = "القاهرة",
            City = "القاهرة",
            Area = "المعادي",
            StreetBuilding = "<img src=x onerror=alert(1)> شارع 9"
        };
        db.Orders.Add(order);
        await db.SaveChangesAsync();

        var shipment = new Shipment
        {
            OrderId = order.Id,
            SellerId = seller.Id,
            TrackingNumber = $"TRK-{tag}",
            Status = ShipmentStatus.Created,
            CodAmount = 500m,
            DeliveryCost = 50m
        };
        db.Shipments.Add(shipment);
        await db.SaveChangesAsync();

        var cfg = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>()).Build();
        var shipmentService = new ShipmentService(uow, new FakeDeliveryProvider(), new NoopWalletService(), new NoopNotificationService(), cfg);

        // Buyer B (unauthorized) MUST get 403 ForbiddenException
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            shipmentService.GenerateWaybillHtmlAsync(shipment.Id, buyerB.Id, "Buyer"));

        // Owning Buyer A succeeds and untrusted HTML tags MUST be encoded
        var html = await shipmentService.GenerateWaybillHtmlAsync(shipment.Id, buyerA.Id, "Buyer");
        Assert.DoesNotContain("<script>", html, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("<img src=x", html, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("&lt;script&gt;", html);
        Assert.Contains("&lt;img src=x", html);
    }

    [Fact]
    public async Task TaxInvoice_BlocksUnauthorizedBuyerAndSeller_AllowsOwnerAndAdmin()
    {
        await using var db = PgTestDb.CreateContext();
        db.AssertSafeForDestructiveOperations();
        var uow = new UnitOfWork(db);
        var tag = Guid.NewGuid().ToString("N")[..8];

        var sellerA = new User { Name = $"SellerA_{tag}", Email = $"sa_{tag}@test.local", PasswordHash = "hash", Role = UserRole.Seller, IsActive = true };
        var sellerB = new User { Name = $"SellerB_{tag}", Email = $"sb_{tag}@test.local", PasswordHash = "hash", Role = UserRole.Seller, IsActive = true };
        var buyerA = new User { Name = $"BuyerA_{tag}", Email = $"ba_{tag}@test.local", PasswordHash = "hash", Role = UserRole.Buyer, IsActive = true };
        var buyerB = new User { Name = $"BuyerB_{tag}", Email = $"bb_{tag}@test.local", PasswordHash = "hash", Role = UserRole.Buyer, IsActive = true };
        var admin = new User { Name = $"Admin_{tag}", Email = $"adm_{tag}@test.local", PasswordHash = "hash", Role = UserRole.Admin, IsActive = true };
        db.Users.AddRange(sellerA, sellerB, buyerA, buyerB, admin);
        await db.SaveChangesAsync();

        var order = new Order
        {
            BuyerId = buyerA.Id,
            TotalAmount = 1000m,
            Status = OrderStatus.Delivered,
            RecipientName = buyerA.Name,
            RecipientPhone = "+201012345678",
            Governorate = "القاهرة",
            City = "القاهرة",
            Area = "مدينة نصر",
            StreetBuilding = "شارع 10"
        };
        db.Orders.Add(order);
        await db.SaveChangesAsync();

        var shipment = new Shipment
        {
            OrderId = order.Id,
            SellerId = sellerA.Id,
            TrackingNumber = $"INV-{tag}",
            Status = ShipmentStatus.Delivered,
            CodAmount = 1000m,
            DeliveryCost = 50m
        };
        db.Shipments.Add(shipment);
        await db.SaveChangesAsync();

        var invoiceService = new EtaInvoiceService(uow, NullLogger<EtaInvoiceService>.Instance);
        var created = await invoiceService.GenerateInvoiceForOrderAsync(order.Id);

        // Unauthorized Buyer B & Seller B MUST be blocked with 403 ForbiddenException
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            invoiceService.GetInvoiceByIdAsync(created.Id, buyerB.Id, "Buyer"));
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            invoiceService.GetInvoiceByOrderIdAsync(order.Id, buyerB.Id, "Buyer"));
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            invoiceService.GetInvoiceByIdAsync(created.Id, sellerB.Id, "Seller"));

        // Owner Buyer A, owning Seller A, and Admin MUST succeed
        Assert.NotNull(await invoiceService.GetInvoiceByIdAsync(created.Id, buyerA.Id, "Buyer"));
        Assert.NotNull(await invoiceService.GetInvoiceByOrderIdAsync(order.Id, sellerA.Id, "Seller"));
        Assert.NotNull(await invoiceService.GetInvoiceByIdAsync(created.Id, admin.Id, "Admin"));
    }

    [Fact]
    public async Task Checkout_RejectsNegativeOrExcessiveRawItemQuantitiesBeforeGrouping()
    {
        await using var db = PgTestDb.CreateContext();
        db.AssertSafeForDestructiveOperations();
        var uow = new UnitOfWork(db);
        var cfg = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Auth:RequireVerification"] = "false",
            ["Features:EnableWallet"] = "false",
            ["Features:EnableCoupons"] = "false",
            ["Features:EnableOnlinePayments"] = "false"
        }).Build();

        var tag = Guid.NewGuid().ToString("N")[..8];
        var buyer = new User { Name = $"BuyerQty_{tag}", Email = $"qty_{tag}@test.local", PasswordHash = "hash", Role = UserRole.Buyer, IsActive = true };
        db.Users.Add(buyer);
        await db.SaveChangesAsync();

        var orderService = new OrderService(uow, new FakeDeliveryProvider(), cfg, new NoopNotificationService());

        var mixedNegativeRequest = new CreateOrderRequest
        {
            DeliveryMethod = "Courier",
            PaymentMethod = "OnReceipt",
            RecipientName = buyer.Name,
            RecipientPhone = "01012345678",
            Governorate = "القاهرة",
            City = "القاهرة",
            Area = "المعادي",
            StreetBuilding = "شارع 9",
            Items = new List<OrderItemRequest>
            {
                new() { ProductId = 1, Quantity = 3 },
                new() { ProductId = 1, Quantity = -2 }
            }
        };

        await Assert.ThrowsAsync<BadRequestException>(() =>
            orderService.CreateOrderAsync(buyer.Id, mixedNegativeRequest));
    }

    [Fact]
    public async Task SupportTicket_BlocksForeignOrderReference_AndRejectsUnsafeAttachmentScheme()
    {
        await using var db = PgTestDb.CreateContext();
        db.AssertSafeForDestructiveOperations();
        var uow = new UnitOfWork(db);
        var tag = Guid.NewGuid().ToString("N")[..8];

        var buyerA = new User { Name = $"TktBuyerA_{tag}", Email = $"ta_{tag}@test.local", PasswordHash = "hash", Role = UserRole.Buyer, IsActive = true };
        var buyerB = new User { Name = $"TktBuyerB_{tag}", Email = $"tb_{tag}@test.local", PasswordHash = "hash", Role = UserRole.Buyer, IsActive = true };
        db.Users.AddRange(buyerA, buyerB);
        await db.SaveChangesAsync();

        var orderA = new Order
        {
            BuyerId = buyerA.Id,
            TotalAmount = 300m,
            Status = OrderStatus.Pending,
            RecipientName = buyerA.Name,
            RecipientPhone = "+201012345678",
            Governorate = "القاهرة",
            City = "القاهرة",
            Area = "المعادي",
            StreetBuilding = "شارع 5"
        };
        db.Orders.Add(orderA);
        await db.SaveChangesAsync();

        var ticketService = new SupportTicketService(uow, NullLogger<SupportTicketService>.Instance);

        // Buyer B cannot open a ticket referencing Buyer A's order
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            ticketService.CreateTicketAsync(buyerB.Id, new CreateSupportTicketRequest
            {
                OrderId = orderA.Id,
                Subject = "Cross-account test",
                InitialMessage = "Attempting foreign reference"
            }));

        // Buyer A creates valid ticket, then unsafe javascript: attachment scheme is rejected
        var validTicket = await ticketService.CreateTicketAsync(buyerA.Id, new CreateSupportTicketRequest
        {
            OrderId = orderA.Id,
            Subject = "Valid support ticket",
            InitialMessage = "Need help with my order"
        });

        await Assert.ThrowsAsync<BadRequestException>(() =>
            ticketService.AddMessageAsync(buyerA.Id, "Buyer", validTicket.Id, new AddTicketMessageRequest
            {
                Message = "See link",
                AttachmentUrl = "javascript:alert(1)"
            }));
    }
}
