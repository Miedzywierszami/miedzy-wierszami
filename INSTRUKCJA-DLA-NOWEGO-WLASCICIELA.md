# Instrukcja dla nowego właściciela strony

Strona: kawiarnia-księgarnia (React + FastAPI + MongoDB). Ten plik prowadzi od zera do działającej
strony na Twojej domenie i Twoim serwerze. Zajmuje to zwykle 2–4 godziny.

## 0. Co dostajesz, a czego nie

- **Dostajesz:** kod (`backend/`, `frontend/`), pliki `.env.example` (wzory ustawień), zdjęcia
  strony w `frontend/public/images/`, opis zabezpieczeń (`ZABEZPIECZENIA.md`).
- **NIE dostajesz** (tak ma być): haseł, kluczy, plików `.env`, bazy danych, kont ani danych
  klientów poprzedniego właściciela. Stronę zaczynasz z pustą bazą.
- **Uwaga prawna:** upewnij się z poprzednim właścicielem, że masz prawo do zdjęć, logo, nazwy
  „Między Wierszami” i tekstów. Kod jest osobną sprawą od marki i zdjęć.
- **Uwaga RODO:** strona zbiera konta klientów (e-mail, imię). Dodaj politykę prywatności
  i informację o cookies – w kodzie ich nie ma.

## 1. Czego potrzebujesz

| Co | Po co | Przykładowy koszt |
|---|---|---|
| Serwer VPS z Debianem 12 (min. 2 GB RAM) | tu działa strona | ok. 20–40 zł/mies. |
| Domena | adres strony | ok. 50 zł/rok |
| Konto Google | logowanie „Zaloguj przez Google” | 0 zł |
| Skrzynka e-mail z dostępem SMTP | wysyłanie kodu do resetu hasła | 0 zł (np. Gmail) |
| Program PuTTY (Windows) | łączenie się z serwerem | 0 zł |
| Program FileZilla | wgrywanie plików na serwer | 0 zł |

Serwer musi być **osobny** dla tej strony. Nie stawiaj jej na serwerze, na którym działają
już inne aplikacje na portach 80/443.

---

## 2. Co trzeba podmienić w kodzie i ustawieniach (lista kontrolna)

### A. Pliki z ustawieniami (na serwerze, NIE w kodzie)

Skopiuj wzory i uzupełnij:
```
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

**`backend/.env`**

| Zmienna | Co wpisać |
|---|---|
| `MONGO_URL` | `mongodb://localhost:27017` (jeśli baza działa na tym samym serwerze) |
| `DB_NAME` | dowolna nazwa bazy, np. `mojastrona` |
| `CORS_ORIGINS` | adresy strony, po przecinku: `https://twojadomena.pl,https://www.twojadomena.pl` |
| `COOKIE_SECURE` | **`true`** na produkcji (HTTPS) |
| `COOKIE_SAMESITE` | `lax` (nie zmieniaj) |
| `GOOGLE_CLIENT_ID` | ID z Google Cloud (punkt C) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | dane skrzynki e-mail (punkt D) |

**`frontend/.env`**

| Zmienna | Co wpisać |
|---|---|
| `REACT_APP_BACKEND_URL` | `https://twojadomena.pl` (bez `/api` na końcu i bez ukośnika) |
| `REACT_APP_GOOGLE_CLIENT_ID` | **to samo** ID co w backendzie |
| `GENERATE_SOURCEMAP` | `false` |

Po każdej zmianie w `frontend/.env` trzeba **przebudować frontend** (`yarn build`) – wartości
z tego pliku wchodzą do strony w momencie budowania, nie działają „na żywo”.
Po zmianie `backend/.env` wystarczy `pm2 restart backend`.
Po utworzeniu: `chmod 600 backend/.env frontend/.env`. **Nigdy** nie wysyłaj tych plików mailem
ani nie wrzucaj do repozytorium.

### B. Pierwszy pracodawca (administrator)

