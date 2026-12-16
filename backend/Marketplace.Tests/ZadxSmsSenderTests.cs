using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Marketplace.Application.Common;
using Marketplace.Infrastructure.Notifications;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;

namespace Marketplace.Tests;

public class ZadxSmsSenderTests
{
    private sealed class CapturingHttpMessageHandler : HttpMessageHandler
    {
        private readonly Func<HttpRequestMessage, HttpResponseMessage> _responder;

        public CapturingHttpMessageHandler(Func<HttpRequestMessage, HttpResponseMessage> responder)
        {
            _responder = responder;
        }

        public List<CapturedRequest> Requests { get; } = new();

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            var body = request.Content == null
                ? string.Empty
                : await request.Content.ReadAsStringAsync(cancellationToken);

            var headers = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            foreach (var h in request.Headers)
            {
                headers[h.Key] = string.Join(",", h.Value);
            }

            Requests.Add(new CapturedRequest(request.Method, request.RequestUri!, headers, body));
            return _responder(request);
        }
    }

    private sealed record CapturedRequest(
        HttpMethod Method,
        Uri Uri,
        Dictionary<string, string> Headers,
        string Body);

    [Fact]
    public async Task SendVerificationSmsAsync_PostsToOtpSendWithRequiredHeadersAndPayload()
    {
        var handler = new CapturingHttpMessageHandler(_ => new HttpResponseMessage(HttpStatusCode.Accepted)
        {
            Content = new StringContent("{\"id\":60,\"status\":\"queued\"}", Encoding.UTF8, "application/json")
        });

        var settings = Options.Create(new SmsSettings
        {
            Provider = "Zadx",
            Enabled = true,
            BaseUrl = "https://smsapi.zadx.net/api/v1",
            ApiKey = "pk_test_placeholder",
            ApiSecret = "sk_test_placeholder",
            SenderId = "ZADX",
            Locale = "ar"
        });

        var sender = new ZadxSmsSender(new HttpClient(handler), settings, NullLogger<ZadxSmsSender>.Instance);

        await sender.SendVerificationSmsAsync("+201000000691", "482917", TimeSpan.FromMinutes(5));

        Assert.Single(handler.Requests);
        var req = handler.Requests[0];
        Assert.Equal(HttpMethod.Post, req.Method);
        Assert.Equal("https://smsapi.zadx.net/api/v1/otp/send", req.Uri.ToString());
        Assert.Equal("pk_test_placeholder", req.Headers["X-Api-Key"]);
        Assert.Equal("sk_test_placeholder", req.Headers["X-Api-Secret"]);
        Assert.True(Guid.TryParse(req.Headers["Idempotency-Key"], out _));
        Assert.False(req.Headers.ContainsKey("X-Signature"));

        using var doc = JsonDocument.Parse(req.Body);
        Assert.Equal("+201000000691", doc.RootElement.GetProperty("to").GetString());
        Assert.Equal("482917", doc.RootElement.GetProperty("otp").GetString());
        Assert.Equal("ZADX", doc.RootElement.GetProperty("sender_id").GetString());
        Assert.Equal("ar", doc.RootElement.GetProperty("locale").GetString());
        Assert.False(doc.RootElement.TryGetProperty("template_id", out _));
    }

    [Fact]
    public async Task SendPasswordResetSmsAsync_IncludesTemplateIdWhenConfigured()
    {
        var handler = new CapturingHttpMessageHandler(_ => new HttpResponseMessage(HttpStatusCode.Accepted)
        {
            Content = new StringContent("{\"id\":61,\"status\":\"queued\"}", Encoding.UTF8, "application/json")
        });

        var settings = Options.Create(new SmsSettings
        {
            Provider = "Zadx",
            Enabled = true,
            ApiKey = "pk_test_placeholder",
            ApiSecret = "sk_test_placeholder",
            SenderId = "ZADX",
            TemplateId = 12
        });

        var sender = new ZadxSmsSender(new HttpClient(handler), settings, NullLogger<ZadxSmsSender>.Instance);

        await sender.SendPasswordResetSmsAsync("01000000691", "123456", TimeSpan.FromMinutes(10));

        Assert.Single(handler.Requests);
        var req = handler.Requests[0];
        Assert.Equal("https://smsapi.zadx.net/api/v1/otp/send", req.Uri.ToString());

        using var doc = JsonDocument.Parse(req.Body);
        Assert.Equal(12, doc.RootElement.GetProperty("template_id").GetInt32());
        Assert.Equal("123456", doc.RootElement.GetProperty("otp").GetString());
    }

    [Fact]
    public async Task SendSmsAsync_PostsToSmsSendEndpoint()
    {
        var handler = new CapturingHttpMessageHandler(_ => new HttpResponseMessage(HttpStatusCode.Accepted)
        {
            Content = new StringContent("{\"id\":62,\"status\":\"queued\"}", Encoding.UTF8, "application/json")
        });

        var settings = Options.Create(new SmsSettings
        {
            Provider = "Zadx",
            Enabled = true,
            ApiKey = "pk_test_placeholder",
            ApiSecret = "sk_test_placeholder",
            SenderId = "ZADX"
        });

        var sender = new ZadxSmsSender(new HttpClient(handler), settings, NullLogger<ZadxSmsSender>.Instance);

        await sender.SendSmsAsync("+201100000691", "Order confirmed");

        Assert.Single(handler.Requests);
        var req = handler.Requests[0];
        Assert.Equal("https://smsapi.zadx.net/api/v1/sms/send", req.Uri.ToString());

        using var doc = JsonDocument.Parse(req.Body);
        Assert.Equal("+201100000691", doc.RootElement.GetProperty("to").GetString());
        Assert.Equal("Order confirmed", doc.RootElement.GetProperty("message").GetString());
        Assert.Equal("ZADX", doc.RootElement.GetProperty("sender_id").GetString());
    }

    [Fact]
    public async Task SendVerificationSmsAsync_WithSignedRequests_ComputesValidHmacSignature()
    {
        var handler = new CapturingHttpMessageHandler(_ => new HttpResponseMessage(HttpStatusCode.Accepted)
        {
            Content = new StringContent("{\"id\":63,\"status\":\"queued\"}", Encoding.UTF8, "application/json")
        });

        const string secret = "sk_test_signing_secret";
        var settings = Options.Create(new SmsSettings
        {
            Provider = "Zadx",
            Enabled = true,
            ApiKey = "pk_test_placeholder",
            ApiSecret = secret,
            SenderId = "ZADX",
            UseSignedRequests = true
        });

        var sender = new ZadxSmsSender(new HttpClient(handler), settings, NullLogger<ZadxSmsSender>.Instance);

        await sender.SendVerificationSmsAsync("+201000000691", "654321", TimeSpan.FromMinutes(5));

        Assert.Single(handler.Requests);
        var req = handler.Requests[0];
        Assert.True(req.Headers.TryGetValue("X-Timestamp", out var timestamp));
        Assert.True(req.Headers.TryGetValue("X-Signature", out var signature));
        Assert.StartsWith("sha256=", signature);

        var bodyDigest = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(req.Body))).ToLowerInvariant();
        var canonical = $"POST\n/api/v1/otp/send\n{timestamp}\n{bodyDigest}";
        var expectedSig = "sha256=" + Convert.ToBase64String(
            HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), Encoding.UTF8.GetBytes(canonical)));

        Assert.Equal(expectedSig, signature);
    }

    [Fact]
    public async Task SendVerificationSmsAsync_WhenDisabledOrMissingCredentials_DoesNotCallHttp()
    {
        var handler = new CapturingHttpMessageHandler(_ => new HttpResponseMessage(HttpStatusCode.Accepted));

        var disabledSender = new ZadxSmsSender(
            new HttpClient(handler),
            Options.Create(new SmsSettings { Provider = "Zadx", Enabled = false, ApiKey = "pk", ApiSecret = "sk" }),
            NullLogger<ZadxSmsSender>.Instance);

        var missingCredsSender = new ZadxSmsSender(
            new HttpClient(handler),
            Options.Create(new SmsSettings { Provider = "Zadx", Enabled = true, ApiKey = "", ApiSecret = "" }),
            NullLogger<ZadxSmsSender>.Instance);

        await disabledSender.SendVerificationSmsAsync("+201000000691", "111111", TimeSpan.FromMinutes(5));
        await missingCredsSender.SendVerificationSmsAsync("+201000000691", "222222", TimeSpan.FromMinutes(5));

        Assert.Empty(handler.Requests);
    }

    [Fact]
    public async Task SendVerificationSmsAsync_WhenGatewayReturns429_DoesNotThrow()
    {
        var handler = new CapturingHttpMessageHandler(_ => new HttpResponseMessage((HttpStatusCode)429)
        {
            Content = new StringContent("{\"error\":{\"code\":\"rate_limited_phone_minute\",\"message\":\"Limit reached\"}}", Encoding.UTF8, "application/json")
        });

        var settings = Options.Create(new SmsSettings
        {
            Provider = "Zadx",
            Enabled = true,
            ApiKey = "pk_test_placeholder",
            ApiSecret = "sk_test_placeholder"
        });

        var sender = new ZadxSmsSender(new HttpClient(handler), settings, NullLogger<ZadxSmsSender>.Instance);

        var ex = await Record.ExceptionAsync(() =>
            sender.SendVerificationSmsAsync("+201000000691", "999999", TimeSpan.FromMinutes(5)));

        Assert.Null(ex);
        Assert.Single(handler.Requests);
    }
}
