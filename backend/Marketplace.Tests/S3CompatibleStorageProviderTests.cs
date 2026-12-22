using System.Net;
using System.Text;
using Marketplace.Application.Common;
using Marketplace.Infrastructure.Storage;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Xunit;

namespace Marketplace.Tests;

public sealed class S3CompatibleStorageProviderTests : IDisposable
{
    private readonly string _tempRoot;

    public S3CompatibleStorageProviderTests()
    {
        _tempRoot = Path.Combine(Path.GetTempPath(), $"marketplace_s3_tests_{Guid.NewGuid():N}");
        Directory.CreateDirectory(_tempRoot);
    }

    public void Dispose()
    {
        try
        {
            if (Directory.Exists(_tempRoot))
                Directory.Delete(_tempRoot, recursive: true);
        }
        catch
        {
            // Ignore temp cleanup errors
        }
    }

    [Fact]
    public async Task SaveFileAsync_WhenConfigured_SignsRequestWithAwsSigV4AndUsesPublicBaseUrl()
    {
        HttpRequestMessage? captured = null;
        string? capturedBodyHash = null;
        string? capturedAmzDate = null;
        string? capturedAuth = null;

        using var handler = new StubHttpMessageHandler(req =>
        {
            captured = req;
            capturedBodyHash = req.Headers.TryGetValues("x-amz-content-sha256", out var hashes) ? hashes.FirstOrDefault() : null;
            capturedAmzDate = req.Headers.TryGetValues("x-amz-date", out var dates) ? dates.FirstOrDefault() : null;
            capturedAuth = req.Headers.TryGetValues("Authorization", out var auths) ? auths.FirstOrDefault() : null;
            return new HttpResponseMessage(HttpStatusCode.OK);
        });
        using var httpClient = new HttpClient(handler);

        var settings = Options.Create(new StorageSettings
        {
            Provider = "S3",
            S3ServiceUrl = "https://account123.r2.cloudflarestorage.com",
            S3PublicBaseUrl = "https://cdn.egy-shop.eg",
            S3BucketName = "egyshop-media",
            S3AccessKey = "AKIAEXAMPLEACCESSKEY",
            S3SecretKey = "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
            S3Region = "auto",
            LocalPublicPath = Path.Combine(_tempRoot, "public"),
            LocalPrivatePath = Path.Combine(_tempRoot, "private")
        });

        var localFallback = new LocalFileStorageProvider(
            new FakeWebHostEnvironment(_tempRoot),
            settings,
            NullLogger<LocalFileStorageProvider>.Instance);

        var provider = new S3CompatibleStorageProvider(
            httpClient,
            settings,
            localFallback,
            NullLogger<S3CompatibleStorageProvider>.Instance);

        var bytes = Encoding.UTF8.GetBytes("test-webp-image-payload");
        var url = await provider.SaveFileAsync(bytes, "sample.webp", "products", isPrivate: false);

        Assert.Equal("https://cdn.egy-shop.eg/uploads/products/sample.webp", url);
        Assert.NotNull(captured);
        Assert.Equal(HttpMethod.Put, captured!.Method);
        Assert.Equal("https://account123.r2.cloudflarestorage.com/egyshop-media/uploads/products/sample.webp", captured.RequestUri!.ToString());
        Assert.False(string.IsNullOrWhiteSpace(capturedBodyHash));
        Assert.Equal(64, capturedBodyHash!.Length);
        Assert.Matches(@"^\d{8}T\d{6}Z$", capturedAmzDate!);
        Assert.NotNull(capturedAuth);
        Assert.StartsWith("AWS4-HMAC-SHA256 Credential=AKIAEXAMPLEACCESSKEY/", capturedAuth!, StringComparison.Ordinal);
        Assert.Contains("/auto/s3/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=", capturedAuth!, StringComparison.Ordinal);
        Assert.False(captured.Content!.Headers.Contains("x-amz-acl"));
    }

