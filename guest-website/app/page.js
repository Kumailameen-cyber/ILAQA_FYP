
"use client";

import { useEffect, useState } from "react";

const runners = [
  { name: "Abdul Rehman", area: "Malir Cantt", territory: 12.84, distance: 186.2, streak: 12 },
  { name: "Kumail A.", area: "Nazimabad", territory: 11.2, distance: 174.8, streak: 9 },
  { name: "Abdul Wasay", area: "DHA", territory: 9.76, distance: 160.3, streak: 16 },
  { name: "Mustafa Imran", area: "Clifton", territory: 8.94, distance: 142.1, streak: 7 },
  { name: "Noor F.", area: "Gulshan", territory: 8.41, distance: 138.4, streak: 11 },
];

const competitions = [
  {
    name: "Clifton Coastline",
    type: "ZONE RACE",
    date: "24 OCT - 02 NOV",
    runners: 84,
    description: "Claim the most territory along the coastline.",
  },
  {
    name: "Campus 250 Relay",
    type: "DISTANCE RACE",
    date: "05 NOV - 12 NOV",
    runners: 48,
    description: "Every kilometre counts. Race your university rivals.",
  },
  {
    name: "Karachi Sprint Week",
    type: "CITY CHALLENGE",
    date: "12 SEP - 19 SEP",
    runners: 62,
    description: "A city-wide challenge to cover the most distance.",
  },
];

const navigation = [
  { id: "home", label: "Home" },
  { id: "map", label: "Explore Map" },
  { id: "leaderboard", label: "Leaderboard" },
  { id: "competitions", label: "Competitions" },
  { id: "how-it-works", label: "How It Works" },
];

// FR-24: real data from the ILAQA API (GET /api/public/territories,
// /api/public/summary and /api/public/leaderboard?metric=...). The API
// address comes from NEXT_PUBLIC_API_URL
// (for example https://your-api.example.com). When it is not set, or the API
// cannot be reached, the page keeps showing the demo data above.
const API_URL = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");
const REFRESH_MS = 60000;

async function loadPublicData() {
  const options = { signal: AbortSignal.timeout(8000) };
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
    { signal: AbortSignal.timeout(8000) }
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
      {runner.place && <p>{runner.place}</p>}
      <strong>{runner.value}</strong>
    </article>
  );
}

export default function Home() {
  const [theme, setTheme] = useState("dark");
  const [menuOpen, setMenuOpen] = useState(false);
  const [area, setArea] = useState("All Areas");
  const [live, setLive] = useState(null); // real API data, or null = demo
  const [metric, setMetric] = useState("area");
  const [liveBoard, setLiveBoard] = useState(null); // leaderboard rows, or null
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!API_URL) return undefined;
    let stopped = false;

    async function refresh() {
      try {
        const data = await loadPublicData();
        if (!stopped) setLive(data);
      } catch {
        // API unreachable: keep whatever is shown (demo data at first).
      }
    }

    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    // Keeps "Updated N min ago" moving between refreshes.
    const clock = setInterval(() => setNow(Date.now()), 30000);
    return () => {
      stopped = true;
      clearInterval(timer);
      clearInterval(clock);
    };
  }, []);

  // The selected leaderboard tab: loaded again when the tab changes and every
  // minute. If it fails, the board falls back to the summary / demo data.
  useEffect(() => {
    if (!API_URL) return undefined;
    let stopped = false;
    setLiveBoard(null);

    async function refreshBoard() {
      try {
        const rows = await loadLeaderboard(metric);
        if (!stopped) setLiveBoard(rows);
      } catch {
        // keep the fallback
      }
    }

    refreshBoard();
    const timer = setInterval(refreshBoard, REFRESH_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [metric]);

  const areas = [
    "All Areas",
    ...new Set(runners.map((runner) => runner.area)),
  ];

  const filteredRunners =
    area === "All Areas"
      ? runners
      : runners.filter((runner) => runner.area === area);

  // One shape for the podium and table, from the API or the demo data.
  // The live board is the leaderboard endpoint for the chosen tab; if that
  // call failed, the area top list from the summary is used for the area tab.
  const liveRows = liveBoard ?? (metric === "area" ? live?.summary.topByArea : null);
  const board = liveRows
    ? liveRows.map((entry) => ({
        rank: entry.rank,
        name: entry.name,
        place: null,
        value: formatMetricValue(metric, entry.value),
      }))
    : runners.map((runner, index) => ({
        rank: index + 1,
        name: runner.name,
        place: runner.area,
        value: `${runner.territory.toFixed(2)} km²`,
      }));

  const showLive = Boolean(liveRows);
  const columnLabel = METRICS.find((item) => item.key === metric).column;

  const tableRows = showLive
    ? board
    : filteredRunners.map((runner) => board[runners.indexOf(runner)]);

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

                  {API_URL && (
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
                  )}

                  {!showLive && (
                    <select
                      value={area}
                      onChange={(event) => setArea(event.target.value)}
                      aria-label="Filter runners by area"
                    >
                      {areas.map((item) => (
                        <option key={item}>{item}</option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>RANK</th>
                        <th>RUNNER</th>
                        {!showLive && <th>AREA</th>}
                        <th>{showLive ? columnLabel : "TERRITORY"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tableRows.map((row) => (
                        <tr key={`${row.rank}-${row.name}`}>
                          <td>#{String(row.rank).padStart(2, "0")}</td>
                          <td className="runner-name">{row.name}</td>
                          {!showLive && <td>{row.place}</td>}
                          <td className="accent">{row.value}</td>
                        </tr>
                      ))}
                      {showLive && tableRows.length === 0 && (
                        <tr>
                          <td colSpan={3}>No land has been claimed yet.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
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
                {live ? "KARACHI / LIVE TERRITORIES" : "KARACHI / TERRITORY PREVIEW"}
                <span>{live ? "● LIVE" : "● DEMO VIEW"}</span>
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
                <img
                  src="/Map%20.jpg"
                  alt="Karachi territory map preview"
                />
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
              {competitions.map((competition, index) => (
                <article
                  className="competition-card"
                  key={competition.name}
                >
                  <div className="competition-number">
                    0{index + 1} / {competition.type}
                  </div>
                  <h3>{competition.name}</h3>
                  <p>{competition.description}</p>
                  <div className="competition-meta">
                    <span>{competition.date}</span>
                    <span>{competition.runners} RUNNERS</span>
                  </div>
                </article>
              ))}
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
