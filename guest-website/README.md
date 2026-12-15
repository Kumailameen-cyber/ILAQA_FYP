# ILAQA Guest Website

A simple Next.js frontend for the ILAQA Final Year Project.

## Start in VS Code
1. Install Node.js (version 20 or newer).
2. Open this folder in VS Code.
3. Open Terminal > New Terminal.
4. Run `npm install`.
5. Run `npm run dev`.
6. Visit http://localhost:3000.

## Only three main code files
- `app/page.js`: all sections, live data loading, theme switch and navigation.
- `app/globals.css`: colors, layout and mobile styling.
- `app/layout.js`: common Next.js layout and page title.

## What works
- Public Home, Explore Map, Leaderboard, Competitions, How It Works sections
- Dark/light mode saved in the browser
- Leaderboard tabs: area, distance, territories
- Mobile navigation

## Connecting to the ILAQA API (FR-24)
Set one environment variable, `NEXT_PUBLIC_API_URL`, to the API address, for example
`NEXT_PUBLIC_API_URL=https://your-api.example.com` in `guest-website/.env.local`
(git-ignored), then restart `npm run dev`. On a host such as Vercel, add it in the project's
environment variables and rebuild (`NEXT_PUBLIC_` values are fixed at build time).

The page then reads `GET /api/public/territories` and `GET /api/public/summary` once a minute:
the map shows the real territories and the leaderboard shows the real top 10.
There is no demo data. While the API is starting up (it scales to zero) the page shows
"Connecting to live data…" and then "Live data is waking up, retrying…", and retries after
5 s, 10 s, then every 30 s. If the variable is not set, the page says live data is not configured.

The API only answers browsers from the origins listed in its `Cors:GuestWebsiteOrigins`
setting (Azure: `Cors__GuestWebsiteOrigins__0=https://your-site.example.com`). Add the website's
address there, or the browser will block the requests.

## What is not connected yet
- Zone and Distance races, neighbourhood names, streaks and the live finished-claim feed (FYP-II).
- No authentication is required for the guest website.
