import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Newspaper, ArrowRight } from 'lucide-react';
import { API } from '../App';

function excerpt(text, max = 190) {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max).trimEnd()}…` : clean;
}

function NewsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const response = await fetch(`${API}/news`);
        if (response.ok) setItems(await response.json());
      } catch (error) {
        console.error('Failed to fetch news:', error);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div className="min-h-screen py-16 md:py-24 px-6 md:px-12">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-12">
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-heading font-light tracking-tight mb-4">
            Aktualności
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground font-body max-w-2xl mx-auto">
            Spotkania autorskie i wydarzenia w Między Wierszami.
          </p>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-16 bg-muted/30 rounded-2xl" data-testid="news-empty">
            <Newspaper className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-xl font-heading font-semibold mb-2">Na razie brak ogłoszeń</h3>
            <p className="text-muted-foreground font-body">
              Zaglądaj tu, kiedy zapowiemy kolejne spotkanie.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border/60 border-y border-border/60">
            {items.map((item) => (
              <Link
                key={item.news_id}
                to={`/aktualnosci/${item.news_id}`}
                className="group flex items-start gap-5 py-6 transition-colors hover:bg-muted/30 -mx-3 px-3 rounded-lg"
                data-testid={`news-item-${item.news_id}`}
              >
                <div className="flex-1 min-w-0">
                  <p className="text-xs uppercase tracking-widest text-primary mb-1.5">
                    {new Date(item.created_at).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' })}
                  </p>
                  <h2 className="text-xl md:text-2xl font-heading font-semibold group-hover:text-primary transition-colors">
                    {item.title}
                  </h2>
                  <p className="text-sm md:text-base text-muted-foreground font-body mt-1.5 line-clamp-2">
                    {excerpt(item.text, 160)}
                  </p>
                  <span className="inline-flex items-center gap-1 text-sm text-primary mt-2">
                    Więcej <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
                {item.images.length > 0 && (
                  <img
                    src={item.images[0]}
                    alt=""
                    loading="lazy"
                    className="flex-shrink-0 w-16 h-20 sm:w-20 sm:h-28 object-cover object-top rounded-lg shadow"
                  />
                )}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default NewsPage;