Plik `backend/server.py`, linia ok. 150:
```python
STAFF_ROLES: Dict[str, str] = {}
```
Wpisz swój adres e-mail jako administratora:
```python
STAFF_ROLES: Dict[str, str] = {"twoj@adres.pl": "admin"}
```
Potem zrestartuj backend, **załóż konto na stronie** tym e-mailem (Zaloguj się → rejestracja albo
Google) i zaloguj się – konto dostanie rolę pracodawcy i pojawi się menu „Praca”. Kolejne osoby
awansujesz w panelu: Praca → Użytkownicy.

### C. Logowanie przez Google – własne konto Google (bez tego przycisk się nie pokaże)

Poprzedni właściciel miał własny identyfikator; **nie przechodzi on na Ciebie** – tworzysz swój:

1. Wejdź na https://console.cloud.google.com i zaloguj się swoim kontem Google.
2. U góry: wybór projektu → **Nowy projekt** → nazwa (np. „Moja Strona”) → Utwórz.
3. Menu → **APIs & Services → OAuth consent screen**: typ **External**, nazwa aplikacji, e-mail
   kontaktowy, zapisz. W sekcji publikacji kliknij **Publish app** (inaczej logować się mogą
   tylko konta testowe).
4. **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - typ: **Web application**,
   - **Authorized JavaScript origins:** `https://twojadomena.pl` oraz `https://www.twojadomena.pl`
     (bez ukośnika na końcu; do testów lokalnych dodatkowo `http://localhost:3000`),
   - **Create**.
5. Skopiuj **Client ID** (kończy się na `.apps.googleusercontent.com`) i wklej w **dwa** miejsca:
   `backend/.env` → `GOOGLE_CLIENT_ID=...` oraz `frontend/.env` → `REACT_APP_GOOGLE_CLIENT_ID=...`.
6. Przebuduj frontend (`yarn build`) i zrestartuj backend (`pm2 restart backend`).

Sekretu klienta (client secret) nie potrzebujesz i nie wpisujesz go nigdzie.
Konto Google łączy się z kontem na stronie po adresie e-mail.

### D. Poczta (reset hasła)

Bez tego przycisk „Zapomniałem hasła” zwraca komunikat, że reset jest niedostępny. Reszta strony
działa. Przykład Gmail: konto Google → Bezpieczeństwo → włącz weryfikację dwuetapową → „Hasła
aplikacji” → utwórz hasło dla „Poczta”. W `backend/.env`:
```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=twoj@gmail.com
SMTP_PASSWORD=<16-znakowe hasło aplikacji>
SMTP_FROM=twoj@gmail.com
```
Dla własnej domeny użyj danych SMTP od dostawcy poczty (host, port 587 z STARTTLS).

### E. Dane kontaktowe wpisane na stałe w plikach frontendu

Te dane należą do poprzedniej firmy – **zamień na swoje** (szukaj w edytorze frazy, całym
projektem – w VS Code: Ctrl+Shift+F):

| Co | Wartość do zamiany | Pliki |
|---|---|---|
| Telefon | `+48 791 041 061` oraz `tel:+48791041061` | `pages/ContactPage.js`, `pages/HomePage.js`, `pages/MenuPage.js` (3×), `pages/CakesPage.js`, `pages/FoodTruckPage.js`, `pages/EventsPage.js` |
| Drugi telefon (Kontakt) | `+48 791 033 083` | `pages/ContactPage.js`, `pages/HomePage.js` |
| E-mail | `kawiarnia@miedzywierszami.pl`, `ksiegarnia@miedzywierszami.pl` | `pages/ContactPage.js`, `pages/HomePage.js`, `pages/CakesPage.js`, `pages/FoodTruckPage.js`, `pages/EventsPage.js` |
| Adres | `Ul. Moniuszki 6/1`, `71-430 Szczecin` | `pages/ContactPage.js`, `pages/HomePage.js` |
| Social media (Instagram i Facebook) | adresy linków i nazwa `@ksiegarniamiedzywierszami` | **jedno miejsce:** `frontend/src/constants.js` |
| **Mapa (współrzędne)** | `[53.4404783, 14.5416223]` | `pages/HomePage.js` (linia ok. 19), `pages/ContactPage.js` (linia ok. 16) |