    [Fact]
    public async Task SaveFileAsync_WhenCredentialsMissing_FallsBackToLocalStorage()
    {
        var remoteCalled = false;
        using var handler = new StubHttpMessageHandler(_ =>
        {
            remoteCalled = true;
            return new HttpResponseMessage(HttpStatusCode.OK);
        });
        using var httpClient = new HttpClient(handler);

        var settings = Options.Create(new StorageSettings
        {
            Provider = "S3",
            S3ServiceUrl = "https://account123.r2.cloudflarestorage.com",
            S3BucketName = "egyshop-media",
            S3AccessKey = null,
            S3SecretKey = null,
            LocalPublicPath = Path.Combine(_tempRoot, "public"),
            LocalPrivatePath = Path.Combine(_tempRoot, "private")
        });

        var localFallback = new LocalFileStorageProvider(
            new FakeWebHostEnvironment(_tempRoot),
            settings,
            NullLogger<LocalFileStorageProvider>.Instance);

        var provider = new S3CompatibleStorageProvider(
            httpClient,
            settings,
            localFallback,
            NullLogger<S3CompatibleStorageProvider>.Instance);

        var bytes = Encoding.UTF8.GetBytes("fallback-bytes");
        var url = await provider.SaveFileAsync(bytes, "local.webp", "products", isPrivate: false);

        Assert.False(remoteCalled);
        Assert.Equal("/uploads/products/local.webp", url);
        Assert.True(File.Exists(Path.Combine(_tempRoot, "public", "products", "local.webp")));
    }

    [Fact]
    public async Task PrivateFileOperations_WhenConfigured_SendSignedGetHeadAndDeleteRequests()
    {
        var methods = new List<HttpMethod>();
        using var handler = new StubHttpMessageHandler(req =>
        {
            methods.Add(req.Method);
            Assert.True(req.Headers.Contains("Authorization"));
            if (req.Method == HttpMethod.Get)
            {
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new ByteArrayContent(Encoding.UTF8.GetBytes("private-evidence"))
                };
            }
            return new HttpResponseMessage(HttpStatusCode.OK);
        });
        using var httpClient = new HttpClient(handler);

        var settings = Options.Create(new StorageSettings
        {
            Provider = "S3",
            S3ServiceUrl = "https://account123.r2.cloudflarestorage.com",
            S3BucketName = "egyshop-media",
            S3AccessKey = "AKIAEXAMPLEACCESSKEY",
            S3SecretKey = "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
            S3Region = "auto",
            LocalPublicPath = Path.Combine(_tempRoot, "public"),
            LocalPrivatePath = Path.Combine(_tempRoot, "private")
        });

        var localFallback = new LocalFileStorageProvider(
            new FakeWebHostEnvironment(_tempRoot),
            settings,
            NullLogger<LocalFileStorageProvider>.Instance);

        var provider = new S3CompatibleStorageProvider(
            httpClient,
            settings,
            localFallback,
            NullLogger<S3CompatibleStorageProvider>.Instance);

        var exists = await provider.PrivateFileExistsAsync("proof.webp", "returns");
        using var stream = await provider.GetPrivateFileStreamAsync("proof.webp", "returns");
        var deleted = await provider.DeleteFileAsync("/api/files/private/proof.webp", isPrivate: true);

        Assert.True(exists);
        Assert.NotNull(stream);
        using var reader = new StreamReader(stream!);
        Assert.Equal("private-evidence", await reader.ReadToEndAsync());
        Assert.True(deleted);
        Assert.Equal([HttpMethod.Head, HttpMethod.Get, HttpMethod.Delete], methods);
    }

    private sealed class StubHttpMessageHandler(Func<HttpRequestMessage, HttpResponseMessage> responder) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
            => Task.FromResult(responder(request));
    }

    private sealed class FakeWebHostEnvironment(string root) : IWebHostEnvironment
    {
        public string ApplicationName { get; set; } = "Marketplace.Tests";
        public IFileProvider WebRootFileProvider { get; set; } = new NullFileProvider();
        public string WebRootPath { get; set; } = Path.Combine(root, "wwwroot");
        public string EnvironmentName { get; set; } = "Development";
        public string ContentRootPath { get; set; } = root;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }
}
