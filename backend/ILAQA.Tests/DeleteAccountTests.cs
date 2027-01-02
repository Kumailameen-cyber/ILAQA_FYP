using ILAQA.Common;
using ILAQA.Data;
using ILAQA.Features.Runner;
using ILAQA.Models;
using ILAQA.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;
using NetTopologySuite.Geometries;
using System.Data.Common;

namespace ILAQA.Tests;

// DELETE /api/runner/account against a REAL PostgreSQL + PostGIS database
// (foreign keys, transactions and row locks cannot be tested without one).
//
// Start a throwaway database and point the tests at it:
//   docker run -d --name ilaqa-test-pg -e POSTGRES_PASSWORD=test -p 55432:5432 postgis/postgis:16-3.4
//   set ILAQA_TEST_DB=Host=localhost;Port=55432;Username=postgres;Password=test
// Without ILAQA_TEST_DB these tests are skipped. Each test creates its own
// empty database and drops it afterwards. Never point this at Supabase.
public class DeleteAccountTests
{
    private const string Password = "Passw0rd1";

    // ---------- 1. A runner with runs and land can delete the account ----------

    [RequiresDbFact]
    public async Task RunnerWithRunsAndTerritories_CanDeleteAccount()
    {
        await using var fx = await Fixture.CreateAsync();
        var a = await fx.SeedRunnerWithDataAsync("alice");

        var response = await fx.Service().DeleteAccountAsync(a.UserId, new DeleteAccountRequest { Password = Password });

        Assert.Equal("Account deleted successfully.", response.Message);
        var left = await fx.CountsOfAsync(a);
        Assert.Equal(new Counts(0, 0, 0, 0, 0, 0, 0, 0), left);
    }

    // ---------- 2. A wrong password still fails and deletes nothing ----------

    [RequiresDbFact]
    public async Task WrongPassword_StillFails_AndNothingIsDeleted()
    {
        await using var fx = await Fixture.CreateAsync();
        var a = await fx.SeedRunnerWithDataAsync("alice");
        var before = await fx.CountsOfAsync(a);

        var ex = await Assert.ThrowsAsync<ApiException>(() =>
            fx.Service().DeleteAccountAsync(a.UserId, new DeleteAccountRequest { Password = "Wrong-pass1" }));

        Assert.Equal(400, ex.StatusCode);
        Assert.Equal("Incorrect password. Account was not deleted.", ((ErrorResponse)ex.Body!).Message);
        Assert.Equal(before, await fx.CountsOfAsync(a));
        Assert.Equal(new Counts(1, 2, 3, 1, 2, 2, 1, 1), before);
    }

    // ---------- 3. Another runner's data is kept; only references are cleared ----------

    [RequiresDbFact]
    public async Task OtherRunner_KeepsEverything_ReferencesToDeletedRunnerAreNulled()
    {
        await using var fx = await Fixture.CreateAsync();
        var a = await fx.SeedRunnerWithDataAsync("alice");
        var b = await fx.SeedOtherRunnerTouchingAsync("bob", a);

        await fx.Service().DeleteAccountAsync(a.UserId, new DeleteAccountRequest { Password = Password });

        await using var db = fx.NewDb();
        Assert.NotNull(await db.Users.FindAsync(b.UserId));
        Assert.NotNull(await db.Runs.FindAsync(b.RunId));
        Assert.Single(await db.RefreshTokens.Where(t => t.UserId == b.UserId).ToListAsync());

        var land = await db.Territories.SingleAsync(t => t.Id == b.TerritoryId);
        Assert.Equal(b.UserId, land.OwnerUserId);
        Assert.Null(land.RunId);
        Assert.Null(land.MergedIntoTerritoryId);

        var claim = await db.TerritoryClaims.SingleAsync(c => c.Id == b.ClaimId);
        Assert.Null(claim.ResultTerritoryId);

        var ev = await db.TerritoryEvents.SingleAsync(e => e.Id == b.EventId);
        Assert.Equal(b.UserId, ev.NewOwnerUserId);
        Assert.Null(ev.PreviousOwnerUserId);
        Assert.Null(ev.RelatedTerritoryId);
        Assert.Null(ev.ClaimId);
    }

    // ---------- 4. A failure rolls everything back ----------

