using System.IO.Compression;
using Microsoft.AspNetCore.ResponseCompression;

namespace ILAQA.Common;

// Settings for app.UseResponseCompression(). The map and public territory
// responses are large, repetitive JSON, so Brotli/gzip makes them much
// smaller on a phone's mobile data.
public static class ResponseCompressionSetup
{
    public static void Configure(ResponseCompressionOptions options)
    {
        options.EnableForHttps = true;
        options.Providers.Add<BrotliCompressionProvider>();
        options.Providers.Add<GzipCompressionProvider>();

        // JSON only; other types are left as they are.
        options.MimeTypes = ["application/json", "application/problem+json"];
    }

    // Fastest keeps CPU low on the small Azure container.
    public static void ConfigureBrotli(BrotliCompressionProviderOptions options) =>
        options.Level = CompressionLevel.Fastest;

    public static void ConfigureGzip(GzipCompressionProviderOptions options) =>
        options.Level = CompressionLevel.Fastest;
}
