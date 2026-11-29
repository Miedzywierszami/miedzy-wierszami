import React, { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Newspaper } from 'lucide-react';
import { API } from '../App';
import PhotoGallery from '../components/PhotoGallery';

function NewsDetailPage() {
  const { newsId } = useParams();
  const [item, setItem] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ok | notfound

  useEffect(() => {
    setStatus('loading');
    (async () => {
      try {
        const response = await fetch(`${API}/news/${encodeURIComponent(newsId)}`);
        if (response.ok) {
          setItem(await response.json());
          setStatus('ok');
        } else {
          setStatus('notfound');
        }
      } catch (error) {
        setStatus('notfound');
      }
    })();
  }, [newsId]);

  return (
    <div className="min-h-screen py-12 md:py-20 px-6 md:px-12">
      <div className="max-w-5xl mx-auto">
        <Link to="/aktualnosci" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary mb-8">
          <ArrowLeft className="h-4 w-4" /> Wszystkie aktualności
        </Link>

        {status === 'loading' && (
          <div className="flex justify-center py-16">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          </div>
        )}

        {status === 'notfound' && (
          <div className="text-center py-16 bg-muted/30 rounded-2xl">
            <Newspaper className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-xl font-heading font-semibold mb-2">Nie znaleziono wpisu</h3>
            <p className="text-muted-foreground font-body">Mógł zostać usunięty.</p>
          </div>
        )}

        {status === 'ok' && item && (
          <article data-testid="news-detail">
            <div className="text-center mb-10">
              <p className="text-xs uppercase tracking-widest text-primary mb-3">
                {new Date(item.created_at).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-heading font-light tracking-tight">
                {item.title}
              </h1>
            </div>

            {/* zdjęcia w naturalnych proporcjach; na komputerze tekst obok zdjęcia */}
            <div className={item.images.length > 0 ? 'grid md:grid-cols-2 gap-8 md:gap-12 items-start' : 'max-w-2xl mx-auto'}>
              <p className="text-lg md:text-xl text-foreground/80 font-body leading-relaxed whitespace-pre-line">
                {item.text}
              </p>
              {item.images.length > 0 && (
                <PhotoGallery images={item.images} alt={item.title} />
              )}
            </div>
          </article>
        )}
      </div>
    </div>
  );
}

export default NewsDetailPage;