    [RequiresDbFact]
    public async Task FailureOnTheLastStep_RollsEverythingBack()
    {
        await using var fx = await Fixture.CreateAsync();
        var a = await fx.SeedRunnerWithDataAsync("alice");
        var b = await fx.SeedOtherRunnerTouchingAsync("bob", a);
        var before = await fx.CountsOfAsync(a);

        // Fails when the user row itself is deleted: the last step.
        var service = fx.Service(new FailOnCommand("DELETE FROM \"AspNetUsers\""));
        var ex = await Assert.ThrowsAnyAsync<Exception>(() =>
            service.DeleteAccountAsync(a.UserId, new DeleteAccountRequest { Password = Password }));

        // It must be OUR failure at the last step (not an earlier foreign key error).
        Assert.Contains("forced failure", ex.ToString());

        Assert.Equal(before, await fx.CountsOfAsync(a));

        // The other runner's references were not cleared either.
        await using var db = fx.NewDb();
        var ev = await db.TerritoryEvents.SingleAsync(e => e.Id == b.EventId);
        Assert.Equal(a.UserId, ev.PreviousOwnerUserId);
        Assert.NotNull(ev.RelatedTerritoryId);
        Assert.NotNull(ev.ClaimId);
        Assert.NotNull((await db.Territories.SingleAsync(t => t.Id == b.TerritoryId)).RunId);
    }

    // =====================================================================
    // Helpers
    // =====================================================================

    private sealed record Seeded(string UserId, Guid Run1, Guid Run2, Guid Claim, Guid Land1, Guid Land2);
    private sealed record Other(string UserId, Guid RunId, Guid TerritoryId, Guid ClaimId, Guid EventId);

    // users, runs, gps points, claims, territories, events, refresh tokens, reset OTPs
    private sealed record Counts(int Users, int Runs, int GpsPoints, int Claims, int Territories, int Events,
        int RefreshTokens, int ResetOtps);

    // Throws on any command whose text contains the given fragment.
    private sealed class FailOnCommand(string fragment) : DbCommandInterceptor
    {
        private void Check(DbCommand command)
        {
            if (command.CommandText.Contains(fragment))
                throw new InvalidOperationException("forced failure");
        }

        public override InterceptionResult<int> NonQueryExecuting(
            DbCommand command, CommandEventData eventData, InterceptionResult<int> result)
        { Check(command); return result; }

        public override ValueTask<InterceptionResult<int>> NonQueryExecutingAsync(
            DbCommand command, CommandEventData eventData, InterceptionResult<int> result,
            CancellationToken cancellationToken = default)
        { Check(command); return new(result); }

        // EF sends a delete with a concurrency check as a reader command.
        public override InterceptionResult<DbDataReader> ReaderExecuting(
            DbCommand command, CommandEventData eventData, InterceptionResult<DbDataReader> result)
        { Check(command); return result; }

        public override ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(
            DbCommand command, CommandEventData eventData, InterceptionResult<DbDataReader> result,
            CancellationToken cancellationToken = default)
        { Check(command); return new(result); }
    }

    // One empty database per test, dropped at the end.
    private sealed class Fixture : IAsyncDisposable
    {
        private readonly string _adminConnection;
        private readonly string _dbName;
        private readonly string _connection;
        private readonly NpgsqlDataSource _dataSource;

        private Fixture(string adminConnection, string dbName)
        {
            _adminConnection = adminConnection;
            _dbName = dbName;
            _connection = new NpgsqlConnectionStringBuilder(adminConnection)
            { Database = dbName, SearchPath = "public,extensions" }.ConnectionString;

            // Built by hand with the PostGIS plugin so geometry columns always work.
            var builder = new NpgsqlDataSourceBuilder(_connection);
            builder.UseNetTopologySuite();
            _dataSource = builder.Build();
        }

        public static async Task<Fixture> CreateAsync()
        {
            var admin = Environment.GetEnvironmentVariable(RequiresDbFactAttribute.EnvVar)!;
            var fx = new Fixture(admin, "ilaqa_test_" + Guid.NewGuid().ToString("N"));

            await using (var conn = new NpgsqlConnection(admin))
            {
                await conn.OpenAsync();
                await using var create = new NpgsqlCommand($"CREATE DATABASE \"{fx._dbName}\"", conn);
                await create.ExecuteNonQueryAsync();
            }

            await using (var conn = new NpgsqlConnection(fx._connection))
            {
                await conn.OpenAsync();
                // The model puts PostGIS in the "extensions" schema (as Supabase does).
                // It must exist before EF first connects, or Npgsql does not know the geometry type.
                await using var schema = new NpgsqlCommand(
                    "CREATE SCHEMA IF NOT EXISTS extensions; CREATE EXTENSION IF NOT EXISTS postgis SCHEMA extensions", conn);
                await schema.ExecuteNonQueryAsync();
            }

            await using var db = fx.NewDb();
            await db.Database.EnsureCreatedAsync();
            return fx;
        }

