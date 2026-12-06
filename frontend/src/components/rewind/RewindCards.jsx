import { useEffect, useState } from 'react';
import { motion, animate, useMotionValue, useTransform, useReducedMotion } from 'framer-motion';
import { RotateCcw, X } from 'lucide-react';
import YearDots from './YearDots';
import CoverArt from '../shared/CoverArt';
import { CONTENT_TYPES, CONTENT_TYPE_KEYS, accentFor, iconFor } from '../../utils/contentTypes';
import { REWIND_MIN, MONTH_NAMES } from '../../utils/rewindStats';
import { REWIND_MS } from '../../utils/neonHorizon';

// The cards of MILO Rewind. Each one says one thing. Big type straight on the
// scrimmed canvas rather than boxed panels — the scrim is a plain gradient, so
// nothing here pays for backdrop-filter over a moving backdrop (DESIGN.md §2).
//
// Motion: transform and opacity only, every entrance stagger capped at
// ~0.35s total, and framer-motion's own reduced-motion hook everywhere it
// animates.

// Full literal strings — Tailwind can't see interpolated class names. The
// stacked year bar is the only place a type colour fills a solid block.
const BAR = {
  movie: 'bg-neon-cyan',
  tv: 'bg-neon-magenta',
  podcast: 'bg-neon-purple',
  book: 'bg-neon-orange',
};

const fmt1 = (n) => (Math.round(n * 10) / 10).toFixed(1);
const shortDate = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const pluralize = (n, one, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

// Noun per type for counts ("62 movies", "8 series").
const COUNT_NOUN = {
  movie: ['movie', 'movies'],
  tv: ['series', 'series'],
  podcast: ['podcast', 'podcasts'],
  book: ['book', 'books'],
};
const countLabel = (type, n) => pluralize(n, COUNT_NOUN[type][0], COUNT_NOUN[type][1]);

// --- Pieces ----------------------------------------------------------------

function Eyebrow({ children }) {
  return <p className="font-mono text-[11px] sm:text-xs uppercase tracking-[0.3em] text-white/50 mb-3">{children}</p>;
}

function Rise({ as = 'div', delay = 0, children, className = '' }) {
  const reduce = useReducedMotion();
  const Tag = as === 'li' ? motion.li : motion.div;
  return (
    <Tag
      initial={reduce ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(delay, 0.35), duration: 0.4, ease: 'easeOut' }}
      className={className}
    >
      {children}
    </Tag>
  );
}

// Counts up without re-rendering React on every frame: the MotionValue writes
// straight to the text node.
function CountUp({ value, duration = 1.4, decimals = 0 }) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(reduce ? value : 0);
  const text = useTransform(mv, (v) =>
    decimals ? v.toFixed(decimals) : Math.round(v).toLocaleString(),
  );
  useEffect(() => {
    if (reduce) { mv.set(value); return undefined; }
    const controls = animate(mv, value, { duration, ease: [0.16, 1, 0.3, 1] });
    return () => controls.stop();
  }, [value, duration, reduce, mv]);
  return <motion.span>{text}</motion.span>;
}

function TypeTag({ type }) {
  const A = accentFor(type);
  const Icon = iconFor(type);
  return <Icon size={14} className={`${A.text} shrink-0`} aria-hidden="true" />;
}

// --- Intro -----------------------------------------------------------------