Współrzędne swojego lokalu: w Mapach Google kliknij prawym przyciskiem na lokal → pierwsza pozycja
z liczbami (np. `53.4404, 14.5416`) skopiuje się do schowka (najpierw szerokość, potem długość).

**Godziny otwarcia NIE są wpisane w kodzie** – pracodawca zmienia je sam na stronie, w panelu:
**Praca → Ustawienia**. Osobno dla dni roboczych i dla weekendu; zmiana widoczna jest od razu
w zakładce Kontakt i na stronie głównej. Przy pierwszym uruchomieniu (pusta baza) obowiązuje
wartość domyślna `10:00 - 21:00` dla obu – zmień ją w panelu na swoje godziny.

### F. Nazwa firmy, tytuł strony i wygląd

| Co | Gdzie |
|---|---|
| Nazwa w nagłówku strony (logo tekstowe) | `frontend/src/components/Navigation.js` (linia ok. 40) |
| Nazwa na stronie logowania | `pages/AuthPage.js` (linia ok. 173) |
| Nazwa w treści strony głównej, stopka „© Między Wierszami” | `pages/HomePage.js` (linie ok. 35, 72, 128, 258), `pages/ContactPage.js` (ok. 150), `pages/NewsPage.js` |
| **Tytuł karty przeglądarki i opis dla Google** | `frontend/public/index.html` (`<title>` i `meta description`) |
| Ikona strony i ikona na telefon | `frontend/public/favicon.ico`, `frontend/public/logo192.png` |
| Kolor paska przeglądarki na telefonie | `frontend/public/index.html` → `theme-color` |
| Kolory motywu | `frontend/src/index.css` (zmienne kolorów) i `tailwind.config.js` |
| Czcionki | pakiety `@fontsource/*` w `frontend/package.json` (Cormorant Garamond, Manrope) |
| Nazwa nadawcy i treść maili z resetem hasła | `backend/server.py` – szukaj `Miedzy Wierszami` (linie ok. 80, 99, 111, 298, 772, 782) oraz adresu w stopce maila (ok. 111) |
| Nazwa w `package.json` | `frontend/package.json` → `"name"` (kosmetyka) |

### G. Zdjęcia

Wszystkie zdjęcia strony są w `frontend/public/images/` (ok. 33 plików) – to zdjęcia poprzedniej
kawiarni. **Podmień je swoimi**, zachowując te same nazwy plików (format `.webp`), wtedy nie trzeba
zmieniać kodu. Lista, które zdjęcie gdzie jest użyte, jest w `frontend/public/images/CZYTAJ-TO.txt`.
Najważniejsze: `hero.webp` (duże tło strony głównej), `fasada.webp`, `wnetrze.webp`,
`instagram-1…8.webp`, `kontakt-1…3.webp`, `lodowoz-1.webp`, `lodowy-bus-tyl.webp`, `lodowoz-3.webp`
(Food Truck), `deser.webp`, `ciasta.webp` (Torty), `przyjecie-stol.webp` (Imprezy),
`book-placeholder.webp` (okładka „brak zdjęcia”). Zdjęcia okładek książek i aktualności
dodajesz później w panelu, nie w plikach.
Zdjęcia zmniejsz przed wgraniem (najlepiej do ok. 1600 px szerokości, WebP).

### H. Teksty i oferta, które trzeba dostosować do Twojej działalności

