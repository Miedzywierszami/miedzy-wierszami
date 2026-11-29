# Zabezpieczenia strony Między Wierszami

Opis powstał na podstawie **kodu** (`backend/server.py`, frontend) oraz **logów i wyników komend
z serwera**. To nie jest test penetracyjny. Oznaczenia:

- **[kod]** – widać w kodzie, **[test]** – sprawdzone skryptem testowym na zmienionych funkcjach,
- **[serwer]** – widać w logach / komendach z Twojego serwera,
- **[sprawdź]** – zależy od ustawień serwera, których nie widziałem.

Cały backend po ostatnich zmianach **nie był uruchomiony w całości** (brak MongoDB i sieci
w moim środowisku) – testowałem osobno funkcje: tokeny, adres IP, logikę CSRF i wgrywanie
zdjęć. Dlatego po wdrożeniu wykonaj „Test po wdrożeniu” z końca tego pliku.

---

## Zestawienie: lista zaleceń → stan

| # | Zalecenie | Stan |
|---|---|---|
| 1 | CSRF + `SameSite` | **Zrobione**: `SameSite=Lax` domyślnie + sprawdzanie `Origin`/`Referer` dla POST/PUT/PATCH/DELETE |
| 2 | Cookie `Secure` | Kod jest, włącza go `COOKIE_SECURE=true` **[sprawdź]**; przy starcie serwer ostrzega w logu, gdy jest wyłączone |
| 3 | Unieważnianie sesji po zmianie/resecie hasła | **Było**: reset wylogowuje wszędzie, zmiana hasła – wszystkie inne urządzenia |
| 4 | Losowy token sesji + hasz w bazie | **Zrobione**: token z `secrets` (384 bity), w bazie tylko SHA-256 |
| 5 | Walidacja wszystkich danych | **Było** (Pydantic: typy, długości, listy dozwolonych wartości); domknięta luka w profilu |
| 6 | MongoDB | Baza słucha tylko na `127.0.0.1` **[serwer]**; uwierzytelnianie Mongo **[sprawdź]**; kopie zapasowe – do zrobienia |
| 7 | Upload zdjęć | **Wzmocnione**: tylko prawdziwe JPEG/PNG/WebP/GIF, weryfikacja, obrót EXIF, czyszczenie metadanych, limit rozmiaru bez ładowania całego pliku do pamięci |
| – | Limity prób nie tylko po IP | **Zrobione**: limity są też na e-mail i osobno na każdy endpoint; naprawiono podszywanie się pod IP |
| A1 | Argon2id zamiast bcrypt | **Zrobione** (z automatyczną zamianą starych haszy przy logowaniu; wymaga `pip install argon2-cffi`) |
| A2 | Pepper | **Nie robię** – patrz niżej |
| A3 | Rotacja sesji | **Zrobione**: każde logowanie wymienia token |
| A4 | Wykrywanie anomalii logowania | **Częściowo**: dziennik audytu z IP i urządzeniem; bez powiadomień e-mail |
| A5 | Ponowne podanie hasła przy wrażliwych operacjach | Zmiana hasła już wymaga starego hasła; reszta **nie zrobiona** |
| A6 | 2FA dla pracodawców | **Nie zrobione** – patrz niżej |
| A7 | Sprawdzanie `Origin` | **Zrobione** (razem z CSRF) |
| A8 | CSP | **Przygotowane**: gotowa reguła do włączenia najpierw w trybie „tylko raportuj” (sekcja D) |
| A9 | HSTS | **Gotowy fragment Caddy** poniżej |
| A10 | NoSQL injection | **Było**: dane od użytkownika trafiają do zapytań tylko jako zwykłe teksty |
| A11 | Mass assignment | **Było**: każdy formularz ma jawną listę pól; rolę zmienia tylko osobny endpoint dla pracodawcy |
| A12 | IDOR | **Było**: lista życzeń i sesje zawsze z konta z sesji; sesję można usunąć tylko własną |
| A13 | Audyt | **Zrobione**: kolekcja `audit_log` (180 dni) |
| A14 | Bezpieczne logi | **Zrobione**: nie logujemy haseł/tokenów/kodów; wartości czyszczone z nowych linii |
| A15 | Sekrety poza kodem | **Było**: `.env`, poza repozytorium; zalecenie `chmod 600` |

---

## 1. Konta i hasła

