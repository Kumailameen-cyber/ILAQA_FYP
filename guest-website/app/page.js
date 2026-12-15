
"use client";

import { useEffect, useState } from "react";

const navigation = [
  { id: "home", label: "Home" },
  { id: "map", label: "Explore Map" },
  { id: "leaderboard", label: "Leaderboard" },
  { id: "competitions", label: "Competitions" },
  { id: "how-it-works", label: "How It Works" },
];

// FR-24: real data from the ILAQA API (GET /api/public/territories,
// /api/public/summary and /api/public/leaderboard?metric=...). The API
// address comes from NEXT_PUBLIC_API_URL (for example
// https://your-api.example.com). There is no demo data: until the API answers
// the page shows loading / waking-up messages, never made-up numbers.
const API_URL = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");
const REFRESH_MS = 60000;
// The API scales to zero, so the first request after a quiet time can be slow.
const REQUEST_TIMEOUT_MS = 20000;
// Wait before retry 1, retry 2; every later retry waits RETRY_LATER_MS.
const RETRY_DELAYS_MS = [5000, 10000];
const RETRY_LATER_MS = 30000;

async function loadPublicData() {
  const options = { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) };
  const [territories, summary] = await Promise.all([
    fetch(`${API_URL}/api/public/territories`, options),
    fetch(`${API_URL}/api/public/summary`, options),
  ]);
  if (!territories.ok || !summary.ok) throw new Error("ILAQA API error");
  return { territories: await territories.json(), summary: await summary.json() };
}

// The leaderboard tabs. "value" from the API is m² (area), metres (distance)
// or a count (territories).
const METRICS = [
  { key: "area", tab: "AREA", column: "AREA" },
  { key: "distance", tab: "DISTANCE", column: "DISTANCE" },
  { key: "territories", tab: "TERRITORIES", column: "TERRITORIES" },
];

async function loadLeaderboard(metric) {
  const response = await fetch(
    `${API_URL}/api/public/leaderboard?metric=${metric}&limit=10`,
    { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }
  );
  if (!response.ok) throw new Error("ILAQA API error");
  return response.json();
}

function formatMetricValue(metric, value) {
  if (!Number.isFinite(value) || value < 0) return "—";
  if (metric === "territories") return String(Math.round(value));
  if (metric === "distance") {
    return value < 1000
      ? `${Math.round(value)} m`
      : `${(value / 1000).toFixed(2)} km`;
  }
  return formatArea(value);
}

// "Updated 3 min ago" from the newest territory change (ISO time, UTC).
function formatUpdated(lastUpdatedUtc, now) {
  if (!lastUpdatedUtc) return "No land claimed yet";
  const time = new Date(lastUpdatedUtc).getTime();
  if (!Number.isFinite(time)) return "";
  const minutes = Math.max(0, Math.floor((now - time) / 60000));
  if (minutes < 1) return "Updated just now";
  if (minutes < 60) return `Updated ${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Updated ${hours} h ago`;
  return `Updated ${Math.floor(hours / 24)} d ago`;
}

// 1234.6 -> "1,235 m²"; one km² or more -> "1.25 km²"
function formatArea(squareMeters) {
  if (!Number.isFinite(squareMeters) || squareMeters < 0) return "—";
  return squareMeters < 1000000
    ? `${Math.round(squareMeters).toLocaleString("en-US")} m²`
    : `${(squareMeters / 1000000).toFixed(2)} km²`;
}