// A VCR counter running backwards from Dec 31 to Jan 1 over the length of the
// canvas rewind, then flipping to PLAY.
function VcrCounter({ year, onDone }) {
  const reduce = useReducedMotion();
  const last = new Date(year, 11, 31);
  const days = Math.round((last - new Date(year, 0, 1)) / 86400000);
  const mv = useMotionValue(reduce ? 0 : days);
  const label = useTransform(mv, (v) => {
    const d = new Date(year, 0, 1 + Math.round(v));
    return `${d.toLocaleDateString('en-US', { month: 'short' }).toUpperCase()} ${String(d.getDate()).padStart(2, '0')} ${year}`;
  });
  const [playing, setPlaying] = useState(reduce);

  useEffect(() => {
    if (reduce) { onDone?.(); return undefined; }
    // The counter waits out the brake, then spins back during the reverse run.
    const controls = animate(mv, 0, {
      delay: (REWIND_MS * 0.14) / 1000,
      duration: (REWIND_MS * 0.7) / 1000,
      ease: [0.45, 0, 0.2, 1],
      onComplete: () => { setPlaying(true); onDone?.(); },
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="font-mono text-sm sm:text-base tracking-[0.25em] text-white/80 flex items-center justify-center gap-3">
      <span className={playing ? 'text-neon-cyan' : 'text-neon-magenta'}>{playing ? '▶ PLAY' : '◀◀ REW'}</span>
      <motion.span>{label}</motion.span>
    </div>
  );
}

export function IntroCard({ year, inProgress, loading, onCounterDone }) {
  return (
    <div className="text-center">
      <Rise>
        <p className="font-mono text-xs tracking-[0.5em] text-white/50 mb-4">MILO</p>
      </Rise>
      <Rise delay={0.1}>
        <h1 className="text-6xl sm:text-7xl font-black tracking-tight leading-none mb-2">
          <span className="neon-text-cyan">RE</span>
          <span className="neon-text-magenta">WIND</span>
        </h1>
        <p className="text-5xl sm:text-6xl font-black text-white/90 tracking-tight mb-8">{year}</p>
      </Rise>
      <VcrCounter year={year} onDone={onCounterDone} />
      <p className="mt-8 text-sm text-white/50 h-5">
        {loading ? 'Finding the tape…' : inProgress ? 'Your year so far, played back.' : 'Your year, played back.'}
      </p>
    </div>
  );
}

// --- Not enough yet ----------------------------------------------------------

export function NotEnoughCard({ year, total, onClose }) {
  const left = Math.max(1, REWIND_MIN - total);
  return (
    <div className="text-center max-w-sm mx-auto">
      <Eyebrow>Rewind {year}</Eyebrow>
      <h2 className="text-3xl sm:text-4xl font-bold text-white leading-tight mb-4">The tape's still short.</h2>
      <p className="text-white/70 leading-relaxed mb-8">
        {total
          ? `${pluralize(total, 'title')} logged with a ${year} date so far. Log ${left} more and MILO will have a year to play back.`
          : `Nothing in your library is dated ${year} yet. Log what you watch, hear and read, and MILO will have a year to play back.`}
      </p>
      <button
        type="button"
        onClick={onClose}
        className="px-5 py-2.5 rounded-xl border border-white/20 bg-white/10 hover:bg-white/15 text-white font-semibold transition-colors"
      >
        Back to MILO
      </button>
    </div>
  );
}

// --- Total -------------------------------------------------------------------

export function TotalCard({ r }) {
  const reduce = useReducedMotion();
  const present = CONTENT_TYPE_KEYS.filter((k) => r.counts[k] > 0);
  return (
    <div>
      <Eyebrow>{r.inProgress ? `${r.year}, so far` : `${r.year}`}</Eyebrow>
      <h2 className="text-2xl sm:text-3xl font-semibold text-white/80 mb-1">You logged</h2>
      <p className="text-8xl sm:text-9xl font-black text-white leading-none tracking-tight mb-1">
        <CountUp value={r.total} />
      </p>
      <p className="text-2xl sm:text-3xl font-semibold text-white/80 mb-10">things you loved, liked, or sat through.</p>

      {/* One bar, four colours: the year by content type. Each segment grows
          from the left in turn. */}
      <div className="flex h-3 w-full rounded-full overflow-hidden bg-white/5 mb-5">
        {present.map((k, i) => (
          <motion.div
            key={k}
            className={`${BAR[k]} h-full origin-left`}
            style={{ width: `${(r.counts[k] / r.total) * 100}%` }}
            initial={reduce ? false : { scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ delay: 0.9 + i * 0.1, duration: 0.5, ease: 'easeOut' }}
          />
        ))}
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-3">
        {present.map((k, i) => (
          <Rise as="li" key={k} delay={1 + i * 0.08} className="flex items-center gap-2 text-white/80">
              <TypeTag type={k} />
              <span className="font-semibold text-white">{r.counts[k].toLocaleString()}</span>
              <span className="text-white/60 text-sm truncate">
                {COUNT_NOUN[k][r.counts[k] === 1 ? 0 : 1]} {CONTENT_TYPES[k].verb.toLowerCase()}
              </span>
          </Rise>
        ))}
      </ul>
    </div>
  );
}

// --- The year as light ----------------------------------------------------------

export function CalendarCard({ r }) {
  return (
    <div>
      <Eyebrow>The year as light</Eyebrow>
      <h2 className="text-2xl sm:text-3xl font-bold text-white leading-tight mb-6">
        {r.activeDays.toLocaleString()} days with something on.
      </h2>
      <YearDots year={r.year} calendar={r.calendar} busiestMonth={r.busiestMonth} />
      <div className="mt-6 space-y-2 text-white/70">
        {r.busiestMonth && (
          <Rise delay={0.3}>
            <p>
              <span className="text-white font-semibold">{r.busiestMonth.name}</span> was the big one —{' '}
              {pluralize(r.busiestMonth.n, 'title')} logged.
            </p>
          </Rise>
        )}
        {r.streak && r.streak.days >= 3 && (
          <Rise delay={0.35}>
            <p>
              Longest run: <span className="text-white font-semibold">{r.streak.days} days in a row</span>,{' '}
              {shortDate(r.streak.start)} – {shortDate(r.streak.end)}.
            </p>
          </Rise>
        )}
        {r.busiestDay && r.busiestDay.n >= 3 && (
          <Rise delay={0.35}>
            <p>
              On {shortDate(r.busiestDay.date)} you logged <span className="text-white font-semibold">{r.busiestDay.n}</span>. Some days are like that.
            </p>
          </Rise>
        )}
      </div>
    </div>
  );
}

// --- Signature ---------------------------------------------------------------

export function SignatureCard({ r }) {
  const { signature, mostLogged, genreCount } = r.taste;
  const lead = signature || mostLogged;
  return (
    <div>
      <Eyebrow>{signature ? 'Your signature' : 'Your most-logged genre'}</Eyebrow>
      <Rise delay={0.05}>
        <p className="text-5xl sm:text-6xl font-black leading-[1.05] neon-text-magenta text-white break-words mb-4">
          {lead.value}
        </p>
      </Rise>
      <Rise delay={0.15}>
        <p className="text-white/70 text-lg mb-8">{lead.caption}</p>
      </Rise>
      <div className="space-y-3 text-white/70">
        {signature && mostLogged && mostLogged.value !== signature.value && (
          <Rise delay={0.25}>
            <p>
              You logged the most <span className="text-white font-semibold">{mostLogged.value}</span>, but you rated{' '}
              <span className="text-white font-semibold">{signature.value}</span> higher.
            </p>
          </Rise>
        )}
        {genreCount >= 2 && (
          <Rise delay={0.3}>
            <p>{pluralize(genreCount, 'genre')} in all.</p>
          </Rise>
        )}
      </div>
    </div>
  );
}

// --- New this year -------------------------------------------------------------

export function ObsessionCard({ r }) {
  const o = r.obsession;
  const pct = (x) => Math.round(x * 100);
  return (
    <div>
      <Eyebrow>New this year</Eyebrow>
      <h2 className="text-2xl sm:text-3xl font-semibold text-white/80 mb-3">{r.year} was when you got into</h2>
      <Rise delay={0.1}>
        <p className="text-5xl sm:text-6xl font-black leading-[1.05] neon-text-cyan text-white break-words mb-8">{o.genre}</p>
      </Rise>
      <Rise delay={0.2}>
        <div className="flex items-end gap-6 mb-4">
          <ShareBar label="Before" value={o.prevShare} pct={pct(o.prevShare)} dim />
          <ShareBar label={String(r.year)} value={o.nowShare} pct={pct(o.nowShare)} />
        </div>
      </Rise>
      <p className="text-white/60">Share of everything you logged.</p>
    </div>
  );
}

function ShareBar({ label, value, pct, dim }) {
  const reduce = useReducedMotion();
  return (
    <div className="flex flex-col items-center gap-2 w-16">
      <span className={`font-mono text-sm ${dim ? 'text-white/50' : 'text-white'}`}>{pct}%</span>
      <div className="h-32 w-10 rounded-lg bg-white/5 flex items-end overflow-hidden">
        <motion.div
          className={`w-full rounded-lg origin-bottom ${dim ? 'bg-white/25' : 'bg-gradient-to-t from-neon-purple to-neon-cyan'}`}
          style={{ height: `${Math.max(4, Math.min(100, value * 100))}%` }}
          initial={reduce ? false : { scaleY: 0 }}
          animate={{ scaleY: 1 }}
          transition={{ delay: dim ? 0.3 : 0.5, duration: 0.6, ease: 'easeOut' }}
        />
      </div>
      <span className="font-mono text-[11px] uppercase tracking-widest text-white/50">{label}</span>
    </div>
  );
}

// --- Your regulars -------------------------------------------------------------

export function PeopleCard({ r }) {
  return (
    <div>
      <Eyebrow>Your regulars</Eyebrow>
      <h2 className="text-2xl sm:text-3xl font-bold text-white leading-tight mb-8">The names that kept coming back.</h2>
      <ul className="space-y-6">
        {r.people.map((p, i) => {
          const A = accentFor(p.type);
          return (
            <Rise as="li" key={p.type} delay={0.1 + i * 0.1}>
                <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-white/50 mb-1 flex items-center gap-2">
                  <TypeTag type={p.type} /> {p.role}
                </p>
                <p className={`text-3xl sm:text-4xl font-black ${A.text} break-words`}>{p.who.name}</p>
                <p className="text-white/60">
                  {pluralize(p.who.count, p.noun)}
                  {p.who.avg != null && ` · ${fmt1(p.who.avg)} avg`}
                </p>
            </Rise>
          );
        })}
      </ul>
    </div>
  );
}

// --- Top picks, one card per type --------------------------------------------------

export function TopCard({ r, type }) {
  const A = accentFor(type);
  const list = r.top[type];
  return (
    <div>
      <Eyebrow>Your top {CONTENT_TYPES[type].plural}</Eyebrow>
      <h2 className={`text-2xl sm:text-3xl font-bold leading-tight mb-6 ${A.text}`}>
        {list.length === 1
          ? 'The one.'
          : list.length === r.counts[type]
            ? 'Every one, ranked.'
            : `The best ${list.length} of ${countLabel(type, r.counts[type])}.`}
      </h2>
      <ol className="space-y-3">
        {list.map((row, i) => (
          <Rise as="li" key={row.id ?? `${row.title}-${i}`} delay={0.08 + i * 0.06} className="flex items-center gap-4">
              <span className={`w-7 text-right font-black text-2xl ${i === 0 ? A.text : 'text-white/40'}`}>{i + 1}</span>
              <CoverArt contentType={type} src={row.artwork_url} title={row.title} />
              <div className="min-w-0 flex-1">
                <p className="text-white font-semibold leading-tight truncate">{row.title}</p>
                <p className="text-white/50 text-sm truncate">
                  {[row.director || row.host || row.author, row.release_year].filter(Boolean).join(' · ')}
                </p>
              </div>
              <span className="font-mono text-white/80 text-sm shrink-0">{fmt1(row.rating)}</span>
          </Rise>
        ))}
      </ol>
    </div>
  );
}

// --- The critic ------------------------------------------------------------------

export function CriticCard({ r }) {
  const { hiddenGem, toughest } = r.taste;
  return (
    <div>
      <Eyebrow>The critic in you</Eyebrow>
      <p className="text-8xl sm:text-9xl font-black text-white leading-none tracking-tight">
        <CountUp value={r.avgRating} decimals={1} duration={1.1} />
      </p>
      <p className="text-xl text-white/70 mb-8">your average rating this year.</p>
      <div className="space-y-4 text-white/70">
        {r.perfect.length > 0 && (
          <Rise delay={0.2}>
            <p>
              <span className="text-neon-yellow font-semibold">{pluralize(r.perfect.length, 'perfect 10')}</span>
              {r.perfect.length <= 3 && <>: {r.perfect.map((p) => p.title).join(', ')}.</>}
              {r.perfect.length > 3 && '. You know what you like.'}
            </p>
          </Rise>
        )}
        {hiddenGem && (
          <Rise delay={0.28}>
            <p>
              Quiet favourite: <span className="text-white font-semibold">{hiddenGem.value}</span>. {hiddenGem.caption}.
            </p>
          </Rise>
        )}
        {toughest && (
          <Rise delay={0.33}>
            <p>
              Toughest crowd: <span className="text-white font-semibold">{toughest.value}</span>, {toughest.caption}.
            </p>
          </Rise>
        )}
        {r.lowest && (
          <Rise delay={0.35}>
            <p className="text-white/50">
              Lowest of the year: {r.lowest.title}, {fmt1(r.lowest.rating)}.
            </p>
          </Rise>
        )}
      </div>
    </div>
  );
}

// --- One more episode ----------------------------------------------------------------

export function VolumeCard({ r }) {
  const v = r.volume;
  // A printed page is about 0.1mm of paper per leaf, two pages a leaf.
  const stackCm = Math.round((v.pages / 2) * 0.01);
  const rows = [
    v.episodes > 0 && { type: 'tv', value: v.episodes, label: 'episodes of TV', note: v.seasons > 0 ? `across ${pluralize(v.seasons, 'season')}` : null },
    v.pages > 0 && { type: 'book', value: v.pages, label: 'pages', note: stackCm >= 5 ? `a stack of paper about ${stackCm} cm tall` : null },
    v.podcastEpisodes > 0 && { type: 'podcast', value: v.podcastEpisodes, label: 'podcast episodes', note: null },
    v.films > 0 && { type: 'movie', value: v.films, label: v.films === 1 ? 'film' : 'films', note: null },
  ].filter(Boolean);

  return (
    <div>
      <Eyebrow>Just one more</Eyebrow>
      <h2 className="text-2xl sm:text-3xl font-bold text-white leading-tight mb-8">It added up.</h2>
      <ul className="space-y-6">
        {rows.map((row, i) => {
          const A = accentFor(row.type);
          return (
            <Rise as="li" key={row.type} delay={0.1 + i * 0.08}>
                <p className={`text-5xl sm:text-6xl font-black leading-none ${A.text}`}>
                  <CountUp value={row.value} duration={1.2 + i * 0.15} />
                </p>
                <p className="text-white/80 text-lg mt-1">{row.label}</p>
                {row.note && <p className="text-white/50 text-sm">{row.note}</p>}
            </Rise>
          );
        })}
      </ul>
    </div>
  );
}

// --- Watchlist guilt ---------------------------------------------------------------

export function WatchlistCard({ r }) {
  const { oldest, size, addedThisYear } = r.watchlist;
  const since = oldest.added;
  const sinceLabel = `${MONTH_NAMES[since.getMonth()]}${since.getFullYear() !== r.year ? ` ${since.getFullYear()}` : ''}`;
  const verbTo = CONTENT_TYPES[oldest.type].verbTo.toLowerCase();
  return (
    <div>
      <Eyebrow>Still waiting</Eyebrow>
      <h2 className="text-2xl sm:text-3xl font-bold text-white leading-tight mb-8">
        One title has been on your {verbTo} list since {sinceLabel}.
      </h2>
      <Rise delay={0.15}>
        <div className="flex items-center gap-4 mb-8">
          <CoverArt contentType={oldest.type} src={oldest.row.artwork_url} title={oldest.row.title} />
          <div className="min-w-0">
            <p className="text-2xl font-bold text-white leading-tight break-words">{oldest.row.title}</p>
            <p className="text-white/50 text-sm flex items-center gap-1.5 mt-1">
              <TypeTag type={oldest.type} /> {CONTENT_TYPES[oldest.type].singular}
            </p>
          </div>
        </div>
      </Rise>
      <Rise delay={0.3}>
        <p className="text-white/70">
          {pluralize(size, 'title')} on the list
          {addedThisYear > 0 && `, ${addedThisYear.toLocaleString()} of them added in ${r.year}`}. It'll keep.
        </p>
      </Rise>
    </div>
  );
}

// --- Outro ------------------------------------------------------------------------

export function OutroCard({ r, onReplay, onClose }) {
  const lead = r.taste.signature || r.taste.mostLogged;
  const top = r.topOverall;
  const topType = top ? CONTENT_TYPE_KEYS.find((k) => r.top[k].includes(top)) : null;
  const tiles = [
    { label: 'Logged', value: r.total.toLocaleString() },
    { label: 'Active days', value: r.activeDays.toLocaleString() },
    lead && { label: r.taste.signature ? 'Signature' : 'Most logged', value: lead.value },
    r.avgRating != null && { label: 'Avg rating', value: fmt1(r.avgRating) },
  ].filter(Boolean);

  return (
    <div>
      <Eyebrow>End of tape</Eyebrow>
      <h2 className="text-4xl sm:text-5xl font-black text-white leading-tight mb-8">
        That was {r.year}{r.inProgress ? ', so far' : ''}.
      </h2>
      {top && (
        <Rise delay={0.1}>
          <div className="flex items-center gap-4 mb-6">
            <CoverArt contentType={topType} src={top.artwork_url} title={top.title} />
            <div className="min-w-0">
              <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-white/50 mb-1">Best of the year</p>
              <p className="text-xl font-bold text-white leading-tight break-words">{top.title}</p>
              <p className="text-white/50 text-sm">{fmt1(top.rating)}</p>
            </div>
          </div>
        </Rise>
      )}
      <Rise delay={0.2}>
        <dl className="grid grid-cols-2 gap-3 mb-8">
          {tiles.map((t) => (
            <div key={t.label} className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 min-w-0">
              <dt className="font-mono text-[10px] uppercase tracking-[0.25em] text-white/50">{t.label}</dt>
              <dd className="text-xl font-bold text-white truncate">{t.value}</dd>
            </div>
          ))}
        </dl>
      </Rise>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={onReplay}
          className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 text-white/80 hover:text-white font-medium transition-colors"
        >
          <RotateCcw size={16} /> Play again
        </button>
        <button
          type="button"
          onClick={onClose}
          className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-neon-cyan/40 bg-neon-cyan/15 hover:bg-neon-cyan/25 text-white font-semibold transition-colors"
        >
          <X size={16} /> Done
        </button>
      </div>
    </div>
  );
}
