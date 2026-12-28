using System.Globalization;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using Marketplace.Application.Common;
using Marketplace.Application.Interfaces;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Marketplace.Infrastructure.Storage;

/// <summary>
/// Cloudflare R2 / AWS S3 compatible storage provider implementing IFileStorageProvider
/// with built-in AWS Signature Version 4 (AWS4-HMAC-SHA256) request signing (zero external SDK dependencies).
/// Delegates safely to LocalFileStorageProvider when S3/R2 credentials are not configured.
/// </summary>
public class S3CompatibleStorageProvider : IFileStorageProvider
{
    private const string EmptyPayloadHash = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

    private readonly HttpClient _httpClient;
    private readonly StorageSettings _settings;
    private readonly LocalFileStorageProvider _localFallback;
    private readonly ILogger<S3CompatibleStorageProvider> _logger;

    public S3CompatibleStorageProvider(
        HttpClient httpClient,
        IOptions<StorageSettings> settings,
        LocalFileStorageProvider localFallback,
        ILogger<S3CompatibleStorageProvider> logger)
    {
        _httpClient = httpClient;
        _settings = settings.Value;
        _localFallback = localFallback;
        _logger = logger;
    }

    private bool IsConfigured =>
        !string.IsNullOrWhiteSpace(_settings.S3BucketName) &&
        !string.IsNullOrWhiteSpace(_settings.S3ServiceUrl) &&
        !string.IsNullOrWhiteSpace(_settings.S3AccessKey) &&
        !string.IsNullOrWhiteSpace(_settings.S3SecretKey);

