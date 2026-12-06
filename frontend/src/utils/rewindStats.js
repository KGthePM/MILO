// MILO Rewind — the year-in-review numbers. Pure functions over every row of
// all four content types; the story (components/rewind/) only renders what
// this returns, so every card can be reasoned about from here.
//
// Only `status='watched'` rows are the year. To-watch rows feed one card
// (watchlist guilt) and nothing else, the same rule the AI layer follows.
//
// Dating a row: `date_watched` is the truth. A watched row without one falls
// back to `created_at`, but only when it isn't part of a bulk import — a
// Goodreads or Letterboxd import stamps hundreds of old titles with today's
// created_at, and counting those would claim you read 300 books this week.
// Any single day with IMPORT_DAY_MIN or more undated rows is treated as an
// import and dropped.

import { computeInsights } from './genreInsights';
import { CONTENT_TYPE_KEYS } from './contentTypes';

export const REWIND_MIN = 10;
const IMPORT_DAY_MIN = 15;
export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const MONTH_INITIALS = MONTH_NAMES.map((m) => m[0]);

// December is this year's Rewind; January still belongs to last year's.
export function rewindYearFor(now = new Date()) {
  return now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
}

// When the home banner shows: Dec 1 through Jan 15.
export function isRewindSeason(now = new Date()) {
  const m = now.getMonth();
  return m === 11 || (m === 0 && now.getDate() <= 15);
}

// 'YYYY-MM-DD' is a calendar date, not an instant — parse it as local time or
// a west-of-UTC user sees Jan 1 logged on Dec 31.
function parseDay(s) {
  if (typeof s !== 'string') return null;
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

function parseInstant(s) {
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const isWatched = (r) => (r.status || 'watched') === 'watched';
const trim = (v) => (typeof v === 'string' ? v.trim() : '');
const num = (v) => (Number(v) > 0 ? Number(v) : 0);

function dayOfYear(d) {
  const start = new Date(d.getFullYear(), 0, 1);
  return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - start) / 86400000);
}

// Attach a date to every watched row, dropping undated bulk imports.
function dateRows(rowsByType) {
  const dated = [];
  const fallback = [];
  CONTENT_TYPE_KEYS.forEach((type) => {
    (rowsByType[type] || []).filter(isWatched).forEach((row) => {
      const d = parseDay(row.date_watched);
      if (d) dated.push({ row, type, date: d });
      else {
        const c = parseInstant(row.created_at);
        if (c) fallback.push({ row, type, date: new Date(c.getFullYear(), c.getMonth(), c.getDate()) });
      }
    });
  });
  const perDay = new Map();
  fallback.forEach((e) => perDay.set(dayKey(e.date), (perDay.get(dayKey(e.date)) || 0) + 1));
  return dated.concat(fallback.filter((e) => perDay.get(dayKey(e.date)) < IMPORT_DAY_MIN));
}

function topBy(entries, field, minN = 2) {
  const groups = new Map();
  entries.forEach(({ row }) => {
    const key = trim(row[field]);
    if (!key) return;
    const g = groups.get(key) || { name: key, n: 0, sum: 0, rated: 0 };
    g.n += 1;
    if (typeof row.rating === 'number') { g.sum += row.rating; g.rated += 1; }
    groups.set(key, g);
  });
  const best = [...groups.values()]
    .filter((g) => g.n >= minN)
    .sort((a, b) => b.n - a.n || (b.rated ? b.sum / b.rated : 0) - (a.rated ? a.sum / a.rated : 0))[0];
  return best ? { name: best.name, count: best.n, avg: best.rated ? best.sum / best.rated : null } : null;
}

// The genre whose share of this year most outgrew its share of every year
// before it. Needs real history to mean anything, so it stays quiet for
// libraries that only started this year.
function newObsession(yearEntries, priorEntries) {
  if (priorEntries.length < 10 || yearEntries.length < 6) return null;
  const share = (list) => {
    const m = new Map();
    list.forEach(({ row }) => {
      const g = trim(row.genre);
      if (g) m.set(g, (m.get(g) || 0) + 1);
    });
    return m;
  };
  const now = share(yearEntries);
  const before = share(priorEntries);
  let best = null;
  now.forEach((n, genre) => {
    if (n < 3) return;
    const nowShare = n / yearEntries.length;
    const prevShare = (before.get(genre) || 0) / priorEntries.length;
    const lift = nowShare - prevShare;
    if (lift > 0.05 && (!best || lift > best.lift)) best = { genre, count: n, nowShare, prevShare, lift };
  });
  return best;
}

function longestStreak(daySet, year) {
  let best = { len: 0, end: null };
  let run = 0;
  const days = isLeap(year) ? 366 : 365;
  for (let i = 0; i < days; i++) {
    if (daySet.has(i)) {
      run += 1;
      if (run > best.len) best = { len: run, end: i };
    } else run = 0;
  }
  if (!best.len) return null;
  const end = new Date(year, 0, 1 + best.end);
  const start = new Date(year, 0, 1 + best.end - best.len + 1);
  return { days: best.len, start, end };
}

function rankTop(entries, limit = 5) {
  return [...entries]
    .filter(({ row }) => typeof row.rating === 'number')
    .sort((a, b) => b.row.rating - a.row.rating || b.date - a.date)
    .slice(0, limit)
    .map(({ row }) => row);
}

/**
 * @param {Record<string, object[]>} rowsByType  every row per type, any status
 * @param {number} year
 * @param {Date} [now]
 */
