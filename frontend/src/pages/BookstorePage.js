import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Heart, BookOpen } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../components/ui/dialog';
import { toast } from 'sonner';
import { useAuth, API } from '../App';
import { useWishlist } from '../contexts/WishlistContext';
import useBookGenres from '../hooks/useBookGenres';

function BookstorePage() {
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedBook, setSelectedBook] = useState(null);
  const [activeGenre, setActiveGenre] = useState('all');
  const { user } = useAuth();
  const { isInWishlist, addToWishlist, removeFromWishlist } = useWishlist();
  const allGenres = useBookGenres();
  const navigate = useNavigate();

  useEffect(() => {
    fetchBooks();
  }, []);

  const fetchBooks = async () => {
    try {
      const response = await fetch(`${API}/books`);
      if (response.ok) {
        const data = await response.json();
        setBooks(data);
      }
    } catch (error) {
      console.error('Failed to fetch books:', error);
    } finally {
      setLoading(false);
    }
  };

  // liczba książek w każdym gatunku - w filtrach pokazujemy tylko gatunki, które mają książki
  const genreCounts = useMemo(() => {
    const counts = {};
    books.forEach((b) => {
      counts[b.genre] = (counts[b.genre] || 0) + 1;
    });
    return counts;
  }, [books]);

  const visibleGenres = allGenres.filter((g) => genreCounts[g] > 0);
  const filteredBooks = activeGenre === 'all' ? books : books.filter((b) => b.genre === activeGenre);

  const toggleWishlist = async (book) => {
    if (!user) {
      toast.error('Zaloguj się, aby zapisać książkę na liście życzeń');
      navigate('/auth');
      return;
    }

    const inList = isInWishlist(book.book_id);
    const result = inList ? await removeFromWishlist(book.book_id) : await addToWishlist(book.book_id);

    if (result === 'unauthorized') {
      toast.error('Sesja wygasła - zaloguj się ponownie');
      navigate('/auth');
    } else if (result === 'ok') {
      toast.success(inList ? `Usunięto „${book.title}” z listy życzeń` : `Dodano „${book.title}” do listy życzeń`);
    } else {
      toast.error('Nie udało się zaktualizować listy życzeń');
    }
  };

  const sidebarItemClass = (active) =>
    `w-full flex items-center justify-between text-left py-1.5 pl-3 border-l-2 transition-colors ${
      active
        ? 'border-primary text-primary font-semibold'
        : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
    }`;

  return (
    <div className="min-h-screen py-16 md:py-24 px-6 md:px-12">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-heading font-light tracking-tight text-foreground mb-4">
            Księgarnia
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground font-body max-w-2xl mx-auto">
            Odkryj nasze starannie wybrane książki, które możesz cieszyć z filiżanką kawy.
            Zapisz te, które Cię zainteresowały, na swojej liście życzeń i wpadnij do nas do kawiarni.
          </p>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          </div>
        ) : books.length === 0 ? (
          <div className="text-center py-16 bg-muted/30 rounded-2xl">
            <BookOpen className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-xl font-heading font-semibold mb-2">Wkrótce nowe pozycje</h3>
            <p className="text-muted-foreground font-body">
              Nasza biblioteka jest aktualnie aktualizowana. Zapraszamy wkrótce!
            </p>
          </div>
        ) : (
          <div className="lg:grid lg:grid-cols-[230px_1fr] lg:gap-12">
            {/* Kategorie: lista z boku na komputerze */}
            <aside className="hidden lg:block" data-testid="genre-sidebar">
              <div className="sticky top-28">
                <h2 className="font-heading font-semibold text-lg mb-3">Kategoria</h2>
                <nav className="space-y-0.5">
                  <button
                    type="button"
                    className={sidebarItemClass(activeGenre === 'all')}
                    onClick={() => setActiveGenre('all')}
                    data-testid="genre-filter-all"
                  >
                    <span>Zobacz wszystkie</span>
                    <span className="text-xs">{books.length}</span>
                  </button>
                  {visibleGenres.map((g) => (
                    <button
                      key={g}
                      type="button"
                      className={sidebarItemClass(activeGenre === g)}
                      onClick={() => setActiveGenre(g)}
                      data-testid={`genre-filter-${g}`}
                    >
                      <span>{g}</span>
                      <span className="text-xs">{genreCounts[g]}</span>
                    </button>
                  ))}
                </nav>
              </div>
            </aside>

            <div>
              {/* Kategorie na telefonie/tablecie: przewijany rząd przycisków */}
              <div className="lg:hidden flex gap-2 overflow-x-auto pb-4 mb-4 -mx-6 px-6" data-testid="genre-filters">
                <Button
                  size="sm"
                  variant={activeGenre === 'all' ? 'default' : 'outline'}
                  className="rounded-full flex-shrink-0"
                  onClick={() => setActiveGenre('all')}
                >
                  Wszystkie ({books.length})
                </Button>
                {visibleGenres.map((g) => (
                  <Button
                    key={g}
                    size="sm"
                    variant={activeGenre === g ? 'default' : 'outline'}
                    className="rounded-full flex-shrink-0"
                    onClick={() => setActiveGenre(g)}
                  >
                    {g} ({genreCounts[g]})
                  </Button>
                ))}
              </div>

              <p className="text-sm text-muted-foreground mb-6">
                {activeGenre === 'all' ? 'Wszystkie książki' : activeGenre} · {filteredBooks.length}
              </p>

              <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                {filteredBooks.map((book) => {
                  const inList = isInWishlist(book.book_id);
                  return (
                    <Card
                      key={book.book_id}
                      className="neumorphic border-border/40 overflow-hidden cursor-pointer transition-transform duration-300 hover:scale-[1.03] relative"
                      onClick={() => setSelectedBook(book)}
                      data-testid={`book-card-${book.book_id}`}
                    >
                      <button
                        type="button"
                        aria-label={inList ? 'Usuń z listy życzeń' : 'Dodaj do listy życzeń'}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleWishlist(book);
                        }}
                        className="absolute top-2 right-2 z-10 h-9 w-9 rounded-full bg-background/90 backdrop-blur flex items-center justify-center shadow hover:scale-110 transition-transform"
                        data-testid={`wishlist-toggle-${book.book_id}`}
                      >
                        <Heart className={`h-5 w-5 ${inList ? 'fill-red-500 text-red-500' : 'text-foreground'}`} />
                      </button>
                      <div className="aspect-[2/3] overflow-hidden bg-muted">
                        <img
                          src={book.image_url}
                          alt={book.title}
                          loading="lazy"
                          onError={(e) => { e.currentTarget.src = '/images/book-placeholder.webp'; }}
                          className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                        />
                      </div>
                      <CardContent className="p-4">
                        <h3 className="font-heading font-semibold text-lg line-clamp-2 mb-1">
                          {book.title}
                        </h3>
                        <p className="text-sm text-muted-foreground line-clamp-1">{book.author}</p>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <Dialog open={!!selectedBook} onOpenChange={() => setSelectedBook(null)}>
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
            {selectedBook && (
              <>
                <DialogHeader>
                  <DialogTitle className="text-2xl font-heading">{selectedBook.title}</DialogTitle>
                  <DialogDescription className="text-base text-muted-foreground">
                    {selectedBook.author}
                  </DialogDescription>
                </DialogHeader>
                <div className="grid md:grid-cols-2 gap-6">
                  <img
                    src={selectedBook.image_url}
                    alt={selectedBook.title}
                    onError={(e) => { e.currentTarget.src = '/images/book-placeholder.webp'; }}
                    className="w-full rounded-xl object-cover aspect-[2/3]"
                  />
                  <div className="space-y-4">
                    <Badge variant="secondary">{selectedBook.genre}</Badge>
                    <p className="text-sm text-muted-foreground font-body leading-relaxed">
                      {selectedBook.description}
                    </p>
                    <div className="pt-4 border-t border-border">
                      <Button
                        className="w-full rounded-full"
                        size="lg"
                        variant={isInWishlist(selectedBook.book_id) ? 'outline' : 'default'}
                        onClick={() => toggleWishlist(selectedBook)}
                        data-testid="wishlist-btn"
                      >
                        <Heart className={`mr-2 h-5 w-5 ${isInWishlist(selectedBook.book_id) ? 'fill-red-500 text-red-500' : ''}`} />
                        {isInWishlist(selectedBook.book_id) ? 'Usuń z listy życzeń' : 'Dodaj do listy życzeń'}
                      </Button>
                    </div>
                  </div>
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

export default BookstorePage;
