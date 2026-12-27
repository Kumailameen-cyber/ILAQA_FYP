
"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";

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
const KARACHI_CENTER = [24.8607, 67.0011];
// The API scales to zero, so the first request after a quiet time can be slow.
const REQUEST_TIMEOUT_MS = 20000;
// Wait before retry 1, retry 2; every later retry waits RETRY_LATER_MS.
const RETRY_DELAYS_MS = [5000, 10000];
const RETRY_LATER_MS = 30000;

// Wakes the API before the first data load, once per page load (the map and
// the leaderboard share the same call). Errors are ignored: the endpoint may
// not exist yet, and the data loads retry anyway.
let wakeRequest = null;
function wakeApi() {
  wakeRequest ??= fetch(`${API_URL}/api/public/health`, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  }).catch(() => {});
  return wakeRequest;
}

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

const ANONYMOUS_LABEL = "Anonymous profile";

// "ABDUL REHMAN" -> "AR": first letter of the first two words, at most 2.
function ownerInitials(label) {
  return label
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
}

// Where a territory's badge goes: the middle of the shape, or, when that spot
// is outside the land (L or U shapes, holes), the middle of the widest stretch
// of land on the same east-west line. Returns [latitude, longitude].
function badgePoint(territory) {
  const rings = [territory.boundary, ...(territory.holes || [])];
  const outer = territory.boundary;

  // Area-weighted centre of the outer edge (flat degrees are fine at this size).
  let area = 0, cx = 0, cy = 0;
  for (let i = 0; i < outer.length; i++) {
    const a = outer[i], b = outer[(i + 1) % outer.length];
    const cross = a.longitude * b.latitude - b.longitude * a.latitude;
    area += cross;
    cx += (a.longitude + b.longitude) * cross;
    cy += (a.latitude + b.latitude) * cross;
  }
  if (area === 0) return [outer[0].latitude, outer[0].longitude];
  const lng = cx / (3 * area);
  const lat = cy / (3 * area);

  // Where the line at this latitude crosses an edge (holes included).
  const crossings = [];
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      if ((a.latitude > lat) !== (b.latitude > lat)) {
        crossings.push(
          a.longitude + ((lat - a.latitude) / (b.latitude - a.latitude)) * (b.longitude - a.longitude)
        );
      }
    }
  }
  crossings.sort((x, y) => x - y);

  // Pairs of crossings are the stretches of land. Keep the centre if it is on
  // land, otherwise use the middle of the widest stretch.
  let widest = null;
  for (let i = 0; i + 1 < crossings.length; i += 2) {
    const from = crossings[i], to = crossings[i + 1];
    if (lng >= from && lng <= to) return [lat, lng];
    if (!widest || to - from > widest.to - widest.from) widest = { from, to };
  }
  return widest ? [lat, (widest.from + widest.to) / 2] : [outer[0].latitude, outer[0].longitude];
}

const PERSON_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">' +
  '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z"/></svg>';

const escapeHtml = (text) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Leaflet needs the browser, so the map is loaded on the client only.
// OpenStreetMap tiles darkened with CSS, one polygon per territory in the
// owner's colour (30% fill, 2.5 px edge, soft glow), holes cut out, popup with
// owner, area and the shield tag. The camera tours the territories until the
// visitor touches the map; one chip per owner flies to that owner's land.
const TOUR_EVERY_MS = 6000;
const FLY_SECONDS = 1.5;
const TOUR_ZOOM = 16;

