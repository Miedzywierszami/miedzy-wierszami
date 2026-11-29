import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { toast } from 'sonner';
import { useAuth, API } from '../App';

const GOOGLE_CLIENT_ID = process.env.REACT_APP_GOOGLE_CLIENT_ID;

function AuthPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [loading, setLoading] = useState(false);

  const [loginData, setLoginData] = useState({ email: '', password: '' });
  // reset hasla: null = wylaczony, 'email' = podaj e-mail, 'code' = wpisz kod + nowe haslo
  const [resetStep, setResetStep] = useState(null);
  const [resetData, setResetData] = useState({ email: '', code: '', password: '', repeat: '' });
  const [registerData, setRegisterData] = useState({ name: '', email: '', password: '' });
  const { setUser } = useAuth();
  const googleButtonRef = useRef(null);

  const from = location.state?.from?.pathname || '/';

  // Logowanie Google - token weryfikowany na naszym backendzie
  const handleGoogleCredential = useCallback(async (credentialResponse) => {
    try {
      const response = await fetch(`${API}/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ credential: credentialResponse.credential }),
      });
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.detail || 'Logowanie Google nie powiodło się');
      }
      const userData = await response.json();
      setUser(userData);
      toast.success('Zalogowano pomyślnie!');
      navigate(from, { replace: true });
    } catch (error) {
      toast.error(error.message || 'Logowanie Google nie powiodło się');
    }
  }, [setUser, navigate, from]);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return; // brak konfiguracji - pokazujemy tylko e-mail/haslo

    const renderButton = () => {
      if (window.google?.accounts?.id && googleButtonRef.current) {
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: handleGoogleCredential,
        });
        window.google.accounts.id.renderButton(googleButtonRef.current, {
          theme: 'outline',
          size: 'large',
          width: 320,
          text: 'signin_with',
          locale: 'pl',
        });
        return true;
      }
      return false;
    };

    if (renderButton()) return;

    // dogrywamy oficjalny skrypt Google tylko raz
    let script = document.getElementById('google-gsi-script');
    if (!script) {
      script = document.createElement('script');
      script.id = 'google-gsi-script';
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    script.addEventListener('load', renderButton);
    return () => script.removeEventListener('load', renderButton);
  }, [handleGoogleCredential]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(loginData.email.trim(), loginData.password);
      toast.success('Zalogowano pomyślnie!');
      navigate(from, { replace: true });
    } catch (error) {
      toast.error(error.message || 'Nieprawidłowe dane logowania');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSend = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await fetch(`${API}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resetData.email.trim() }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || 'Nie udało się wysłać kodu');
      toast.success('Jeśli konto istnieje, kod został wysłany na e-mail');
      setResetStep('code');
    } catch (error) {
      toast.error(error.message);
    } finally { setLoading(false); }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (resetData.password.length < 8) { toast.error('Hasło musi mieć min. 8 znaków'); return; }
    if (resetData.password !== resetData.repeat) { toast.error('Hasła się różnią'); return; }
    setLoading(true);
    try {
      const response = await fetch(`${API}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: resetData.email.trim(),
          code: resetData.code.trim(),
          new_password: resetData.password,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || 'Nie udało się zresetować hasła');
      toast.success('Hasło zresetowane! Zaloguj się nowym hasłem.');
      setLoginData({ email: resetData.email.trim(), password: '' });
      setResetStep(null);
      setResetData({ email: '', code: '', password: '', repeat: '' });
    } catch (error) {
      toast.error(error.message);
    } finally { setLoading(false); }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (registerData.password.length < 8) {
      toast.error('Hasło musi mieć co najmniej 8 znaków');
      return;
    }
    if (registerData.name.trim().length < 2) {
      toast.error('Podaj swoje imię');
      return;
    }
    setLoading(true);
    try {
      await register(registerData.name.trim(), registerData.email.trim(), registerData.password);
      toast.success('Konto utworzone! Zaloguj się.');
      setLoginData({ email: registerData.email.trim(), password: '' });
    } catch (error) {
      toast.error(error.message || 'Rejestracja nie powiodła się');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center py-16 px-6 bg-gradient-to-br from-background via-muted/30 to-background">
      <Card className="w-full max-w-md neumorphic border-border/40">
        <CardHeader className="text-center">
          <CardTitle className="text-3xl font-heading font-light">
            Między Wierszami
          </CardTitle>
          <CardDescription className="font-body">
            Zaloguj się lub utwórz konto
          </CardDescription>
        </CardHeader>
        <CardContent>
          {resetStep === 'email' && (
            <form onSubmit={handleForgotSend} className="space-y-4" data-testid="forgot-email-form">
              <p className="text-sm text-muted-foreground">
                Podaj adres e-mail konta — wyślemy na niego 6-cyfrowy kod do zresetowania hasła.
              </p>
              <div>
                <Label htmlFor="reset-email">Email</Label>
                <Input id="reset-email" type="email" required autoComplete="email"
                  value={resetData.email}
                  onChange={(e) => setResetData({ ...resetData, email: e.target.value })} />
              </div>
              <Button type="submit" className="w-full rounded-full" disabled={loading}>
                {loading ? 'Wysyłanie...' : 'Wyślij kod'}
              </Button>
              <button type="button" className="w-full text-sm text-muted-foreground hover:text-primary"
                onClick={() => setResetStep(null)}>
                ← Wróć do logowania
              </button>
            </form>
          )}
          {resetStep === 'code' && (
            <form onSubmit={handleResetPassword} className="space-y-4" data-testid="forgot-code-form">
              <p className="text-sm text-muted-foreground">
                Wpisz 6-cyfrowy kod z e-maila ({resetData.email}) i ustaw nowe hasło. Kod jest ważny 15 minut.
              </p>
              <div>
                <Label htmlFor="reset-code">Kod z e-maila</Label>
                <Input id="reset-code" required minLength={6} maxLength={6} inputMode="numeric"
                  value={resetData.code}
                  onChange={(e) => setResetData({ ...resetData, code: e.target.value.replace(/\D/g, '') })} />
              </div>
              <div>
                <Label htmlFor="reset-pass">Nowe hasło (min. 8 znaków)</Label>
                <Input id="reset-pass" type="password" required minLength={8} autoComplete="new-password"
                  value={resetData.password}
                  onChange={(e) => setResetData({ ...resetData, password: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="reset-repeat">Powtórz nowe hasło</Label>
                <Input id="reset-repeat" type="password" required minLength={8} autoComplete="new-password"
                  value={resetData.repeat}
                  onChange={(e) => setResetData({ ...resetData, repeat: e.target.value })} />
              </div>
              <Button type="submit" className="w-full rounded-full" disabled={loading}>
                {loading ? 'Resetowanie...' : 'Ustaw nowe hasło'}
              </Button>
              <button type="button" className="w-full text-sm text-muted-foreground hover:text-primary"
                onClick={() => setResetStep('email')}>
                ← Wyślij kod ponownie
              </button>
            </form>
          )}
          {!resetStep && (
          <Tabs defaultValue="login" className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-6">
              <TabsTrigger value="login" data-testid="login-tab">Logowanie</TabsTrigger>
              <TabsTrigger value="register" data-testid="register-tab">Rejestracja</TabsTrigger>
            </TabsList>

            <TabsContent value="login">
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <Label htmlFor="login-email">Email</Label>
                  <Input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={loginData.email}
                    onChange={(e) => setLoginData({ ...loginData, email: e.target.value })}
                    data-testid="login-email-input"
                  />
                </div>
                <div>
                  <Label htmlFor="login-password">Hasło</Label>
                  <Input
                    id="login-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={loginData.password}
                    onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                    data-testid="login-password-input"
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full rounded-full"
                  disabled={loading}
                  data-testid="login-submit-button"
                >
                  {loading ? 'Logowanie...' : 'Zaloguj się'}
                </Button>
                <button
                  type="button"
                  className="w-full text-sm text-muted-foreground hover:text-primary underline underline-offset-2"
                  onClick={() => { setResetStep('email'); setResetData({ ...resetData, email: loginData.email }); }}
                  data-testid="forgot-password-link"
                >
                  Nie pamiętam hasła
                </button>
              </form>
            </TabsContent>

            <TabsContent value="register">
              <form onSubmit={handleRegister} className="space-y-4">
                <div>
                  <Label htmlFor="register-name">Imię</Label>
                  <Input
                    id="register-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={registerData.name}
                    onChange={(e) => setRegisterData({ ...registerData, name: e.target.value })}
                    data-testid="register-name-input"
                  />
                </div>
                <div>
                  <Label htmlFor="register-email">Email</Label>
                  <Input
                    id="register-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={registerData.email}
                    onChange={(e) => setRegisterData({ ...registerData, email: e.target.value })}
                    data-testid="register-email-input"
                  />
                </div>
                <div>
                  <Label htmlFor="register-password">Hasło (min. 8 znaków)</Label>
                  <Input
                    id="register-password"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={registerData.password}
                    onChange={(e) => setRegisterData({ ...registerData, password: e.target.value })}
                    data-testid="register-password-input"
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full rounded-full"
                  disabled={loading}
                  data-testid="register-submit-button"
                >
                  {loading ? 'Tworzenie konta...' : 'Utwórz konto'}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
          )}

          {!resetStep && GOOGLE_CLIENT_ID && (
            <>
              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-border" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-card px-2 text-muted-foreground">Lub</span>
                </div>
              </div>
              <div className="flex justify-center" ref={googleButtonRef} data-testid="google-login-button" />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default AuthPage;
