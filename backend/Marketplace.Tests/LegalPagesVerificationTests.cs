using Xunit;

namespace Marketplace.Tests;

public sealed class LegalPagesVerificationTests
{
    private static string GetApiRoot()
        => Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "Marketplace.API"));

    [Fact]
    public void Wwwroot_ContainsPrivacyPolicyAndDeleteAccountHtmlPagesWithRequiredPlayStoreContent()
    {
        var wwwroot = Path.Combine(GetApiRoot(), "wwwroot");
        var privacyPath = Path.Combine(wwwroot, "privacy-policy.html");
        var deletePath = Path.Combine(wwwroot, "delete-account.html");

        Assert.True(File.Exists(privacyPath), $"Missing {privacyPath}");
        Assert.True(File.Exists(deletePath), $"Missing {deletePath}");

        var privacyHtml = File.ReadAllText(privacyPath);
        var deleteHtml = File.ReadAllText(deletePath);

        Assert.Contains("com.egyptianmarketplace.app", privacyHtml, StringComparison.Ordinal);
        Assert.Contains("fayzm1102004@gmail.com", privacyHtml, StringComparison.Ordinal);
        Assert.Contains("+201029698766", privacyHtml, StringComparison.Ordinal);
        Assert.Contains("href=\"/delete-account\"", privacyHtml, StringComparison.Ordinal);
        Assert.Contains("151", privacyHtml, StringComparison.Ordinal);

        Assert.Contains("com.egyptianmarketplace.app", deleteHtml, StringComparison.Ordinal);
        Assert.Contains("fayzm1102004@gmail.com", deleteHtml, StringComparison.Ordinal);
        Assert.Contains("+201029698766", deleteHtml, StringComparison.Ordinal);
        Assert.Contains("href=\"/privacy\"", deleteHtml, StringComparison.Ordinal);
        Assert.Contains("Permanently Delete Account", deleteHtml, StringComparison.Ordinal);
    }

    [Fact]
    public void ProgramCs_MapsAnonymousLegalRoutesForPrivacyAndAccountDeletion()
    {
        var programPath = Path.Combine(GetApiRoot(), "Program.cs");
        Assert.True(File.Exists(programPath), $"Missing {programPath}");

        var src = File.ReadAllText(programPath);
        Assert.Contains("app.MapGet(\"/privacy\"", src, StringComparison.Ordinal);
        Assert.Contains("app.MapGet(\"/delete-account\"", src, StringComparison.Ordinal);
        Assert.Contains("ServeLegalHtmlPage(\"privacy-policy.html\")", src, StringComparison.Ordinal);
        Assert.Contains("ServeLegalHtmlPage(\"delete-account.html\")", src, StringComparison.Ordinal);
        Assert.Contains(".AllowAnonymous()", src, StringComparison.Ordinal);
    }
}