Strony **Oferta** (`EventsPage.js` – imprezy, `CakesPage.js` – torty, `FoodTruckPage.js` –
lodowóz), opis „Witamy w naszej przestrzeni” w `HomePage.js`, teksty w `MenuPage.js` (blok pod
menu). Jeśli nie prowadzisz np. food trucka, usuń stronę: plik `pages/FoodTruckPage.js`, jej
trasę w `App.js` i pozycję w menu w `components/Navigation.js`.

### I. Menu kawiarni

Startowe menu (kategorie i ceny poprzedniego właściciela) jest w `backend/default_menu.py` i jest
wgrywane **tylko do pustej bazy** przy pierwszym uruchomieniu. Możesz przed startem edytować ten plik
albo po uruchomieniu zmienić wszystko w panelu: **Praca → Menu**.

### J. Skrypty pomocnicze
- `backend/seed.py` – opcjonalnie wgrywa 3 przykładowe książki (`python seed.py`).
- `backend/cleanup_users.py` – jednorazowe sprzątanie kont (wymaga zmiennej `KEEP_EMAILS`).

---

## 3. Stawianie serwera krok po kroku (PuTTY)

W komendach zamień `twojadomena.pl` na swoją domenę i `ADRES_IP` na adres serwera.

### Krok 1 – domena
W panelu domeny dodaj rekordy DNS typu **A**: `@` → `ADRES_IP` oraz `www` → `ADRES_IP`.
Zmiana może potrwać do kilku godzin. Sprawdzisz: `ping twojadomena.pl` pokazuje `ADRES_IP`.

### Krok 2 – zalogowanie na serwer
Uruchom PuTTY, w polu **Host Name** wpisz `ADRES_IP`, port 22, kliknij **Open**, zaloguj się jako
`root` (hasło/klucz od dostawcy serwera). Zalecane po pierwszym uruchomieniu: zmiana hasła
(`passwd`) i logowanie kluczem SSH.

### Krok 3 – system i programy
```
apt update && apt upgrade -y
apt install -y unzip rsync curl git ufw python3-venv python3-pip docker.io
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs
npm install -g yarn pm2 serve
```

### Krok 4 – baza danych MongoDB (w Dockerze, dostępna tylko lokalnie)
```
docker run -d --name mongodb --restart unless-stopped \
  -p 127.0.0.1:27017:27017 -v mongo_data:/data/db mongo:7
```
Nie otwieraj portu 27017 dla internetu (dlatego `127.0.0.1` w komendzie).

### Krok 5 – użytkownik do uruchamiania strony (zamiast root)
```
adduser --disabled-password --gecos "" strona
mkdir -p /home/strona/app
chown strona:strona /home/strona/app
```

### Krok 6 – wgranie plików
W FileZilli połącz się (protokół SFTP, host `ADRES_IP`, użytkownik `root`) i wgraj plik
**`apap.zip`** do `/root/`. Potem w PuTTY:
```
unzip -q /root/apap.zip -d /root/paczka
cp -r /root/paczka/apap/. /home/strona/app/
chown -R strona:strona /home/strona/app
```
(Nie wgrywaj folderu `node_modules` ani `venv` – tworzymy je na serwerze poniżej.)

### Krok 7 – ustawienia (`.env`)
```
su - strona
cd ~/app
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
nano backend/.env
nano frontend/.env
chmod 600 backend/.env frontend/.env
```
Uzupełnij według punktu 2A. W nano: zapis `Ctrl+O`, `Enter`, wyjście `Ctrl+X`.
Google (punkt 2C) możesz dodać później – bez niego strona działa, tylko bez przycisku Google.
Pierwszego pracodawcę (punkt 2B) wpisz w `backend/server.py` (`nano backend/server.py`).
Dane kontaktowe i teksty (punkty 2E–2H) najwygodniej zmienić na swoim komputerze przed
spakowaniem kodu, ale można też na serwerze (`nano`).

