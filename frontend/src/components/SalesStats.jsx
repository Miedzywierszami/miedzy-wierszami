import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { TrendingUp, ShoppingBag, Receipt, Trophy, Clock } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import { API } from '../App';

const BROWN = '#8a6a5d';
const BROWN_LIGHT = '#c4a896';
const PALETTE = ['#8a6a5d', '#a07d6d', '#b6917e', '#c4a896', '#d8c3b5', '#9c8579', '#7a5c50'];

function KpiCard({ icon: Icon, label, value, suffix }) {
  return (
    <Card className="neumorphic border-border/40">
      <CardContent className="p-5">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
            <Icon className="h-5 w-5 text-primary" />
          </div>
          <div>
            <p className="text-2xl font-semibold text-foreground leading-none">
              {value}
              {suffix && <span className="text-base font-normal text-muted-foreground"> {suffix}</span>}
            </p>
            <p className="text-xs text-muted-foreground mt-1">{label}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function SalesStats() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState('daily'); // daily | weekly | monthly

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API}/stats/sales`, { credentials: 'include' });
        if (res.ok) setStats(await res.json());
      } catch (e) {
        // ignore
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return <div className="flex justify-center py-16"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" /></div>;
  }
  if (!stats) {
    return <p className="text-muted-foreground text-center py-12">Brak danych statystycznych.</p>;
  }

  const hasData = stats.order_count > 0;

  const rangeData =
    range === 'daily'
      ? stats.daily.map((d) => ({ label: d.date.slice(5), revenue: d.revenue }))
      : range === 'weekly'
      ? stats.weekly.map((d) => ({ label: d.week.replace(/^\d+-/, ''), revenue: d.revenue }))
      : stats.monthly.map((d) => ({ label: d.month, revenue: d.revenue }));

  return (
    <div className="space-y-6">
      {/* KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard icon={TrendingUp} label="Łączny przychód" value={stats.total_revenue.toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} suffix="zł" />
        <KpiCard icon={ShoppingBag} label="Liczba zamówień" value={stats.order_count} />
        <KpiCard icon={Receipt} label="Średnia wartość zamówienia" value={stats.avg_order_value.toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} suffix="zł" />
      </div>

      {!hasData ? (
        <Card className="neumorphic border-border/40">
          <CardContent className="p-12 text-center text-muted-foreground">
            <TrendingUp className="h-14 w-14 mx-auto mb-4 opacity-40" />
            <p>Statystyki pojawią się po pierwszych opłaconych zamówieniach.</p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Przychody w czasie */}
          <Card className="neumorphic border-border/40">
            <CardHeader className="flex flex-row items-center justify-between gap-4 flex-wrap">
              <CardTitle className="font-heading flex items-center gap-2 text-lg">
                <TrendingUp className="h-5 w-5 text-primary" /> Przychody
              </CardTitle>
              <div className="flex gap-1 bg-muted/50 rounded-full p-1">
                {[
                  { id: 'daily', label: 'Dziennie' },
                  { id: 'weekly', label: 'Tygodniowo' },
                  { id: 'monthly', label: 'Miesięcznie' },
                ].map((r) => (
                  <button
                    key={r.id}
                    onClick={() => setRange(r.id)}
                    className={`text-xs px-3 py-1.5 rounded-full transition-colors ${
                      range === r.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
                    }`}
                    data-testid={`range-${r.id}`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={rangeData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7ddd4" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#897b72' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#897b72' }} />
                  <Tooltip
                    formatter={(value) => [`${Number(value).toFixed(2)} zł`, 'Przychód']}
                    contentStyle={{ borderRadius: 12, border: '1px solid #e7ddd4', fontSize: 13 }}
                  />
                  <Line type="monotone" dataKey="revenue" stroke={BROWN} strokeWidth={2.5} dot={{ r: 3, fill: BROWN }} activeDot={{ r: 5 }} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Bestsellery */}
            <Card className="neumorphic border-border/40">
              <CardHeader>
                <CardTitle className="font-heading flex items-center gap-2 text-lg">
                  <Trophy className="h-5 w-5 text-primary" /> Najlepiej sprzedające się
                </CardTitle>
              </CardHeader>
              <CardContent>
                {stats.bestsellers.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Brak danych.</p>
                ) : (
                  <div className="space-y-3">
                    {stats.bestsellers.map((b, idx) => {
                      const max = stats.bestsellers[0].quantity || 1;
                      const pct = Math.round((b.quantity / max) * 100);
                      return (
                        <div key={b.book_id} data-testid={`bestseller-${idx}`}>
                          <div className="flex justify-between text-sm mb-1">
                            <span className="font-medium truncate pr-2">
                              {idx + 1}. {b.title}
                            </span>
                            <span className="text-muted-foreground whitespace-nowrap">
                              {b.quantity} szt. · {b.revenue.toFixed(0)} zł
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-muted overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: PALETTE[idx % PALETTE.length] }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Dzień tygodnia */}
            <Card className="neumorphic border-border/40">
              <CardHeader>
                <CardTitle className="font-heading flex items-center gap-2 text-lg">
                  <TrendingUp className="h-5 w-5 text-primary" /> Przychód wg dnia tygodnia
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={stats.weekday} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e7ddd4" />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#897b72' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#897b72' }} />
                    <Tooltip
                      formatter={(value) => [`${Number(value).toFixed(2)} zł`, 'Przychód']}
                      contentStyle={{ borderRadius: 12, border: '1px solid #e7ddd4', fontSize: 13 }}
                    />
                    <Bar dataKey="revenue" radius={[6, 6, 0, 0]}>
                      {stats.weekday.map((entry, index) => (
                        <Cell key={index} fill={PALETTE[index % PALETTE.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Godziny ruchu */}
          <Card className="neumorphic border-border/40">
            <CardHeader>
              <CardTitle className="font-heading flex items-center gap-2 text-lg">
                <Clock className="h-5 w-5 text-primary" /> Najlepsze godziny ruchu
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={stats.hourly} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7ddd4" />
                  <XAxis dataKey="hour" tick={{ fontSize: 10, fill: '#897b72' }} interval={1} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#897b72' }} />
                  <Tooltip
                    formatter={(value) => [`${value}`, 'Zamówienia']}
                    labelFormatter={(label) => `Godz. ${label}:00`}
                    contentStyle={{ borderRadius: 12, border: '1px solid #e7ddd4', fontSize: 13 }}
                  />
                  <Bar dataKey="orders" fill={BROWN_LIGHT} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

export default SalesStats;
