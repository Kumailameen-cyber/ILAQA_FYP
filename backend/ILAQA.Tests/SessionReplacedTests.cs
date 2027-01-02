using System.Text.Json;
using ILAQA.Common;
using ILAQA.Features.Auth;
using ILAQA.Models;

namespace ILAQA.Tests;

// A refresh from a phone whose session was replaced by a login elsewhere gets
// the code SESSION_REPLACED. Logout, password reset (no active session),
// expired and unknown tokens keep the plain 401 reply.
public class SessionReplacedTests
{
    private static readonly DateTime Now = new(2026, 11, 20, 10, 0, 0, DateTimeKind.Utc);
    private static readonly Guid OldSession = Guid.Parse("00000000-0000-4000-8000-00000000000a");
    private static readonly Guid NewSession = Guid.Parse("00000000-0000-4000-8000-00000000000b");

    private static RefreshToken Token(Guid session, DateTime? expiresAt = null, DateTime? revokedAt = null) =>
        new() { SessionId = session, ExpiresAt = expiresAt ?? Now.AddDays(1), RevokedAt = revokedAt };

    [Fact]
    public void OlderSession_WhileAnotherIsActive_IsReplaced() =>
        Assert.True(AuthService.IsSessionReplaced(Token(OldSession), NewSession, Now));

    [Fact]
    public void OlderSession_AlreadyRevokedByTheLogin_IsStillReplaced() =>
        Assert.True(AuthService.IsSessionReplaced(Token(OldSession, revokedAt: Now.AddMinutes(-1)), NewSession, Now));

    [Fact]
    public void NoActiveSession_LogoutOrPasswordReset_IsNotReplaced() =>
        Assert.False(AuthService.IsSessionReplaced(Token(OldSession), null, Now));

    [Fact]
    public void ExpiredToken_IsNotReplaced() =>
        Assert.False(AuthService.IsSessionReplaced(Token(OldSession, expiresAt: Now.AddSeconds(-1)), NewSession, Now));

    [Fact]
    public void CurrentSessionToken_IsNotReplaced() =>
        Assert.False(AuthService.IsSessionReplaced(Token(NewSession, revokedAt: Now.AddMinutes(-1)), NewSession, Now));

    // ---------- JSON body ----------

    private static readonly JsonSerializerOptions Web = new(JsonSerializerDefaults.Web);

    [Fact]
    public void ErrorBody_WithCode_HasCodeField() =>
        Assert.Equal("{\"message\":\"m\",\"code\":\"SESSION_REPLACED\"}",
            JsonSerializer.Serialize(new ErrorResponse("m") { Code = ErrorCodes.SessionReplaced }, Web));

    [Fact]
    public void ErrorBody_WithoutCode_IsUnchanged() =>
        Assert.Equal("{\"message\":\"m\"}", JsonSerializer.Serialize(new ErrorResponse("m"), Web));

    [Fact]
    public void UnauthorizedWithCode_Is401_AndCarriesTheCode()
    {
        var ex = ApiException.Unauthorized("m", ErrorCodes.SessionReplaced);

        Assert.Equal(401, ex.StatusCode);
        Assert.Equal("SESSION_REPLACED", ((ErrorResponse)ex.Body!).Code);
    }
}