const TerritoryMap = dynamic(
  async () => {
    const { MapContainer, TileLayer, Polygon, Marker, Popup, ZoomControl } = await import("react-leaflet");
    const { divIcon, latLngBounds } = await import("leaflet");

    const toRing = (ring) => ring.map((p) => [p.latitude, p.longitude]);
    const boundsOf = (t) => latLngBounds(toRing(t.boundary));
    const boundsOfAll = (list) => latLngBounds(list.flatMap((t) => toRing(t.boundary)));
    const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Moves the camera to some land: a smooth fly, or a plain jump when the
    // visitor prefers reduced motion.
    function goTo(map, bounds) {
      const options = { padding: [40, 40], maxZoom: TOUR_ZOOM };
      if (reducedMotion()) map.fitBounds(bounds, { ...options, animate: false });
      else map.flyToBounds(bounds, { ...options, duration: FLY_SECONDS });
    }

    // One chip per owner. The API sends the most recently changed land first,
    // so the first territory of an owner is the one the chip flies to.
    function ownerChips(territories) {
      const seen = new Map();
      territories.forEach((t, index) => {
        if (!seen.has(t.ownerLabel)) seen.set(t.ownerLabel, { label: t.ownerLabel, colorHex: t.colorHex, index });
      });
      return [...seen.values()];
    }

    // Round badge with a crown above: owner initials, or a person icon for
    // "Anonymous profile". The border is the owner's colour.
    function ownerIcon(t) {
      const inside =
        t.ownerLabel === ANONYMOUS_LABEL ? PERSON_ICON : escapeHtml(ownerInitials(t.ownerLabel));
      return divIcon({
        className: "owner-badge-wrap",
        html:
          `<div class="owner-badge" style="border-color:${escapeHtml(t.colorHex)}">` +
          `<span class="owner-crown" aria-hidden="true">♛</span>${inside}</div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
        popupAnchor: [0, -20],
      });
    }

    function TerritoryPopup({ t }) {
      return (
        <Popup className="territory-popup">
          <div className="popup-body" style={{ borderLeftColor: t.colorHex }}>
            <strong className="popup-owner">{t.ownerLabel}</strong>
            <span className="popup-area">{formatArea(t.areaSquareMeters)}</span>
            <span className={`popup-chip ${t.isShielded ? "shielded" : "vulnerable"}`}>
              {t.isShielded ? "SHIELDED" : "VULNERABLE"}
            </span>
          </div>
        </Popup>
      );
    }

    return function LeafletTerritoryMap({ territories }) {
      const [map, setMap] = useState(null);
      const [active, setActive] = useState(null); // "all", or an owner label
      const [touring, setTouring] = useState(true);
      const latest = useRef(territories);
      latest.current = territories;

      // Stops the tour for good as soon as the visitor drags, zooms or clicks.
      useEffect(() => {
        if (!map) return;
        const stop = () => setTouring(false);
        const container = map.getContainer();
        const events = ["pointerdown", "wheel", "touchstart", "dblclick", "keydown"];
        events.forEach((name) => container.addEventListener(name, stop, { passive: true }));
        return () => events.forEach((name) => container.removeEventListener(name, stop));
      }, [map]);

      // Opening move: the most recent territory (reduced motion: show all land
      // once and stay there). Runs once, when the first territories arrive; the
      // minute refresh never moves the map again.
      const opened = useRef(false);
      useEffect(() => {
        if (!map || opened.current || territories.length === 0) return;
        opened.current = true;
        if (reducedMotion()) {
          map.fitBounds(boundsOfAll(territories), { padding: [40, 40], maxZoom: TOUR_ZOOM, animate: false });
          setActive("all");
          setTouring(false);
        } else {
          goTo(map, boundsOf(territories[0]));
          setActive(territories[0].ownerLabel);
        }
      }, [map, territories]);

      // The tour: every 6 s fly to the next territory.
      useEffect(() => {
        if (!map || !touring || reducedMotion()) return;
        let next = 1;
        const timer = setInterval(() => {
          const list = latest.current;
          if (list.length < 2) return;
          const t = list[next % list.length];
          next += 1;
          goTo(map, boundsOf(t));
          setActive(t.ownerLabel);
        }, TOUR_EVERY_MS);
        return () => clearInterval(timer);
      }, [map, touring]);

      const flyToOwner = (chip) => {
        setTouring(false);
        setActive(chip.label);
        goTo(map, boundsOf(territories[chip.index]));
      };

      const showAll = () => {
        setTouring(false);
        setActive("all");
        map.fitBounds(boundsOfAll(territories), {
          padding: [40, 40],
          maxZoom: TOUR_ZOOM,
          animate: !reducedMotion(),
        });
      };

      return (
        <>
          {territories.length > 0 && (
            <div className="map-chips" role="group" aria-label="Jump to an owner">
              <button
                type="button"
                className={`map-chip${active === "all" ? " active" : ""}`}
                onClick={showAll}
              >
                All
              </button>
              {ownerChips(territories).map((chip) => (
                <button
                  type="button"
                  key={chip.label}
                  title={chip.label}
                  className={`map-chip${active === chip.label ? " active" : ""}`}
                  onClick={() => flyToOwner(chip)}
                >
                  <span className="map-chip-dot" style={{ background: chip.colorHex }} />
                  {chip.label === ANONYMOUS_LABEL ? "Anonymous" : ownerInitials(chip.label)}
                </button>
              ))}
            </div>
          )}
          <div className="map-stage">
            <MapContainer
              ref={setMap}
              center={KARACHI_CENTER}
              zoom={11}
              maxZoom={19}
              zoomControl={false}
              className="territory-map"
              aria-label="Karachi territories"
            >
              <TileLayer
                url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution="&copy; OpenStreetMap contributors"
                maxZoom={19}
              />
              <ZoomControl position="bottomright" />
              {/* Glow: a wider, faint stroke under each territory. */}
              {territories.map((t, index) => (
                <Polygon
                  key={`glow-${index}`}
                  positions={[toRing(t.boundary), ...(t.holes || []).map(toRing)]}
                  pathOptions={{ color: t.colorHex, weight: 9, opacity: 0.18, fill: false, interactive: false }}
                />
              ))}
              {territories.map((t, index) => (
                <Polygon
                  key={index}
                  positions={[toRing(t.boundary), ...(t.holes || []).map(toRing)]}
                  pathOptions={{ color: t.colorHex, weight: 2.5, fillColor: t.colorHex, fillOpacity: 0.3 }}
                >
                  <TerritoryPopup t={t} />
                </Polygon>
              ))}
              {territories.map((t, index) => (
                <Marker key={`badge-${index}`} position={badgePoint(t)} icon={ownerIcon(t)}>
                  <TerritoryPopup t={t} />
                </Marker>
              ))}
            </MapContainer>
          </div>
        </>
      );
    };
  },
  { ssr: false, loading: () => <div className="live-status">Loading map…</div> }
);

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
    let firstRun = true;
    setData(null);
    setWaking(false);

    async function run() {
      if (firstRun) {
        firstRun = false;
        await wakeApi();
        if (stopped) return;
      }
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
function LiveStatus({ waking, skeleton = true }) {
  if (!API_URL) {
    return <p className="live-status">Live data is not configured.</p>;
  }
  return (
    <div className="live-status" role="status">
      {skeleton && <div className="skeleton" />}
      {skeleton && <div className="skeleton short" />}
      <p>{waking ? "Live data is waking up, retrying…" : "Connecting to live data…"}</p>
    </div>
  );
}

function Arrow() {
  return <span aria-hidden="true">↗</span>;
}

const MIN_ROWS = 8; // ranks 4-8 on desktop (rank 1-3 are the podium)
const COUNT_UP_MS = 900;

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// True once the element has scrolled into view (and stays true).
function useInView(ref) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || seen) return undefined;
    if (!("IntersectionObserver" in window)) {
      setSeen(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, seen]);
  return seen;
}

// A value that counts up from 0 once, the first time it is shown. Later
// refreshes just show the new number.
function CountUp({ metric, value, play }) {
  const [counting, setCounting] = useState(() => !prefersReducedMotion());
  const [current, setCurrent] = useState(0);
  const started = useRef(false);

  useEffect(() => {
    if (!play || !counting || started.current) return undefined;
    started.current = true;
    const begin = performance.now();
    let frame;
    function step(time) {
      const progress = Math.min((time - begin) / COUNT_UP_MS, 1);
      setCurrent(value * (1 - (1 - progress) ** 3));
      if (progress < 1) frame = requestAnimationFrame(step);
      else setCounting(false);
    }
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play]);

  return formatMetricValue(metric, counting ? current : value);
}

function PersonIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z" />
    </svg>
  );
}

// Round badge: initials, or a person icon for "Anonymous profile". The ring is
// the runner's colour.
function RunnerBadge({ runner, large }) {
  return (
    <span
      className={`badge${large ? " large" : ""}`}
      style={{ "--ring": runner.colorHex }}
    >
      {runner.name === ANONYMOUS_LABEL ? <PersonIcon /> : ownerInitials(runner.name)}
    </span>
  );
}

function PodiumStep({ runner, rank, metric, play }) {
  if (!runner) {
    return (
      <div className={`podium-step podium-${rank} open`}>
        <div className="step-info" />
        <div className="step-base">Open spot</div>
      </div>
    );
  }
  return (
    <article className={`podium-step podium-${rank}`}>
      <div className="step-info">
        {rank === 1 && <span className="crown" aria-hidden="true">♛</span>}
        <RunnerBadge runner={runner} large />
        <h3 className="step-name">{runner.name}</h3>
        <strong className="step-value">
          <CountUp metric={metric} value={runner.value} play={play} />
        </strong>
      </div>
      <div className="step-base">{rank}</div>
    </article>
  );
}

function MetricSwitch({ metric, onChange }) {
  const index = METRICS.findIndex((item) => item.key === metric);
  return (
    <div className="metric-switch" role="group" aria-label="Leaderboard">
      <span
        className="metric-bubble"
        aria-hidden="true"
        style={{ transform: `translateX(${index * 100}%)` }}
      />
      {METRICS.map((item) => (
        <button
          key={item.key}
          type="button"
          aria-pressed={metric === item.key}
          onClick={() => onChange(item.key)}
        >
          {item.tab}
        </button>
      ))}
    </div>
  );
}

// One table row. Without a runner it is an open spot. The bar is this value
// next to the leader's.
function RankRow({ rank, runner, leaderValue, metric, play }) {
  const top3 = rank <= 3 ? " top3" : "";
  if (!runner) {
    return (
      <li className={`rank-row open${top3}`}>
        <span className="rank-no">{String(rank).padStart(2, "0")}</span>
        <span className="badge" />
        <span className="rank-name">Open spot. Run a loop to claim it.</span>
      </li>
    );
  }
  const share = leaderValue > 0 ? Math.min(runner.value / leaderValue, 1) : 0;
  return (
    <li className={`rank-row${top3}`}>
      <span className="rank-no">{String(rank).padStart(2, "0")}</span>
      <RunnerBadge runner={runner} />
      <span className="rank-name">{runner.name}</span>
      <span className="rank-value">
        <CountUp metric={metric} value={runner.value} play={play} />
      </span>
      <span className="rank-bar" aria-hidden="true">
        <span style={{ "--share": share }} />
      </span>
    </li>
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
    value: entry.value,
    colorHex: entry.colorHex,
  }));
  const boardRef = useRef(null);
  const boardInView = useInView(boardRef);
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

            <div className={`elite-layout${boardInView ? " in-view" : ""}`} ref={boardRef}>
              <div className="podium">
                {liveBoard
                  ? [2, 1, 3].map((place) => (
                      <PodiumStep
                        key={`${metric}-${place}`}
                        runner={board[place - 1]}
                        rank={place}
                        metric={metric}
                        play={boardInView}
                      />
                    ))
                  : [2, 1, 3].map((place) => (
                      <div key={place} className={`podium-step podium-${place}`}>
                        <div className="step-info" />
                        <div className="skeleton step" style={{ height: place === 1 ? 150 : place === 2 ? 105 : 75 }} />
                      </div>
                    ))}
              </div>

              <div className="rankings-panel">
                <div className="rankings-heading">
                  <h3>TOP RUNNERS ↗</h3>
                  <MetricSwitch metric={metric} onChange={setMetric} />
                </div>

                {liveBoard ? (
                  <ol className="rank-list" aria-label={`Top runners by ${columnLabel.toLowerCase()}`}>
                    {Array.from({ length: Math.max(MIN_ROWS, board.length) }, (_, i) => (
                      <RankRow
                        key={`${metric}-${i}`}
                        rank={i + 1}
                        runner={board[i]}
                        leaderValue={board[0]?.value ?? 0}
                        metric={metric}
                        play={boardInView}
                      />
                    ))}
                  </ol>
                ) : (
                  <>
                    {[0, 1, 2, 3, 4].map((i) => (
                      <div key={i} className="skeleton row" />
                    ))}
                    <LiveStatus waking={boardWaking} skeleton={false} />
                  </>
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
                </>
              ) : (
                <LiveStatus waking={mapWaking} />
              )}

              <div className="map-footer">
                <div>
                  {live && (
                    <>
                      <p className="map-totals">
                        {live.summary.territoryCount} territories ·{" "}
                        {live.summary.runnersWithLand} runners ·{" "}
                        {formatArea(live.summary.totalAreaSquareMeters)}
                      </p>
                      <p className="map-updated">
                        {formatUpdated(live.summary.lastUpdatedUtc, now)}
                      </p>
                    </>
                  )}
                </div>
                <div className="map-overlay">
                  EXPLORE THE STREETS <Arrow />
                </div>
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