// Draws the real territories (outer edge, holes cut out, owner colour).
// No map library: longitude/latitude are projected to a flat picture.
function TerritoryMap({ territories }) {
  const points = territories.flatMap((t) => t.boundary);
  if (points.length === 0) {
    return <div className="map-empty">No territories have been claimed yet.</div>;
  }

  let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity;
  for (const p of points) {
    minLat = Math.min(minLat, p.latitude);
    maxLat = Math.max(maxLat, p.latitude);
    minLng = Math.min(minLng, p.longitude);
    maxLng = Math.max(maxLng, p.longitude);
  }
  const squeeze = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
  const width = (maxLng - minLng) * squeeze;
  const height = maxLat - minLat;
  const pad = Math.max(width, height, 0.001) * 0.05;

  const ring = (ringPoints) =>
    ringPoints
      .map((p, i) => `${i === 0 ? "M" : "L"}${(p.longitude - minLng) * squeeze} ${maxLat - p.latitude}`)
      .join(" ") + " Z";

  return (
    <svg
      viewBox={`${-pad} ${-pad} ${width + pad * 2} ${height + pad * 2}`}
      role="img"
      aria-label="Karachi territories"
      style={{ display: "block", width: "100%", height: "auto", maxHeight: 420, background: "#121615" }}
    >
      {territories.map((t, index) => (
        <path
          key={index}
          d={[t.boundary, ...(t.holes || [])].map(ring).join(" ")}
          fillRule="evenodd"
          fill={t.colorHex}
          fillOpacity={0.45}
          stroke={t.colorHex}
          strokeWidth={t.isShielded ? 2 : 1}
          strokeDasharray={t.isShielded ? undefined : "4 3"}
          vectorEffect="non-scaling-stroke"
        >
          <title>{`${t.ownerLabel} · ${formatArea(t.areaSquareMeters)}${t.isShielded ? " · shielded" : " · vulnerable"}`}</title>
        </path>
      ))}
    </svg>
  );
}

