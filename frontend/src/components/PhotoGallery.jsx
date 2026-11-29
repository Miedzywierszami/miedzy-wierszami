import React, { useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from './ui/dialog';

// Galeria zdjęć: zdjęcie w naturalnych proporcjach (plakaty pionowe też), strzałki,
// miniatury pod spodem, kliknięcie powiększa.
function PhotoGallery({ images, alt = 'Zdjęcie' }) {
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(false);
  const count = images.length;

  const go = useCallback((delta) => {
    setIndex((i) => (i + delta + count) % count);
  }, [count]);

  // strzałki na klawiaturze działają tylko w powiększeniu
  useEffect(() => {
    if (!zoom) return undefined;
    const onKey = (e) => {
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === 'ArrowRight') go(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoom, go]);

  if (count === 0) return null;

  const arrowClass =
    'absolute top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-background/90 shadow flex items-center justify-center hover:scale-110 transition-transform';

  return (
    <div className="space-y-3" data-testid="photo-gallery">
      <div className="relative w-fit max-w-full mx-auto">
        <button
          type="button"
          onClick={() => setZoom(true)}
          className="block cursor-zoom-in"
          aria-label="Powiększ zdjęcie"
        >
          <img
            src={images[index]}
            alt={`${alt} ${index + 1}`}
            className="block max-w-full max-h-[78vh] w-auto h-auto rounded-2xl shadow-lg"
            data-testid="gallery-main"
          />
        </button>
        {count > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} className={`${arrowClass} left-3`} aria-label="Poprzednie zdjęcie" data-testid="gallery-prev">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button type="button" onClick={() => go(1)} className={`${arrowClass} right-3`} aria-label="Następne zdjęcie" data-testid="gallery-next">
              <ChevronRight className="h-5 w-5" />
            </button>
            <span className="absolute bottom-3 right-3 text-xs bg-background/90 rounded-full px-2.5 py-1 shadow">
              {index + 1} / {count}
            </span>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1 justify-center">
          {images.map((src, i) => (
            <button
              key={src + i}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Zdjęcie ${i + 1}`}
              className={`flex-shrink-0 rounded-lg overflow-hidden border-2 transition ${i === index ? 'border-primary' : 'border-transparent opacity-70 hover:opacity-100'}`}
            >
              <img src={src} alt="" loading="lazy" className="h-16 w-16 object-cover" />
            </button>
          ))}
        </div>
      )}

      <Dialog open={zoom} onOpenChange={setZoom}>
        <DialogContent className="max-w-5xl w-[95vw] p-2 bg-black/90 border-0">
          <DialogTitle className="sr-only">Podgląd zdjęcia</DialogTitle>
          <DialogDescription className="sr-only">Użyj strzałek, aby przejrzeć zdjęcia</DialogDescription>
          <div className="relative">
            <img src={images[index]} alt={`${alt} ${index + 1}`} className="w-full max-h-[88vh] object-contain" />
            {count > 1 && (
              <>
                <button type="button" onClick={() => go(-1)} className={`${arrowClass} left-2`} aria-label="Poprzednie zdjęcie">
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button type="button" onClick={() => go(1)} className={`${arrowClass} right-2`} aria-label="Następne zdjęcie">
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default PhotoGallery;
