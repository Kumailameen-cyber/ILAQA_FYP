using System.IO.Compression;
using ILAQA.Common;
using Microsoft.AspNetCore.ResponseCompression;

namespace ILAQA.Tests;

// The API compresses its JSON (the map territories are large). The settings
// live in ResponseCompressionSetup so they can be checked without starting
// the whole app.
public class ResponseCompressionSetupTests
{
    private static ResponseCompressionOptions Configured()
    {
        var options = new ResponseCompressionOptions();
        ResponseCompressionSetup.Configure(options);
        return options;
    }

    [Fact]
    public void Compresses_over_https() => Assert.True(Configured().EnableForHttps);

    [Fact]
    public void Compresses_json_and_problem_details()
    {
        var types = Configured().MimeTypes;
        Assert.Contains("application/json", types);
        Assert.Contains("application/problem+json", types);
    }

    [Fact]
    public void Offers_brotli_and_gzip() => Assert.Equal(2, Configured().Providers.Count);

    [Fact]
    public void Uses_the_fastest_level_to_keep_cpu_low()
    {
        var brotli = new BrotliCompressionProviderOptions();
        var gzip = new GzipCompressionProviderOptions();
        ResponseCompressionSetup.ConfigureBrotli(brotli);
        ResponseCompressionSetup.ConfigureGzip(gzip);

        Assert.Equal(CompressionLevel.Fastest, brotli.Level);
        Assert.Equal(CompressionLevel.Fastest, gzip.Level);
    }
}
