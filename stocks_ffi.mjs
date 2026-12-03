// The market snapshot behind stocks.gleam: a JSON file of recent price
// history, fetched once when the app starts and then read synchronously by
// the stock built-ins (evaluation can't wait for a network request).
//
// The file holds the same tickers over several timeframes -- a day, a week, a
// month, three months, a year, five years -- and one of them is active at a
// time. The built-ins only ever see the active one, so switching timeframe
// changes what a program is drawing without the program mentioning
// timeframes at all.
//
// The file is data from Yahoo Finance, so nothing here trusts its shape: a
// snapshot that is missing, malformed, or truncated leaves the app with no
// tickers rather than an exception, and the built-ins then report that there
// are none.

import { toList } from "./gleam.mjs";

// {
//   tickers: [{ code, symbol, name, color: [r,g,b] }],
//   ranges:  [{ key, label, session, bars, times: [String],
//               points: [[Int]] }],   // points[ticker][bar]
//   active:  Int,                     // which timeframe the built-ins see
//   hidden:  Set(Int),                // tickers the app's panel has switched off
// }
// or null until a snapshot has loaded.
let snapshot = null;

/// Fetch and install the snapshot, then report whether it worked.
export function load(url, done) {
  if (typeof fetch !== "function") {
    done(false);
    return;
  }
  fetch(url)
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    })
    .then((json) => {
      snapshot = normalize(json);
      done(snapshot !== null);
    })
    .catch((error) => {
      console.error(`Couldn't load the market snapshot ${url}: ${error.message}`);
      done(false);
    });
}

// Check the parsed file over and reduce it to what the built-ins need.
// Returns null if there is nothing usable in it.
function normalize(json) {
  if (!json || !Array.isArray(json.tickers) || !Array.isArray(json.ranges)) {
    return null;
  }

  const tickers = [];
  for (const t of json.tickers) {
    if (!t || typeof t.code !== "string") continue;
    // It has to be a name the language can bind as a constant.
    if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(t.code)) continue;
    if (tickers.some((seen) => seen.code === t.code)) continue;
    tickers.push({
      code: t.code,
      symbol: typeof t.symbol === "string" ? t.symbol : t.code,
      name: typeof t.name === "string" ? t.name : t.code,
      // A ticker the snapshot gives no colour still has to be told apart from
      // the others, so it gets one spaced around the colour wheel.
      color: toColor(t.color) ?? spacedHue(tickers.length),
    });
  }
  if (tickers.length === 0) return null;

  const ranges = [];
  for (const r of json.ranges) {
    const range = toRange(r, tickers);
    if (range !== null) ranges.push(range);
  }
  if (ranges.length === 0) return null;

  return { tickers, ranges, active: 0, hidden: new Set() };
}

// One timeframe, or null if it doesn't cover every ticker with usable
// numbers. Every series is cut to the length of the shortest (and of the list
// of bar labels), so that one ticker with a missing bar can't put the others
// off the time axis.
function toRange(r, tickers) {
  if (!r || typeof r.label !== "string" || !Array.isArray(r.series)) return null;
  if (!Array.isArray(r.times)) return null;
  const times = r.times.filter((t) => typeof t === "string");
  if (times.length !== r.times.length || times.length === 0) return null;

  const points = [];
  for (const ticker of tickers) {
    const s = r.series.find((s) => s && s.code === ticker.code);
    if (!s || !Array.isArray(s.basis_points)) return null;
    const series = s.basis_points.filter(Number.isFinite).map(Math.round);
    if (series.length !== s.basis_points.length || series.length === 0) {
      return null;
    }
    points.push(series);
  }

  const bars = Math.min(times.length, ...points.map((p) => p.length));
  return {
    key: typeof r.key === "string" ? r.key : r.label,
    label: r.label,
    session: typeof r.session === "string" ? r.session : "",
    bars,
    times: times.slice(0, bars),
    points: points.map((p) => p.slice(0, bars)),
  };
}

// A [red, green, blue] from the file, or null if it isn't one.
function toColor(value) {
  if (!Array.isArray(value) || value.length !== 3) return null;
  if (!value.every((n) => Number.isFinite(n))) return null;
  return value.map((n) => Math.min(255, Math.max(0, Math.round(n))));
}

