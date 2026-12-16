namespace Marketplace.Application.Common;

public class SmsSettings
{
    public const string SectionName = "Sms";

    /// <summary>
    /// Provider type: "Console", "Zadx", "HttpGateway", or "NotConfigured".
    /// </summary>
    public string Provider { get; set; } = "Console";

    /// <summary>
    /// Base URL for JSON REST providers such as ZADX (default: https://smsapi.zadx.net/api/v1).
    /// </summary>
    public string? BaseUrl { get; set; }

    /// <summary>
    /// Public API key (e.g., ZADX X-Api-Key). Must come from user-secrets or environment variables.
    /// </summary>
    public string? ApiKey { get; set; }

    /// <summary>
    /// Private API secret (e.g., ZADX X-Api-Secret). Must come from user-secrets or environment variables.
    /// </summary>
    public string? ApiSecret { get; set; }

    /// <summary>
    /// Optional approved OTP template ID for ZADX. Omit/null to use the app default template.
    /// </summary>
    public int? TemplateId { get; set; }

    /// <summary>
    /// Locale for OTP standard wording ("ar" or "en").
    /// </summary>
    public string? Locale { get; set; } = "ar";

    /// <summary>
    /// Optional HMAC-SHA256 request signing (X-Timestamp + X-Signature) for ZADX.
    /// </summary>
    public bool UseSignedRequests { get; set; } = false;

    /// <summary>
    /// Gateway endpoint URL (e.g., https://smsmisr.com/api/webapi/ or VictoryLink URL).
    /// </summary>
    public string? GatewayUrl { get; set; }

    /// <summary>
    /// Account username or client ID.
    /// </summary>
    public string? Username { get; set; }

    /// <summary>
    /// Account password or API secret.
    /// </summary>
    public string? Password { get; set; }

    /// <summary>
    /// Sender name approved by NTRA (National Telecommunications Regulatory Authority).
    /// </summary>
    public string? SenderId { get; set; }

    /// <summary>
    /// NTRA Sender ID explicitly configured for Egyptian telecommunication compliance.
    /// </summary>
    public string? NtraSenderId { get; set; }

    /// <summary>
    /// Approved NTRA template prefix or registration ID.
    /// </summary>
    public string? ApprovedTemplatePrefix { get; set; }

    /// <summary>
    /// Environment flag (1 = live, 2 = test).
    /// </summary>
    public string? Environment { get; set; } = "1";

    /// <summary>
    /// Master toggle for SMS sending.
    /// </summary>
    public bool Enabled { get; set; } = false;
}
