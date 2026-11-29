import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../App';
import { useWishlist } from '../contexts/WishlistContext';
import { Button } from './ui/button';
import { Heart, Menu, X, User, LogOut, UserCircle } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';

function Navigation() {
  const { user, logout } = useAuth();
  const { wishlistCount } = useWishlist();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const navLinks = [
    { to: '/', label: 'Strona Główna' },
    { to: '/menu', label: 'Menu' },
    { to: '/bookstore', label: 'Księgarnia' },
    { to: '/aktualnosci', label: 'Aktualności' },
    { to: '/contact', label: 'Kontakt' },
  ];

  return (
    <header className="glass-morphism sticky top-0 z-50 border-b border-border/20">
      <nav className="max-w-7xl mx-auto px-6 md:px-12 py-4">
        <div className="flex items-center justify-between">
          {/* Logo */}
          <Link to="/" className="flex items-center space-x-2" data-testid="logo-link">
            <h1 className="text-2xl font-heading font-semibold text-primary tracking-tight">
              Między Wierszami
            </h1>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-6">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="font-body text-foreground hover:text-primary transition-colors duration-300"
                data-testid={`nav-${link.label.toLowerCase().replace(' ', '-')}`}
              >
                {link.label}
              </Link>
            ))}
            {/* Oferta dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger className="font-body text-foreground hover:text-primary transition-colors duration-300 outline-none flex items-center" data-testid="nav-oferta">
                Oferta ▾
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                <DropdownMenuItem onClick={() => navigate('/events')} data-testid="nav-events">
                  🎉 Imprezy okolicznościowe
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate('/cakes')} data-testid="nav-cakes">
                  🎂 Torty na zamówienie
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate('/foodtruck')} data-testid="nav-foodtruck">
                  🚐 Food Truck (lody)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Right Actions */}
          <div className="hidden md:flex items-center space-x-4">
            {user ? (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => navigate('/lista-zyczen')}
                  aria-label="Lista życzeń"
                  data-testid="wishlist-button"
                  className="relative"
                >
                  <Heart className="h-5 w-5" />
                  {wishlistCount > 0 && (
                    <span className="absolute -top-1 -right-1 h-5 min-w-5 px-1 rounded-full bg-primary text-primary-foreground text-xs font-semibold flex items-center justify-center ring-2 ring-background">
                      {wishlistCount}
                    </span>
                  )}
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="relative" data-testid="user-menu">
                      <User className="h-5 w-5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem disabled>
                      <span className="font-medium">{user.name}</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate('/konto')} data-testid="account-link">
                      <UserCircle className="mr-2 h-4 w-4" />
                      Moje konto
                    </DropdownMenuItem>
                    {user.role === 'admin' && (
                      <DropdownMenuItem onClick={() => navigate('/admin')} data-testid="admin-link">
                        Praca
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem onClick={handleLogout} data-testid="logout-button">
                      <LogOut className="mr-2 h-4 w-4" />
                      Wyloguj
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <Button
                onClick={() => navigate('/auth')}
                className="rounded-full"
                data-testid="login-button"
              >
                Zaloguj się
              </Button>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2"
            data-testid="mobile-menu-button"
          >
            {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden mt-4 pb-4 space-y-4">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="block font-body text-foreground hover:text-primary transition-colors"
                onClick={() => setMobileMenuOpen(false)}
              >
                {link.label}
              </Link>
            ))}
            <div className="border-t border-border/40 pt-3 space-y-2">
              <p className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Oferta:</p>
              <Link to="/events" className="block font-body text-foreground hover:text-primary" onClick={() => setMobileMenuOpen(false)}>
                🎉 Imprezy okolicznościowe
              </Link>
              <Link to="/cakes" className="block font-body text-foreground hover:text-primary" onClick={() => setMobileMenuOpen(false)}>
                🎂 Torty na zamówienie
              </Link>
              <Link to="/foodtruck" className="block font-body text-foreground hover:text-primary" onClick={() => setMobileMenuOpen(false)}>
                🚐 Food Truck
              </Link>
            </div>
            {user ? (
              <>
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => {
                    navigate('/lista-zyczen');
                    setMobileMenuOpen(false);
                  }}
                >
                  <Heart className="mr-2 h-4 w-4" />
                  Lista życzeń{wishlistCount > 0 ? ` (${wishlistCount})` : ''}
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => {
                    navigate('/konto');
                    setMobileMenuOpen(false);
                  }}
                >
                  <UserCircle className="mr-2 h-4 w-4" />
                  Moje konto
                </Button>
                {user.role === 'admin' && (
                  <Button
                    variant="outline"
                    className="w-full justify-start"
                    onClick={() => {
                      navigate('/admin');
                      setMobileMenuOpen(false);
                    }}
                  >
                    Praca
                  </Button>
                )}
                <Button
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => {
                    handleLogout();
                    setMobileMenuOpen(false);
                  }}
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  Wyloguj
                </Button>
              </>
            ) : (
              <Button
                className="w-full"
                onClick={() => {
                  navigate('/auth');
                  setMobileMenuOpen(false);
                }}
              >
                Zaloguj się
              </Button>
            )}
          </div>
        )}
      </nav>
    </header>
  );
}

export default Navigation;