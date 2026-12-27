using ILAQA.Common;
using Microsoft.Extensions.Logging.Console;

namespace ILAQA.Tests;

// Production logs are one JSON object per line, so Azure's log stream can
// filter them and a stack trace stays inside one entry.
public class JsonLoggingSetupTests
{
    private static JsonConsoleFormatterOptions Configured()
    {
        var options = new JsonConsoleFormatterOptions();
        JsonLoggingSetup.Configure(options);
        return options;
    }

    [Fact]
    public void Keeps_the_scopes_such_as_the_request_id() => Assert.True(Configured().IncludeScopes);

    [Fact]
    public void Writes_utc_iso_timestamps()
    {
        var options = Configured();
        Assert.True(options.UseUtcTimestamp);
        Assert.Equal("o", options.TimestampFormat);
    }

    [Fact]
    public void Writes_each_entry_on_one_line() => Assert.False(Configured().JsonWriterOptions.Indented);
}
