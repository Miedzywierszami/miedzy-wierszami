import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { toast } from 'sonner';
import { useAuth, API } from '../App';
import { User, Shield, MonitorSmartphone, LogOut } from 'lucide-react';

function AccountPage() {
  const { user } = useAuth();

  // --- Moje dane ---
  const [profile, setProfile] = useState({ name: '', surname: '', phone: '' });
  const [savingProfile, setSavingProfile] = useState(false);

  // --- Zmiana hasla ---
  const [pw, setPw] = useState({ current: '', next: '', repeat: '' });
  const [savingPw, setSavingPw] = useState(false);

  // --- Sesje / urzadzenia ---
  const [sessions, setSessions] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(true);

  const loadProfile = useCallback(async () => {
    try {
      const response = await fetch(`${API}/me/profile`, { credentials: 'include' });
      if (response.ok) {
        const data = await response.json();
        setProfile({ name: data.name || '', surname: data.surname || '', phone: data.phone || '' });
      }
    } catch (e) { /* pokaze puste pola */ }
  }, []);

  const loadSessions = useCallback(async () => {
    setLoadingSessions(true);
    try {
      const response = await fetch(`${API}/me/sessions`, { credentials: 'include' });
      if (response.ok) setSessions(await response.json());
    } catch (e) { /* lista zostanie pusta */ }
    finally { setLoadingSessions(false); }
  }, []);

  useEffect(() => { loadProfile(); loadSessions(); }, [loadProfile, loadSessions]);

  const saveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const response = await fetch(`${API}/me/profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(profile),
      });
      if (!response.ok) throw new Error();
      toast.success('Dane zapisane');
    } catch (e2) {
      toast.error('Nie udało się zapisać danych');
    } finally { setSavingProfile(false); }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (pw.next.length < 8) { toast.error('Nowe hasło musi mieć min. 8 znaków'); return; }
    if (pw.next !== pw.repeat) { toast.error('Hasła się różnią'); return; }
    setSavingPw(true);
    try {
      const response = await fetch(`${API}/me/password`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ current_password: pw.current, new_password: pw.next }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || 'Nie udało się zmienić hasła');
      toast.success(data.message || 'Hasło zmienione');
      setPw({ current: '', next: '', repeat: '' });
      loadSessions();
    } catch (e2) {
      toast.error(e2.message);
    } finally { setSavingPw(false); }
  };

  const logoutDevice = async (sessionId) => {
    try {
      const response = await fetch(`${API}/me/sessions/${sessionId}`, {
        method: 'DELETE', credentials: 'include',
      });
      if (!response.ok) throw new Error();
      toast.success('Urządzenie wylogowane');
      loadSessions();
    } catch (e) { toast.error('Nie udało się wylogować urządzenia'); }
  };

  const logoutAll = async () => {
    if (!window.confirm('Wylogować ze wszystkich innych urządzeń? (to, na którym jesteś, zostanie zalogowane)')) return;
    try {
      const response = await fetch(`${API}/me/sessions/logout-all`, {
        method: 'POST', credentials: 'include',
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error();
      toast.success(data.message || 'Wylogowano z pozostałych urządzeń');
      loadSessions();
    } catch (e) { toast.error('Nie udało się wylogować'); }
  };

  const formatDate = (iso) => {
    try { return new Date(iso).toLocaleString('pl-PL'); } catch (e) { return ''; }
  };

  return (
    <div className="min-h-screen py-16 px-6 bg-gradient-to-br from-background via-muted/30 to-background">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-4xl font-heading font-light mb-2">Moje konto</h1>
        <p className="text-muted-foreground font-body mb-8">{user?.email}</p>

        <Tabs defaultValue="dane">
          <TabsList className="grid w-full grid-cols-2 mb-6">
            <TabsTrigger value="dane" data-testid="account-tab-dane">
              <User className="mr-2 h-4 w-4" /> Moje dane
            </TabsTrigger>
            <TabsTrigger value="bezpieczenstwo" data-testid="account-tab-security">
              <Shield className="mr-2 h-4 w-4" /> Bezpieczeństwo
            </TabsTrigger>
          </TabsList>

          <TabsContent value="dane">
            <Card className="neumorphic border-border/40">
              <CardHeader>
                <CardTitle className="font-heading">Dane konta</CardTitle>
                <CardDescription>Adres e-mail jest przypisany do konta i nie można go zmienić</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={saveProfile} className="space-y-4">
                  <div>
                    <Label>Adres e-mail</Label>
                    <Input value={user?.email || ''} disabled className="opacity-70" />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="acc-name">Imię</Label>
                      <Input id="acc-name" value={profile.name}
                        onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                        data-testid="account-name-input" />
                    </div>
                    <div>
                      <Label htmlFor="acc-surname">Nazwisko</Label>
                      <Input id="acc-surname" value={profile.surname}
                        onChange={(e) => setProfile({ ...profile, surname: e.target.value })}
                        data-testid="account-surname-input" />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="acc-phone">Numer telefonu</Label>
                    <Input id="acc-phone" value={profile.phone}
                      onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                      data-testid="account-phone-input" />
                  </div>
                  <Button type="submit" className="rounded-full" disabled={savingProfile} data-testid="account-save-button">
                    {savingProfile ? 'Zapisywanie...' : 'Zapisz zmiany'}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="bezpieczenstwo" className="space-y-6">
            <Card className="neumorphic border-border/40">
              <CardHeader>
                <CardTitle className="font-heading">Zmiana hasła</CardTitle>
                <CardDescription>
                  Po zmianie hasła pozostałe urządzenia zostaną automatycznie wylogowane.
                  Jeśli konto założyłeś przez Google i nie masz jeszcze hasła — zostaw pole „obecne hasło" puste.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={changePassword} className="space-y-4">
                  <div>
                    <Label htmlFor="pw-current">Obecne hasło</Label>
                    <Input id="pw-current" type="password" autoComplete="current-password"
                      value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })}
                      data-testid="password-current-input" />
                  </div>
                  <div>
                    <Label htmlFor="pw-next">Nowe hasło (min. 8 znaków)</Label>
                    <Input id="pw-next" type="password" required minLength={8} autoComplete="new-password"
                      value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })}
                      data-testid="password-new-input" />
                  </div>
                  <div>
                    <Label htmlFor="pw-repeat">Powtórz nowe hasło</Label>
                    <Input id="pw-repeat" type="password" required minLength={8} autoComplete="new-password"
                      value={pw.repeat} onChange={(e) => setPw({ ...pw, repeat: e.target.value })}
                      data-testid="password-repeat-input" />
                  </div>
                  <Button type="submit" className="rounded-full" disabled={savingPw} data-testid="password-save-button">
                    {savingPw ? 'Zmienianie...' : 'Zmień hasło'}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card className="neumorphic border-border/40">
              <CardHeader>
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <CardTitle className="font-heading flex items-center">
                      <MonitorSmartphone className="mr-2 h-5 w-5" /> Zalogowane urządzenia
                    </CardTitle>
                    <CardDescription>Tu widzisz wszystkie aktywne logowania na Twoje konto</CardDescription>
                  </div>
                  <Button variant="outline" size="sm" className="rounded-full" onClick={logoutAll}
                    data-testid="logout-all-button">
                    <LogOut className="mr-2 h-4 w-4" /> Wyloguj ze wszystkich
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {loadingSessions ? (
                  <div className="flex justify-center py-6">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                  </div>
                ) : sessions.length === 0 ? (
                  <p className="text-muted-foreground text-sm text-center py-4">Brak aktywnych sesji</p>
                ) : (
                  sessions.map((sess) => (
                    <div key={sess.session_id}
                      className="flex items-center gap-3 rounded-xl border border-border bg-card p-3"
                      data-testid={`session-${sess.session_id}`}>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm">
                          {sess.device}
                          {sess.current && (
                            <span className="ml-2 text-xs bg-primary/15 text-primary rounded-full px-2 py-0.5">
                              To urządzenie
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Zalogowano: {formatDate(sess.created_at)}{sess.ip ? ` · IP: ${sess.ip}` : ''}
                        </p>
                      </div>
                      {!sess.current && (
                        <Button size="sm" variant="ghost" onClick={() => logoutDevice(sess.session_id)}
                          data-testid={`logout-session-${sess.session_id}`}>
                          <LogOut className="h-4 w-4 mr-1" /> Wyloguj
                        </Button>
                      )}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

export default AccountPage;
