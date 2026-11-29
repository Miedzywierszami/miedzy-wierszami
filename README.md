# Między Wierszami — kawiarnia i księgarnia

Strona internetowa kawiarni-księgarni: menu, księgarnia z listą życzeń (książek nie
kupuje się na stronie), aktualności ze zdjęciami oraz panel pracodawcy
(aktualności, książki, menu, użytkownicy).

## Struktura
- `backend/` — API (FastAPI + MongoDB)
- `frontend/` — strona (React)

## Szybki start
1. Backend:
   - skopiuj `backend/.env.example` do `backend/.env` i uzupełnij (MongoDB, CORS, Google, SMTP)
   - `pip install -r backend/requirements.txt`
   - `uvicorn server:app --host 0.0.0.0 --port 8000` (w katalogu `backend/`)
2. Frontend:
   - skopiuj `frontend/.env.example` do `frontend/.env` (adres backendu)
   - `yarn install && yarn start` (w katalogu `frontend/`)

## Role
Jest jedna rola z uprawnieniami: **pracodawca** (`admin`). Pozostali zalogowani to klienci
(mają konto i listę życzeń, ale nie mają dostępu do panelu „Praca”).
- Pierwszego pracodawcę dodaje się wpisem w `STAFF_ROLES` w `backend/server.py`,
  np. `{"jan@example.com": "admin"}` (rola nadawana przy rejestracji/logowaniu).
- Kolejne osoby awansuje pracodawca w panelu: Praca → Użytkownicy.

## Zabezpieczenia
Opis wszystkich zabezpieczeń i zaleceń dla serwera: `ZABEZPIECZENIA.md`.

## Logowanie Google — konfiguracja (ok. 15 minut, darmowe)

1. Wejdź na https://console.cloud.google.com i zaloguj się kontem Google.
2. U góry kliknij wybór projektu → **Nowy projekt** → nazwa np. "Miedzy Wierszami" → Utwórz.
3. W menu: **APIs & Services → OAuth consent screen**:
   - typ: **External**, nazwa aplikacji: Między Wierszami, e-mail kontaktowy: Twój,
   - zapisz (pozostałe kroki możesz przeklikać dalej bez zmian),
   - w sekcji publikacji kliknij **Publish app** (inaczej logować się będą tylko konta testowe).
4. W menu: **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - typ aplikacji: **Web application**,
   - **Authorized JavaScript origins** — dodaj adresy strony:
     `http://localhost:3000` (testy) oraz `https://TWOJA-DOMENA` (produkcja),
   - Utwórz.
5. Skopiuj **Client ID** (kończy się na `.apps.googleusercontent.com`) i wklej go w DWA miejsca:
   - `backend/.env`  → `GOOGLE_CLIENT_ID=...`
   - `frontend/.env` → `REACT_APP_GOOGLE_CLIENT_ID=...`
6. Zrestartuj backend i frontend. Na stronie logowania pojawi się przycisk Google.

Uwagi:
- Konto Google łączy się z kontem na stronie po adresie e-mail — role pracowników
  działają tak samo (adresy z listy dostają uprawnienia automatycznie).
- Bez wpisanego Client ID przycisk Google po prostu się nie pokazuje,
  a logowanie e-mail/hasło działa normalnie.