### Krok 8 – backend (nadal jako użytkownik `strona`)
```
cd ~/app/backend
python3 -m venv venv
venv/bin/pip install -r requirements.txt
pm2 start "venv/bin/uvicorn server:app --host 127.0.0.1 --port 8000" --name backend
```
Backend słucha tylko lokalnie (`127.0.0.1`) – z zewnątrz dostępny będzie wyłącznie przez Caddy.

### Krok 9 – frontend
```
cd ~/app/frontend
yarn install
yarn build
pm2 start "serve -s build -l tcp://127.0.0.1:3000" --name frontend
pm2 save
pm2 startup
```
`pm2 startup` wypisze komendę zaczynającą się od `sudo env PATH=...` – **skopiuj ją i wykonaj
jako root** (wpisz `exit`, żeby wrócić do roota, wklej komendę – jeśli system odpowie
`sudo: command not found`, usuń słowo `sudo` z jej początku – potem `su - strona` ponownie i
`pm2 save`). Dzięki temu strona wstaje sama po restarcie serwera.
`yarn build` trwa 1–3 minuty.

### Krok 10 – HTTPS i adres strony (Caddy), jako root
Instalacja Caddy:
```
exit
apt install -y debian-keyring debian-archive-keyring apt-transport-https
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | tee /etc/apt/sources.list.d/caddy-stable.list
apt update && apt install -y caddy
```
Otwórz plik konfiguracji: `nano /etc/caddy/Caddyfile`, skasuj jego zawartość i wklej:
```
twojadomena.pl, www.twojadomena.pl {
    encode gzip

    request_body {
        max_size 12MB
    }

    header {
        Strict-Transport-Security "max-age=31536000"
        X-Content-Type-Options "nosniff"
        X-Frame-Options "DENY"
        Referrer-Policy "strict-origin-when-cross-origin"
    }

    handle /api/* {
        reverse_proxy 127.0.0.1:8000
    }

    handle {
        reverse_proxy 127.0.0.1:3000
    }
}
```
Zapisz i uruchom ponownie: `systemctl reload caddy`. Caddy sam załatwi certyfikat HTTPS (Let's
Encrypt) – potrzebuje tylko, żeby DNS z kroku 1 już wskazywał na serwer.

### Krok 11 – zapora sieciowa
```
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw enable
```
Otwarte są tylko SSH i strona. Porty 8000, 3000 i 27017 są niedostępne z internetu.

### Krok 12 – pierwsze uruchomienie i test
1. Wejdź na `https://twojadomena.pl` – powinna się wyświetlić strona.
2. Zarejestruj konto adresem wpisanym w `STAFF_ROLES` – w menu użytkownika powinna być pozycja **Praca**.
3. W panelu Praca dodaj: książkę z gatunkiem, aktualność ze zdjęciem, sprawdź zakładkę Menu.
4. Sprawdź „Zaloguj przez Google” (po konfiguracji z punktu 2C) i „Zapomniałem hasła”.
5. Logi w razie problemów (jako `strona`): `pm2 logs backend --lines 50 --nostream`.
6. Sprawdź, że porty są zamknięte: z telefonu na danych komórkowych `http://ADRES_IP:8000` nie powinno się otwierać.

---

## 4. Typowe problemy

| Objaw | Przyczyna i rozwiązanie |
|---|---|
| „Failed to fetch” przy logowaniu | Adres, z którego wchodzisz, nie jest w `CORS_ORIGINS` (albo jest `http://` zamiast `https://`, albo brak `www.`). Popraw i `pm2 restart backend`. |
| Przycisk Google się nie pokazuje | Brak `REACT_APP_GOOGLE_CLIENT_ID` w `frontend/.env` **w momencie budowania**. Uzupełnij, `yarn build`. |
| Google: „origin_mismatch” | W Google Cloud brakuje Twojej domeny w „Authorized JavaScript origins” (punkt 2C). |
| Brak certyfikatu HTTPS | DNS jeszcze nie wskazuje na serwer albo porty 80/443 są zablokowane. `journalctl -u caddy -n 50`. |
| Zmieniłem `frontend/.env`, nic się nie zmieniło | Trzeba `yarn build` i Ctrl+F5 w przeglądarce. |
| Zmieniłem `backend/.env` lub `server.py` | Trzeba `pm2 restart backend`. |
| Po wylogowaniu/zalogowaniu brak sesji | `COOKIE_SECURE=true` działa tylko przez HTTPS – wejdź przez `https://`. |
| Reset hasła: „chwilowo niedostępny” | Brak ustawień SMTP w `backend/.env`. |