        public ApplicationDbContext NewDb(params IInterceptor[] interceptors) =>
            new(new DbContextOptionsBuilder<ApplicationDbContext>()
                .UseNpgsql(_dataSource, npgsql => npgsql.UseNetTopologySuite())
                .AddInterceptors(interceptors)
                .Options);

        // A RunnerService on its own DbContext, with real Identity password checks.
        public RunnerService Service(params IInterceptor[] interceptors)
        {
            var db = NewDb(interceptors);
            var services = new ServiceCollection();
            services.AddLogging();
            services.AddSingleton(db);
            services.AddDataProtection();
            services.AddIdentityCore<ApplicationUser>(o => o.Password.RequireNonAlphanumeric = false)
                .AddEntityFrameworkStores<ApplicationDbContext>();
            var userManager = services.BuildServiceProvider().GetRequiredService<UserManager<ApplicationUser>>();

            var storage = new SupabaseStorageService(
                new HttpClient(), new ConfigurationBuilder().Build(), NullLogger<SupabaseStorageService>.Instance);
            return new RunnerService(db, userManager, storage);
        }

        private static readonly GeometryFactory Gf = new(new PrecisionModel(), 4326);

        private static Polygon Square(double lat, double lng)
        {
            const double d = 0.0005;
            return Gf.CreatePolygon(
            [
                new Coordinate(lng, lat), new Coordinate(lng + d, lat), new Coordinate(lng + d, lat + d),
                new Coordinate(lng, lat + d), new Coordinate(lng, lat)
            ]);
        }

        private async Task<string> AddUserAsync(ApplicationDbContext db, string name)
        {
            var user = new ApplicationUser
            {
                UserName = name, Email = name + "@example.com", DisplayName = name, EmailConfirmed = true,
                ActiveSessionId = Guid.NewGuid()
            };
            user.PasswordHash = new PasswordHasher<ApplicationUser>().HashPassword(user, Password);
            user.NormalizedUserName = name.ToUpperInvariant();
            user.NormalizedEmail = user.Email.ToUpperInvariant();
            db.Users.Add(user);
            await db.SaveChangesAsync();
            return user.Id;
        }

        private static Run NewRun(string userId) => new()
        {
            UserId = userId, StartedAt = DateTime.UtcNow.AddHours(-2), EndedAt = DateTime.UtcNow.AddHours(-1),
            Status = "Completed"
        };

        private static Territory NewLand(string owner, Guid? runId, int loop, double lat) => new()
        {
            OwnerUserId = owner, RunId = runId, LoopIndex = loop, Boundary = Square(lat, 67.0),
            AreaSquareMeters = 1000, Status = "Active", ShieldExpiresAt = DateTime.UtcNow.AddDays(3)
        };

        // Runner with: 2 runs (3 GPS points on the first), 1 claim, 2 territories,
        // 2 events (one on each territory), 1 refresh token, 1 password-reset OTP.
        public async Task<Seeded> SeedRunnerWithDataAsync(string name)
        {
            await using var db = NewDb();
            var userId = await AddUserAsync(db, name);

            var run1 = NewRun(userId);
            var run2 = NewRun(userId);
            db.Runs.AddRange(run1, run2);
            await db.SaveChangesAsync();

            for (var i = 1; i <= 3; i++)
                db.RunGpsPoints.Add(new RunGpsPoint
                {
                    RunId = run1.Id, SequenceNo = i, Latitude = 24.9 + i * 1e-4, Longitude = 67.0,
                    RecordedAt = DateTime.UtcNow.AddHours(-2).AddSeconds(i)
                });

            var land1 = NewLand(userId, run1.Id, 0, 24.90);
            var land2 = NewLand(userId, null, 0, 24.92);   // a merged territory has no run
            db.Territories.AddRange(land1, land2);
            await db.SaveChangesAsync();

            var claim = new TerritoryClaim
            {
                RunId = run1.Id, StartSequenceNo = 1, EndSequenceNo = 3, ResultTerritoryId = land1.Id,
                ProposedBoundary = land1.Boundary, ProposedAreaSquareMeters = 1000, Status = "Approved",
                SubmittedAt = DateTime.UtcNow
            };
            db.TerritoryClaims.Add(claim);
            await db.SaveChangesAsync();

            db.TerritoryEvents.AddRange(
                new TerritoryEvent
                {
                    TerritoryId = land1.Id, ClaimId = claim.Id, NewOwnerUserId = userId,
                    EventType = TerritoryEventTypes.Claimed, OccurredAt = DateTime.UtcNow
                },
                new TerritoryEvent
                {
                    TerritoryId = land2.Id, RelatedTerritoryId = land1.Id, NewOwnerUserId = userId,
                    EventType = TerritoryEventTypes.Merged, OccurredAt = DateTime.UtcNow
                });

            db.RefreshTokens.Add(new RefreshToken
            {
                UserId = userId, TokenHash = "hash-" + name, SessionId = Guid.NewGuid(),
                ExpiresAt = DateTime.UtcNow.AddDays(7)
            });
            db.PasswordResetOtps.Add(new PasswordResetOtp
            {
                UserId = userId, CodeHash = "x", ExpiresAt = DateTime.UtcNow.AddMinutes(10)
            });
            await db.SaveChangesAsync();

            return new Seeded(userId, run1.Id, run2.Id, claim.Id, land1.Id, land2.Id);
        }

