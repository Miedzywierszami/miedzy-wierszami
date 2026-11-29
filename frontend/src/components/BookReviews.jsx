import React, { useState, useEffect, useCallback } from 'react';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { Separator } from './ui/separator';
import { Badge } from './ui/badge';
import { BadgeCheck, MessageSquare } from 'lucide-react';
import { toast } from 'sonner';
import StarRating from './StarRating';
import { useAuth, API } from '../App';
import { useT } from '../i18n';

function formatDate(iso, lang) {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(lang === 'pl' ? 'pl-PL' : lang === 'de' ? 'de-DE' : 'en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch (e) {
    return '';
  }
}

function BookReviews({ bookId, onAggregateChange }) {
  const { user } = useAuth();
  const { t, lang } = useT();
  const [reviews, setReviews] = useState([]);
  const [average, setAverage] = useState(null);
  const [count, setCount] = useState(0);
  const [canReview, setCanReview] = useState(false);
  const [alreadyReviewed, setAlreadyReviewed] = useState(false);
  const [purchased, setPurchased] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadReviews = useCallback(async () => {
    try {
      const res = await fetch(`${API}/books/${bookId}/reviews`);
      if (res.ok) {
        const data = await res.json();
        setReviews(data.reviews || []);
        setAverage(data.average);
        setCount(data.count || 0);
        if (onAggregateChange) onAggregateChange({ average: data.average, count: data.count || 0 });
      }
    } catch (e) {
      // ignore
    }
  }, [bookId, onAggregateChange]);

  const loadEligibility = useCallback(async () => {
    if (!user) {
      setCanReview(false);
      setAlreadyReviewed(false);
      setPurchased(false);
      return;
    }
    try {
      const res = await fetch(`${API}/books/${bookId}/can-review`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setCanReview(data.can_review);
        setAlreadyReviewed(data.already_reviewed);
        setPurchased(data.purchased);
      }
    } catch (e) {
      // ignore
    }
  }, [bookId, user]);

  useEffect(() => {
    loadReviews();
    loadEligibility();
  }, [loadReviews, loadEligibility]);

  const submitReview = async () => {
    if (rating < 1) {
      toast.error(t('book.your_rating'));
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`${API}/books/${bookId}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ rating, comment }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || 'Error');
      }
      toast.success('✓');
      setRating(0);
      setComment('');
      await loadReviews();
      await loadEligibility();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="font-heading font-semibold text-lg flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-primary" />
          {t('book.customer_reviews')}
        </h4>
        {count > 0 && average != null && (
          <div className="flex items-center gap-2">
            <StarRating value={average} size={16} />
            <span className="text-sm font-semibold">{average.toFixed(1)}</span>
            <span className="text-sm text-muted-foreground">
              ({count} {t('book.reviews')})
            </span>
          </div>
        )}
      </div>

      {/* Formularz dodawania */}
      {user && canReview && (
        <div className="rounded-xl bg-muted/40 p-4 space-y-3" data-testid="review-form">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-sm font-medium">{t('book.your_rating')}:</span>
            <StarRating value={rating} onChange={setRating} interactive size={26} />
          </div>
          <Textarea
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t('book.comment_placeholder')}
            data-testid="review-comment"
          />
          <Button
            onClick={submitReview}
            disabled={submitting || rating < 1}
            className="rounded-full"
            size="sm"
            data-testid="submit-review"
          >
            {t('book.submit_review')}
          </Button>
        </div>
      )}

      {user && alreadyReviewed && (
        <p className="text-sm text-green-700 bg-green-50 rounded-lg px-3 py-2">{t('book.already_reviewed')}</p>
      )}
      {user && !purchased && !alreadyReviewed && (
        <p className="text-sm text-muted-foreground bg-muted/40 rounded-lg px-3 py-2">{t('book.must_buy')}</p>
      )}
      {!user && (
        <p className="text-sm text-muted-foreground bg-muted/40 rounded-lg px-3 py-2">{t('book.login_to_review')}</p>
      )}

      <Separator />

      {/* Lista recenzji */}
      {reviews.length === 0 ? (
        <p className="text-sm text-muted-foreground py-2">{t('book.no_reviews')}</p>
      ) : (
        <div className="space-y-4 max-h-72 overflow-y-auto pr-1">
          {reviews.map((r) => (
            <div key={r.review_id} className="border-b border-border/40 pb-3 last:border-0" data-testid="review-item">
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium text-sm">{r.user_name}</span>
                  <Badge variant="outline" className="text-[10px] gap-1 border-green-300 text-green-700">
                    <BadgeCheck className="h-3 w-3" /> {t('book.verified')}
                  </Badge>
                </div>
                <span className="text-xs text-muted-foreground">{formatDate(r.created_at, lang)}</span>
              </div>
              <StarRating value={r.rating} size={14} />
              {r.comment && <p className="text-sm text-foreground/80 mt-1 leading-relaxed">{r.comment}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default BookReviews;