- Nowe hasła są haszowane **Argon2id** (pamięć 19 MiB, 2 przebiegi – parametry zalecane przez
  OWASP). Stare hasła **bcrypt nadal działają**, a przy najbliższym logowaniu użytkownika są
  automatycznie zamieniane na Argon2id. [kod]
  Jeśli biblioteka `argon2-cffi` nie jest zainstalowana albo nie działa, serwer zostaje przy
  bcrypt i zapisuje ostrzeżenie w logu – strona się nie psuje. [kod]
- **Minimum 8 znaków, maksimum 128** – sprawdzane po stronie serwera. [kod]
- **E-maile normalizowane** i z unikalnym indeksem w bazie. [kod]
- **Logowanie nie zdradza, czy konto istnieje**: ten sam komunikat, a dla nieistniejącego konta
  serwer liczy sztuczny hasz, żeby odpowiedź trwała tyle samo (nie da się wyczytać z czasu). [kod]
- Zmiana hasła wymaga podania obecnego i wylogowuje pozostałe urządzenia. [kod]

## 2. Sesje i ciasteczko

- Token sesji: `secrets.token_urlsafe(48)` = **384 bity** z kryptograficznego generatora. [kod]
- **W bazie jest tylko SHA-256 tokenu**, nie sam token: wyciek bazy nie daje działających sesji.
  Stare sesje (sprzed zmiany) działają do naturalnego wygaśnięcia (max 7 dni) – nikt nie zostaje
  wylogowany przy wdrożeniu. Stary token jest akceptowany tylko z prefiksem `session_`, więc
  wyciekły hasz nie zadziała jako cookie. [kod][test]
- **Rotacja:** każde logowanie tworzy nowy token, a sesja poprzednia z tej przeglądarki jest
  kasowana (ochrona przed session fixation). [kod]
- Cookie: `HttpOnly` (skrypt go nie odczyta), `Path=/`, `Max-Age=7 dni`, **`SameSite=Lax`
  domyślnie**, `Secure` po ustawieniu `COOKIE_SECURE=true`. [kod] **[sprawdź]** `COOKIE_SECURE`.
- Sesja znika z bazy sama po 7 dniach (indeks TTL). Użytkownik widzi listę urządzeń w
  „Moje konto” i może wylogować dowolne lub wszystkie inne. [kod]

Przykład ciasteczka po zmianach (produkcja):
```
Set-Cookie: session_token=tk_…; HttpOnly; Secure; SameSite=Lax; Max-Age=604800; Path=/
```

## 3. CSRF (podszywanie się pod użytkownika z cudzej strony)

Dwie warstwy: [kod][test]
1. `SameSite=Lax` – przeglądarka nie dołącza ciasteczka do zapytań POST z innych witryn.
2. **Sprawdzanie `Origin` (a gdy go brak – `Referer`)** dla POST/PUT/PATCH/DELETE: zapytanie
   z obcej witryny dostaje 403, nawet gdyby miało ciasteczko. Dozwolone są adresy z
   `CORS_ORIGINS` oraz zapytania „same-origin”. Zapytania bez żadnego z tych nagłówków
   (skrypty, `curl`) przechodzą – to nie jest atak z przeglądarki.

Osobny token CSRF nie jest potrzebny przy tym układzie (strona i API pod jedną domeną).

## 4. Uprawnienia i autoryzacja obiektów (IDOR)

- Jedna rola z uprawnieniami: **pracodawca (`admin`)**; rola „pracownik” usunięta. [kod]
- Każda zmiana danych (książki, aktualności, menu, użytkownicy, wgrywanie zdjęć) wymaga roli
  pracodawcy sprawdzanej **na serwerze**. [kod]
- **Lista życzeń i sesje zawsze dotyczą konta z sesji** – żaden endpoint nie przyjmuje „czyjegoś”
  ID użytkownika; usunięcie sesji szuka po parze (użytkownik, sesja). [kod]
- Rolę zmienia wyłącznie osobny endpoint dostępny dla pracodawcy, z listą dozwolonych wartości.
  Profil (`/me/profile`) przyjmuje tylko imię, nazwisko i telefon – **nie da się przez niego
  nadać sobie roli** (ochrona przed mass assignment). [kod]
- Pracodawca nie może odebrać sobie uprawnień ani usunąć własnego konta. [kod]

## 5. Limity prób i nadużyć

