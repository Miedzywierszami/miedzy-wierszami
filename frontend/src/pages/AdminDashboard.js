import React, { useState, useEffect } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Badge } from '../components/ui/badge';
import { Users, BookOpen, Plus, Trash2, Upload, UtensilsCrossed, Pencil, ChevronUp, ChevronDown, X, Newspaper, Clock, Save } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth, API, BACKEND_URL } from '../App';
import useBookGenres from '../hooks/useBookGenres';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/ui/select';

// adres obrazka: wgrane pliki mają adres względny (/api/uploads/...), zewnętrzne są pełnym URL
const imgSrc = (url) => (url && url.startsWith('/') ? `${BACKEND_URL}${url}` : url);

function AdminDashboard() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen py-12 px-6 md:px-12 bg-muted/20">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-heading font-light tracking-tight mb-2">
            Praca
          </h1>
          <p className="text-muted-foreground font-body">
            Witaj, {user?.name}! Panel Pracodawcy
          </p>
        </div>

        <Tabs defaultValue="news" className="w-full">
          <TabsList className="grid w-full h-auto gap-1 p-1.5 grid-cols-2 sm:grid-cols-5 mb-6">
            <TabsTrigger value="news" data-testid="tab-news" className="py-2">
              <Newspaper className="mr-2 h-4 w-4" /> Aktualności
            </TabsTrigger>
            <TabsTrigger value="books" data-testid="tab-books" className="py-2">
              <BookOpen className="mr-2 h-4 w-4" /> Książki
            </TabsTrigger>
            <TabsTrigger value="menu" data-testid="tab-menu" className="py-2">
              <UtensilsCrossed className="mr-2 h-4 w-4" /> Menu
            </TabsTrigger>
            <TabsTrigger value="settings" data-testid="tab-settings" className="py-2">
              <Clock className="mr-2 h-4 w-4" /> Ustawienia
            </TabsTrigger>
            <TabsTrigger value="users" data-testid="tab-users" className="py-2">
              <Users className="mr-2 h-4 w-4" /> Użytkownicy
            </TabsTrigger>
          </TabsList>

          <TabsContent value="news">
            <NewsTab />
          </TabsContent>
          <TabsContent value="books">
            <BooksTab />
          </TabsContent>
          <TabsContent value="menu">
            <MenuTab />
          </TabsContent>
          <TabsContent value="settings">
            <SettingsTab />
          </TabsContent>
          <TabsContent value="users">
            <UsersTab />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

// ============= NEWS TAB (Pracodawca - aktualności, np. spotkania autorskie) =============
const EMPTY_NEWS = { title: '', text: '', images: [] };
const MAX_NEWS_IMAGES = 12;

