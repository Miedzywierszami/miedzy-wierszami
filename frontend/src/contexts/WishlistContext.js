import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth, API } from '../App';

const WishlistContext = createContext(null);

export const useWishlist = () => {
  const context = useContext(WishlistContext);
  if (!context) {
    throw new Error('useWishlist must be used within WishlistProvider');
  }
  return context;
};

// Lista życzeń zastępuje koszyk: książek nie kupuje się na stronie,
// zalogowany klient zapisuje sobie te, które chce przeczytać / kupić w kawiarni.
export function WishlistProvider({ children }) {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  const refreshWishlist = useCallback(async () => {
    if (!user) {
      setItems([]);
      return;
    }
    setLoading(true);
    try {
      const response = await fetch(`${API}/wishlist`, { credentials: 'include' });
      if (response.ok) {
        setItems(await response.json());
      }
    } catch (error) {
      // cichy fallback - licznik i serduszka to tylko dodatek
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refreshWishlist();
  }, [refreshWishlist]);

  // zwraca: 'ok' | 'unauthorized' | 'error'
  const addToWishlist = useCallback(async (bookId) => {
    try {
      const response = await fetch(`${API}/wishlist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ book_id: bookId }),
      });
      if (response.status === 401) return 'unauthorized';
      if (!response.ok) return 'error';
      setItems(await response.json());
      return 'ok';
    } catch (error) {
      return 'error';
    }
  }, []);

  const removeFromWishlist = useCallback(async (bookId) => {
    try {
      const response = await fetch(`${API}/wishlist/${bookId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (response.status === 401) return 'unauthorized';
      if (!response.ok) return 'error';
      setItems(await response.json());
      return 'ok';
    } catch (error) {
      return 'error';
    }
  }, []);

  const value = useMemo(() => ({
    items,
    loading,
    wishlistCount: items.length,
    isInWishlist: (bookId) => items.some((i) => i.book_id === bookId),
    refreshWishlist,
    addToWishlist,
    removeFromWishlist,
  }), [items, loading, refreshWishlist, addToWishlist, removeFromWishlist]);

  return (
    <WishlistContext.Provider value={value}>
      {children}
    </WishlistContext.Provider>
  );
}