| Akcja | Limit |
|---|---|
| Logowanie | 20 / 15 min z jednego IP **oraz** 10 / 15 min na jeden e-mail |
| Rejestracja | 10 / godz. z IP |
| Prośba o kod resetu | 5 / godz. z IP i 3 / godz. na e-mail |
| Wpisywanie kodu resetu | 10 / godz. z IP + maks. 5 błędnych prób na kod |
| Logowanie przez Google | 20 / 15 min z IP |

- **Naprawiono podszywanie się pod IP:** serwer ufa nagłówkowi `X-Forwarded-For` tylko wtedy,
  gdy połączenie przyszło z sieci prywatnej (Caddy/Docker). Zapytanie wysłane prosto z internetu
  na port 8000 dostaje swój prawdziwy adres. [kod][test]
- Kompromis: limit na e-mail pozwala złośliwej osobie na kilkanaście minut „zablokować”
  logowanie konkretnego adresu. Dla małej strony to lepszy wybór niż brak limitu. Wspólny adres IP
  (szkoła, firma) nie blokuje ludzi tak szybko, bo limit na IP jest dwukrotnie wyższy.
- Rosnących opóźnień nie dodawałem: przy 10 próbach na 15 minut atakujący może zgadywać
  najwyżej ok. jedno hasło na 1,5 minuty.

## 6. Reset hasła

- Kod 6-cyfrowy (`secrets`), zapisany **jako hasz**, ważny 15 minut, 5 prób, jednorazowy. [kod]
- Odpowiedź taka sama, czy konto istnieje, czy nie. [kod]
- Po resecie **wszystkie sesje konta są unieważnione**. [kod]

## 7. Logowanie Google

Token weryfikowany po stronie serwera biblioteką Google (podpis, ważność, zgodność z Twoim
`GOOGLE_CLIENT_ID`), sprawdzany wystawca, wymagany zweryfikowany e-mail. [kod]

## 8. Wgrywanie zdjęć

Przebieg: [kod][test]
1. tylko pracodawca, limit **10 MB** – serwer czyta najwyżej 10 MB + 1 bajt (nie ładuje
   do pamięci dowolnie dużego pliku),
2. sprawdzenie **prawdziwego formatu**: dozwolone tylko JPEG, PNG, WebP, GIF (nie ufamy
   ani nazwie pliku, ani `Content-Type`); TIFF, BMP, PDF, tekst i pliki „udające” obraz są odrzucane,
3. pełna weryfikacja i zdekodowanie obrazu, limit ok. 40 megapikseli (ochrona przed „bombami”),
4. **obrót zgodnie z EXIF** (zdjęcia z telefonów) i **usunięcie wszystkich metadanych**
   (GPS, model aparatu, profil koloru) – wynik jest czystą kopią pikseli,
5. zmniejszenie do 1200 px, zapis jako **WebP** pod **losową nazwą**.

Sprawdziłem to skryptem: plik z kodem PHP jako „.jpg” – odrzucony; JPEG z doklejonym skryptem –
zapisany jako czysty WebP bez skryptu; zdjęcie z EXIF-em obrotu – wyszło poprawnie obrócone, bez
metadanych. Adresy zdjęć w aktualnościach akceptują wyłącznie wgrane pliki (`/api/uploads/...`).

## 9. Dane wejściowe, baza, API

- Każde pole ma typ i limit długości (Pydantic); gatunek książki sprowadzany do listy
  dozwolonych; import masowy: 500 pozycji i 2 MB. [kod]
- **NoSQL injection:** w zapytaniach MongoDB dane użytkownika są zawsze zwykłymi tekstami,
  nigdy operatorami czy obiektami; typy wymusza Pydantic. [kod]
- Usunięto nieużywane pole `default_shipping` (można było zapisać dowolnie duży obiekt). [kod]
- Dokumentacja API (`/docs`, `/redoc`, `openapi.json`) wyłączona. [kod]
- **CORS:** biała lista z `CORS_ORIGINS`, ograniczone metody i nagłówki. [kod][serwer]
- **Nagłówki odpowiedzi API:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
  `Referrer-Policy`, oraz `Cache-Control: no-store` dla danych API. [kod]

## 10. Dziennik audytu i logi

- Kolekcja `audit_log` (zdarzenia trzymane 180 dni, potem kasowane automatycznie):
  `register`, `login_success`, `login_failed`, `password_changed`, `password_reset_requested`,
  `password_reset_done`, `session_revoked`, `sessions_revoked_all`, `role_changed`, `user_deleted`.
  Każde zawiera czas, e-mail/ID, adres IP i urządzenie. [kod]
