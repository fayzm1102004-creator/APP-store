using System.Net;
using System.Net.Mail;
using System.Net.Mime;
using System.Text;
using Marketplace.Application.Interfaces;
using Marketplace.Application.Templates;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace Marketplace.Infrastructure.Notifications;

/// <summary>
/// Built-in SMTP email sender (compatible with Gmail App Password, Brevo, Outlook, MonsterASP SMTP relay).
/// Uses zero third-party dependencies and masks sensitive details in logs.
/// </summary>
public sealed class SmtpEmailSender : IEmailSender
{
    private readonly IConfiguration _configuration;
    private readonly ILogger<SmtpEmailSender> _logger;

    public SmtpEmailSender(IConfiguration configuration, ILogger<SmtpEmailSender> logger)
    {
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
        var host = _configuration["Email:Host"] ?? _configuration["Email__Host"] ?? "smtp.gmail.com";
        var portStr = _configuration["Email:Port"] ?? _configuration["Email__Port"];
        var port = int.TryParse(portStr, out var parsedPort) && parsedPort > 0 ? parsedPort : 587;
        var user = _configuration["Email:User"] ?? _configuration["Email__User"];
        var password = _configuration["Email:Password"] ?? _configuration["Email__Password"];
        var from = _configuration["Email:From"]
                   ?? _configuration["Email__From"]
                   ?? _configuration["Email:Sender"]
                   ?? _configuration["Email__Sender"]
                   ?? user;
        var enableSslStr = _configuration["Email:EnableSsl"] ?? _configuration["Email__EnableSsl"];
        var enableSsl = !string.Equals(enableSslStr, "false", StringComparison.OrdinalIgnoreCase);

        if (string.IsNullOrWhiteSpace(host) || string.IsNullOrWhiteSpace(user) || string.IsNullOrWhiteSpace(password) || string.IsNullOrWhiteSpace(from))
        {
            _logger.LogError("SMTP email configuration is incomplete (Email__Host, Email__User, Email__Password, Email__From).");
            throw new InvalidOperationException("SMTP email service is not configured.");
        }

        using var message = new MailMessage
        {
            From = new MailAddress(from),
            Subject = subject,
            SubjectEncoding = Encoding.UTF8,
            Body = plainTextBody,
            BodyEncoding = Encoding.UTF8,
            IsBodyHtml = false
        };
        message.To.Add(new MailAddress(toEmail));

        if (!string.IsNullOrWhiteSpace(htmlBody))
        {
            var htmlView = AlternateView.CreateAlternateViewFromString(htmlBody, Encoding.UTF8, MediaTypeNames.Text.Html);
            message.AlternateViews.Add(htmlView);
        }

        using var smtpClient = new SmtpClient(host, port)
        {
            EnableSsl = enableSsl,
            DeliveryMethod = SmtpDeliveryMethod.Network,
            UseDefaultCredentials = false,
            Credentials = new NetworkCredential(user, password),
            Timeout = 15000
        };

        try
        {
            await smtpClient.SendMailAsync(message, cancellationToken);
            _logger.LogInformation("SMTP email sent successfully via {Host}:{Port}.", host, port);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to send SMTP email via {Host}:{Port}.", host, port);
            throw;
        }
    }
}
