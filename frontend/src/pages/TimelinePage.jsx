import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LayoutGrid } from 'lucide-react';
import { useMovies } from '../utils/MovieContext';
import { useTVSeries } from '../utils/TVSeriesContext';
import { usePodcasts } from '../utils/PodcastContext';
import { useBooks } from '../utils/BookContext';
import CombinedTimeline from '../components/timeline/CombinedTimeline';
import FloatingCommandBar from '../components/shared/FloatingCommandBar';
import RewindBanner from '../components/rewind/RewindBanner';
import { CONTENT_TYPES, TYPE_ICONS } from '../utils/contentTypes';

const FILTERS = [
  { id: 'all', label: 'All', icon: LayoutGrid },
  ...Object.values(CONTENT_TYPES).map((ct) => ({
    id: ct.key,
    label: ct.nav,
    icon: TYPE_ICONS[ct.key],
    // Five filters can't fit their labels across a phone; types go icon-only
    // below sm (the icons match the bottom nav), "All" keeps its word.
    iconOnlyOnPhone: true,
  })),
];

const watchedOnly = (rows) => rows.filter((r) => (r.status || 'watched') === 'watched');

export default function TimelinePage() {
  const { movies } = useMovies();
  const { series } = useTVSeries();
  const { podcasts } = usePodcasts();
  const { books } = useBooks();
  const [filter, setFilter] = useState('all');

  const byType = {
    movie: watchedOnly(movies),
    tv: watchedOnly(series),
    podcast: watchedOnly(podcasts),
    book: watchedOnly(books),
  };

  // 'all' shows every type; any other filter narrows to that one type.
  const shown = filter === 'all' ? byType : { [filter]: byType[filter] || [] };

  return (
    <div className="min-h-screen safe-area bg-gradient-to-br from-bg-primary via-bg-secondary to-bg-primary">
      <div className="container mx-auto px-4 py-8 pb-40 sm:pb-32 max-w-7xl">
        <motion.header
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-2 flex items-center flex-wrap">
              <span className="neon-text-cyan">Time</span>
              <span className="neon-text-magenta">line</span>
              <span className="text-sm md:text-base text-white/40 font-light ml-4">
                Everything you've watched, heard, and read, together
              </span>
            </h1>
            <p className="text-white/60">Your complete history on one timeline</p>
            <RewindBanner always />
          </div>
        </motion.header>

        {/* Four filters do not fit across a phone at the desktop padding, and
            the last one ("Podcasts") simply fell off the right edge. On small
            screens the row is a full-width segmented control that divides the
            space evenly and shrinks its labels; from sm up it goes back to
            hugging its content. */}
        <motion.div className="mb-6 sm:mb-8 p-1 glass rounded-xl flex w-full sm:inline-flex sm:w-auto">
          <div className="flex w-full gap-1 sm:w-auto sm:gap-2">
            {FILTERS.map(({ id, label, icon: Icon, iconOnlyOnPhone }) => (
              <button
                key={id}
                onClick={() => setFilter(id)}
                title={label}
                aria-label={label}
                className={`flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-sm font-medium transition-all sm:flex-none sm:gap-2 sm:px-6 sm:py-3 sm:text-base ${
                  filter === id
                    ? 'bg-gradient-to-r from-neon-cyan/20 to-neon-magenta/20 text-white neon-border-magenta'
                    : 'text-white/70 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon size={16} className="flex-shrink-0" />
                <span className={iconOnlyOnPhone ? 'hidden sm:inline truncate' : 'truncate'}>{label}</span>
              </button>
            ))}
          </div>
        </motion.div>

        <AnimatePresence mode="wait">
          <motion.div
            key={filter}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
          >
            <CombinedTimeline itemsByType={shown} />
          </motion.div>
        </AnimatePresence>
      </div>

      <FloatingCommandBar page="timeline" />
    </div>
  );
}
