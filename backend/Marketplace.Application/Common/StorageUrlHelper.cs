using System.Text.RegularExpressions;
using Microsoft.Extensions.Configuration;

namespace Marketplace.Application.Common;

/// <summary>
/// Centralizes storage provider detection and strict URL validation for both local
/// relative upload paths (/uploads/...) and configured Cloudflare R2 / S3 HTTPS URLs.
/// External URLs outside the configured S3/R2 bucket/CDN origin are strictly rejected.
/// </summary>
public static class StorageUrlHelper
{
    private static readonly Regex LocalProductUploadRegex = new(
        @"^/uploads/(?<file>[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\.(jpg|jpeg|png|webp))$",
        RegexOptions.Compiled | RegexOptions.CultureInvariant);

    private static readonly Regex LocalReviewUploadRegex = new(
        @"^/uploads/reviews/(?<file>[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\.(jpg|jpeg|png|webp))$",
        RegexOptions.Compiled | RegexOptions.CultureInvariant);

    private static readonly Regex RemoteProductKeyRegex = new(
        @"^uploads/(?:products/)?(?<file>[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\.(jpg|jpeg|png|webp))$",
        RegexOptions.Compiled | RegexOptions.CultureInvariant);

    private static readonly Regex RemoteReviewKeyRegex = new(
        @"^uploads/reviews/(?<file>[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\.(jpg|jpeg|png|webp))$",
        RegexOptions.Compiled | RegexOptions.CultureInvariant);

    public static bool IsS3Provider(string? provider)
    {
        if (string.IsNullOrWhiteSpace(provider))
            return false;

        var normalized = provider.Trim();
        return string.Equals(normalized, "S3", StringComparison.OrdinalIgnoreCase)
            || string.Equals(normalized, "R2", StringComparison.OrdinalIgnoreCase)
            || string.Equals(normalized, "CloudflareR2", StringComparison.OrdinalIgnoreCase);
    }

    public static StorageSettings? FromConfiguration(IConfiguration? configuration)
    {
        if (configuration == null)
            return null;

        var section = configuration.GetSection(StorageSettings.SectionName);
        if (!section.Exists())
            return null;

        return section.Get<StorageSettings>();
    }

    public static bool TryExtractValidPublicUploadFileName(
        string? url,
        StorageSettings? storageSettings,
        string? expectedSubFolder,
        out string fileName,
        out bool isRemoteUrl)
    {
        fileName = string.Empty;
        isRemoteUrl = false;

        if (string.IsNullOrWhiteSpace(url))
            return false;

        var trimmed = url.Trim();
        if (trimmed.Contains("..", StringComparison.Ordinal) || trimmed.Contains('\\'))
            return false;

        var isReview = string.Equals(expectedSubFolder?.Trim(), "reviews", StringComparison.OrdinalIgnoreCase);

        // 1. Local relative upload path (/uploads/<guid>.<ext> or /uploads/reviews/<guid>.<ext>)
        var localRegex = isReview ? LocalReviewUploadRegex : LocalProductUploadRegex;
        var localMatch = localRegex.Match(trimmed);
        if (localMatch.Success)
        {
            fileName = localMatch.Groups["file"].Value;
            isRemoteUrl = false;
            return true;
        }

        // 2. Configured S3 / Cloudflare R2 public HTTPS URL
        if (storageSettings == null || !IsS3Provider(storageSettings.Provider))
            return false;

        if (!Uri.TryCreate(trimmed, UriKind.Absolute, out var candidateUri))
            return false;

        if (!string.Equals(candidateUri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase))
            return false;

        if (!string.IsNullOrEmpty(candidateUri.Query) ||
            !string.IsNullOrEmpty(candidateUri.Fragment) ||
            !string.IsNullOrEmpty(candidateUri.UserInfo))
        {
            return false;
        }

        var remoteKeyRegex = isReview ? RemoteReviewKeyRegex : RemoteProductKeyRegex;

        foreach (var allowedBase in GetAllowedRemoteBaseUrls(storageSettings))
        {
            if (!Uri.TryCreate(allowedBase, UriKind.Absolute, out var allowedUri))
                continue;

            if (!string.Equals(allowedUri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase))
                continue;

            if (!string.Equals(candidateUri.Host, allowedUri.Host, StringComparison.OrdinalIgnoreCase) ||
                candidateUri.Port != allowedUri.Port)
            {
                continue;
            }

            var allowedPathPrefix = allowedUri.AbsolutePath.TrimEnd('/');
            var candidatePath = candidateUri.AbsolutePath;

            string relativeKey;
            if (string.IsNullOrEmpty(allowedPathPrefix))
            {
                relativeKey = candidatePath.TrimStart('/');
            }
            else if (candidatePath.StartsWith(allowedPathPrefix + "/", StringComparison.Ordinal))
            {
                relativeKey = candidatePath[(allowedPathPrefix.Length + 1)..];
            }
            else
            {
                continue;
            }

            var remoteMatch = remoteKeyRegex.Match(relativeKey);
            if (remoteMatch.Success)
            {
                fileName = remoteMatch.Groups["file"].Value;
                isRemoteUrl = true;
                return true;
            }
        }

        return false;
    }

    private static IEnumerable<string> GetAllowedRemoteBaseUrls(StorageSettings settings)
    {
        if (!string.IsNullOrWhiteSpace(settings.S3PublicBaseUrl))
        {
            yield return settings.S3PublicBaseUrl.Trim().TrimEnd('/');
        }

        if (!string.IsNullOrWhiteSpace(settings.S3ServiceUrl) && !string.IsNullOrWhiteSpace(settings.S3BucketName))
        {
            yield return $"{settings.S3ServiceUrl.Trim().TrimEnd('/')}/{settings.S3BucketName.Trim().Trim('/')}";
        }
    }
}