- **Nigdy** nie zapisujemy haseł, tokenów sesji, kodów resetu ani ciasteczek. Wartości trafiające do
  logów są czyszczone ze znaków nowej linii (ochrona przed fałszowaniem logów). [kod]
- Podgląd ostatnich zdarzeń na serwerze (podstaw nazwę bazy z `DB_NAME` w `.env`):
  ```
  docker exec -it mongodb mongosh
  use TWOJA_NAZWA_BAZY
  db.audit_log.find({},{_id:0,created_at_dt:0}).sort({created_at:-1}).limit(20)
  db.audit_log.find({event:"login_failed"}).sort({created_at:-1}).limit(20)
  ```
  Wiele `login_failed` z jednego IP w krótkim czasie = ktoś zgaduje hasła.

## 11. Strona (frontend)

W kodzie strony nie ma `dangerouslySetInnerHTML`, `innerHTML` ani `eval`. Teksty aktualności,
opisy książek i imiona są wyświetlane jako zwykły tekst (ochrona przed XSS). [kod]

## 12. Serwer i sieć

- HTTPS zapewnia Caddy. [serwer] MongoDB nasłuchuje tylko na `127.0.0.1`. [serwer]
- SSH kluczem. [serwer] `.env` jest w `.gitignore`. [kod]
- Usunięte zostały Stripe, zamówienia, czat, grafik, ogłoszenia i zarządzanie rolami po e-mailu
  – mniej kodu, mniej miejsc do zaatakowania. [kod]

---

## Czego nie zrobiłem i dlaczego

- **Pepper (dodatkowy sekret do haseł):** przy Argon2id i bazie dostępnej tylko lokalnie daje
  niewielki zysk, a ma poważną wadę: **jeśli klucz zginie, nikt nie zaloguje się hasłem**. Nie
  warto dla tej strony.
- **2FA/TOTP dla pracodawców:** to największa realna poprawa dla kont z uprawnieniami, ale wymaga
  nowego ekranu (kod QR, kody zapasowe, odzyskiwanie). To osobna, większa zmiana – mogę ją
  zrobić w następnym kroku, jeśli chcesz.
- **Ponowne podanie hasła przy zmianie roli:** wymagałoby okna z hasłem w panelu; na razie każda
  zmiana roli trafia do dziennika audytu.
- **Powiadomienie e-mail „logowanie z nowego urządzenia”:** dane (IP, urządzenie) są zapisywane,
  ale wysyłka wymagałaby odróżniania „nowych” urządzeń, co przy zmiennych adresach IP daje dużo
  fałszywych alarmów.

---

## Do zrobienia na serwerze

### A. Zainstaluj Argon2 (bez tego zostaje bcrypt)
```
cd /root/strona/backend
venv/bin/pip install argon2-cffi==23.1.0
pm2 restart backend
pm2 logs backend --lines 20 --nostream | grep -i argon
```
Brak wiersza z „Argon2id niedostępny” = działa.

### B. Zamknij porty 8000 i 3000 dla internetu — **ważne** [serwer]
W logach widać obce adresy trafiające prosto na port 8000. Dzięki poprawce z punktu 5 nie ominą
już limitów prób, ale porty nadal nie powinny być publiczne. Najpierw sprawdź port SSH
(`ss -tlnp | grep sshd`), potem:
```
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow from 172.18.0.0/16 to any port 8000 proto tcp
ufw allow from 172.18.0.0/16 to any port 3000 proto tcp
ufw enable
```
Sprawdź z zewnątrz (telefon na danych komórkowych), że `http://ADRES_IP:8000` się nie otwiera,
a strona działa.

### C. Sprawdź ustawienia ciasteczka
```
grep -E "COOKIE_" /root/strona/backend/.env
chmod 600 /root/strona/backend/.env
```
Powinno być `COOKIE_SECURE=true`; `COOKIE_SAMESITE` może w ogóle nie występować (domyślnie `lax`).
Jeśli jest `COOKIE_SAMESITE=none` – zmień na `lax` albo usuń linię.

