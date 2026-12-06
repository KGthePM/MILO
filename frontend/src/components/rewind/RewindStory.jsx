import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { X, Pause } from 'lucide-react';
import NeonHorizon from '../shared/NeonHorizon';
import { CONTENT_TYPE_KEYS } from '../../utils/contentTypes';
import { REWIND_MS } from '../../utils/neonHorizon';
import {
  IntroCard, NotEnoughCard, TotalCard, CalendarCard, SignatureCard, ObsessionCard,
  PeopleCard, TopCard, CriticCard, VolumeCard, WatchlistCard, OutroCard,
} from './RewindCards';

// The Rewind player: a full-screen story over the NeonHorizon canvas. Tap the
// right of the screen for the next card, the left third to go back, hold
// anywhere to pause. Arrow keys, space and Escape work on the web.
//
// Auto-advance is a CSS animation on the active progress segment (a
// transform), so pausing is one `animation-play-state` flip and there is no
// JS timer loop running beside the canvas. Under reduced motion the
// segments don't animate, so nothing advances on its own — the viewer taps.

const CARD_MS = 7000;
const HOLD_MS = 180;
const BACK_ZONE = 0.3;

function buildSlides(r) {
  if (!r) return [];
  if (!r.eligible) return [{ id: 'short', ms: 0 }];
  const s = [{ id: 'total', ms: 6500 }, { id: 'calendar', ms: 8500 }];
  if (r.taste.signature || r.taste.mostLogged) s.push({ id: 'signature' });
  if (r.obsession) s.push({ id: 'obsession' });
  if (r.people.length) s.push({ id: 'people' });
  CONTENT_TYPE_KEYS.forEach((k) => {
    if (r.top[k].length) s.push({ id: `top-${k}`, type: k, ms: 6000 + r.top[k].length * 500 });
  });
  if (r.avgRating != null) s.push({ id: 'critic', ms: 8000 });
  const v = r.volume;
  if (v.episodes + v.pages + v.podcastEpisodes > 0) s.push({ id: 'volume' });
  if (r.watchlist.oldest) s.push({ id: 'watchlist' });
  s.push({ id: 'outro', ms: 0 });
  return s;
}

