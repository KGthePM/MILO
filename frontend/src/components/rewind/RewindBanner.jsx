import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Play, X } from 'lucide-react';
import { useMovies } from '../../utils/MovieContext';
import { useTVSeries } from '../../utils/TVSeriesContext';
import { usePodcasts } from '../../utils/PodcastContext';
import { useBooks } from '../../utils/BookContext';
import { computeRewind, isRewindSeason, rewindYearFor } from '../../utils/rewindStats';
import { isRewindDismissed, dismissRewind } from '../../utils/userPrefs';

// The seasonal way into Rewind: Dec 1 to Jan 15, on the home page, until
// dismissed for that year. `always` (Timeline) skips the season and the
// dismissal and renders the compact pill instead, so Rewind is never more
// than a tap from your history.
//
// Eligibility reads the library contexts. Those can be narrowed by a page
// filter, which can only under-count — the worst case is the banner hiding
// for someone right on the threshold, never a Rewind with nothing in it.

function useRewindReady(year) {
  const { movies, loading: l1 } = useMovies();
  const { series, loading: l2 } = useTVSeries();
  const { podcasts, loading: l3 } = usePodcasts();
  const { books, loading: l4 } = useBooks();
  const loading = l1 || l2 || l3 || l4;
  return useMemo(() => {
    if (loading) return false;
    return computeRewind({ movie: movies, tv: series, podcast: podcasts, book: books }, year).eligible;
  }, [loading, movies, series, podcasts, books, year]);
}

export default function RewindBanner({ always = false }) {
  const year = rewindYearFor();
  const reduce = useReducedMotion();
  const [dismissed, setDismissed] = useState(() => isRewindDismissed(year));
  const ready = useRewindReady(year);
  const to = `/rewind?year=${year}`;

  if (!ready) return null;

  if (always) {
    return (
      <Link
        to={to}
        className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-white/15 bg-white/5 hover:bg-white/10 text-sm text-white/80 hover:text-white transition-colors"
      >
        <span className="font-mono text-[11px] tracking-[0.2em] text-neon-magenta">◀◀</span>
        Rewind {year}
      </Link>
    );
  }

  if (dismissed || !isRewindSeason()) return null;

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="mb-6 flex items-center gap-3 rounded-2xl border border-white/10 bg-gradient-to-r from-neon-cyan/10 via-neon-magenta/10 to-neon-orange/10 p-3 sm:p-4"
    >
      <Link to={to} className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0 group">
        <span className="shrink-0 flex items-center justify-center w-11 h-11 rounded-xl border border-white/15 bg-black/30 font-mono text-sm text-neon-magenta">
          ◀◀
        </span>
        <span className="min-w-0">
          <span className="block font-mono text-[11px] tracking-[0.3em] text-white/50">MILO REWIND {year}</span>
          <span className="block text-white font-semibold truncate">Your year, played back.</span>
        </span>
        <span className="ml-auto shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neon-cyan/40 bg-neon-cyan/15 group-hover:bg-neon-cyan/25 text-white text-sm font-semibold transition-colors">
          <Play size={14} /> Play
        </span>
      </Link>
      <button
        type="button"
        onClick={() => { dismissRewind(year); setDismissed(true); }}
        aria-label="Hide Rewind banner"
        className="shrink-0 p-2 rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-colors"
      >
        <X size={16} />
      </button>
    </motion.div>
  );
}
