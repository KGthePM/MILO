import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import RewindStory from '../components/rewind/RewindStory';
import { api } from '../api/movieApi';
import { CONTENT_TYPE_KEYS } from '../utils/contentTypes';
import { computeRewind, rewindYearFor } from '../utils/rewindStats';

// /rewind[?year=YYYY]. Fetches its own unfiltered rows for all four types
// rather than reading the library contexts: those hold whatever the page last
// asked for (a search, a genre filter), and a Rewind built from a filtered
// list would quietly tell the wrong story. `getMovies({ type })` covers every
// type in both modes.

function pickYear(param) {
  const fallback = rewindYearFor();
  const y = Number(param);
  return Number.isInteger(y) && y >= 1990 && y <= new Date().getFullYear() ? y : fallback;
}

export default function RewindPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const year = pickYear(params.get('year'));
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    Promise.all(CONTENT_TYPE_KEYS.map((type) => api.getMovies({ type })))
      .then((lists) => {
        if (!alive) return;
        setRows(Object.fromEntries(CONTENT_TYPE_KEYS.map((k, i) => [k, lists[i] || []])));
      })
      .catch((e) => { if (alive) setError(e.message || 'Something went wrong'); });
    return () => { alive = false; };
  }, []);

  const rewind = useMemo(() => (rows ? computeRewind(rows, year) : null), [rows, year]);

  // Back to wherever Rewind was opened from; a cold deep link goes home.
  const close = () => {
    if (location.key && location.key !== 'default') navigate(-1);
    else navigate('/', { replace: true });
  };

  return <RewindStory year={year} rewind={rewind} loading={!rows && !error} error={error} onClose={close} />;
}