        // Another runner whose rows point at the first runner's run and land:
        // land created by the other's run id, merged into the first runner's land,
        // a claim that resulted in it, and a takeover event about it.
        public async Task<Other> SeedOtherRunnerTouchingAsync(string name, Seeded a)
        {
            await using var db = NewDb();
            var userId = await AddUserAsync(db, name);

            var run = NewRun(userId);
            db.Runs.Add(run);
            await db.SaveChangesAsync();

            var land = NewLand(userId, a.Run1, 1, 24.95);      // made by the deleted runner's run
            land.MergedIntoTerritoryId = a.Land1;
            db.Territories.Add(land);
            await db.SaveChangesAsync();

            var claim = new TerritoryClaim
            {
                RunId = run.Id, StartSequenceNo = 1, EndSequenceNo = 2, ResultTerritoryId = a.Land1,
                ProposedBoundary = land.Boundary, ProposedAreaSquareMeters = 1000, Status = "Approved",
                SubmittedAt = DateTime.UtcNow
            };
            db.TerritoryClaims.Add(claim);
            await db.SaveChangesAsync();

            var ev = new TerritoryEvent
            {
                TerritoryId = land.Id, ClaimId = a.Claim, RelatedTerritoryId = a.Land1,
                PreviousOwnerUserId = a.UserId, NewOwnerUserId = userId,
                EventType = TerritoryEventTypes.TakenOver, OccurredAt = DateTime.UtcNow
            };
            db.TerritoryEvents.Add(ev);
            db.RefreshTokens.Add(new RefreshToken
            {
                UserId = userId, TokenHash = "hash-" + name, SessionId = Guid.NewGuid(),
                ExpiresAt = DateTime.UtcNow.AddDays(7)
            });
            await db.SaveChangesAsync();

            return new Other(userId, run.Id, land.Id, claim.Id, ev.Id);
        }

        // Rows that belong to the seeded runner.
        private async Task<Counts> CountsOfAsync(string userId)
        {
            await using var db = NewDb();
            var runIds = db.Runs.Where(r => r.UserId == userId).Select(r => r.Id);
            return new Counts(
                await db.Users.CountAsync(u => u.Id == userId),
                await runIds.CountAsync(),
                await db.RunGpsPoints.CountAsync(p => runIds.Contains(p.RunId)),
                await db.TerritoryClaims.CountAsync(c => runIds.Contains(c.RunId)),
                await db.Territories.CountAsync(t => t.OwnerUserId == userId),
                await db.TerritoryEvents.CountAsync(e => db.Territories.Any(t => t.Id == e.TerritoryId && t.OwnerUserId == userId)),
                await db.RefreshTokens.CountAsync(t => t.UserId == userId),
                await db.PasswordResetOtps.CountAsync(o => o.UserId == userId));
        }

        public Task<Counts> CountsOfAsync(Seeded a) => CountsOfAsync(a.UserId);

        public async ValueTask DisposeAsync()
        {
            await _dataSource.DisposeAsync();
            NpgsqlConnection.ClearAllPools();
            await using var conn = new NpgsqlConnection(_adminConnection);
            await conn.OpenAsync();
            await using var drop = new NpgsqlCommand($"DROP DATABASE IF EXISTS \"{_dbName}\" WITH (FORCE)", conn);
            await drop.ExecuteNonQueryAsync();
        }
    }
}

// [Fact] that is skipped unless ILAQA_TEST_DB points at a throwaway PostgreSQL + PostGIS server.
public sealed class RequiresDbFactAttribute : FactAttribute
{
    public const string EnvVar = "ILAQA_TEST_DB";

    public RequiresDbFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable(EnvVar)))
            Skip = $"Set {EnvVar} to a throwaway PostGIS server to run (see DeleteAccountTests).";
    }
}