function NewsTab() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY_NEWS);

  const fetchNews = async () => {
    try {
      const response = await fetch(`${API}/news`);
      if (response.ok) setItems(await response.json());
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNews();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_NEWS);
    setOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item.news_id);
    setForm({ title: item.title, text: item.text, images: item.images || [] });
    setOpen(true);
  };

  // wgrywa kilka zdjęć naraz, po kolei
  const handleFilesUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const room = MAX_NEWS_IMAGES - form.images.length;
    if (room <= 0) {
      toast.error(`Maksymalnie ${MAX_NEWS_IMAGES} zdjęć we wpisie`);
      return;
    }
    if (files.length > room) {
      toast.message(`Wgram tylko ${room} zdjęć (limit ${MAX_NEWS_IMAGES})`);
    }

    setUploading(true);
    const uploaded = [];
    try {
      for (const file of files.slice(0, room)) {
        const fd = new FormData();
        fd.append('file', file);
        const response = await fetch(`${API}/news/upload-image`, {
          method: 'POST',
          credentials: 'include',
          body: fd,
        });
        if (response.ok) {
          const data = await response.json();
          uploaded.push(data.image_url);
        } else {
          const err = await response.json().catch(() => ({}));
          toast.error(`${file.name}: ${typeof err.detail === 'string' ? err.detail : 'błąd wgrywania'}`);
        }
      }
    } catch (error) {
      toast.error('Błąd wgrywania zdjęć');
    } finally {
      if (uploaded.length) {
        setForm((prev) => ({ ...prev, images: [...prev.images, ...uploaded] }));
        toast.success(`Wgrano zdjęć: ${uploaded.length}`);
      }
      setUploading(false);
    }
  };

  const removeImage = (url) => setForm((prev) => ({ ...prev, images: prev.images.filter((u) => u !== url) }));
  const makeCover = (url) => setForm((prev) => ({ ...prev, images: [url, ...prev.images.filter((u) => u !== url)] }));

  const handleSave = async () => {
    if (!form.title.trim() || !form.text.trim()) {
      toast.error('Tytuł i tekst są wymagane');
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(`${API}/news${editingId ? `/${editingId}` : ''}`, {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title: form.title.trim(),
          text: form.text.trim(),
          images: form.images,
        }),
      });
      if (response.ok) {
        toast.success(editingId ? 'Zmiany zapisane' : 'Wpis dodany');
        setOpen(false);
        fetchNews();
      } else {
        const err = await response.json().catch(() => ({}));
        toast.error(typeof err.detail === 'string' ? err.detail : 'Nie udało się zapisać wpisu');
      }
    } catch (error) {
      toast.error('Nie udało się zapisać wpisu');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Na pewno usunąć ten wpis razem ze zdjęciami?')) return;
    try {
      const response = await fetch(`${API}/news/${id}`, { method: 'DELETE', credentials: 'include' });
      if (response.ok) {
        toast.success('Wpis usunięty');
        fetchNews();
      } else {
        toast.error('Nie udało się usunąć wpisu');
      }
    } catch (error) {
      toast.error('Nie udało się usunąć wpisu');
    }
  };

  return (
    <Card className="neumorphic border-border/40">
      <CardHeader className="flex flex-row items-center justify-between flex-wrap gap-2">
        <div>
          <CardTitle className="font-heading">Aktualności</CardTitle>
          <CardDescription>
            Ogłoszenia widoczne dla wszystkich na stronie, np. spotkania autorskie. Po kliknięciu otwierają się ze zdjęciami.
          </CardDescription>
        </div>
        <Button className="rounded-full" onClick={openCreate} data-testid="add-news-button">
          <Plus className="mr-2 h-4 w-4" /> Dodaj wpis
        </Button>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : items.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">Brak wpisów</p>
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <div
                key={item.news_id}
                className="border border-border rounded-xl p-4 bg-card flex gap-4"
                data-testid={`news-${item.news_id}`}
              >
                {item.images.length > 0 && (
                  <img
                    src={imgSrc(item.images[0])}
                    alt={item.title}
                    loading="lazy"
                    className="w-24 h-24 object-cover rounded-lg flex-shrink-0"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <h3 className="font-heading font-semibold">{item.title}</h3>
                  <p className="text-xs text-muted-foreground mb-1">
                    {new Date(item.created_at).toLocaleDateString('pl-PL')}
                    {item.images.length > 0 ? ` · zdjęć: ${item.images.length}` : ''}
                  </p>
                  <p className="text-sm text-muted-foreground line-clamp-2 whitespace-pre-line">{item.text}</p>
                </div>
                <div className="flex flex-col gap-1">
                  <Button size="icon" variant="ghost" onClick={() => openEdit(item)} data-testid={`edit-news-${item.news_id}`}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => handleDelete(item.news_id)} data-testid={`delete-news-${item.news_id}`}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? 'Edytuj wpis' : 'Nowy wpis'}</DialogTitle>
            <DialogDescription>
              Tytuł, tekst i zdjęcia (do {MAX_NEWS_IMAGES}). Pierwsze zdjęcie jest miniaturą na liście.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Tytuł *</Label>
              <Input
                value={form.title}
                maxLength={200}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="np. Spotkanie z książką z Anną Kowalską"
                data-testid="news-title-input"
              />
            </div>
            <div>
              <Label>Tekst *</Label>
              <Textarea
                rows={7}
                value={form.text}
                maxLength={10000}
                onChange={(e) => setForm({ ...form, text: e.target.value })}
                data-testid="news-text-input"
              />
            </div>
            <div>
              <Label>Zdjęcia ({form.images.length}/{MAX_NEWS_IMAGES})</Label>
              <Input
                type="file"
                accept="image/*"
                multiple
                onChange={handleFilesUpload}
                disabled={uploading || form.images.length >= MAX_NEWS_IMAGES}
                data-testid="news-image-file"
              />
              {uploading && <p className="text-xs text-muted-foreground mt-1">Wgrywanie zdjęć...</p>}
              {form.images.length > 0 && (
                <div className="mt-3 grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {form.images.map((url, i) => (
                    <div key={url} className="relative group">
                      <img
                        src={imgSrc(url)}
                        alt={`Zdjęcie ${i + 1}`}
                        className="w-full h-20 object-cover rounded-lg border border-border"
                      />
                      {i === 0 && (
                        <span className="absolute bottom-1 left-1 text-[10px] bg-primary text-primary-foreground rounded px-1.5 py-0.5">
                          miniatura
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => removeImage(url)}
                        className="absolute top-1 right-1 h-5 w-5 rounded-full bg-background/90 shadow flex items-center justify-center"
                        aria-label="Usuń zdjęcie"
                      >
                        <X className="h-3 w-3" />
                      </button>
                      {i !== 0 && (
                        <button
                          type="button"
                          onClick={() => makeCover(url)}
                          className="absolute bottom-1 left-1 text-[10px] bg-background/90 rounded px-1.5 py-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          jako miniatura
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button onClick={handleSave} disabled={uploading || saving} data-testid="submit-news">
              {uploading ? 'Wgrywanie...' : saving ? 'Zapisywanie...' : editingId ? 'Zapisz' : 'Dodaj'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

// ============= BOOKS TAB =============
const EMPTY_BOOK = { title: '', author: '', description: '', image_url: '', genre: 'Inne' };

function BooksTab() {
  const genres = useBookGenres();
  const [books, setBooks] = useState([]);
  const [open, setOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [mode, setMode] = useState('quick'); // 'quick' or 'full'
  const [uploading, setUploading] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkFormat, setBulkFormat] = useState('json');
  const [formData, setFormData] = useState(EMPTY_BOOK);

  useEffect(() => {
    fetchBooks();
  }, []);

  const fetchBooks = async () => {
    try {
      const response = await fetch(`${API}/books`);
      if (response.ok) {
        setBooks(await response.json());
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const response = await fetch(`${API}/books/upload-image`, {
        method: 'POST',
        credentials: 'include',
        body: fd,
      });
      if (response.ok) {
        const data = await response.json();
        setFormData((prev) => ({ ...prev, image_url: data.image_url }));
        toast.success('Zdjęcie wgrane');
      } else {
        const err = await response.json();
        toast.error(err.detail || 'Błąd wgrywania zdjęcia');
      }
    } catch (error) {
      toast.error('Błąd wgrywania zdjęcia');
    } finally {
      setUploading(false);
    }
  };

  const handleCreate = async () => {
    if (!formData.title || !formData.author) {
      toast.error('Tytuł i autor są wymagane');
      return;
    }
    try {
      const response = await fetch(`${API}/books`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title: formData.title,
          author: formData.author,
          genre: formData.genre,
          description: formData.description || `${formData.title} - ${formData.author}`,
          image_url: formData.image_url || '/images/book-placeholder.webp',
        }),
      });
      if (response.ok) {
        toast.success('Książka dodana');
        setOpen(false);
        setFormData(EMPTY_BOOK);
        fetchBooks();
      } else {
        toast.error('Błąd');
      }
    } catch (error) {
      toast.error('Błąd');
    }
  };

  // szybka zmiana gatunku istniejącej książki (bez usuwania i dodawania od nowa)
  const handleGenreChange = async (book, genre) => {
    if (genre === book.genre) return;
    try {
      const response = await fetch(`${API}/books/${book.book_id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title: book.title,
          author: book.author,
          description: book.description,
          image_url: book.image_url,
          genre,
        }),
      });
      if (response.ok) {
        toast.success(`Gatunek: ${genre}`);
        fetchBooks();
      } else {
        toast.error('Nie udało się zmienić gatunku');
      }
    } catch (error) {
      toast.error('Nie udało się zmienić gatunku');
    }
  };

  const handleBulkImport = async () => {
    if (!bulkText.trim()) {
      toast.error('Wklej dane do importu');
      return;
    }
    try {
      const headers = { 'Content-Type': bulkFormat === 'json' ? 'application/json' : 'text/csv' };
      let body = bulkText;

      if (bulkFormat === 'json') {
        try {
          JSON.parse(bulkText);
        } catch {
          toast.error('Nieprawidłowy JSON');
          return;
        }
      }

      const response = await fetch(`${API}/books/bulk-import`, {
        method: 'POST',
        headers,
        credentials: 'include',
        body,
      });
      if (response.ok) {
        const data = await response.json();
        toast.success(`Dodano ${data.created_count} książek (błędów: ${data.error_count})`);
        if (data.error_count > 0) {
          console.warn('Bulk import errors:', data.errors);
        }
        setBulkOpen(false);
        setBulkText('');
        fetchBooks();
      } else {
        const err = await response.json();
        toast.error(err.detail || 'Błąd importu');
      }
    } catch (error) {
      toast.error('Błąd importu');
    }
  };

  const handleBulkFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      setBulkText(evt.target.result);
      setBulkFormat(file.name.endsWith('.csv') ? 'csv' : 'json');
    };
    reader.readAsText(file);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Na pewno usunąć książkę?')) return;
    try {
      const response = await fetch(`${API}/books/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (response.ok) {
        toast.success('Usunięto');
        fetchBooks();
      }
    } catch (error) {
      toast.error('Błąd');
    }
  };

  const jsonExample = `[
  {
    "title": "Tytuł książki",
    "author": "Autor",
    "genre": "Dramat",
    "description": "Opis książki",
    "image_url": "https://..."
  }
]`;

  const csvExample = `title,author,genre,description,image_url
"Tytuł","Autor","Dramat","Opis",https://...`;

  return (
    <Card className="neumorphic border-border/40">
      <CardHeader className="flex flex-row items-center justify-between flex-wrap gap-2">
        <div>
          <CardTitle className="font-heading">Zarządzanie książkami</CardTitle>
          <CardDescription>Dodawaj książki i przypisuj im gatunki - klienci filtrują po nich w księgarni</CardDescription>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="rounded-full" data-testid="bulk-import-button">
                <Upload className="mr-2 h-4 w-4" /> Import masowy
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Import masowy książek</DialogTitle>
                <DialogDescription>
                  Dodaj wiele książek naraz w formacie JSON lub CSV
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 max-h-[70vh] overflow-y-auto">
                <Tabs value={bulkFormat} onValueChange={setBulkFormat}>
                  <TabsList className="grid grid-cols-2 w-full">
                    <TabsTrigger value="json">JSON</TabsTrigger>
                    <TabsTrigger value="csv">CSV</TabsTrigger>
                  </TabsList>
                </Tabs>

                <div>
                  <Label>Wgraj plik ({bulkFormat === 'json' ? '.json' : '.csv'})</Label>
                  <Input
                    type="file"
                    accept={bulkFormat === 'json' ? '.json,application/json' : '.csv,text/csv'}
                    onChange={handleBulkFileUpload}
                    data-testid="bulk-file-input"
                  />
                </div>

                <div>
                  <Label>Lub wklej dane bezpośrednio</Label>
                  <Textarea
                    rows={10}
                    value={bulkText}
                    onChange={(e) => setBulkText(e.target.value)}
                    placeholder={bulkFormat === 'json' ? jsonExample : csvExample}
                    className="font-mono text-xs"
                    data-testid="bulk-text-input"
                  />
                </div>

                <div className="bg-muted/40 p-3 rounded-lg text-xs">
                  <p className="font-semibold mb-1">Wymagane pola:</p>
                  <p className="text-muted-foreground">
                    title, author (reszta opcjonalna: genre, description, image_url).
                    Gatunek spoza listy trafia do „Inne”.
                  </p>
                </div>
              </div>
              <DialogFooter>
                <Button onClick={handleBulkImport} data-testid="submit-bulk-import">
                  Importuj
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="rounded-full" data-testid="add-book-button">
                <Plus className="mr-2 h-4 w-4" /> Dodaj książkę
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Nowa książka</DialogTitle>
              </DialogHeader>

              <Tabs value={mode} onValueChange={setMode} className="w-full">
                <TabsList className="grid grid-cols-2 w-full mb-4">
                  <TabsTrigger value="quick" data-testid="mode-quick">Szybki</TabsTrigger>
                  <TabsTrigger value="full" data-testid="mode-full">Pełny formularz</TabsTrigger>
                </TabsList>

                <div className="space-y-4 max-h-[60vh] overflow-y-auto">
                  <div>
                    <Label>Tytuł *</Label>
                    <Input
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      data-testid="book-title-input"
                    />
                  </div>
                  <div>
                    <Label>Autor *</Label>
                    <Input
                      value={formData.author}
                      onChange={(e) => setFormData({ ...formData, author: e.target.value })}
                      data-testid="book-author-input"
                    />
                  </div>
                  <div>
                    <Label>Gatunek</Label>
                    <Select
                      value={formData.genre}
                      onValueChange={(v) => setFormData({ ...formData, genre: v })}
                    >
                      <SelectTrigger data-testid="book-genre-select">
                        <SelectValue placeholder="Wybierz gatunek" />
                      </SelectTrigger>
                      <SelectContent>
                        {genres.map((g) => (
                          <SelectItem key={g} value={g}>{g}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label>Zdjęcie</Label>
                    <div className="space-y-2">
                      <Input
                        type="file"
                        accept="image/*"
                        onChange={handleFileUpload}
                        disabled={uploading}
                        data-testid="book-image-file"
                      />
                      <p className="text-xs text-muted-foreground">lub wklej URL:</p>
                      <Input
                        value={formData.image_url.startsWith('data:') || formData.image_url.startsWith('/api/uploads') ? '' : formData.image_url}
                        onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                        placeholder="https://..."
                        data-testid="book-image-input"
                      />
                      {formData.image_url && (
                        <div className="mt-2">
                          <img
                            src={imgSrc(formData.image_url)}
                            alt="Podgląd"
                            className="w-24 h-32 object-cover rounded-lg border border-border"
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {mode === 'full' && (
                    <div>
                      <Label>Opis</Label>
                      <Textarea
                        rows={4}
                        value={formData.description}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                        data-testid="book-description-input"
                      />
                    </div>
                  )}
                </div>
              </Tabs>

              <DialogFooter>
                <Button onClick={handleCreate} data-testid="submit-book" disabled={uploading}>
                  {uploading ? 'Wgrywanie...' : 'Dodaj'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {books.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">Brak książek</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {books.map((book) => (
              <div key={book.book_id} className="border border-border rounded-xl p-4 bg-card flex space-x-4" data-testid={`admin-book-${book.book_id}`}>
                <img
                  src={book.image_url}
                  alt={book.title}
                  loading="lazy"
                  onError={(e) => { e.currentTarget.src = '/images/book-placeholder.webp'; }}
                  className="w-20 h-28 object-cover rounded-lg"
                />
                <div className="flex-1 min-w-0">
                  <h3 className="font-heading font-semibold">{book.title}</h3>
                  <p className="text-sm text-muted-foreground mb-2">{book.author}</p>
                  <Select value={book.genre} onValueChange={(v) => handleGenreChange(book, v)}>
                    <SelectTrigger className="h-8 text-xs" data-testid={`genre-select-${book.book_id}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {genres.map((g) => (
                        <SelectItem key={g} value={g}>{g}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => handleDelete(book.book_id)}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ============= SETTINGS TAB (godziny otwarcia) =============
function SettingsTab() {
  const [hours, setHours] = useState({ weekday: '', weekend: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const response = await fetch(`${API}/settings/hours`);
        if (response.ok) setHours(await response.json());
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleSave = async () => {
    if (!hours.weekday.trim() || !hours.weekend.trim()) {
      toast.error('Oba pola są wymagane');
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(`${API}/settings/hours`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ weekday: hours.weekday.trim(), weekend: hours.weekend.trim() }),
      });
      if (response.ok) {
        setHours(await response.json());
        toast.success('Godziny zaktualizowane');
      } else {
        const err = await response.json().catch(() => ({}));
        toast.error(typeof err.detail === 'string' ? err.detail : 'Nie udało się zapisać');
      }
    } catch (error) {
      toast.error('Nie udało się zapisać');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="neumorphic border-border/40">
      <CardHeader>
        <CardTitle className="font-heading">Godziny otwarcia</CardTitle>
        <CardDescription>
          Widoczne dla wszystkich w zakładce Kontakt i na stronie głównej (sekcja „Znajdź nas”).
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : (
          <div className="space-y-4 max-w-md">
            <div>
              <Label>Dni robocze (poniedziałek - piątek)</Label>
              <Input
                value={hours.weekday}
                maxLength={60}
                onChange={(e) => setHours({ ...hours, weekday: e.target.value })}
                placeholder="np. 10:00 - 21:00"
                data-testid="hours-weekday-input"
              />
            </div>
            <div>
              <Label>Weekend (sobota - niedziela)</Label>
              <Input
                value={hours.weekend}
                maxLength={60}
                onChange={(e) => setHours({ ...hours, weekend: e.target.value })}
                placeholder="np. 10:00 - 21:00"
                data-testid="hours-weekend-input"
              />
            </div>
            <Button onClick={handleSave} disabled={saving} className="rounded-full" data-testid="save-hours">
              <Save className="mr-2 h-4 w-4" /> {saving ? 'Zapisywanie...' : 'Zapisz'}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ============= USERS TAB =============
function UsersTab() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [filterRole, setFilterRole] = useState('all');

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const response = await fetch(`${API}/users`, { credentials: 'include' });
      if (response.ok) {
        setUsers(await response.json());
      }
    } catch (error) {
      console.error(error);
    }
  };

  const updateRole = async (userId, newRole, userName) => {
    try {
      const response = await fetch(`${API}/users/${userId}/role?role=${newRole}`, {
        method: 'PUT',
        credentials: 'include',
      });
      if (response.ok) {
        const roleLabel = newRole === 'admin' ? 'Pracodawca' : 'Klient';
        toast.success(`${userName} → ${roleLabel}`);
        fetchUsers();
      }
    } catch (error) {
      toast.error('Błąd');
    }
  };

  const roleBadge = (role) => {
    if (role === 'admin') return <Badge className="bg-primary">Pracodawca</Badge>;
    return <Badge variant="outline">Klient</Badge>;
  };

  const filtered = users.filter((u) => {
    if (filterRole !== 'all' && u.role !== filterRole) return false;
    if (search && !`${u.name} ${u.email}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const counts = {
    all: users.length,
    admin: users.filter((u) => u.role === 'admin').length,
    customer: users.filter((u) => u.role === 'customer').length,
  };

  return (
    <Card className="neumorphic border-border/40">
      <CardHeader>
        <CardTitle className="font-heading">Użytkownicy</CardTitle>
        <CardDescription>
          Nadawaj i odbieraj uprawnienia pracodawcy - kliknij przycisk obok osoby
        </CardDescription>
      </CardHeader>
      <CardContent>
        {/* Search & filters */}
        <div className="flex flex-wrap gap-2 mb-4">
          <Input
            placeholder="Szukaj po imieniu lub emailu..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="max-w-xs"
            data-testid="users-search"
          />
          <div className="flex gap-1">
            {[
              { key: 'all', label: 'Wszyscy' },
              { key: 'admin', label: 'Pracodawcy' },
              { key: 'customer', label: 'Klienci' },
            ].map((f) => (
              <Button
                key={f.key}
                size="sm"
                variant={filterRole === f.key ? 'default' : 'outline'}
                onClick={() => setFilterRole(f.key)}
              >
                {f.label} ({counts[f.key]})
              </Button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">Brak użytkowników</p>
        ) : (
          <div className="space-y-3">
            {filtered.map((u) => (
              <div
                key={u.user_id}
                className="border border-border rounded-xl p-4 bg-card flex flex-wrap items-center gap-3"
                data-testid={`user-${u.user_id}`}
              >
                <div className="flex-1 min-w-[180px]">
                  <div className="font-semibold">{u.name}</div>
                  <div className="text-sm text-muted-foreground">{u.email}</div>
                  <div className="mt-1">{roleBadge(u.role)}</div>
                </div>
                <div className="flex flex-wrap gap-1">
                  {u.role !== 'admin' && (
                    <Button
                      size="sm"
                      variant="default"
                      onClick={() => updateRole(u.user_id, 'admin', u.name)}
                      data-testid={`promote-admin-${u.user_id}`}
                      title="Awansuj na Pracodawcę"
                    >
                      ↑ Pracodawca
                    </Button>
                  )}
                  {u.role !== 'customer' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        if (window.confirm(`Odebrać ${u.name} uprawnienia pracodawcy? Straci dostęp do Panelu Praca.`)) {
                          updateRole(u.user_id, 'customer', u.name);
                        }
                      }}
                      data-testid={`demote-${u.user_id}`}
                      title="Degraduj do Klienta"
                    >
                      ↓ Klient
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}


// ============= MENU TAB (Pracodawca - edycja menu kawiarni) =============
function MenuTab() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState(null);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCategoryName, setEditingCategoryName] = useState(null); // string podczas edycji nazwy
  const [newItem, setNewItem] = useState({ name: '', price: '', desc: '' });
  const [editingItem, setEditingItem] = useState(null); // { item_id, name, price, desc }

  const fetchMenu = async (keepActive = true) => {
    try {
      const response = await fetch(`${API}/menu`, { credentials: 'include' });
      if (response.ok) {
        const data = await response.json();
        setCategories(data);
        if (!keepActive || !data.find((c) => c.category_id === activeId)) {
          setActiveId(data[0]?.category_id || null);
        }
      }
    } catch (e) {
      toast.error('Nie udało się wczytać menu');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMenu(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const active = categories.find((c) => c.category_id === activeId) || null;

  const addCategory = async () => {
    const label = newCategoryName.trim();
    if (!label) {
      toast.error('Podaj nazwę kategorii');
      return;
    }
    try {
      const response = await fetch(`${API}/menu/categories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ label }),
      });
      if (!response.ok) throw new Error();
      const created = await response.json();
      setNewCategoryName('');
      toast.success(`Dodano kategorię "${label}"`);
      await fetchMenu();
      setActiveId(created.category_id);
    } catch (e) {
      toast.error('Nie udało się dodać kategorii');
    }
  };

  const renameCategory = async () => {
    if (!active || editingCategoryName === null) return;
    const label = editingCategoryName.trim();
    if (!label) {
      toast.error('Nazwa nie może być pusta');
      return;
    }
    try {
      const response = await fetch(`${API}/menu/categories/${active.category_id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ label }),
      });
      if (!response.ok) throw new Error();
      setEditingCategoryName(null);
      toast.success('Nazwa zmieniona');
      fetchMenu();
    } catch (e) {
      toast.error('Nie udało się zmienić nazwy');
    }
  };

  const deleteCategory = async (cat) => {
    if (!window.confirm(`Usunąć kategorię "${cat.label}" wraz ze wszystkimi ${cat.items.length} pozycjami?`)) return;
    try {
      const response = await fetch(`${API}/menu/categories/${cat.category_id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!response.ok) throw new Error();
      toast.success('Kategoria usunięta');
      fetchMenu(false);
    } catch (e) {
      toast.error('Nie udało się usunąć kategorii');
    }
  };

  const moveCategory = async (cat, direction) => {
    const idx = categories.findIndex((c) => c.category_id === cat.category_id);
    const swapIdx = idx + direction;
    if (swapIdx < 0 || swapIdx >= categories.length) return;
    const other = categories[swapIdx];
    try {
      await fetch(`${API}/menu/categories/${cat.category_id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ order: swapIdx }),
      });
      await fetch(`${API}/menu/categories/${other.category_id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ order: idx }),
      });
      fetchMenu();
    } catch (e) {
      toast.error('Nie udało się zmienić kolejności');
    }
  };

  const addItem = async () => {
    if (!active) return;
    if (!newItem.name.trim() || !newItem.price.trim()) {
      toast.error('Podaj nazwę i cenę');
      return;
    }
    try {
      const response = await fetch(`${API}/menu/categories/${active.category_id}/items`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(newItem),
      });
      if (!response.ok) throw new Error();
      setNewItem({ name: '', price: '', desc: '' });
      toast.success('Pozycja dodana');
      fetchMenu();
    } catch (e) {
      toast.error('Nie udało się dodać pozycji');
    }
  };

  const saveItem = async () => {
    if (!active || !editingItem) return;
    if (!editingItem.name.trim() || !editingItem.price.trim()) {
      toast.error('Podaj nazwę i cenę');
      return;
    }
    try {
      const response = await fetch(
        `${API}/menu/categories/${active.category_id}/items/${editingItem.item_id}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            name: editingItem.name,
            price: editingItem.price,
            desc: editingItem.desc || '',
          }),
        }
      );
      if (!response.ok) throw new Error();
      setEditingItem(null);
      toast.success('Zapisano zmiany');
      fetchMenu();
    } catch (e) {
      toast.error('Nie udało się zapisać');
    }
  };

  const deleteItem = async (item) => {
    if (!active) return;
    if (!window.confirm(`Usunąć "${item.name}" z menu?`)) return;
    try {
      const response = await fetch(
        `${API}/menu/categories/${active.category_id}/items/${item.item_id}`,
        { method: 'DELETE', credentials: 'include' }
      );
      if (!response.ok) throw new Error();
      toast.success('Pozycja usunięta');
      fetchMenu();
    } catch (e) {
      toast.error('Nie udało się usunąć');
    }
  };

  if (loading) {
    return (
      <Card className="neumorphic border-border/40">
        <CardContent className="p-12 flex justify-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary"></div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid lg:grid-cols-[280px_1fr] gap-4">
      {/* Lewa kolumna: kategorie */}
      <Card className="neumorphic border-border/40 h-fit">
        <CardHeader>
          <CardTitle className="font-heading text-lg">Kategorie</CardTitle>
          <CardDescription>Kliknij, aby edytować pozycje</CardDescription>
        </CardHeader>
        <CardContent className="space-y-1.5">
          {categories.map((cat, idx) => (
            <div
              key={cat.category_id}
              className={`flex items-center gap-1 rounded-xl border px-2 py-1.5 cursor-pointer transition-colors ${
                cat.category_id === activeId
                  ? 'border-primary bg-primary/10'
                  : 'border-border bg-card hover:bg-muted/50'
              }`}
              onClick={() => {
                setActiveId(cat.category_id);
                setEditingCategoryName(null);
                setEditingItem(null);
              }}
              data-testid={`menu-cat-${cat.category_id}`}
            >
              <div className="flex flex-col">
                <button
                  className="p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-30"
                  disabled={idx === 0}
                  onClick={(e) => { e.stopPropagation(); moveCategory(cat, -1); }}
                  title="Przesuń wyżej"
                >
                  <ChevronUp className="h-3.5 w-3.5" />
                </button>
                <button
                  className="p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-30"
                  disabled={idx === categories.length - 1}
                  onClick={(e) => { e.stopPropagation(); moveCategory(cat, 1); }}
                  title="Przesuń niżej"
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
              </div>
              <span className="flex-1 text-sm font-medium truncate">{cat.label}</span>
              <span className="text-xs text-muted-foreground">{cat.items.length}</span>
              <button
                className="p-1 text-destructive/70 hover:text-destructive"
                onClick={(e) => { e.stopPropagation(); deleteCategory(cat); }}
                title="Usuń kategorię"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}

          <div className="pt-3 border-t border-border/40 mt-3 space-y-2">
            <Label htmlFor="new-category">Nowa kategoria</Label>
            <div className="flex gap-2">
              <Input
                id="new-category"
                placeholder="np. Śniadania"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addCategory()}
                data-testid="new-category-input"
              />
              <Button size="icon" onClick={addCategory} data-testid="add-category-button">
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Prawa kolumna: pozycje aktywnej kategorii */}
      <Card className="neumorphic border-border/40">
        {active ? (
          <>
            <CardHeader>
              {editingCategoryName === null ? (
                <div className="flex items-center gap-2">
                  <CardTitle className="font-heading">{active.label}</CardTitle>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => setEditingCategoryName(active.label)}
                    title="Zmień nazwę kategorii"
                    data-testid="rename-category-button"
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Input
                    value={editingCategoryName}
                    onChange={(e) => setEditingCategoryName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && renameCategory()}
                    className="max-w-xs"
                    autoFocus
                  />
                  <Button size="sm" onClick={renameCategory}>Zapisz</Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditingCategoryName(null)}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              )}
              <CardDescription>
                Zmiany są widoczne na stronie Menu od razu po zapisaniu
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {/* Dodawanie pozycji */}
              <div className="rounded-xl border border-dashed border-border p-4 space-y-3 bg-muted/20">
                <p className="text-sm font-semibold flex items-center">
                  <Plus className="h-4 w-4 mr-1" /> Dodaj pozycję do "{active.label}"
                </p>
                <div className="grid sm:grid-cols-[1fr_120px] gap-2">
                  <Input
                    placeholder="Nazwa (np. Espresso)"
                    value={newItem.name}
                    onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                    data-testid="new-item-name"
                  />
                  <Input
                    placeholder="Cena (11,00)"
                    value={newItem.price}
                    onChange={(e) => setNewItem({ ...newItem, price: e.target.value })}
                    data-testid="new-item-price"
                  />
                </div>
                <Input
                  placeholder="Opis (opcjonalnie)"
                  value={newItem.desc}
                  onChange={(e) => setNewItem({ ...newItem, desc: e.target.value })}
                  data-testid="new-item-desc"
                />
                <Button size="sm" onClick={addItem} data-testid="add-item-button">
                  Dodaj pozycję
                </Button>
              </div>

              {/* Lista pozycji */}
              {active.items.length === 0 ? (
                <p className="text-muted-foreground text-center py-6 text-sm">
                  Brak pozycji w tej kategorii
                </p>
              ) : (
                active.items.map((item) => (
                  <div
                    key={item.item_id}
                    className="rounded-xl border border-border bg-card p-3"
                    data-testid={`menu-item-row-${item.item_id}`}
                  >
                    {editingItem?.item_id === item.item_id ? (
                      <div className="space-y-2">
                        <div className="grid sm:grid-cols-[1fr_120px] gap-2">
                          <Input
                            value={editingItem.name}
                            onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                          />
                          <Input
                            value={editingItem.price}
                            onChange={(e) => setEditingItem({ ...editingItem, price: e.target.value })}
                          />
                        </div>
                        <Input
                          value={editingItem.desc || ''}
                          placeholder="Opis"
                          onChange={(e) => setEditingItem({ ...editingItem, desc: e.target.value })}
                        />
                        <div className="flex gap-2">
                          <Button size="sm" onClick={saveItem} data-testid="save-item-button">Zapisz</Button>
                          <Button size="sm" variant="outline" onClick={() => setEditingItem(null)}>Anuluj</Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-baseline gap-2 flex-wrap">
                            <span className="font-semibold">{item.name}</span>
                            <span className="text-primary font-bold whitespace-nowrap">{item.price} zł</span>
                          </div>
                          {item.desc && (
                            <p className="text-sm text-muted-foreground truncate">{item.desc}</p>
                          )}
                        </div>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => setEditingItem({ ...item })}
                          title="Edytuj (nazwa / cena / opis)"
                          data-testid={`edit-item-${item.item_id}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => deleteItem(item)}
                          title="Usuń pozycję"
                          data-testid={`delete-item-${item.item_id}`}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </>
        ) : (
          <CardContent className="p-10 text-center text-muted-foreground">
            Dodaj pierwszą kategorię, aby zacząć budować menu
          </CardContent>
        )}
      </Card>
    </div>
  );
}

export default AdminDashboard;
