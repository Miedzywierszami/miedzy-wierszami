import React, { useState } from 'react';
import { Star } from 'lucide-react';

/**
 * Ocena gwiazdkowa.
 * - tryb wyświetlania (interactive=false): pokazuje value (np. 4.5) z połówkami
 * - tryb interaktywny (interactive=true): pozwala wybrać 1-5 i wywołuje onChange
 */
function StarRating({ value = 0, onChange, interactive = false, size = 18, className = '' }) {
  const [hover, setHover] = useState(0);

  const stars = [1, 2, 3, 4, 5];
  const active = hover || value;

  return (
    <div className={`inline-flex items-center gap-0.5 ${className}`} role={interactive ? 'radiogroup' : 'img'}>
      {stars.map((star) => {
        const filled = active >= star;
        const half = !filled && active >= star - 0.5;
        return (
          <button
            key={star}
            type="button"
            disabled={!interactive}
            onMouseEnter={() => interactive && setHover(star)}
            onMouseLeave={() => interactive && setHover(0)}
            onClick={() => interactive && onChange && onChange(star)}
            className={`relative ${interactive ? 'cursor-pointer transition-transform hover:scale-110' : 'cursor-default'} leading-none`}
            style={{ width: size, height: size }}
            aria-label={`${star} / 5`}
            data-testid={interactive ? `star-${star}` : undefined}
          >
            {/* tło */}
            <Star
              className="absolute inset-0 text-amber-300/40"
              style={{ width: size, height: size }}
              strokeWidth={1.5}
            />
            {/* wypełnienie */}
            {(filled || half) && (
              <span
                className="absolute inset-0 overflow-hidden"
                style={{ width: half ? size / 2 : size }}
              >
                <Star
                  className="text-amber-400 fill-amber-400"
                  style={{ width: size, height: size }}
                  strokeWidth={1.5}
                />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export default StarRating;