export function computeRewind(rowsByType, year, now = new Date()) {
  const all = dateRows(rowsByType);
  const entries = all.filter((e) => e.date.getFullYear() === year).sort((a, b) => a.date - b.date);
  const prior = all.filter((e) => e.date.getFullYear() < year);
  const total = entries.length;
  const daysInYear = isLeap(year) ? 366 : 365;
  const inProgress = year === now.getFullYear() && !(now.getMonth() === 11 && now.getDate() === 31);

  const byType = Object.fromEntries(CONTENT_TYPE_KEYS.map((k) => [k, entries.filter((e) => e.type === k)]));
  const counts = Object.fromEntries(CONTENT_TYPE_KEYS.map((k) => [k, byType[k].length]));
  const leadType = CONTENT_TYPE_KEYS.reduce((a, b) => (counts[b] > counts[a] ? b : a), CONTENT_TYPE_KEYS[0]);

  // --- Calendar ------------------------------------------------------------
  // Per day: how many, and which type owned it (ties go to registry order).
  const days = Array.from({ length: daysInYear }, () => ({ n: 0, types: {} }));
  entries.forEach(({ date, type }) => {
    const d = days[dayOfYear(date)];
    d.n += 1;
    d.types[type] = (d.types[type] || 0) + 1;
  });
  const calendar = days.map((d) => ({
    n: d.n,
    type: d.n ? CONTENT_TYPE_KEYS.reduce((a, b) => ((d.types[b] || 0) > (d.types[a] || 0) ? b : a)) : null,
  }));
  const months = MONTH_NAMES.map((name, i) => ({ name, n: entries.filter((e) => e.date.getMonth() === i).length }));
  const busiestMonth = months.reduce((a, b) => (b.n > a.n ? b : a), months[0]);
  const activeDays = new Set(entries.map((e) => dayOfYear(e.date)));
  let busiestDay = null;
  calendar.forEach((d, i) => {
    if (d.n >= 2 && (!busiestDay || d.n > busiestDay.n)) busiestDay = { n: d.n, date: new Date(year, 0, 1 + i) };
  });

  // --- Taste -----------------------------------------------------------------
  // Genre insights over the whole year at once; the type-specific ones
  // (director, decade…) are left out because a mixed list can't support them.
  const yearRows = entries.map((e) => e.row);
  const ins = computeInsights(yearRows, 'movie');
  const taste = {
    signature: ins.signature || null,
    mostLogged: ins.mostLogged || null,
    hiddenGem: ins.hiddenGem || null,
    toughest: ins.toughest || null,
    genreCount: new Set(yearRows.map((r) => trim(r.genre)).filter(Boolean)).size,
  };
  const obsession = newObsession(entries, prior);

  const people = [
    { type: 'movie', role: 'director', noun: 'film', who: topBy(byType.movie, 'director') },
    { type: 'podcast', role: 'host', noun: 'show', who: topBy(byType.podcast, 'host') },
    { type: 'book', role: 'author', noun: 'book', who: topBy(byType.book, 'author') },
  ].filter((p) => p.who);

  // --- Ratings ---------------------------------------------------------------
  const rated = entries.filter((e) => typeof e.row.rating === 'number');
  const avgRating = rated.length ? rated.reduce((s, e) => s + e.row.rating, 0) / rated.length : null;
  const perfect = rated.filter((e) => e.row.rating >= 10).map((e) => e.row);
  const lowest = rated.length >= 5
    ? [...rated].sort((a, b) => a.row.rating - b.row.rating || a.date - b.date)[0]
    : null;

  const top = Object.fromEntries(CONTENT_TYPE_KEYS.map((k) => [k, rankTop(byType[k])]));
  const topOverall = rankTop(entries, 1)[0] || null;

  // --- Volume ----------------------------------------------------------------
  // Only what MILO actually stores. No invented runtimes.
  const volume = {
    episodes: byType.tv.reduce((s, e) => s + num(e.row.total_episodes), 0),
    seasons: byType.tv.reduce((s, e) => s + num(e.row.num_seasons), 0),
    podcastEpisodes: byType.podcast.reduce((s, e) => s + num(e.row.episodes_heard), 0),
    pages: byType.book.reduce((s, e) => s + (num(e.row.page_count) || num(e.row.pages_read)), 0),
    films: counts.movie,
  };

  // --- Watchlist ---------------------------------------------------------------
  const waiting = CONTENT_TYPE_KEYS.flatMap((type) =>
    (rowsByType[type] || [])
      .filter((r) => r.status === 'to_watch')
      .map((row) => ({ row, type, added: parseInstant(row.created_at) }))
      .filter((e) => e.added),
  ).sort((a, b) => a.added - b.added);
  const watchlist = {
    size: waiting.length,
    oldest: waiting[0] || null,
    addedThisYear: waiting.filter((e) => e.added.getFullYear() === year).length,
  };

  return {
    year,
    inProgress,
    total,
    eligible: total >= REWIND_MIN,
    counts,
    leadType,
    calendar,
    months,
    busiestMonth: busiestMonth.n ? busiestMonth : null,
    busiestDay,
    activeDays: activeDays.size,
    streak: longestStreak(activeDays, year),
    taste,
    obsession,
    people,
    avgRating,
    perfect,
    lowest: lowest ? lowest.row : null,
    top,
    topOverall,
    volume,
    watchlist,
  };
}
