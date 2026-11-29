import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { BookOpen, Home } from 'lucide-react';

function NotFoundPage() {
  return (
    <div className="min-h-screen flex items-center justify-center py-16 px-6 bg-gradient-to-br from-background via-muted/30 to-background">
      <div className="text-center max-w-md">
        <p className="text-7xl font-heading font-light text-primary mb-4">404</p>
        <h1 className="text-2xl font-heading mb-3">Ta strona gdzieś się zapodziała…</h1>
        <p className="text-muted-foreground font-body mb-8">
          Jak dobra książka odłożona nie na tę półkę. Wróć na stronę główną
          albo zajrzyj do księgarni — tam na pewno coś znajdziesz.
        </p>
        <div className="flex gap-3 justify-center flex-wrap">
          <Button asChild className="rounded-full">
            <Link to="/" data-testid="notfound-home"><Home className="mr-2 h-4 w-4" /> Strona główna</Link>
          </Button>
          <Button asChild variant="outline" className="rounded-full">
            <Link to="/bookstore" data-testid="notfound-books"><BookOpen className="mr-2 h-4 w-4" /> Księgarnia</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

export default NotFoundPage;