// Full-strength colours a third of the way around the wheel from each other,
// which keeps even a long list of tickers apart.
function spacedHue(index) {
  const h = (index * 137) % 360;
  const rising = Math.round((255 * (h % 60)) / 60);
  const falling = 255 - rising;
  switch (Math.floor(h / 60)) {
    case 0: return [255, rising, 0];
    case 1: return [falling, 255, 0];
    case 2: return [0, 255, rising];
    case 3: return [0, falling, 255];
    case 4: return [rising, 0, 255];
    default: return [255, 0, falling];
  }
}

// The timeframe the built-ins are reading, or null if nothing has loaded.
function active() {
  return snapshot === null ? null : snapshot.ranges[snapshot.active];
}

function isTicker(ticker) {
  return snapshot !== null && ticker >= 0 && ticker < snapshot.tickers.length;
}

/// How many tickers the snapshot holds (0 until one has loaded).
export function tickerCount() {
  return snapshot === null ? 0 : snapshot.tickers.length;
}

/// How many bars each ticker has in the active timeframe. Every ticker has
/// the same number, so a program can walk them all against one time axis.
export function barCount() {
  const range = active();
  return range === null ? 0 : range.bars;
}

/// The name each ticker is bound to in the language ("NVDA", "SP500"), in the
/// order the built-in `stocks()` lists them.
export function tickerCodes() {
  return toList(snapshot === null ? [] : snapshot.tickers.map((t) => t.code));
}

/// A ticker's colour as [red, green, blue]. An index that isn't a ticker gives
/// an empty list, which the built-in reports as an error.
export function colorFor(ticker) {
  if (!isTicker(ticker)) return toList([]);
  return toList(snapshot.tickers[ticker].color);
}

/// The name a ticker is labelled with, or "" if there is no such ticker.
export function codeFor(ticker) {
  if (!isTicker(ticker)) return "";
  return snapshot.tickers[ticker].code;
}

/// How bar number `bar` reads on the time axis of the active timeframe: a
/// time of day over one day ("09:30"), a date over a longer span ("Jun 2026").
/// "" if there is no such bar.
export function clockAt(bar) {
  const range = active();
  if (range === null || bar < 0 || bar >= range.bars) return "";
  return range.times[bar];
}

/// The span the active timeframe covers, as "2026-12-01" or "Dec 1 – Dec 31",
/// or "" if the snapshot didn't say.
export function sessionName() {
  const range = active();
  return range === null ? "" : range.session;
}

/// Hide or show a ticker. The app's panel drives this, and `visibleTickers`
/// (and so the draw language's `stocks()`) follows it. A ticker stays hidden
/// across a change of timeframe.
export function setHidden(ticker, hidden) {
  if (snapshot === null) return;
  if (hidden) snapshot.hidden.add(ticker);
  else snapshot.hidden.delete(ticker);
}

/// The tickers the app's panel is showing, in snapshot order.
export function visibleTickers() {
  if (snapshot === null) return toList([]);
  const shown = [];
  for (let i = 0; i < snapshot.tickers.length; i++) {
    if (!snapshot.hidden.has(i)) shown.push(i);
  }
  return toList(shown);
}

/// Whether a ticker is currently shown.
export function isVisible(ticker) {
  return snapshot !== null && !snapshot.hidden.has(ticker);
}

/// A ticker's series over the active timeframe, in basis points of change
/// from that timeframe's baseline. An index that isn't a ticker gives an
/// empty series rather than an error.
export function seriesFor(ticker) {
  const range = active();
  if (range === null || !isTicker(ticker)) return toList([]);
  return toList(range.points[ticker]);
}

// ── Timeframes ───────────────────────────────────────────────────────────────

/// What each timeframe is called, in the order the app should offer them:
/// "Day", "Week", "Month", "3 Months", "Year", "5 Years".
export function rangeLabels() {
  return toList(snapshot === null ? [] : snapshot.ranges.map((r) => r.label));
}

/// Which timeframe the built-ins are reading, as an index into rangeLabels.
export function activeRange() {
  return snapshot === null ? 0 : snapshot.active;
}

/// Read a different timeframe from here on. An index the snapshot doesn't
/// have changes nothing.
export function setRange(index) {
  if (snapshot === null || index < 0 || index >= snapshot.ranges.length) return;
  snapshot.active = index;
}
