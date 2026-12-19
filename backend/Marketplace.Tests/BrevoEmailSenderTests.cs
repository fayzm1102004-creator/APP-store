using System.Net;
using System.Text;
using System.Text.Json;
using Marketplace.Infrastructure.Notifications;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;

namespace Marketplace.Tests;

public class BrevoEmailSenderTests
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
    public async Task SendVerificationEmailAsync_PostsToBrevoWithApiKeyAndPayload()
    {
        var handler = new CapturingHttpMessageHandler(_ => new HttpResponseMessage(HttpStatusCode.Created)
        {
            Content = new StringContent("{\"messageId\":\"<msg-1@brevo>\"}", Encoding.UTF8, "application/json")
        });

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Email:ApiKey"] = "xkeysib-test-placeholder",
                ["Email:From"] = "fayzm1102004@gmail.com",
                ["Email:FromName"] = "EgyShop"
            })
            .Build();

        var sender = new BrevoEmailSender(new HttpClient(handler), config, NullLogger<BrevoEmailSender>.Instance);

        await sender.SendVerificationEmailAsync("customer@example.com", "482917", TimeSpan.FromMinutes(10));

        Assert.Single(handler.Requests);
        var req = handler.Requests[0];
        Assert.Equal(HttpMethod.Post, req.Method);
        Assert.Equal("https://api.brevo.com/v3/smtp/email", req.Uri.ToString());
        Assert.Equal("xkeysib-test-placeholder", req.Headers["api-key"]);

        using var doc = JsonDocument.Parse(req.Body);
        var senderObj = doc.RootElement.GetProperty("sender");
        Assert.Equal("fayzm1102004@gmail.com", senderObj.GetProperty("email").GetString());
        Assert.Equal("EgyShop", senderObj.GetProperty("name").GetString());

        var toArr = doc.RootElement.GetProperty("to");
        Assert.Equal(1, toArr.GetArrayLength());
        Assert.Equal("customer@example.com", toArr[0].GetProperty("email").GetString());

        Assert.Contains("482917", doc.RootElement.GetProperty("textContent").GetString());
        Assert.Contains("482917", doc.RootElement.GetProperty("htmlContent").GetString());
    }

    [Fact]
    public async Task SendEmailAsync_WhenApiKeyMissing_ThrowsInvalidOperationException()
    {
        var handler = new CapturingHttpMessageHandler(_ => new HttpResponseMessage(HttpStatusCode.Created));
        var config = new ConfigurationBuilder().Build();
        var sender = new BrevoEmailSender(new HttpClient(handler), config, NullLogger<BrevoEmailSender>.Instance);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            sender.SendEmailAsync("customer@example.com", "Test", "Plain", "<p>Html</p>"));

        Assert.Empty(handler.Requests);
    }

    [Fact]
    public async Task SendEmailAsync_WhenBrevoReturnsError_ThrowsInvalidOperationException()
    {
        var handler = new CapturingHttpMessageHandler(_ => new HttpResponseMessage(HttpStatusCode.Unauthorized)
        {
            Content = new StringContent("{\"message\":\"Key not found\"}", Encoding.UTF8, "application/json")
        });

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Email:ApiKey"] = "xkeysib-invalid"
            })
            .Build();

        var sender = new BrevoEmailSender(new HttpClient(handler), config, NullLogger<BrevoEmailSender>.Instance);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            sender.SendEmailAsync("customer@example.com", "Test", "Plain", "<p>Html</p>"));

        Assert.Single(handler.Requests);
    }
}
