using System.Net;
using System.Text;
using Marketplace.Application.Common;
using Marketplace.Application.Exceptions;
using Marketplace.Application.Interfaces;
using Marketplace.Application.Validators.Products;
using Marketplace.Application.Validators.Returns;
using Marketplace.Infrastructure;
using Marketplace.Infrastructure.Storage;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using SkiaSharp;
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

    [Fact]
    public void StorageUrlHelper_IsS3Provider_AcceptsS3AndR2AliasesOnly()
    {
        Assert.True(StorageUrlHelper.IsS3Provider("S3"));
        Assert.True(StorageUrlHelper.IsS3Provider("s3"));
        Assert.True(StorageUrlHelper.IsS3Provider("R2"));
        Assert.True(StorageUrlHelper.IsS3Provider("CloudflareR2"));
        Assert.False(StorageUrlHelper.IsS3Provider("Local"));
        Assert.False(StorageUrlHelper.IsS3Provider(""));
        Assert.False(StorageUrlHelper.IsS3Provider(null));
    }

    [Fact]
    public void ProductAndReturnValidators_WhenR2Configured_AcceptConfiguredR2UrlsAndRejectSpoofedExternalUrls()
    {
        var r2Settings = new StorageSettings
        {
            Provider = "S3",
            S3ServiceUrl = "https://account123.r2.cloudflarestorage.com",
            S3PublicBaseUrl = "https://pub-abc123.r2.dev",
            S3BucketName = "egyshop-media"
        };

        var guid = Guid.NewGuid().ToString("D");

        // Valid configured R2 URLs & local fallback paths
        Assert.True(CreateProductRequestValidator.IsValidImageUrl($"https://pub-abc123.r2.dev/uploads/{guid}.webp", r2Settings));
        Assert.True(CreateProductRequestValidator.IsValidImageUrl($"https://pub-abc123.r2.dev/uploads/products/{guid}.jpg", r2Settings));
        Assert.True(CreateProductRequestValidator.IsValidImageUrl($"/uploads/{guid}.jpg", r2Settings));
        Assert.True(CreateReturnRequestValidator.IsValidDefectImageUrl($"/api/files/private/{guid}.webp", r2Settings));
        Assert.True(CreateReturnRequestValidator.IsValidDefectImageUrl($"https://pub-abc123.r2.dev/uploads/{guid}.jpg", r2Settings));

        // Spoofed / arbitrary external / insecure URLs MUST be rejected
        Assert.False(CreateProductRequestValidator.IsValidImageUrl($"https://pub-abc123.r2.dev.evil.com/uploads/{guid}.jpg", r2Settings));
        Assert.False(CreateProductRequestValidator.IsValidImageUrl($"https://attacker.com/uploads/{guid}.jpg", r2Settings));
        Assert.False(CreateProductRequestValidator.IsValidImageUrl($"http://pub-abc123.r2.dev/uploads/{guid}.jpg", r2Settings));
        Assert.False(CreateProductRequestValidator.IsValidImageUrl($"https://pub-abc123.r2.dev/uploads/{guid}.jpg?sig=1", r2Settings));
        Assert.False(CreateProductRequestValidator.IsValidImageUrl($"https://pub-abc123.r2.dev/uploads/../{guid}.jpg", r2Settings));
        Assert.False(CreateProductRequestValidator.IsValidImageUrl($"https://pub-abc123.r2.dev/uploads/{guid}.jpg", storageSettings: null));
    }

    [Fact]
    public async Task ImageUploadService_WithCloudflareR2_UploadsAndValidatesSellerProductImageWithoutLocalFile()
    {
        using var handler = new StubHttpMessageHandler(_ => new HttpResponseMessage(HttpStatusCode.OK));
        using var httpClient = new HttpClient(handler);

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Storage:Provider"] = "S3",
                ["Storage:S3ServiceUrl"] = "https://account123.r2.cloudflarestorage.com",
                ["Storage:S3PublicBaseUrl"] = "https://pub-abc123.r2.dev",
                ["Storage:S3BucketName"] = "egyshop-media",
                ["Storage:S3AccessKey"] = "AKIAEXAMPLEACCESSKEY",
                ["Storage:S3SecretKey"] = "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
                ["Storage:S3Region"] = "auto",
                ["Products:MaxImagesPerProduct"] = "8"
            })
            .Build();

        var storageSettings = Options.Create(StorageUrlHelper.FromConfiguration(config)!);
        var env = new FakeWebHostEnvironment(_tempRoot);
        var localFallback = new LocalFileStorageProvider(env, storageSettings, NullLogger<LocalFileStorageProvider>.Instance);
        var s3Provider = new S3CompatibleStorageProvider(httpClient, storageSettings, localFallback, NullLogger<S3CompatibleStorageProvider>.Instance);
        var fakeUow = new FakeUnitOfWork();
        var uploadService = new ImageUploadService(fakeUow, env, config, s3Provider);

        var jpegBytes = CreateTestImageBytes(200, 200, SKEncodedImageFormat.Jpeg);
        await using var stream = new MemoryStream(jpegBytes);
        var uploaded = await uploadService.ProcessAndSaveImageAsync(
            uploaderId: 10,
            fileStream: stream,
            originalFileName: "product.jpg",
            fileLength: jpegBytes.Length,
            subFolder: null,
            clientContentType: "image/jpeg");

        Assert.StartsWith("https://pub-abc123.r2.dev/uploads/", uploaded.Url, StringComparison.Ordinal);
        Assert.False(File.Exists(Path.Combine(_tempRoot, "wwwroot", "uploads", uploaded.FileName)));

        // Owning seller passes validation without local disk file
        await uploadService.ValidateSellerOwnedImagesAsync(10, new[] { uploaded.Url });

        // Different seller is rejected with 403 Forbidden (Rule 11)
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            uploadService.ValidateSellerOwnedImagesAsync(99, new[] { uploaded.Url }));

        // Forged R2 URL (never uploaded via server) is rejected
        var forgedUrl = $"https://pub-abc123.r2.dev/uploads/{Guid.NewGuid():D}.jpg";
        await Assert.ThrowsAsync<BadRequestException>(() =>
            uploadService.ValidateSellerOwnedImagesAsync(10, new[] { forgedUrl }));
    }

    [Fact]
    public async Task ImageUploadService_WithCloudflareR2_UploadsAndValidatesBuyerReviewImageWithoutLocalFile()
    {
        using var handler = new StubHttpMessageHandler(_ => new HttpResponseMessage(HttpStatusCode.OK));
        using var httpClient = new HttpClient(handler);

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Storage:Provider"] = "R2",
                ["Storage:S3ServiceUrl"] = "https://account123.r2.cloudflarestorage.com",
                ["Storage:S3PublicBaseUrl"] = "https://pub-abc123.r2.dev",
                ["Storage:S3BucketName"] = "egyshop-media",
                ["Storage:S3AccessKey"] = "AKIAEXAMPLEACCESSKEY",
                ["Storage:S3SecretKey"] = "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
                ["Storage:S3Region"] = "auto"
            })
            .Build();

        var storageSettings = Options.Create(StorageUrlHelper.FromConfiguration(config)!);
        var env = new FakeWebHostEnvironment(_tempRoot);
        var localFallback = new LocalFileStorageProvider(env, storageSettings, NullLogger<LocalFileStorageProvider>.Instance);
        var s3Provider = new S3CompatibleStorageProvider(httpClient, storageSettings, localFallback, NullLogger<S3CompatibleStorageProvider>.Instance);
        var fakeUow = new FakeUnitOfWork();
        var uploadService = new ImageUploadService(fakeUow, env, config, s3Provider);

        var pngBytes = CreateTestImageBytes(150, 150, SKEncodedImageFormat.Png);
        await using var stream = new MemoryStream(pngBytes);
        var uploaded = await uploadService.ProcessAndSaveImageAsync(
            uploaderId: 22,
            fileStream: stream,
            originalFileName: "review.png",
            fileLength: pngBytes.Length,
            subFolder: "reviews",
            clientContentType: "image/png");

        Assert.StartsWith("https://pub-abc123.r2.dev/uploads/reviews/", uploaded.Url, StringComparison.Ordinal);

        // Owning buyer passes validation without local disk file
        await uploadService.ValidateReviewImagesAsync(22, new[] { uploaded.Url });

        // Different buyer is rejected with 403 Forbidden (Rule 11)
        await Assert.ThrowsAsync<ForbiddenException>(() =>
            uploadService.ValidateReviewImagesAsync(88, new[] { uploaded.Url }));
    }

    [Theory]
    [InlineData("S3", typeof(S3CompatibleStorageProvider))]
    [InlineData("R2", typeof(S3CompatibleStorageProvider))]
    [InlineData("CloudflareR2", typeof(S3CompatibleStorageProvider))]
    [InlineData("Local", typeof(LocalFileStorageProvider))]
    public void AddInfrastructure_ResolvesExpectedFileStorageProviderViaHttpClientFactory(string providerSetting, Type expectedType)
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = "Host=localhost;Database=unused_di_check;Username=u;Password=p",
                ["Storage:Provider"] = providerSetting,
                ["Storage:S3ServiceUrl"] = "https://account123.r2.cloudflarestorage.com",
                ["Storage:S3PublicBaseUrl"] = "https://pub-abc123.r2.dev",
                ["Storage:S3BucketName"] = "egyshop-media",
                ["Storage:S3AccessKey"] = "AKIAEXAMPLEACCESSKEY",
                ["Storage:S3SecretKey"] = "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
                ["Storage:S3Region"] = "auto"
            })
            .Build();

        var services = new ServiceCollection();
        services.AddLogging();
        services.AddSingleton<IConfiguration>(config);
        services.AddSingleton<IWebHostEnvironment>(new FakeWebHostEnvironment(_tempRoot));
        services.AddInfrastructure(config);

        using var sp = services.BuildServiceProvider();
        var resolved1 = sp.GetRequiredService<IFileStorageProvider>();
        var resolved2 = sp.GetRequiredService<IFileStorageProvider>();

        Assert.IsType(expectedType, resolved1);
        if (expectedType == typeof(S3CompatibleStorageProvider))
        {
            Assert.NotSame(resolved1, resolved2);
        }
    }

    private static byte[] CreateTestImageBytes(int width, int height, SKEncodedImageFormat format)
    {
        using var bitmap = new SKBitmap(width, height);
        using (var canvas = new SKCanvas(bitmap))
        {
            canvas.Clear(SKColors.Teal);
        }
        using var image = SKImage.FromBitmap(bitmap);
        using var data = image.Encode(format, 90);
        return data.ToArray();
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
