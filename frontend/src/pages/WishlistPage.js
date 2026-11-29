import React from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Heart, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useWishlist } from '../contexts/WishlistContext';

function WishlistPage() {
  const { items, loading, removeFromWishlist } = useWishlist();

  const handleRemove = async (book) => {
    const result = await removeFromWishlist(book.book_id);
    if (result === 'ok') {
      toast.success(`Usunięto „${book.title}” z listy życzeń`);
    } else {
      toast.error('Nie udało się usunąć książki z listy');
    }
  };

  return (
    <div className="min-h-screen py-16 md:py-24 px-6 md:px-12">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-12">
          <h1 className="text-4xl sm:text-5xl font-heading font-light tracking-tight mb-4">
            Lista życzeń
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground font-body max-w-2xl mx-auto">
            Książki, które chcesz przeczytać. Wpadnij do nas do kawiarni i zapytaj o nie przy kawie.
          </p>
        </div>

        {loading && items.length === 0 ? (
          <div className="flex justify-center py-16">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-16 bg-muted/30 rounded-2xl" data-testid="wishlist-empty">
            <Heart className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-xl font-heading font-semibold mb-2">Twoja lista życzeń jest pusta</h3>
            <p className="text-muted-foreground font-body mb-6">
              Zaznacz serduszkiem książki, które Cię zainteresują.
            </p>
            <Button asChild className="rounded-full">
              <Link to="/bookstore">Przeglądaj księgarnię</Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {items.map((book) => (
              <Card key={book.book_id} className="neumorphic border-border/40" data-testid={`wishlist-item-${book.book_id}`}>
                <CardContent className="p-4 flex items-center gap-4">
                  <img
                    src={book.image_url}
                    alt={book.title}
                    loading="lazy"
                    onError={(e) => { e.currentTarget.src = '/images/book-placeholder.webp'; }}
                    className="w-16 h-24 object-cover rounded-lg flex-shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <h3 className="font-heading font-semibold text-lg">{book.title}</h3>
                    <p className="text-sm text-muted-foreground mb-2">{book.author}</p>
                    <Badge variant="secondary" className="text-xs">{book.genre}</Badge>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Usuń z listy życzeń"
                    onClick={() => handleRemove(book)}
                    data-testid={`wishlist-remove-${book.book_id}`}
                  >
                    <Trash2 className="h-5 w-5 text-destructive" />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default WishlistPage;
