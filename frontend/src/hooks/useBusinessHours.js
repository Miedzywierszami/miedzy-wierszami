import { useEffect, useState } from 'react';
import { API } from '../App';

const FALLBACK = { weekday: '10:00 - 21:00', weekend: '10:00 - 21:00' };

// Godziny otwarcia ustawiane przez pracodawcę w panelu (Praca -> Ustawienia),
// używane w Kontakt i na stronie głównej (sekcja "Znajdź nas").
export default function useBusinessHours() {
  const [hours, setHours] = useState(FALLBACK);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch(`${API}/settings/hours`);
        if (response.ok) {
          const data = await response.json();
          if (!cancelled && data.weekday && data.weekend) setHours(data);
        }
      } catch (e) {
        // zostaje FALLBACK
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return hours;
}