### D. Nagłówki w Caddy (HSTS + limit rozmiaru zapytań + CSP w trybie próbnym)
W bloku strony w `Caddyfile` (`/etc/caddy/Caddyfile`) dopisz:
```
request_body {
    max_size 12MB
}
header {
    Strict-Transport-Security "max-age=31536000"
    X-Content-Type-Options "nosniff"
    X-Frame-Options "DENY"
    Referrer-Policy "strict-origin-when-cross-origin"
    Content-Security-Policy-Report-Only "default-src 'self'; script-src 'self' https://accounts.google.com/gsi/client; style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https://accounts.google.com/gsi/; frame-src https://accounts.google.com/gsi/; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'"
}
```
Potem przeładuj: `systemctl reload caddy`.
CSP jest w trybie **„Report-Only”**: niczego nie blokuje, tylko zgłasza w konsoli przeglądarki
(F12 → Console), co by zablokował. Przeklikaj całą stronę (mapa, logowanie Google, księgarnia,
aktualności). Jeśli nie ma zgłoszeń – zamień `Content-Security-Policy-Report-Only` na
`Content-Security-Policy`. Build Reacta może wstawiać skrypt inline; jeśli konsola go zgłosi,
dopisz `INLINE_RUNTIME_CHUNK=false` do `frontend/.env` i przebuduj frontend.

### E. Kopie zapasowe
Dwie zaplanowane kopie (cron, `crontab -e`):

1. **Codzienna, o 3:00** – baza i wgrane zdjęcia, zostają tylko 2 najnowsze (dzisiejsza i
   wczorajsza), starsze kasowane automatycznie:
   ```
   0 3 * * * mkdir -p /root/backup/codzienne && docker exec mongodb mongodump --archive --gzip > /root/backup/codzienne/mongo-$(date +\%F).gz && tar czf /root/backup/codzienne/uploads-$(date +\%F).tgz -C /root/strona/backend uploads && find /root/backup/codzienne -mtime +1 -delete
   ```
2. **Półroczna, 1 stycznia i 1 lipca o 4:00** – pełna kopia (baza + cały kod + zdjęcia), nigdy
   automatycznie nie kasowana – archiwum „na wszelki wypadek”:
   ```
   0 4 1 1,7 * mkdir -p /root/backup/polroczne && docker exec mongodb mongodump --archive --gzip > /root/backup/polroczne/mongo-$(date +\%F).gz && tar czf /root/backup/polroczne/pelna-$(date +\%F).tgz --exclude=node_modules --exclude=venv --exclude=build -C /root/strona .
   ```

Najpierw `mkdir -p /root/backup/codzienne /root/backup/polroczne`. Kopie półroczne (i co jakiś
czas też codzienne) warto przegrać poza serwer, np. na dysk na swoim komputerze.

### F. Sekrety i konto
Zmień hasło aplikacji SMTP, jeśli zip z `.env` mógł trafić w niepowołane ręce, odwołaj
nieużywane klucze Stripe. Uruchamianie aplikacji jako zwykły użytkownik (nie `root`) i wyłączenie
logowania SSH hasłem (`PasswordAuthentication no`) to kolejne zalecane kroki.

### G. Stan MongoDB
Sprawdź, czy baza wymaga logowania (zależy od `MONGO_URL`):
```
docker exec mongodb mongosh --quiet --eval "db.adminCommand({listDatabases:1}).ok"
```
Jeśli wypisze `1` bez pytania o hasło, baza nie ma uwierzytelniania. Przy porcie tylko na
`127.0.0.1` ryzyko jest niskie, ale warto to wiedzieć.

---

## Test po wdrożeniu (5 minut)

1. **Logowanie** kontem pracodawcy → wchodzisz do panelu Praca. W logach:
   `pm2 logs backend --lines 20 --nostream | grep AUDIT` → jest `login_success`.
2. **Wylogowanie i ponowne logowanie** działa; w „Moje konto” widać listę urządzeń.
3. **Dodanie aktualności ze zdjęciem z telefonu** – zdjęcie jest we właściwej orientacji.
4. **Błędne hasło** → komunikat i wiersz `login_failed` w audycie.
5. **Atak testowy CSRF** (powinien zostać zablokowany):
   ```
   curl -s -X POST https://TWOJA-DOMENA.pl/api/auth/logout -H "Origin: https://evil.example" -i | head -3
   ```
   Oczekiwane: `HTTP/2 403`. To samo bez `-H "Origin…"` daje 200.
6. **Nagłówki:** `curl -sI https://TWOJA-DOMENA.pl/api/books | grep -i -E "nosniff|frame|cache"`.

Jeśli którykolwiek punkt zawiedzie, wklej mi wynik i log `pm2 logs backend --lines 40 --nostream`.
