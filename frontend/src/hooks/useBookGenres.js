import { useEffect, useState } from 'react';
import { API } from '../App';

const FALLBACK = ['Inne'];

// Lista gatunków książek pobierana z backendu (jedno źródło prawdy: BOOK_GENRES w server.py).
export default function useBookGenres() {
  const [genres, setGenres] = useState(FALLBACK);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch(`${API}/books/genres`);
        if (response.ok) {
          const data = await response.json();
          if (!cancelled && Array.isArray(data.genres) && data.genres.length) {
            setGenres(data.genres);
          }
        }
      } catch (e) {
        // zostaje lista awaryjna
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return genres;
}