// Loads something from the API, then again every minute. If a request fails
// (the API is waking up) it retries after 5 s, 10 s, then every 30 s, and
// "waking" is true until a request works. "data" stays null until then.
// The load is repeated when "restartKey" changes.
function useLiveData(load, restartKey) {
  const [data, setData] = useState(null);
  const [waking, setWaking] = useState(false);

  useEffect(() => {
    if (!API_URL) return undefined;
    let stopped = false;
    let timer;
    let failures = 0;
    setData(null);
    setWaking(false);

    async function run() {
      let delay;
      try {
        const result = await load();
        if (stopped) return;
        failures = 0;
        setData(result);
        setWaking(false);
        delay = REFRESH_MS;
      } catch {
        if (stopped) return;
        delay = RETRY_DELAYS_MS[failures] ?? RETRY_LATER_MS;
        failures += 1;
        setWaking(true);
      }
      timer = setTimeout(run, delay);
    }

    run();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  return { data, waking };
}

// Shown in place of a section's content until its data has arrived.
function LiveStatus({ waking }) {
  if (!API_URL) {
    return <p className="live-status">Live data is not configured.</p>;
  }
  return (
    <div className="live-status" role="status">
      <div className="skeleton" />
      <div className="skeleton short" />
      <p>{waking ? "Live data is waking up, retrying…" : "Connecting to live data…"}</p>
    </div>
  );
}

function Arrow() {
  return <span aria-hidden="true">↗</span>;
}

function PodiumCard({ runner, rank }) {
  return (
    <article className={`podium-card podium-${rank}`}>
      {rank === 1 && <span className="crown">♛</span>}
      <div className="podium-rank">
        {String(rank).padStart(2, "0")} /{" "}
        {rank === 1 ? "CHAMPION" : rank === 2 ? "SILVER" : "BRONZE"}
      </div>
      <div className="runner-avatar">
        {runner.name
          .split(" ")
          .map((word) => word[0])
          .join("")
          .slice(0, 2)}
      </div>
      <h3>{runner.name}</h3>
      <strong>{runner.value}</strong>
    </article>
  );
}

export default function Home() {
  const [theme, setTheme] = useState("dark");
  const [menuOpen, setMenuOpen] = useState(false);
  const [metric, setMetric] = useState("area");
  const [now, setNow] = useState(() => Date.now());

  const { data: live, waking: mapWaking } = useLiveData(loadPublicData, "public");
  const { data: liveBoard, waking: boardWaking } = useLiveData(
    () => loadLeaderboard(metric),
    metric
  );

  // Keeps "Updated N min ago" moving between refreshes.
  useEffect(() => {
    const clock = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(clock);
  }, []);

  // One shape for the podium and table: the rows of the chosen leaderboard tab.
  const board = (liveBoard ?? []).map((entry) => ({
    rank: entry.rank,
    name: entry.name,
    value: formatMetricValue(metric, entry.value),
  }));
  const columnLabel = METRICS.find((item) => item.key === metric).column;

  function navigate(id) {
    setMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({
      behavior: "smooth",
    });
  }

  return (
    <div className="site" data-theme={theme}>
      <header className="site-header">
        <div className="container header-inner">
          <button
            className="brand"
            onClick={() => navigate("home")}
          >
            <img src="/ilaqa-logo.jpg" alt="ILAQA logo" />
            <span>
              ILAQA<span className="accent">.</span>
            </span>
          </button>

          <nav className={`nav-links ${menuOpen ? "open" : ""}`}>
            {navigation.map((item) => (
              <button
                key={item.id}
                onClick={() => navigate(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="header-actions">
            <button
              className="theme-toggle"
              onClick={() =>
                setTheme(theme === "dark" ? "light" : "dark")
              }
              aria-label="Toggle theme"
            >
              {theme === "dark" ? "☾" : "☀"}
            </button>

            <button
              className="menu-toggle"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="Toggle navigation"
            >
              ☰
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* HERO */}
        <section className="hero" id="home">
          <div className="hero-photo" />
          <div className="hero-shade" />

          <div className="container hero-content">
            <div className="hero-copy">
              <div className="eyebrow">
                THE WORLD IS YOUR ARENA
                <span className="eyebrow-line" />
              </div>

              <h1>
                <span>RUN YOUR CITY.</span>
                <span>
                  OWN YOUR <em>ILAQA.</em>
                </span>
              </h1>

              <p>
                Every street is a challenge. Every loop is a chance
                to claim your ground. Turn your everyday run into
                a real-world game of territory, rivalry, and glory.
              </p>

              <div className="hero-buttons">
                <button
                  className="btn btn-primary"
                  onClick={() => navigate("map")}
                >
                  EXPLORE TERRITORIES <Arrow />
                </button>

                <button
                  className="btn btn-outline"
                  onClick={() => navigate("how-it-works")}
                >
                  ▷ HOW IT WORKS
                </button>
              </div>
            </div>

            <div className="hero-steps">
              <div className="hero-step">
                <div className="hero-step-icon">◎</div>
                <div>
                  <h3><em>01</em> RUN</h3>
                  <p>
                    Take on the streets and rack up distance
                    with every run.
                  </p>
                </div>
              </div>

              <div className="hero-step">
                <div className="hero-step-icon">⬡</div>
                <div>
                  <h3><em>02</em> CLOSE THE LOOP</h3>
                  <p>
                    Complete a closed route to create a valid
                    territory on the map.
                  </p>
                </div>
              </div>

              <div className="hero-step">
                <div className="hero-step-icon">◇</div>
                <div>
                  <h3><em>03</em> CLAIM YOUR AREA</h3>
                  <p>
                    Capture the area, grow your footprint,
                    and compete to dominate the city.
                  </p>
                </div>
              </div>
            </div>

            <button
              className="scroll-indicator"
              onClick={() => navigate("leaderboard")}
            >
              SCROLL TO EXPLORE
              <span>↓</span>
            </button>
          </div>
        </section>

        {/* MOVING TICKER */}
        <div className="ticker">
          <div className="ticker-track">
            {Array.from({ length: 4 }, (_, index) => (
              <span key={index}>
                RUN <b>//</b> CAPTURE <b>//</b> DEFEND <b>//</b>{" "}
                CONQUER <b>//</b>
              </span>
            ))}
          </div>
        </div>

        {/* LEADERBOARD */}
        <section className="section elite-section" id="leaderboard">
          <div className="container">
            <div className="section-heading">
              <div>
                <div className="section-eyebrow">
                  THE CITY'S FINEST
                </div>
                <h2>
                  THE <em>ELITE.</em>
                </h2>
                <p>
                  The streets remember who owns them.
                  Make your mark.
                </p>
              </div>
            </div>

            <div className="elite-layout">
              <div className="podium">
                {[2, 1, 3].map(
                  (place) =>
                    board[place - 1] && (
                      <PodiumCard key={place} runner={board[place - 1]} rank={place} />
                    )
                )}
              </div>

              <div className="rankings-panel">
                <div className="rankings-heading">
                  <h3>TOP RUNNERS ↗</h3>

                  <div className="metric-tabs" role="tablist" aria-label="Leaderboard">
                    {METRICS.map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        role="tab"
                        aria-selected={metric === item.key}
                        className={metric === item.key ? "active" : ""}
                        onClick={() => setMetric(item.key)}
                      >
                        {item.tab}
                      </button>
                    ))}
                  </div>
                </div>

                {liveBoard ? (
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>RANK</th>
                          <th>RUNNER</th>
                          <th>{columnLabel}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {board.map((row) => (
                          <tr key={`${row.rank}-${row.name}`}>
                            <td>#{String(row.rank).padStart(2, "0")}</td>
                            <td className="runner-name">{row.name}</td>
                            <td className="accent">{row.value}</td>
                          </tr>
                        ))}
                        {board.length === 0 && (
                          <tr>
                            <td colSpan={3}>No runs yet</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <LiveStatus waking={boardWaking} />
                )}
              </div>
            </div>
          </div>
        </section>

        {/* MAP */}
        <section className="section map-section" id="map">
          <div className="container map-layout">
            <div>
              <div className="section-eyebrow">
                EVERY BLOCK IS A BATTLEGROUND
              </div>
              <h2>
                YOUR CITY.
                <br />
                <em>YOUR TERRITORY.</em>
              </h2>
              <p>
                Explore Karachi, discover running routes,
                and see where the competition is heating up.
                Every closed loop is an opportunity to claim
                new ground.
              </p>
            </div>

            <div className="map-card">
              <div className="map-card-top">
                KARACHI / LIVE TERRITORIES
                <span>{live ? "● LIVE" : "○ CONNECTING"}</span>
              </div>

              {live ? (
                <>
                  <TerritoryMap territories={live.territories} />
                  <p className="map-totals">
                    {live.summary.territoryCount} territories ·{" "}
                    {live.summary.runnersWithLand} runners ·{" "}
                    {formatArea(live.summary.totalAreaSquareMeters)}
                  </p>
                  <p className="map-updated">
                    {formatUpdated(live.summary.lastUpdatedUtc, now)}
                  </p>
                </>
              ) : (
                <LiveStatus waking={mapWaking} />
              )}

              <div className="map-overlay">
                EXPLORE THE STREETS <Arrow />
              </div>
            </div>
          </div>
        </section>

        {/* COMPETITIONS */}
        <section
          className="section competition-section"
          id="competitions"
        >
          <div className="container">
            <div className="section-eyebrow">
              RIVALRY MAKES LEGENDS
            </div>
            <h2>
              ENTER THE <em>ARENA.</em>
            </h2>
            <p className="section-description">
              Challenge your limits, represent your neighbourhood,
              and rise through the rankings.
            </p>

            <div className="competition-grid">
              <article className="competition-card">
                <div className="competition-number">COMING SOON</div>
                <h3>Zone and Distance races</h3>
                <p>Coming in FYP-II.</p>
              </article>
            </div>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section className="section how-section" id="how-it-works">
          <div className="container">
            <div className="section-eyebrow">
              THE RULES OF THE STREETS
            </div>
            <h2>
              HOW TO <em>PLAY.</em>
            </h2>

            <div className="steps">
              {[
                {
                  number: "01",
                  icon: "↗",
                  title: "START YOUR RUN",
                  text: "Open the ILAQA mobile app and start tracking your run.",
                },
                {
                  number: "02",
                  icon: "◎",
                  title: "CLOSE THE LOOP",
                  text: "Run a closed loop around a real-world block or park.",
                },
                {
                  number: "03",
                  icon: "⚑",
                  title: "CLAIM YOUR ILAQA",
                  text: "A valid loop becomes claimed territory. Stay active to defend it.",
                },
              ].map((step) => (
                <article key={step.number}>
                  <span>{step.number}</span>
                  <div className="step-icon">{step.icon}</div>
                  <div>
                    <h3>{step.title}</h3>
                    <p>{step.text}</p>
                  </div>
                  <b>↗</b>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <strong>
            ILAQA<span className="accent">.</span>
          </strong>
          <span>THE CITY IS YOUR PLAYGROUND.</span>
          <span>© {new Date().getFullYear()} ILAQA</span>
        </div>
      </footer>
    </div>
  );
}