## 5. Aktualizacja strony w przyszłości

Zmiany w kodzie robisz na swoim komputerze, pakujesz do zip, wgrywasz na serwer i (jako
użytkownik `strona`):
```
cd ~/app
unzip -q -o /root/apap.zip -d /tmp/nowa
rsync -a --exclude '.env' --exclude 'venv' --exclude 'node_modules' --exclude 'uploads' --exclude 'build' /tmp/nowa/apap/ ~/app/
cd frontend && yarn build
pm2 restart backend
```
Wykluczenia są ważne – chronią Twoje ustawienia, wgrane zdjęcia i zainstalowane pakiety.

## 6. Kopie zapasowe (ustaw od razu)

Jako root (`crontab -e`), dwie zaplanowane kopie:

1. **Codzienna, o 3:00** – baza i wgrane zdjęcia, zostają tylko 2 najnowsze (dzisiejsza i
   wczorajsza), starsze kasowane automatycznie:
   ```
   0 3 * * * mkdir -p /root/backup/codzienne && docker exec mongodb mongodump --archive --gzip > /root/backup/codzienne/mongo-$(date +\%F).gz && tar czf /root/backup/codzienne/uploads-$(date +\%F).tgz -C /home/strona/app/backend uploads && find /root/backup/codzienne -mtime +1 -delete
   ```
2. **Półroczna, 1 stycznia i 1 lipca o 4:00** – pełna kopia (baza + cały kod + zdjęcia), nigdy
   automatycznie nie kasowana – archiwum „na wszelki wypadek”:
   ```
   0 4 1 1,7 * mkdir -p /root/backup/polroczne && docker exec mongodb mongodump --archive --gzip > /root/backup/polroczne/mongo-$(date +\%F).gz && tar czf /root/backup/polroczne/pelna-$(date +\%F).tgz --exclude=node_modules --exclude=venv --exclude=build -C /home/strona/app .
   ```

Najpierw `mkdir -p /root/backup/codzienne /root/backup/polroczne`. Kopie co jakiś czas przenoś
poza serwer (np. przez FileZillę na swój komputer) – szczególnie te półroczne.

## 7. Bezpieczeństwo

Opis wszystkich zabezpieczeń jest w `ZABEZPIECZENIA.md`. Najważniejsze dla Ciebie: `COOKIE_SECURE=true`,
zamknięte porty (krok 11), `.env` tylko na serwerze z `chmod 600`, kopie zapasowe, regularne
`apt update && apt upgrade`. Jako pracodawca rozważ w przyszłości dodanie logowania dwuetapowego
(nie jest jeszcze zaimplementowane).

## 8. Struktura projektu

```
backend/server.py          całe API (logowanie, książki, aktualności, menu, użytkownicy)
backend/default_menu.py    startowe menu kawiarni
backend/uploads/           wgrane zdjęcia (okładki, aktualności) - tworzone automatycznie
frontend/src/pages/        strony: Home, Menu, Księgarnia, Aktualności, Kontakt, Oferta…
frontend/src/components/   nawigacja, galeria zdjęć, komponenty interfejsu
frontend/src/hooks/        pobieranie gatunków książek i godzin otwarcia z API
frontend/src/constants.js  linki do Instagrama i Facebooka (jedno miejsce do zmiany)
frontend/public/images/    zdjęcia strony
```