    public async Task<string> SaveFileAsync(
        byte[] cleanBytes,
        string fileName,
        string? subFolder,
        bool isPrivate,
        CancellationToken cancellationToken = default)
    {
        if (!IsConfigured)
        {
            _logger.LogInformation("S3/R2 credentials not fully configured; saving via LocalFileStorageProvider fallback.");
            return await _localFallback.SaveFileAsync(cleanBytes, fileName, subFolder, isPrivate, cancellationToken);
        }

        try
        {
            var safeFileName = Path.GetFileName(fileName);
            var key = BuildObjectKey(safeFileName, subFolder, isPrivate);
            var requestUri = BuildObjectUri(key);

            using var request = CreateSignedRequest(HttpMethod.Put, requestUri, cleanBytes, DateTime.UtcNow);
            request.Content = new ByteArrayContent(cleanBytes);
            request.Content.Headers.ContentType = new MediaTypeHeaderValue(ResolveContentType(safeFileName));

            using var response = await _httpClient.SendAsync(request, cancellationToken);
            if (response.IsSuccessStatusCode)
            {
                if (isPrivate)
                {
                    return $"/api/files/private/{safeFileName}";
                }

                if (!string.IsNullOrWhiteSpace(_settings.S3PublicBaseUrl))
                {
                    return $"{_settings.S3PublicBaseUrl.TrimEnd('/')}/{key}";
                }

                return requestUri.ToString();
            }

            _logger.LogWarning("S3 PUT for key '{Key}' returned status {StatusCode}; falling back to local storage.",
                key, response.StatusCode);
            return await _localFallback.SaveFileAsync(cleanBytes, fileName, subFolder, isPrivate, cancellationToken);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "S3 upload failed with exception; falling back to local storage.");
            return await _localFallback.SaveFileAsync(cleanBytes, fileName, subFolder, isPrivate, cancellationToken);
        }
    }

    public async Task<Stream?> GetPrivateFileStreamAsync(
        string fileName,
        string? subFolder = null,
        CancellationToken cancellationToken = default)
    {
        if (IsConfigured)
        {
            var safeFileName = Path.GetFileName(fileName);
            foreach (var key in BuildPrivateCandidateKeys(safeFileName, subFolder))
            {
                try
                {
                    var requestUri = BuildObjectUri(key);
                    using var request = CreateSignedRequest(HttpMethod.Get, requestUri, payload: null, DateTime.UtcNow);
                    using var response = await _httpClient.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancellationToken);
                    if (response.IsSuccessStatusCode)
                    {
                        var ms = new MemoryStream();
                        await response.Content.CopyToAsync(ms, cancellationToken);
                        ms.Position = 0;
                        return ms;
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "S3 GET failed for key '{Key}'.", key);
                }
            }
        }

        return await _localFallback.GetPrivateFileStreamAsync(fileName, subFolder, cancellationToken);
    }

    public async Task<bool> PrivateFileExistsAsync(
        string fileName,
        string? subFolder = null,
        CancellationToken cancellationToken = default)
    {
        if (IsConfigured)
        {
            var safeFileName = Path.GetFileName(fileName);
            foreach (var key in BuildPrivateCandidateKeys(safeFileName, subFolder))
            {
                try
                {
                    var requestUri = BuildObjectUri(key);
                    using var request = CreateSignedRequest(HttpMethod.Head, requestUri, payload: null, DateTime.UtcNow);
                    using var response = await _httpClient.SendAsync(request, cancellationToken);
                    if (response.IsSuccessStatusCode)
                    {
                        return true;
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "S3 HEAD failed for key '{Key}'.", key);
                }
            }
        }

        return await _localFallback.PrivateFileExistsAsync(fileName, subFolder, cancellationToken);
    }

    public async Task<bool> DeleteFileAsync(
        string relativePathOrFileName,
        bool isPrivate,
        CancellationToken cancellationToken = default)
    {
        var deletedRemotely = false;

        if (IsConfigured)
        {
            foreach (var key in BuildDeleteCandidateKeys(relativePathOrFileName, isPrivate))
            {
                try
                {
                    var requestUri = BuildObjectUri(key);
                    using var request = CreateSignedRequest(HttpMethod.Delete, requestUri, payload: null, DateTime.UtcNow);
                    using var response = await _httpClient.SendAsync(request, cancellationToken);
                    if (response.IsSuccessStatusCode)
                    {
                        deletedRemotely = true;
                        break;
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "S3 DELETE failed for key '{Key}'.", key);
                }
            }
        }

        var deletedLocally = await _localFallback.DeleteFileAsync(relativePathOrFileName, isPrivate, cancellationToken);
        return deletedRemotely || deletedLocally;
    }

    /// <summary>
    /// Builds an AWS Signature Version 4 (AWS4-HMAC-SHA256) signed HTTP request for S3/R2 path-style endpoints.
    /// </summary>
    internal HttpRequestMessage CreateSignedRequest(
        HttpMethod method,
        Uri requestUri,
        byte[]? payload,
        DateTime utcNow)
    {
        var region = string.IsNullOrWhiteSpace(_settings.S3Region) ? "auto" : _settings.S3Region.Trim();
        var accessKey = _settings.S3AccessKey!.Trim();
        var secretKey = _settings.S3SecretKey!.Trim();

        var amzDate = utcNow.ToString("yyyyMMdd'T'HHmmss'Z'", CultureInfo.InvariantCulture);
        var dateStamp = utcNow.ToString("yyyyMMdd", CultureInfo.InvariantCulture);
        var payloadHash = payload == null || payload.Length == 0
            ? EmptyPayloadHash
            : ComputeSha256Hex(payload);

        var host = requestUri.IsDefaultPort
            ? requestUri.Host
            : $"{requestUri.Host}:{requestUri.Port}";

        var canonicalUri = EncodeCanonicalPath(requestUri.AbsolutePath);
        const string canonicalQueryString = "";
        var canonicalHeaders =
            $"host:{host}\n" +
            $"x-amz-content-sha256:{payloadHash}\n" +
            $"x-amz-date:{amzDate}\n";
        const string signedHeaders = "host;x-amz-content-sha256;x-amz-date";

        var canonicalRequest =
            $"{method.Method}\n" +
            $"{canonicalUri}\n" +
            $"{canonicalQueryString}\n" +
            $"{canonicalHeaders}\n" +
            $"{signedHeaders}\n" +
            $"{payloadHash}";

        var credentialScope = $"{dateStamp}/{region}/s3/aws4_request";
        var stringToSign =
            $"AWS4-HMAC-SHA256\n" +
            $"{amzDate}\n" +
            $"{credentialScope}\n" +
            $"{ComputeSha256Hex(Encoding.UTF8.GetBytes(canonicalRequest))}";

        var signingKey = DeriveSigningKey(secretKey, dateStamp, region, "s3");
        var signature = ComputeHmacSha256Hex(signingKey, stringToSign);

        var authorization =
            $"AWS4-HMAC-SHA256 Credential={accessKey}/{credentialScope}, SignedHeaders={signedHeaders}, Signature={signature}";

        var request = new HttpRequestMessage(method, requestUri);
        request.Headers.Host = host;
        request.Headers.TryAddWithoutValidation("x-amz-date", amzDate);
        request.Headers.TryAddWithoutValidation("x-amz-content-sha256", payloadHash);
        request.Headers.TryAddWithoutValidation("Authorization", authorization);
        return request;
    }

    private Uri BuildObjectUri(string objectKey)
    {
        var baseUrl = _settings.S3ServiceUrl!.TrimEnd('/');
        var bucket = _settings.S3BucketName!.Trim('/');
        var cleanKey = objectKey.TrimStart('/');
        return new Uri($"{baseUrl}/{bucket}/{cleanKey}", UriKind.Absolute);
    }

    private static string BuildObjectKey(string safeFileName, string? subFolder, bool isPrivate)
    {
        var normalizedSubFolder = string.IsNullOrWhiteSpace(subFolder)
            ? null
            : subFolder.Trim().Trim('/', '\\').Replace('\\', '/').ToLowerInvariant();

        var prefix = isPrivate ? "private" : "uploads";
        return string.IsNullOrEmpty(normalizedSubFolder)
            ? $"{prefix}/{safeFileName}"
            : $"{prefix}/{normalizedSubFolder}/{safeFileName}";
    }

    private static IEnumerable<string> BuildPrivateCandidateKeys(string safeFileName, string? subFolder)
    {
        var keys = new List<string>();
        if (!string.IsNullOrWhiteSpace(subFolder))
        {
            var norm = subFolder.Trim().Trim('/', '\\').Replace('\\', '/').ToLowerInvariant();
            keys.Add($"private/{norm}/{safeFileName}");
        }
        keys.Add($"private/returns/{safeFileName}");
        keys.Add($"private/disputes/{safeFileName}");
        keys.Add($"private/{safeFileName}");
        return keys.Distinct(StringComparer.Ordinal);
    }

    private IEnumerable<string> BuildDeleteCandidateKeys(string relativePathOrFileName, bool isPrivate)
    {
        var keys = new List<string>();

        if (Uri.TryCreate(relativePathOrFileName, UriKind.Absolute, out var uri))
        {
            var path = uri.AbsolutePath.TrimStart('/');
            var bucketPrefix = $"{_settings.S3BucketName!.Trim('/')}/";
            if (path.StartsWith(bucketPrefix, StringComparison.OrdinalIgnoreCase))
            {
                keys.Add(path[bucketPrefix.Length..]);
            }
            else if (!string.IsNullOrWhiteSpace(path))
            {
                keys.Add(path);
            }
        }

        var safeFileName = Path.GetFileName(relativePathOrFileName);
        if (!string.IsNullOrWhiteSpace(safeFileName))
        {
            if (isPrivate)
            {
                keys.AddRange(BuildPrivateCandidateKeys(safeFileName, null));
            }
            else
            {
                keys.Add($"uploads/{safeFileName}");
                keys.Add($"uploads/products/{safeFileName}");
                keys.Add($"uploads/reviews/{safeFileName}");
                keys.Add($"uploads/campaigns/{safeFileName}");
            }
        }

        return keys.Distinct(StringComparer.Ordinal);
    }

    private static string ResolveContentType(string fileName)
    {
        return Path.GetExtension(fileName).ToLowerInvariant() switch
        {
            ".webp" => "image/webp",
            ".jpg" or ".jpeg" => "image/jpeg",
            ".png" => "image/png",
            ".pdf" => "application/pdf",
            _ => "application/octet-stream"
        };
    }

    private static string EncodeCanonicalPath(string absolutePath)
    {
        if (string.IsNullOrEmpty(absolutePath))
            return "/";

        var segments = absolutePath.Split('/');
        for (var i = 0; i < segments.Length; i++)
        {
            segments[i] = Uri.EscapeDataString(Uri.UnescapeDataString(segments[i]));
        }
        return string.Join('/', segments);
    }

    private static byte[] DeriveSigningKey(string secretKey, string dateStamp, string region, string service)
    {
        var kDate = ComputeHmacSha256(Encoding.UTF8.GetBytes("AWS4" + secretKey), dateStamp);
        var kRegion = ComputeHmacSha256(kDate, region);
        var kService = ComputeHmacSha256(kRegion, service);
        return ComputeHmacSha256(kService, "aws4_request");
    }

    private static byte[] ComputeHmacSha256(byte[] key, string data)
    {
        using var hmac = new HMACSHA256(key);
        return hmac.ComputeHash(Encoding.UTF8.GetBytes(data));
    }

    private static string ComputeHmacSha256Hex(byte[] key, string data)
    {
        return Convert.ToHexString(ComputeHmacSha256(key, data)).ToLowerInvariant();
    }

    private static string ComputeSha256Hex(byte[] data)
    {
        return Convert.ToHexString(SHA256.HashData(data)).ToLowerInvariant();
    }
}
