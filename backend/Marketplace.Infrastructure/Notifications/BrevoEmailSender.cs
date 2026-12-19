using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Marketplace.Application.Interfaces;
using Marketplace.Application.Templates;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace Marketplace.Infrastructure.Notifications;

/// <summary>
/// Email sender for the Brevo Transactional Email HTTP API (https://api.brevo.com/v3/smtp/email).
/// Credentials (Email:ApiKey) must be supplied via user-secrets or environment variables and are never logged.
/// </summary>
public class BrevoEmailSender : IEmailSender
{
    private const string BrevoEndpoint = "https://api.brevo.com/v3/smtp/email";

    private static readonly JsonSerializerOptions SerializerOptions = new()
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
    };

    private readonly HttpClient _httpClient;
    private readonly IConfiguration _configuration;
    private readonly ILogger<BrevoEmailSender> _logger;

    public BrevoEmailSender(
        HttpClient httpClient,
        IConfiguration configuration,
        ILogger<BrevoEmailSender> logger)
    {
        _httpClient = httpClient;
        _configuration = configuration;
        _logger = logger;
    }

    public async Task SendVerificationEmailAsync(string toEmail, string code, TimeSpan expiry, CancellationToken cancellationToken = default)
    {
        var (subject, plainText, html) = EmailTemplates.VerificationCode(code, (int)expiry.TotalMinutes);
        await SendEmailAsync(toEmail, subject, plainText, html, cancellationToken);
    }

    public async Task SendPasswordResetEmailAsync(string toEmail, string code, TimeSpan expiry, CancellationToken cancellationToken = default)
    {
        var (subject, plainText, html) = EmailTemplates.PasswordResetCode(code, (int)expiry.TotalMinutes);
        await SendEmailAsync(toEmail, subject, plainText, html, cancellationToken);
    }

    public async Task SendEmailAsync(
        string toEmail,
        string subject,
        string plainTextBody,
        string htmlBody,
        CancellationToken cancellationToken = default)
    {
        var apiKey = _configuration["Email:ApiKey"] ?? _configuration["Email__ApiKey"];
        var fromEmail = _configuration["Email:From"] ?? _configuration["Email__From"] ?? "fayzm1102004@gmail.com";
        var fromName = _configuration["Email:FromName"] ?? _configuration["Email__FromName"] ?? "EgyShop";

        if (string.IsNullOrWhiteSpace(apiKey))
        {
            _logger.LogError("Brevo API key is not configured (Email__ApiKey / Email:ApiKey).");
            throw new InvalidOperationException("Email service is not configured.");
        }

        var payload = new BrevoSendEmailRequest(
            Sender: new BrevoContact(fromEmail.Trim(), string.IsNullOrWhiteSpace(fromName) ? null : fromName.Trim()),
            To: new[] { new BrevoContact(toEmail.Trim(), null) },
            Subject: subject,
            HtmlContent: htmlBody,
            TextContent: plainTextBody);

        var jsonBody = JsonSerializer.Serialize(payload, SerializerOptions);

        using var request = new HttpRequestMessage(HttpMethod.Post, BrevoEndpoint);
        request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        request.Headers.TryAddWithoutValidation("api-key", apiKey.Trim());
        request.Content = new StringContent(jsonBody, Encoding.UTF8, "application/json");

        using var response = await _httpClient.SendAsync(request, cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            _logger.LogError("Brevo email delivery failed with HTTP status {StatusCode}.", (int)response.StatusCode);
            throw new InvalidOperationException("Failed to send email via Brevo.");
        }

        // Never log the email address or verification code
        _logger.LogInformation("Email sent successfully via Brevo.");
    }

    private sealed record BrevoContact(
        [property: JsonPropertyName("email")] string Email,
        [property: JsonPropertyName("name")] string? Name);

    private sealed record BrevoSendEmailRequest(
        [property: JsonPropertyName("sender")] BrevoContact Sender,
        [property: JsonPropertyName("to")] BrevoContact[] To,
        [property: JsonPropertyName("subject")] string Subject,
        [property: JsonPropertyName("htmlContent")] string HtmlContent,
        [property: JsonPropertyName("textContent")] string TextContent);
}
