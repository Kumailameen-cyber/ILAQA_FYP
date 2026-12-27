using Microsoft.Extensions.Logging.Console;

namespace ILAQA.Common;

// Production logs: one JSON object per line, so Azure's log stream can
// filter them and a stack trace stays inside a single entry.
public static class JsonLoggingSetup
{
    public static void Configure(JsonConsoleFormatterOptions options)
    {
        options.IncludeScopes = true; // keeps the request id on each line
        options.UseUtcTimestamp = true;
        options.TimestampFormat = "o";
        options.JsonWriterOptions = new System.Text.Json.JsonWriterOptions { Indented = false };
    }
}