export default function RewindStory({ year, rewind, loading, error, onClose }) {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false);
  const [introReady, setIntroReady] = useState(false);
  const [rewindToken, setRewindToken] = useState(1);
  const holdTimer = useRef(null);
  const didHold = useRef(false);

  const slides = useMemo(
    () => [{ id: 'intro', ms: REWIND_MS + 1800 }, ...buildSlides(rewind)],
    [rewind],
  );
  const slide = slides[Math.min(index, slides.length - 1)];
  const last = slides.length - 1;

  const go = useCallback((delta) => {
    setIndex((i) => Math.max(0, Math.min(slides.length - 1, i + delta)));
  }, [slides.length]);

  const replay = useCallback(() => {
    setIndex(0);
    setIntroReady(false);
    setRewindToken((t) => t + 1);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'Escape') onClose();
      else if (e.key === ' ') { e.preventDefault(); setHeld((h) => !h); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, onClose]);

  // The page behind shouldn't scroll under the story.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  useEffect(() => () => clearTimeout(holdTimer.current), []);

  const onPointerDown = (e) => {
    if (e.target.closest('button, a')) return;
    didHold.current = false;
    holdTimer.current = setTimeout(() => {
      didHold.current = true;
      setHeld(true);
    }, HOLD_MS);
  };

  const onPointerUp = (e) => {
    if (e.target.closest('button, a')) return;
    clearTimeout(holdTimer.current);
    if (didHold.current) {
      setHeld(false);
      return;
    }
    const x = e.clientX / Math.max(1, window.innerWidth);
    go(x < BACK_ZONE ? -1 : 1);
  };

  const onPointerCancel = () => {
    clearTimeout(holdTimer.current);
    if (didHold.current) setHeld(false);
  };

  // The intro holds until the tape has finished rewinding and the data is in.
  const waiting = slide.id === 'intro' && (loading || !introReady);
  const paused = held || waiting;

  const renderCard = () => {
    if (slide.id === 'intro') {
      return (
        <IntroCard
          year={year}
          inProgress={rewind ? rewind.inProgress : year === new Date().getFullYear()}
          loading={loading}
          onCounterDone={() => setIntroReady(true)}
        />
      );
    }
    const r = rewind;
    switch (slide.id) {
      case 'short': return <NotEnoughCard year={year} total={r.total} onClose={onClose} />;
      case 'total': return <TotalCard r={r} />;
      case 'calendar': return <CalendarCard r={r} />;
      case 'signature': return <SignatureCard r={r} />;
      case 'obsession': return <ObsessionCard r={r} />;
      case 'people': return <PeopleCard r={r} />;
      case 'critic': return <CriticCard r={r} />;
      case 'volume': return <VolumeCard r={r} />;
      case 'watchlist': return <WatchlistCard r={r} />;
      case 'outro': return <OutroCard r={r} onReplay={replay} onClose={onClose} />;
      default: return slide.type ? <TopCard r={r} type={slide.type} /> : null;
    }
  };

  const cardMotion = reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, scale: 0.97, y: 10 },
        animate: { opacity: 1, scale: 1, y: 0 },
        exit: { opacity: 0, scale: 1.02, y: -6 },
      };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`MILO Rewind ${year}`}
      className="fixed inset-0 z-[60] bg-bg-primary select-none"
    >
      <NeonHorizon className="absolute inset-0" rewind={rewindToken} />
      {/* A plain gradient scrim, not a blur: it costs nothing per frame, and
          it lets the intro show the full field before the reading starts. */}
      <motion.div
        className="absolute inset-0 pointer-events-none bg-gradient-to-b from-bg-primary/70 via-bg-primary/80 to-bg-primary/95"
        initial={false}
        animate={{ opacity: slide.id === 'intro' ? 0.25 : 1 }}
        transition={{ duration: 0.6 }}
      />

      <div
        className="relative h-full flex flex-col safe-area touch-manipulation"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onPointerLeave={onPointerCancel}
        onContextMenu={(e) => e.preventDefault()}
      >
        {/* Progress: one segment per card. */}
        <div className="px-4 pt-3 sm:px-8 sm:pt-5">
          <div className="flex gap-1" aria-label={`Card ${index + 1} of ${slides.length}`}>
            {slides.map((s, i) => (
              <div key={s.id} className="h-0.5 flex-1 rounded-full bg-white/15 overflow-hidden">
                {i < index && <div className="h-full w-full bg-white/80" />}
                {i === index && (
                  reduce || !slide.ms ? (
                    <div className="h-full w-full bg-white/80" />
                  ) : (
                    <div
                      key={`${index}-${rewindToken}`}
                      className="rewind-progress h-full w-full bg-white/80"
                      style={{
                        animationDuration: `${slide.ms || CARD_MS}ms`,
                        animationPlayState: paused ? 'paused' : 'running',
                      }}
                      onAnimationEnd={() => { if (index < last) go(1); }}
                    />
                  )
                )}
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between mt-3">
            <span className="font-mono text-[11px] tracking-[0.35em] text-white/50">MILO · REWIND {year}</span>
            <div className="flex items-center gap-1">
              {held && <Pause size={14} className="text-white/60" aria-label="Paused" />}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Rewind"
                className="p-2 -mr-2 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X size={20} />
              </button>
            </div>
          </div>
        </div>

        <div className="flex-1 min-h-0 flex items-center justify-center px-6 py-6 sm:px-8 overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${slide.id}-${rewindToken}`}
              {...cardMotion}
              transition={{ duration: 0.35, ease: 'easeOut' }}
              className="w-full max-w-md max-h-full overflow-y-auto"
            >
              {error && slide.id !== 'intro' ? null : renderCard()}
            </motion.div>
          </AnimatePresence>
        </div>

        {error && (
          <p className="px-6 pb-6 text-center text-sm text-red-300">
            Couldn't load your library: {error}
          </p>
        )}
        {slide.id === 'intro' && !waiting && (
          <p className="pb-8 text-center font-mono text-[11px] tracking-[0.3em] text-white/40">TAP TO PLAY</p>
        )}
      </div>
    </div>,
    document.body,
  );
}
