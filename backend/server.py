"""
Miedzy Wierszami - backend (FastAPI + MongoDB)

Bezpieczenstwo:
- jedyna rola z uprawnieniami to pracodawca (admin); pozostali to zwykli klienci (require_admin)
- e-maile normalizowane (male litery), unikalny indeks w bazie
- limit prob logowania (ochrona przed zgadywaniem hasel)
- walidacja hasla po stronie serwera (min. 8 znakow)
- sesje z TTL - wygasle znikaja same z bazy
- ksiazki nie sa sprzedawane przez strone - zalogowany klient tworzy liste zyczen
"""
from contextlib import asynccontextmanager
from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends, UploadFile, File
from PIL import Image, ImageOps
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from starlette.responses import JSONResponse
from motor.motor_asyncio import AsyncIOMotorClient
import asyncio
import os
import time
import logging
import csv
import io
import hashlib
import secrets
import ipaddress
from urllib.parse import urlparse
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr, field_validator
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
from passlib.context import CryptContext

from default_menu import DEFAULT_MENU

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger("miedzywierszami")

# ---------------- KONFIGURACJA (z pliku backend/.env) ----------------
MONGO_URL = os.environ.get("MONGO_URL", "mongodb://localhost:27017")
DB_NAME = os.environ.get("DB_NAME", "miedzywierszami")

# Cookie sesji: na HTTPS ustaw COOKIE_SECURE=true w backend/.env
COOKIE_SECURE = os.environ.get("COOKIE_SECURE", "false").lower() == "true"
# Domyslnie "lax" (front i backend sa pod ta sama domena). "none" ustawiaj tylko, gdy front
# stoi na INNEJ domenie niz API - wymaga wtedy secure=true i slabiej chroni przed CSRF.
COOKIE_SAMESITE = os.environ.get("COOKIE_SAMESITE", "lax").lower()

# Logowanie Google - identyfikator klienta OAuth z https://console.cloud.google.com
# (puste = przycisk Google nie dziala, zostaje logowanie e-mail/haslo)
GOOGLE_CLIENT_ID = os.environ.get("GOOGLE_CLIENT_ID", "")

# Wysylka e-maili (reset hasla) przez Resend (https://resend.com) - zwykle HTTP API,
# dziala niezawodnie na hostingu serverless (Vercel), w odroznieniu od SMTP.
RESEND_API_KEY = os.environ.get("RESEND_API_KEY", "")
RESEND_FROM = os.environ.get("RESEND_FROM", "Miedzy Wierszami <onboarding@resend.dev>")
EMAIL_ENABLED = bool(RESEND_API_KEY)


def send_email_sync(to: str, subject: str, body: str, html: Optional[str] = None):
    import httpx
    resp = httpx.post(
        "https://api.resend.com/emails",
        headers={"Authorization": f"Bearer {RESEND_API_KEY}"},
        json={
            "from": RESEND_FROM,
            "to": [to],
            "subject": subject,
            "html": html or f"<pre>{body}</pre>",
            "text": body,
        },
        timeout=20,
    )
    resp.raise_for_status()


# ---------- SZABLONY HTML E-MAILI (style inline - wymog klientow pocztowych) ----------

def email_wrap(title: str, intro: str, content_html: str, footer_note: str = "") -> str:
    """Wspolna ramka: kremowe tlo, brazowy naglowek, elegancka typografia."""
    return f"""<!DOCTYPE html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:0;background:#F3EEE7;font-family:Georgia,'Times New Roman',serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3EEE7;padding:24px 8px;">
<tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#FDFBF7;border-radius:16px;overflow:hidden;border:1px solid #E7DFD3;">
  <tr><td style="background:#8C6A5D;padding:28px 32px;text-align:center;">
    <div style="font-size:26px;color:#FDFBF7;letter-spacing:1px;">Mi&#281;dzy Wierszami</div>
    <div style="font-size:12px;color:#E8DCD4;letter-spacing:3px;text-transform:uppercase;margin-top:4px;">Kawiarnia &middot; Ksi&#281;garnia</div>
  </td></tr>
  <tr><td style="padding:32px 32px 8px 32px;">
    <div style="font-size:21px;color:#2B2B28;margin-bottom:10px;">{title}</div>
    <div style="font-size:15px;color:#6E6659;line-height:1.6;">{intro}</div>
  </td></tr>
  <tr><td style="padding:16px 32px 8px 32px;">{content_html}</td></tr>
  <tr><td style="padding:8px 32px 28px 32px;">
    <div style="font-size:13px;color:#8A8272;line-height:1.6;">{footer_note}</div>
  </td></tr>
  <tr><td style="background:#F3EEE7;padding:18px 32px;text-align:center;border-top:1px solid #E7DFD3;">
    <div style="font-size:12px;color:#8A8272;">Mi&#281;dzy Wierszami &middot; <a href="https://miedzywierszkami.pl" style="color:#8C6A5D;">miedzywierszkami.pl</a></div>
    <div style="font-size:11px;color:#AFA795;margin-top:4px;">Ta wiadomo&#347;&#263; zosta&#322;a wygenerowana automatycznie &mdash; prosimy na ni&#261; nie odpowiada&#263;.</div>
  </td></tr>
</table>
</td></tr></table></body></html>"""


client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

def _build_pwd_context():
    """Argon2id dla nowych hasel; stare hasla bcrypt nadal dzialaja i przy najblizszym
    logowaniu sa automatycznie przehaszowane. Gdy biblioteka argon2-cffi nie jest
    zainstalowana (lub nie dziala), zostaje bcrypt - strona nadal dziala."""
    try:
        import argon2  # noqa: F401
        ctx = CryptContext(
            schemes=["argon2", "bcrypt"], deprecated="auto",
            argon2__memory_cost=19456, argon2__time_cost=2, argon2__parallelism=1,
        )
        if not ctx.verify("test", ctx.hash("test")):  # test wlasny
            raise RuntimeError("argon2 self-test nie przeszedl")
        return ctx, True
    except Exception as e:
        logger.warning("Argon2id niedostepny (%s) - uzywam bcrypt. Zainstaluj: pip install argon2-cffi", e)
        return CryptContext(schemes=["bcrypt"], deprecated="auto"), False


pwd_context, ARGON2_ENABLED = _build_pwd_context()
# sztuczny hasz - do wyrownania czasu odpowiedzi, gdy konto o podanym e-mailu nie istnieje
DUMMY_HASH = pwd_context.hash("nieistniejace-konto-wyrownanie-czasu")

# ---------------- ROLA PRACODAWCY ----------------
# W systemie istnieje tylko jedna rola z uprawnieniami: pracodawca ("admin").
# Wszyscy pozostali uzytkownicy to zwykli klienci ("customer") - maja konto,
# ale nie maja dostepu do panelu Praca.
# Adresy z tej listy dostaja role pracodawcy automatycznie przy rejestracji/logowaniu
# (np. {"jan@example.com": "admin"}). Kolejne osoby awansuje sie z panelu:
# Praca -> Uzytkownicy.
STAFF_ROLES: Dict[str, str] = {"bujakowskigabriel@gmail.com": "admin"}


def norm_email(email: str) -> str:
    return (email or "").lower().strip()


async def get_role_for_email(email: str) -> str:
    """Zwraca 'admin' tylko dla adresow oznaczonych jako pracodawca, inaczej 'customer'."""
    email_n = norm_email(email)
    dynamic = await db.staff_roles.find_one({"email": email_n}, {"_id": 0})
    if dynamic and dynamic.get("role") == "admin":
        return "admin"
    return "admin" if STAFF_ROLES.get(email_n) == "admin" else "customer"


# ---------------- PROSTY LIMITER PROB (anty brute-force) ----------------
_attempts: Dict[str, List[float]] = {}


def rate_limited(key: str, max_attempts: int, window_seconds: int) -> bool:
    """True = zablokuj (za duzo prob w oknie czasowym)."""
    now = time.time()
    bucket = [t for t in _attempts.get(key, []) if now - t < window_seconds]
    if len(bucket) >= max_attempts:
        _attempts[key] = bucket
        return True
    bucket.append(now)
    _attempts[key] = bucket
    # sprzatanie zeby slownik nie rosl w nieskonczonosc
    if len(_attempts) > 10000:
        for k in list(_attempts.keys()):
            if all(now - t >= window_seconds for t in _attempts[k]):
                _attempts.pop(k, None)
    return False


def client_ip(request: Request) -> str:
    """Adres klienta. Naglowka X-Forwarded-For uzywamy WYLACZNIE, gdy polaczenie przyszlo
    z sieci prywatnej/lokalnej (Caddy/Docker). Zadanie wyslane prosto z internetu
    (np. na port 8000) nie moze podszyc sie pod cudzy adres i ominac limitow prob."""
    peer = request.client.host if request.client else "unknown"
    try:
        trusted_proxy = ipaddress.ip_address(peer).is_private
    except ValueError:
        trusted_proxy = False
    if trusted_proxy:
        fwd = request.headers.get("x-forwarded-for")
        if fwd:
            candidate = fwd.split(",")[-1].strip()  # ostatni wpis dopisal nasz proxy
            try:
                ipaddress.ip_address(candidate)
                return candidate
            except ValueError:
                pass
    return peer


def clean_log(value: Any, limit: int = 200) -> str:
    """Bezpieczna wartosc do logow: bez znakow nowej linii i sterujacych (log injection)."""
    return "".join(ch for ch in str(value) if ch.isprintable())[:limit]


async def audit(event: str, request: Optional[Request] = None, user_id: Optional[str] = None,
                email: Optional[str] = None, **extra: Any):
    """Dziennik zdarzen bezpieczenstwa (kolekcja audit_log, przechowywana 180 dni).
    NIGDY nie zapisujemy hasel, tokenow ani kodow resetu. Blad zapisu nie psuje zadania."""
    try:
        now = datetime.now(timezone.utc)
        ip = client_ip(request) if request else None
        device = describe_device(request.headers.get("user-agent", "")) if request else None
        await db.audit_log.insert_one({
            "event": event,
            "user_id": user_id,
            "email": clean_log(email) if email else None,
            "ip": ip,
            "device": device,
            "extra": {k: clean_log(v) for k, v in extra.items()},
            "created_at": now.isoformat(),
            "created_at_dt": now,  # dla indeksu TTL
        })
        logger.info("AUDIT %s user=%s ip=%s %s", event, clean_log(user_id or email or "-"), ip,
                    " ".join(f"{k}={clean_log(v, 60)}" for k, v in extra.items()))
    except Exception as e:
        logger.warning("Nie udalo sie zapisac zdarzenia audytu: %s", e)


# ---------------- START APLIKACJI: INDEKSY + SEED MENU ----------------
@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        await db.users.create_index("email", unique=True)
    except Exception as e:
        logger.warning("Indeks users.email: %s (usun zduplikowane konta i zrestartuj)", e)
    try:
        await db.user_sessions.create_index("session_token", unique=True)
        # TTL - Mongo sam kasuje wygasle sesje
        await db.user_sessions.create_index("expires_at_dt", expireAfterSeconds=0)
        await db.books.create_index("book_id", unique=True)
        await db.wishlists.create_index("user_id", unique=True)
        await db.staff_roles.create_index("email", unique=True)
        await db.menu_categories.create_index("category_id", unique=True)
        await db.news.create_index("news_id", unique=True)
        await db.news.create_index([("created_at", -1)])
        await db.audit_log.create_index("created_at_dt", expireAfterSeconds=180 * 24 * 3600)
    except Exception as e:
        logger.warning("Tworzenie indeksow: %s", e)

    # Seed menu przy pierwszym uruchomieniu. Id kategorii sa deterministyczne, a indeks
    # unikalny na category_id sprawia, ze kilka rownoczesnych instancji (serverless) nie
    # moze wstawic tych samych kategorii wiecej niz raz.
    try:
        if await db.menu_categories.count_documents({}) == 0:
            seeded = 0
            for i, cat in enumerate(DEFAULT_MENU):
                doc = {
                    "category_id": f"cat_default_{cat['key']}",
                    "key": cat["key"],
                    "label": cat["label"],
                    "icon": cat.get("icon", "UtensilsCrossed"),
                    "color": cat.get("color", "from-amber-300/10 to-orange-500/5"),
                    "order": i,
                    "items": [
                        {"item_id": f"item_{uuid.uuid4().hex[:12]}", "name": it["name"],
                         "price": it["price"], "desc": it.get("desc", "")}
                        for it in cat["items"]
                    ],
                    "created_at": datetime.now(timezone.utc).isoformat(),
                }
                try:
                    await db.menu_categories.insert_one(doc)
                    seeded += 1
                except Exception:
                    pass  # ktos inny juz ja wstawil
            if seeded:
                logger.info("Zasiano menu: %d kategorii", seeded)
    except Exception as e:
        logger.warning("Seed menu: %s", e)

    # Naprawa: usun zdublowane domyslne kategorie (zostaje najstarsza)
    try:
        default_keys = [c["key"] for c in DEFAULT_MENU]
        pipeline = [
            {"$match": {"key": {"$in": default_keys}}},
            {"$sort": {"created_at": 1, "_id": 1}},
            {"$group": {"_id": "$key", "ids": {"$push": "$_id"}, "n": {"$sum": 1}}},
            {"$match": {"n": {"$gt": 1}}},
        ]
        removed = 0
        async for g in db.menu_categories.aggregate(pipeline):
            res = await db.menu_categories.delete_many({"_id": {"$in": g["ids"][1:]}})
            removed += res.deleted_count
        if removed:
            logger.info("Usunieto zdublowane kategorie menu: %d", removed)
    except Exception as e:
        logger.warning("Dedup menu: %s", e)

    if not COOKIE_SECURE:
        logger.warning("COOKIE_SECURE=false - ciasteczko sesji NIE ma flagi Secure. Na produkcji (HTTPS) ustaw COOKIE_SECURE=true.")
    if COOKIE_SAMESITE == "none":
        logger.warning("COOKIE_SAMESITE=none - slabsza ochrona przed CSRF. Jesli front i API sa pod ta sama domena, ustaw lax.")

    # Migracja: rola "pracownik" zostala usunieta - dotychczasowi pracownicy staja sie zwyklymi kontami.
    try:
        migrated = await db.users.update_many({"role": "employee"}, {"$set": {"role": "customer"}})
        if migrated.modified_count:
            logger.info("Zmieniono role pracownik -> klient dla %d kont", migrated.modified_count)
        await db.staff_roles.delete_many({"role": {"$ne": "admin"}})
    except Exception as e:
        logger.warning("Migracja rol: %s", e)

    yield
    client.close()


app = FastAPI(title="Miedzy Wierszami API", docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)
api_router = APIRouter(prefix="/api")

# Obrazy (okladki ksiazek, zdjecia aktualnosci) sa przechowywane w Cloudinary, NIE na
# dysku lokalnym - na hostingu serverless (Vercel) dysk jest tymczasowy i znika miedzy
# requestami, wiec zapis na dysk nie przetrwalby.
CLOUDINARY_CLOUD_NAME = os.environ.get("CLOUDINARY_CLOUD_NAME", "")
CLOUDINARY_API_KEY = os.environ.get("CLOUDINARY_API_KEY", "")
CLOUDINARY_API_SECRET = os.environ.get("CLOUDINARY_API_SECRET", "")
CLOUDINARY_FOLDER = os.environ.get("CLOUDINARY_FOLDER", "miedzywierszami")


def _cloudinary_signature(params: Dict[str, Any]) -> str:
    to_sign = "&".join(f"{k}={params[k]}" for k in sorted(params)) + CLOUDINARY_API_SECRET
    return hashlib.sha1(to_sign.encode("utf-8")).hexdigest()


def upload_to_cloudinary(data: bytes, public_id: str) -> str:
    """Wgrywa obraz (bajty) do Cloudinary, zwraca jego publiczny, stale URL (https)."""
    import httpx
    if not (CLOUDINARY_CLOUD_NAME and CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET):
        raise HTTPException(status_code=500, detail="Przechowywanie obrazow (Cloudinary) nie jest skonfigurowane")
    timestamp = int(time.time())
    params = {"timestamp": timestamp, "public_id": public_id, "folder": CLOUDINARY_FOLDER}
    signature = _cloudinary_signature(params)
    resp = httpx.post(
        f"https://api.cloudinary.com/v1_1/{CLOUDINARY_CLOUD_NAME}/image/upload",
        data={**params, "api_key": CLOUDINARY_API_KEY, "signature": signature},
        files={"file": ("image.webp", data, "image/webp")},
        timeout=30,
    )
    if resp.status_code != 200:
        logger.warning("Cloudinary upload failed: %s", resp.text[:300])
        raise HTTPException(status_code=502, detail="Nie udalo sie zapisac obrazu")
    return resp.json()["secure_url"]


def delete_from_cloudinary(image_url: str):
    """Best-effort usuniecie obrazu z Cloudinary po jego URL."""
    import httpx
    if not image_url or CLOUDINARY_CLOUD_NAME not in (image_url or ""):
        return
    try:
        # .../upload/v123456/miedzywierszami/<public_id>.webp -> public_id = "miedzywierszami/<public_id>"
        after_upload = image_url.split("/upload/", 1)[1]
        parts = after_upload.split("/", 1)
        rest = parts[1] if len(parts) > 1 and parts[0].startswith("v") else after_upload
        public_id = rest.rsplit(".", 1)[0]
        timestamp = int(time.time())
        params = {"timestamp": timestamp, "public_id": public_id}
        signature = _cloudinary_signature(params)
        httpx.post(
            f"https://api.cloudinary.com/v1_1/{CLOUDINARY_CLOUD_NAME}/image/destroy",
            data={**params, "api_key": CLOUDINARY_API_KEY, "signature": signature},
            timeout=15,
        )
    except Exception as e:
        logger.warning("Nie udalo sie usunac obrazu z Cloudinary: %s", e)


def absolute_image_url(request: Request, image_url: str) -> str:
    # Cloudinary zwraca juz pelne, absolutne adresy https - nic nie trzeba dorabiac.
    return image_url


# ============= MODELE =============

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    role: str = "customer"  # customer, admin (pracodawca)
    created_at: datetime


class UserRegister(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    name: str = Field(min_length=2, max_length=100)

    @field_validator("name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 2:
            raise ValueError("Imie jest za krotkie")
        return v


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(max_length=128)


BOOK_GENRES: List[str] = [
    "Dramat",
    "Historyczne",
    "Kryminał i sensacja",
    "Fantastyka",
    "Romans",
    "Obyczajowe",
    "Biografie i reportaż",
    "Dla dzieci i młodzieży",
    "Poezja",
    "Poradniki",
    "Inne",
]
DEFAULT_GENRE = "Inne"


def normalize_genre(value: Any) -> str:
    """Zwraca poprawny gatunek z listy BOOK_GENRES (bez wielkosci liter), inaczej 'Inne'."""
    v = str(value or "").strip().lower()
    for g in BOOK_GENRES:
        if g.lower() == v:
            return g
    return DEFAULT_GENRE


class Book(BaseModel):
    # cena i stan magazynowy zostaly usuniete - ksiazki nie sa sprzedawane przez strone
    # (stare dokumenty z tymi polami w bazie sa po prostu ignorowane)
    model_config = ConfigDict(extra="ignore")
    book_id: str
    title: str
    author: str
    description: str
    image_url: str
    genre: str = DEFAULT_GENRE
    created_at: datetime


class BookCreate(BaseModel):
    title: str = Field(min_length=1, max_length=300)
    author: str = Field(min_length=1, max_length=200)
    description: str = Field(max_length=5000)
    image_url: str = Field(max_length=1000)
    genre: str = Field(default=DEFAULT_GENRE, max_length=60)

    @field_validator("genre")
    @classmethod
    def valid_genre(cls, v: str) -> str:
        return normalize_genre(v)


class WishlistAdd(BaseModel):
    book_id: str = Field(max_length=100)


MAX_NEWS_IMAGES = 12


class News(BaseModel):
    model_config = ConfigDict(extra="ignore")
    news_id: str
    title: str
    text: str
    images: List[str] = Field(default_factory=list)  # pierwsze zdjecie = miniatura na liscie
    created_by: str
    created_at: datetime


class NewsCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    text: str = Field(min_length=1, max_length=10000)
    images: List[str] = Field(default_factory=list, max_length=MAX_NEWS_IMAGES)

    @field_validator("title", "text")
    @classmethod
    def strip_text(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Pole nie moze byc puste")
        return v

    @field_validator("images")
    @classmethod
    def only_uploaded_images(cls, v: List[str]) -> List[str]:
        # dopuszczamy wylacznie zdjecia wgrane przez panel (Cloudinary), bez dowolnych zewnetrznych adresow
        out = []
        for url in v:
            url = (url or "").strip()
            allowed_prefix = f"https://res.cloudinary.com/{CLOUDINARY_CLOUD_NAME}/"
            if not url.startswith(allowed_prefix) or len(url) > 300:
                raise ValueError("Nieprawidlowy adres zdjecia")
            out.append(url)
        return list(dict.fromkeys(out))  # bez duplikatow, z zachowaniem kolejnosci


# --- MENU (kawiarnia) ---

class MenuItemCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    price: str = Field(min_length=1, max_length=20)  # np. "17,00"
    desc: Optional[str] = Field(default="", max_length=500)


class MenuCategoryCreate(BaseModel):
    label: str = Field(min_length=1, max_length=100)
    icon: Optional[str] = Field(default="UtensilsCrossed", max_length=50)
    color: Optional[str] = Field(default="from-amber-300/10 to-orange-500/5", max_length=100)


class MenuCategoryUpdate(BaseModel):
    label: Optional[str] = Field(default=None, min_length=1, max_length=100)
    icon: Optional[str] = Field(default=None, max_length=50)
    order: Optional[int] = Field(default=None, ge=0, le=1000)


# ============= POMOCNICZE: AUTORYZACJA =============

def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def get_request_token(request: Request) -> Optional[str]:
    token = request.cookies.get("session_token")
    if not token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            token = auth_header[len("Bearer "):]
    return token or None


def token_candidates(token: Optional[str]) -> List[str]:
    """Wartosci, pod ktorymi sesja moze byc zapisana w bazie: hasz tokenu (nowe sesje)
    oraz - tylko dla starych tokenow z prefiksem 'session_' - sam token (sesje sprzed
    wprowadzenia haszowania, wygasna najpozniej po 7 dniach). Prefiks jest wazny:
    dzieki niemu wyciekly hasz z bazy nie zadziala jako token."""
    if not token:
        return []
    candidates = [hash_token(token)]
    if token.startswith("session_"):
        candidates.append(token)
    return candidates


async def get_current_user(request: Request) -> Optional[User]:
    session_token = get_request_token(request)
    if not session_token:
        return None

    session_doc = await db.user_sessions.find_one(
        {"session_token": {"$in": token_candidates(session_token)}}, {"_id": 0}
    )
    if not session_doc:
        return None

    expires_at = session_doc.get("expires_at")
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at is not None:
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at < datetime.now(timezone.utc):
            return None

    user_doc = await db.users.find_one({"user_id": session_doc["user_id"]}, {"_id": 0})
    if not user_doc:
        return None
    return User(**user_doc)


async def require_auth(request: Request) -> User:
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Nie jestes zalogowany")
    return user


async def require_admin(request: Request) -> User:
    """TYLKO pracodawca - ksiazki, aktualnosci, uzytkownicy, menu."""
    user = await require_auth(request)
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Wymagane uprawnienia pracodawcy")
    return user


def set_session_cookie(response: Response, session_token: str):
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=COOKIE_SECURE,
        samesite=COOKIE_SAMESITE,
        path="/",
        max_age=7 * 24 * 60 * 60,
    )


def describe_device(user_agent: str) -> str:
    """Prosty, czytelny opis urzadzenia na podstawie przegladarki."""
    ua = (user_agent or "").lower()
    system = "Windows" if "windows" in ua else "Android" if "android" in ua else \
        "iPhone/iPad" if ("iphone" in ua or "ipad" in ua) else "Mac" if "mac os" in ua else \
        "Linux" if "linux" in ua else "Nieznany system"
    browser = "Edge" if "edg/" in ua else "Opera" if ("opr/" in ua or "opera" in ua) else \
        "Chrome" if "chrome" in ua else "Firefox" if "firefox" in ua else \
        "Safari" if "safari" in ua else "Nieznana przegladarka"
    return f"{system} - {browser}"


async def create_session(user_id: str, request: Optional[Request] = None) -> str:
    """Tworzy NOWA sesje (rotacja tokenu przy kazdym logowaniu - ochrona przed session fixation).
    Cookie dostaje losowy token, a w bazie zapisujemy tylko jego SHA-256."""
    if request is not None:
        old_token = get_request_token(request)
        if old_token:  # stara sesja z tej przegladarki przestaje dzialac
            await db.user_sessions.delete_many({"session_token": {"$in": token_candidates(old_token)}})

    session_token = "tk_" + secrets.token_urlsafe(48)  # 384 bity losowosci z CSPRNG
    expires = datetime.now(timezone.utc) + timedelta(days=7)
    ua = request.headers.get("user-agent", "") if request else ""
    await db.user_sessions.insert_one({
        "session_id": f"sess_{uuid.uuid4().hex[:12]}",
        "user_id": user_id,
        "session_token": hash_token(session_token),
        "device": describe_device(ua),
        "ip": client_ip(request) if request else None,
        "expires_at": expires.isoformat(),
        "expires_at_dt": expires,  # dla indeksu TTL
        "created_at": datetime.now(timezone.utc).isoformat(),
    })
    return session_token


# ============= AUTH =============

@api_router.post("/auth/register")
async def register(data: UserRegister, request: Request):
    ip = client_ip(request)
    if rate_limited(f"reg:{ip}", max_attempts=10, window_seconds=3600):
        raise HTTPException(status_code=429, detail="Za duzo prob rejestracji. Sprobuj pozniej.")

    email_n = norm_email(data.email)
    existing = await db.users.find_one({"email": email_n})
    if existing:
        raise HTTPException(status_code=400, detail="Ten adres e-mail jest juz zarejestrowany")

    hashed_password = pwd_context.hash(data.password)
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    user_doc = {
        "user_id": user_id,
        "email": email_n,
        "name": data.name,
        "password": hashed_password,
        "role": await get_role_for_email(email_n),
        "picture": None,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    try:
        await db.users.insert_one(user_doc)
    except Exception:
        # np. wyscig przy unikalnym indeksie e-mail
        raise HTTPException(status_code=400, detail="Ten adres e-mail jest juz zarejestrowany")

    await audit("register", request, user_id=user_id, email=email_n)
    return {"message": "Konto utworzone", "user_id": user_id}


@api_router.post("/auth/login")
async def login(data: UserLogin, request: Request, response: Response):
    email_n = norm_email(data.email)
    ip = client_ip(request)
    if rate_limited(f"login:{ip}", max_attempts=20, window_seconds=900) or \
       rate_limited(f"login:{email_n}", max_attempts=10, window_seconds=900):
        raise HTTPException(status_code=429, detail="Za duzo prob logowania. Odczekaj kilka minut.")

    user_doc = await db.users.find_one({"email": email_n}, {"_id": 0})
    # stala odpowiedz - nie zdradzamy czy konto istnieje (takze czasem odpowiedzi:
    # dla nieistniejacego konta liczymy sztuczny hasz, zeby trwalo to tyle samo)
    stored_hash = (user_doc or {}).get("password")
    valid, new_hash = pwd_context.verify_and_update(data.password, stored_hash or DUMMY_HASH)
    if not user_doc or not stored_hash or not valid:
        await audit("login_failed", request, email=email_n)
        raise HTTPException(status_code=401, detail="Nieprawidlowy e-mail lub haslo")

    # stary hasz bcrypt -> automatycznie zamieniamy na Argon2id
    if new_hash:
        await db.users.update_one({"user_id": user_doc["user_id"]}, {"$set": {"password": new_hash}})

    # automatyczne podniesienie roli, jesli e-mail jest na liscie pracodawcow
    expected_role = await get_role_for_email(email_n)
    if expected_role != "customer" and user_doc.get("role") != expected_role:
        await db.users.update_one({"email": email_n}, {"$set": {"role": expected_role}})
        user_doc["role"] = expected_role

    session_token = await create_session(user_doc["user_id"], request)
    set_session_cookie(response, session_token)
    await audit("login_success", request, user_id=user_doc["user_id"], email=email_n)

    user_doc.pop("password", None)
    return User(**user_doc)


@api_router.get("/auth/me")
async def get_me(request: Request):
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Nie jestes zalogowany")
    return user


class ProfileUpdate(BaseModel):
    name: Optional[str] = Field(default=None, max_length=100)
    surname: Optional[str] = Field(default=None, max_length=100)
    phone: Optional[str] = Field(default=None, max_length=30)


@api_router.get("/me/profile")
async def get_my_profile(user: User = Depends(require_auth)):
    user_doc = await db.users.find_one({"user_id": user.user_id}, {"_id": 0, "password": 0})
    if not user_doc:
        raise HTTPException(status_code=404, detail="Nie znaleziono uzytkownika")
    return user_doc


@api_router.put("/me/profile")
async def update_my_profile(data: ProfileUpdate, user: User = Depends(require_auth)):
    update_set: Dict[str, Any] = {}
    if data.name is not None and data.name.strip():
        update_set["name"] = data.name.strip()
    if data.surname is not None:
        update_set["surname"] = data.surname.strip()
    if data.phone is not None:
        update_set["phone"] = data.phone.strip()
    if not update_set:
        raise HTTPException(status_code=400, detail="Brak danych do aktualizacji")

    await db.users.update_one({"user_id": user.user_id}, {"$set": update_set})
    user_doc = await db.users.find_one({"user_id": user.user_id}, {"_id": 0, "password": 0})
    return user_doc


@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    session_token = get_request_token(request)
    if session_token:
        await db.user_sessions.delete_many({"session_token": {"$in": token_candidates(session_token)}})
    response.delete_cookie("session_token", path="/", secure=COOKIE_SECURE, samesite=COOKIE_SAMESITE, httponly=True)
    return {"message": "Wylogowano"}


# ============= MOJE KONTO: HASLO / RESET / SESJE =============

class PasswordChange(BaseModel):
    current_password: str = Field(default="", max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


@api_router.put("/me/password")
async def change_my_password(data: PasswordChange, request: Request, user: User = Depends(require_auth)):
    user_doc = await db.users.find_one({"user_id": user.user_id})
    if not user_doc:
        raise HTTPException(status_code=404, detail="Nie znaleziono uzytkownika")

    has_password = bool(user_doc.get("password"))
    if has_password:
        if not data.current_password or not pwd_context.verify(data.current_password, user_doc["password"]):
            raise HTTPException(status_code=400, detail="Obecne haslo jest nieprawidlowe")
    # konto zalozone przez Google moze ustawic haslo pierwszy raz bez podawania obecnego

    await db.users.update_one({"user_id": user.user_id}, {"$set": {"password": pwd_context.hash(data.new_password)}})

    # wyloguj wszystkie INNE urzadzenia (biezaca sesja zostaje)
    await db.user_sessions.delete_many({
        "user_id": user.user_id,
        "session_token": {"$nin": token_candidates(get_request_token(request))},
    })
    await audit("password_changed", request, user_id=user.user_id, email=user.email)
    return {"message": "Haslo zmienione. Pozostale urzadzenia zostaly wylogowane."}


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    code: str = Field(min_length=6, max_length=6)
    new_password: str = Field(min_length=8, max_length=128)


@api_router.post("/auth/forgot-password")
async def forgot_password(data: ForgotPasswordRequest, request: Request):
    if not EMAIL_ENABLED:
        raise HTTPException(status_code=503, detail="Resetowanie hasla jest chwilowo niedostepne. Skontaktuj sie z nami.")

    email_n = norm_email(data.email)
    ip = client_ip(request)
    if rate_limited(f"forgot:{ip}", 5, 3600) or rate_limited(f"forgot:{email_n}", 3, 3600):
        raise HTTPException(status_code=429, detail="Za duzo prob. Sprobuj pozniej.")

    user_doc = await db.users.find_one({"email": email_n}, {"_id": 0})
    await audit("password_reset_requested", request, email=email_n)
    if user_doc:
        code = f"{secrets.randbelow(1000000):06d}"
        await db.password_resets.update_one(
            {"email": email_n},
            {"$set": {
                "email": email_n,
                "code_hash": pwd_context.hash(code),
                "expires_at": (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat(),
                "attempts": 0,
                "created_at": datetime.now(timezone.utc).isoformat(),
            }},
            upsert=True,
        )
        body = (f"Twoj kod do zresetowania hasla w Miedzy Wierszami to: {code}\n"
                f"Kod jest wazny 15 minut. Jesli to nie Ty prosiles o reset - zignoruj te wiadomosc.")
        html = email_wrap(
            "Kod resetowania has&#322;a",
            "Otrzymali&#347;my pro&#347;b&#281; o zresetowanie has&#322;a do Twojego konta. Wpisz ten kod na stronie:",
            f'<div style="text-align:center;background:#F6F1E9;border-radius:12px;padding:22px;">'
            f'<span style="font-size:34px;letter-spacing:10px;color:#8C6A5D;font-weight:bold;">{code}</span></div>',
            "Kod jest wa&#380;ny 15 minut i dzia&#322;a tylko raz. Je&#347;li to nie Ty prosi&#322;e&#347; o reset &mdash; zignoruj t&#281; wiadomo&#347;&#263;, Twoje has&#322;o pozostaje bez zmian.",
        )
        try:
            await asyncio.to_thread(send_email_sync, email_n, "Kod resetowania hasla - Miedzy Wierszami", body, html)
        except Exception as e:
            logger.error("Blad wysylki e-maila resetu: %s", e)
            raise HTTPException(status_code=502, detail="Nie udalo sie wyslac e-maila. Sprobuj pozniej.")

    # ta sama odpowiedz niezaleznie czy konto istnieje - nie zdradzamy bazy adresow
    return {"message": "Jesli konto istnieje, kod zostal wyslany na podany adres e-mail."}


@api_router.post("/auth/reset-password")
async def reset_password(data: ResetPasswordRequest, request: Request):
    email_n = norm_email(data.email)
    ip = client_ip(request)
    if rate_limited(f"reset:{ip}", 10, 3600):
        raise HTTPException(status_code=429, detail="Za duzo prob. Sprobuj pozniej.")

    reset_doc = await db.password_resets.find_one({"email": email_n}, {"_id": 0})
    generic_error = HTTPException(status_code=400, detail="Nieprawidlowy lub wygasly kod")
    if not reset_doc:
        raise generic_error
    if reset_doc.get("attempts", 0) >= 5:
        await db.password_resets.delete_one({"email": email_n})
        raise generic_error
    expires = datetime.fromisoformat(reset_doc["expires_at"])
    if expires < datetime.now(timezone.utc):
        await db.password_resets.delete_one({"email": email_n})
        raise generic_error

    if not pwd_context.verify(data.code, reset_doc["code_hash"]):
        await db.password_resets.update_one({"email": email_n}, {"$inc": {"attempts": 1}})
        raise generic_error

    await db.password_resets.delete_one({"email": email_n})
    await db.users.update_one({"email": email_n}, {"$set": {"password": pwd_context.hash(data.new_password)}})
    # wyloguj wszedzie - ktos mogl znac stare haslo
    user_doc = await db.users.find_one({"email": email_n}, {"_id": 0})
    if user_doc:
        await db.user_sessions.delete_many({"user_id": user_doc["user_id"]})
    await audit("password_reset_done", request, user_id=(user_doc or {}).get("user_id"), email=email_n)
    return {"message": "Haslo zresetowane. Zaloguj sie nowym haslem."}


@api_router.get("/me/sessions")
async def list_my_sessions(request: Request, user: User = Depends(require_auth)):
    current = token_candidates(get_request_token(request))
    sessions = await db.user_sessions.find({"user_id": user.user_id}, {"_id": 0}).sort("created_at", -1).to_list(100)
    out = []
    for sess in sessions:
        out.append({
            "session_id": sess.get("session_id") or "starsza-sesja",
            "device": sess.get("device") or "Nieznane urzadzenie",
            "ip": sess.get("ip"),
            "created_at": sess.get("created_at"),
            "current": sess.get("session_token") in current,
        })
    return out


@api_router.delete("/me/sessions/{session_id}")
async def delete_my_session(session_id: str, request: Request, user: User = Depends(require_auth)):
    result = await db.user_sessions.delete_one({"user_id": user.user_id, "session_id": session_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Nie znaleziono sesji")
    await audit("session_revoked", request, user_id=user.user_id, email=user.email)
    return {"message": "Urzadzenie wylogowane"}


@api_router.post("/me/sessions/logout-all")
async def logout_all_other_sessions(request: Request, user: User = Depends(require_auth)):
    result = await db.user_sessions.delete_many({
        "user_id": user.user_id,
        "session_token": {"$nin": token_candidates(get_request_token(request))},
    })
    await audit("sessions_revoked_all", request, user_id=user.user_id, email=user.email, count=result.deleted_count)
    return {"message": f"Wylogowano z {result.deleted_count} innych urzadzen"}


# ============= LOGOWANIE GOOGLE (Google Identity Services) =============

class GoogleLoginData(BaseModel):
    credential: str = Field(min_length=20, max_length=4096)


@api_router.post("/auth/google")
async def google_login(data: GoogleLoginData, request: Request, response: Response):
    """Logowanie przyciskiem Google. Frontend przekazuje token (credential),
    ktory weryfikujemy bezposrednio u Google - zadnych posrednikow."""
    if not GOOGLE_CLIENT_ID:
        raise HTTPException(status_code=503, detail="Logowanie Google nie jest skonfigurowane")

    ip = client_ip(request)
    if rate_limited(f"google:{ip}", max_attempts=20, window_seconds=900):
        raise HTTPException(status_code=429, detail="Za duzo prob logowania. Odczekaj kilka minut.")

    def _verify():
        from google.oauth2 import id_token as google_id_token
        from google.auth.transport import requests as google_requests
        return google_id_token.verify_oauth2_token(
            data.credential, google_requests.Request(), GOOGLE_CLIENT_ID,
            clock_skew_in_seconds=10,
        )

    try:
        idinfo = await asyncio.to_thread(_verify)
    except ValueError:
        raise HTTPException(status_code=401, detail="Nieprawidlowy token Google")

    if idinfo.get("iss") not in ("accounts.google.com", "https://accounts.google.com"):
        raise HTTPException(status_code=401, detail="Nieprawidlowy token Google")
    if not idinfo.get("email") or not idinfo.get("email_verified"):
        raise HTTPException(status_code=401, detail="Konto Google bez zweryfikowanego adresu e-mail")

    email_n = norm_email(idinfo["email"])
    name = (idinfo.get("name") or email_n.split("@")[0]).strip()[:100]
    picture = idinfo.get("picture")

    user_doc = await db.users.find_one({"email": email_n}, {"_id": 0})
    expected_role = await get_role_for_email(email_n)

    if not user_doc:
        user_doc = {
            "user_id": f"user_{uuid.uuid4().hex[:12]}",
            "email": email_n,
            "name": name,
            "picture": picture,
            "role": expected_role,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        try:
            await db.users.insert_one(dict(user_doc))
        except Exception:
            user_doc = await db.users.find_one({"email": email_n}, {"_id": 0})
    else:
        update_set: Dict[str, Any] = {"picture": picture}
        if expected_role != "customer" and user_doc.get("role") != expected_role:
            update_set["role"] = expected_role
            user_doc["role"] = expected_role
        await db.users.update_one({"email": email_n}, {"$set": update_set})
        user_doc["picture"] = picture

    session_token = await create_session(user_doc["user_id"], request)
    set_session_cookie(response, session_token)
    await audit("login_success", request, user_id=user_doc["user_id"], email=email_n, method="google")

    user_doc.pop("password", None)
    user_doc.pop("_id", None)
    return User(**user_doc)


# ============= KSIAZKI =============

ALLOWED_IMAGE_FORMATS = ["JPEG", "PNG", "WEBP", "GIF"]  # rzeczywisty format, nie rozszerzenie ani Content-Type
MAX_UPLOAD_BYTES = 10 * 1024 * 1024
Image.MAX_IMAGE_PIXELS = 40_000_000  # ochrona przed "bombami dekompresji" (ok. 40 Mpx)


def save_uploaded_image(contents: bytes) -> str:
    """Bezpieczne przetworzenie i zapis obrazu do Cloudinary:
    1) sprawdzenie PRAWDZIWEGO formatu (tylko JPEG/PNG/WebP/GIF - reszta odrzucona),
    2) pelna weryfikacja i zdekodowanie obrazu,
    3) obrot zgodnie z EXIF (zdjecia z telefonu), potem usuniecie WSZYSTKICH metadanych,
    4) zmniejszenie do 1200 px, ponowne zakodowanie do WebP,
    5) wgranie do Cloudinary pod losowa nazwa. Zwraca pelny adres https obrazu."""
    try:
        with Image.open(io.BytesIO(contents), formats=ALLOWED_IMAGE_FORMATS) as probe:
            probe.verify()
        img = Image.open(io.BytesIO(contents), formats=ALLOWED_IMAGE_FORMATS)
        img.load()
        img = ImageOps.exif_transpose(img)
        if img.mode not in ("RGB", "RGBA"):
            img = img.convert("RGB")
        img = Image.frombytes(img.mode, img.size, img.tobytes())  # czysta kopia: bez EXIF/GPS/ICC
        max_dim = 1200
        if img.width > max_dim or img.height > max_dim:
            img.thumbnail((max_dim, max_dim), Image.LANCZOS)
        buffer = io.BytesIO()
        img.save(buffer, "WEBP", quality=82, method=4)
        webp_bytes = buffer.getvalue()
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=400, detail="Nie udalo sie przetworzyc obrazu - uzyj JPG, PNG lub WebP")
    return upload_to_cloudinary(webp_bytes, uuid.uuid4().hex)


async def read_image_upload(file: UploadFile) -> bytes:
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Plik musi byc obrazem")
    # czytamy o 1 bajt wiecej niz limit - nie ladujemy do pamieci calego gigantycznego pliku
    contents = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(contents) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=400, detail="Plik jest za duzy (max 10MB)")
    return contents


@api_router.get("/books/genres")
async def get_book_genres():
    """Lista gatunkow uzywana w formularzu pracodawcy oraz w filtrach ksiegarni."""
    return {"genres": BOOK_GENRES}


@api_router.get("/books", response_model=List[Book])
async def get_books(request: Request, genre: Optional[str] = None):
    query: Dict[str, Any] = {}
    if genre:
        wanted = normalize_genre(genre)
        # ksiazki dodane przed wprowadzeniem gatunkow (bez pola genre) traktujemy jak "Inne"
        if wanted == DEFAULT_GENRE:
            query = {"$or": [{"genre": DEFAULT_GENRE}, {"genre": {"$exists": False}}]}
        else:
            query = {"genre": wanted}
    books = await db.books.find(query, {"_id": 0}).to_list(1000)
    for book in books:
        if isinstance(book.get('created_at'), str):
            book['created_at'] = datetime.fromisoformat(book['created_at'])
        book['image_url'] = absolute_image_url(request, book.get('image_url', ''))
        book['genre'] = normalize_genre(book.get('genre'))
    return books


@api_router.get("/books/{book_id}", response_model=Book)
async def get_book(book_id: str, request: Request):
    book = await db.books.find_one({"book_id": book_id}, {"_id": 0})
    if not book:
        raise HTTPException(status_code=404, detail="Nie znaleziono ksiazki")
    if isinstance(book.get('created_at'), str):
        book['created_at'] = datetime.fromisoformat(book['created_at'])
    book['image_url'] = absolute_image_url(request, book.get('image_url', ''))
    book['genre'] = normalize_genre(book.get('genre'))
    return Book(**book)


@api_router.post("/books", response_model=Book)
async def create_book(book_data: BookCreate, user: User = Depends(require_admin)):
    book_id = f"book_{uuid.uuid4().hex[:12]}"
    book_doc = book_data.model_dump()
    book_doc["book_id"] = book_id
    book_doc["created_at"] = datetime.now(timezone.utc).isoformat()
    await db.books.insert_one(book_doc)
    book_doc.pop("_id", None)
    book_doc['created_at'] = datetime.fromisoformat(book_doc['created_at'])
    return Book(**book_doc)


@api_router.put("/books/{book_id}", response_model=Book)
async def update_book(book_id: str, book_data: BookCreate, user: User = Depends(require_admin)):
    old = await db.books.find_one({"book_id": book_id}, {"_id": 0})
    if not old:
        raise HTTPException(status_code=404, detail="Nie znaleziono ksiazki")

    await db.books.update_one({"book_id": book_id}, {"$set": book_data.model_dump()})

    # sprzatnij stara okladke jesli zostala podmieniona
    old_img = old.get("image_url", "")
    if old_img and old_img != book_data.image_url:
        delete_from_cloudinary(old_img)

    book = await db.books.find_one({"book_id": book_id}, {"_id": 0})
    if isinstance(book.get('created_at'), str):
        book['created_at'] = datetime.fromisoformat(book['created_at'])
    return Book(**book)


@api_router.delete("/books/{book_id}")
async def delete_book(book_id: str, user: User = Depends(require_admin)):
    book = await db.books.find_one({"book_id": book_id}, {"_id": 0})
    if not book:
        raise HTTPException(status_code=404, detail="Nie znaleziono ksiazki")
    await db.books.delete_one({"book_id": book_id})
    delete_from_cloudinary(book.get("image_url", ""))
    # usun ksiazke z list zyczen wszystkich klientow
    await db.wishlists.update_many({}, {"$pull": {"items": {"book_id": book_id}}})
    return {"message": "Ksiazka usunieta"}


@api_router.post("/books/upload-image")
async def upload_book_image(request: Request, file: UploadFile = File(...), user: User = Depends(require_admin)):
    """Upload okladki -> kompresja do WebP -> zapis na dysku."""
    contents = await read_image_upload(file)
    relative_url = save_uploaded_image(contents)
    return {"image_url": relative_url, "absolute_url": absolute_image_url(request, relative_url)}


@api_router.post("/books/bulk-import")
async def bulk_import_books(request: Request, user: User = Depends(require_admin)):
    """Import wielu ksiazek z JSON lub CSV (max 500 pozycji, max 2MB).
    Pola: title, author (wymagane); description, image_url, genre (opcjonalne)."""
    body = await request.body()
    if len(body) > 2 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Plik importu jest za duzy (max 2MB)")

    content_type = request.headers.get("content-type", "")
    books_data = []
    if "application/json" in content_type:
        import json as _json
        try:
            parsed = _json.loads(body)
        except ValueError:
            raise HTTPException(status_code=400, detail="Nieprawidlowy JSON")
        if isinstance(parsed, dict) and "books" in parsed:
            books_data = parsed["books"]
        elif isinstance(parsed, list):
            books_data = parsed
        else:
            raise HTTPException(status_code=400, detail="Nieprawidlowy format JSON")
    else:
        try:
            text = body.decode("utf-8")
        except UnicodeDecodeError:
            raise HTTPException(status_code=400, detail="Plik CSV musi byc w kodowaniu UTF-8")
        reader = csv.DictReader(io.StringIO(text))
        books_data = list(reader)

    if not books_data:
        raise HTTPException(status_code=400, detail="Brak ksiazek do importu")
    if len(books_data) > 500:
        raise HTTPException(status_code=400, detail="Za duzo pozycji naraz (max 500)")

    created, errors = [], []
    for idx, book in enumerate(books_data):
        try:
            if not isinstance(book, dict) or not book.get("title") or not book.get("author"):
                errors.append({"row": idx + 1, "error": "Brak tytulu lub autora"})
                continue
            book_doc = {
                "book_id": f"book_{uuid.uuid4().hex[:12]}",
                "title": str(book.get("title", "")).strip()[:300],
                "author": str(book.get("author", "")).strip()[:200],
                "description": str(book.get("description", "")).strip()[:5000],
                "image_url": str(book.get("image_url", "")).strip()[:1000] or "/images/book-placeholder.webp",
                "genre": normalize_genre(book.get("genre")),
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
            await db.books.insert_one(book_doc)
            created.append(book_doc["title"])
        except (ValueError, TypeError) as e:
            errors.append({"row": idx + 1, "error": str(e)})

    return {"created_count": len(created), "error_count": len(errors),
            "created_titles": created, "errors": errors}


# ============= LISTA ZYCZEN (zastepuje koszyk - ksiazek nie kupuje sie na stronie) =============

async def get_enriched_wishlist(request: Request, user_id: str) -> List[Dict[str, Any]]:
    doc = await db.wishlists.find_one({"user_id": user_id}, {"_id": 0})
    if not doc or not doc.get("items"):
        return []

    ids = [i["book_id"] for i in doc["items"]]
    books = await db.books.find({"book_id": {"$in": ids}}, {"_id": 0}).to_list(len(ids) or 1)
    by_id = {b["book_id"]: b for b in books}

    result, valid_items = [], []
    for item in doc["items"]:
        book = by_id.get(item["book_id"])
        if not book:
            continue  # ksiazka zostala usunieta z ksiegarni
        valid_items.append(item)
        result.append({
            "book_id": book["book_id"],
            "title": book["title"],
            "author": book.get("author", ""),
            "genre": normalize_genre(book.get("genre")),
            "image_url": absolute_image_url(request, book.get("image_url", "")),
            "added_at": item.get("added_at"),
        })

    if len(valid_items) != len(doc["items"]):
        await db.wishlists.update_one({"user_id": user_id}, {"$set": {"items": valid_items}})
    return result


@api_router.get("/wishlist")
async def get_wishlist(request: Request, user: User = Depends(require_auth)):
    return await get_enriched_wishlist(request, user.user_id)


@api_router.post("/wishlist")
async def add_to_wishlist(data: WishlistAdd, request: Request, user: User = Depends(require_auth)):
    book = await db.books.find_one({"book_id": data.book_id}, {"_id": 0, "book_id": 1})
    if not book:
        raise HTTPException(status_code=404, detail="Nie znaleziono ksiazki")

    doc = await db.wishlists.find_one({"user_id": user.user_id}, {"_id": 0})
    items = doc["items"] if doc else []
    if len(items) >= 500:
        raise HTTPException(status_code=400, detail="Lista zyczen jest pelna")
    if not any(i["book_id"] == data.book_id for i in items):
        items.append({"book_id": data.book_id, "added_at": datetime.now(timezone.utc).isoformat()})
        await db.wishlists.update_one(
            {"user_id": user.user_id},
            {"$set": {"items": items, "updated_at": datetime.now(timezone.utc).isoformat()}},
            upsert=True,
        )
    return await get_enriched_wishlist(request, user.user_id)


@api_router.delete("/wishlist/{book_id}")
async def remove_from_wishlist(book_id: str, request: Request, user: User = Depends(require_auth)):
    await db.wishlists.update_one(
        {"user_id": user.user_id},
        {"$pull": {"items": {"book_id": book_id}},
         "$set": {"updated_at": datetime.now(timezone.utc).isoformat()}},
    )
    return await get_enriched_wishlist(request, user.user_id)


# ============= MENU KAWIARNI (publiczne + edycja przez pracodawce) =============

@api_router.get("/menu")
async def get_menu():
    cats = await db.menu_categories.find({}, {"_id": 0}).sort("order", 1).to_list(200)
    return cats


@api_router.post("/menu/categories")
async def create_menu_category(data: MenuCategoryCreate, user: User = Depends(require_admin)):
    count = await db.menu_categories.count_documents({})
    if count >= 100:
        raise HTTPException(status_code=400, detail="Za duzo kategorii")
    doc = {
        "category_id": f"cat_{uuid.uuid4().hex[:12]}",
        "key": f"cat{uuid.uuid4().hex[:6]}",
        "label": data.label.strip(),
        "icon": data.icon or "UtensilsCrossed",
        "color": data.color or "from-amber-300/10 to-orange-500/5",
        "order": count,
        "items": [],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.menu_categories.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api_router.put("/menu/categories/{category_id}")
async def update_menu_category(category_id: str, data: MenuCategoryUpdate, user: User = Depends(require_admin)):
    update_set: Dict[str, Any] = {}
    if data.label is not None:
        update_set["label"] = data.label.strip()
    if data.icon is not None:
        update_set["icon"] = data.icon
    if data.order is not None:
        update_set["order"] = data.order
    if not update_set:
        raise HTTPException(status_code=400, detail="Brak danych do aktualizacji")
    result = await db.menu_categories.update_one({"category_id": category_id}, {"$set": update_set})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Nie znaleziono kategorii")
    return await db.menu_categories.find_one({"category_id": category_id}, {"_id": 0})


@api_router.delete("/menu/categories/{category_id}")
async def delete_menu_category(category_id: str, user: User = Depends(require_admin)):
    result = await db.menu_categories.delete_one({"category_id": category_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Nie znaleziono kategorii")
    return {"message": "Kategoria usunieta"}


@api_router.post("/menu/categories/{category_id}/items")
async def add_menu_item(category_id: str, data: MenuItemCreate, user: User = Depends(require_admin)):
    cat = await db.menu_categories.find_one({"category_id": category_id}, {"_id": 0})
    if not cat:
        raise HTTPException(status_code=404, detail="Nie znaleziono kategorii")
    if len(cat.get("items", [])) >= 200:
        raise HTTPException(status_code=400, detail="Za duzo pozycji w kategorii")
    item = {
        "item_id": f"item_{uuid.uuid4().hex[:12]}",
        "name": data.name.strip(),
        "price": data.price.strip(),
        "desc": (data.desc or "").strip(),
    }
    await db.menu_categories.update_one({"category_id": category_id}, {"$push": {"items": item}})
    return item


@api_router.put("/menu/categories/{category_id}/items/{item_id}")
async def update_menu_item(category_id: str, item_id: str, data: MenuItemCreate, user: User = Depends(require_admin)):
    result = await db.menu_categories.update_one(
        {"category_id": category_id, "items.item_id": item_id},
        {"$set": {
            "items.$.name": data.name.strip(),
            "items.$.price": data.price.strip(),
            "items.$.desc": (data.desc or "").strip(),
        }},
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Nie znaleziono pozycji")
    return {"message": "Pozycja zaktualizowana"}


@api_router.delete("/menu/categories/{category_id}/items/{item_id}")
async def delete_menu_item(category_id: str, item_id: str, user: User = Depends(require_admin)):
    result = await db.menu_categories.update_one(
        {"category_id": category_id},
        {"$pull": {"items": {"item_id": item_id}}},
    )
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Nie znaleziono pozycji")
    return {"message": "Pozycja usunieta"}


# ============= AKTUALNOSCI (spotkania autorskie itp.; dodaje wylacznie pracodawca) =============

def news_to_public(doc: Dict[str, Any], request: Request) -> Dict[str, Any]:
    if isinstance(doc.get("created_at"), str):
        doc["created_at"] = datetime.fromisoformat(doc["created_at"])
    images = list(doc.get("images") or [])
    if not images and doc.get("image_url"):  # starszy format: jedno zdjecie
        images = [doc["image_url"]]
    doc["images"] = [absolute_image_url(request, u) for u in images]
    return doc


def news_image_files(doc: Dict[str, Any]) -> List[str]:
    files = list(doc.get("images") or [])
    if doc.get("image_url"):
        files.append(doc["image_url"])
    return files


@api_router.get("/news", response_model=List[News])
async def get_news(request: Request):
    """Publiczne - widoczne dla wszystkich odwiedzajacych strone."""
    items = await db.news.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return [news_to_public(n, request) for n in items]


@api_router.get("/news/{news_id}", response_model=News)
async def get_news_item(news_id: str, request: Request):
    doc = await db.news.find_one({"news_id": news_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Nie znaleziono wpisu")
    return news_to_public(doc, request)


@api_router.post("/news/upload-image")
async def upload_news_image(request: Request, file: UploadFile = File(...), user: User = Depends(require_admin)):
    contents = await read_image_upload(file)
    relative_url = save_uploaded_image(contents)
    return {"image_url": relative_url, "absolute_url": absolute_image_url(request, relative_url)}


@api_router.post("/news", response_model=News)
async def create_news(data: NewsCreate, request: Request, user: User = Depends(require_admin)):
    doc = {
        "news_id": f"news_{uuid.uuid4().hex[:12]}",
        "title": data.title,
        "text": data.text,
        "images": data.images,
        "created_by": user.name,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.news.insert_one(doc)
    doc.pop("_id", None)
    return news_to_public(doc, request)


@api_router.put("/news/{news_id}", response_model=News)
async def update_news(news_id: str, data: NewsCreate, request: Request, user: User = Depends(require_admin)):
    old = await db.news.find_one({"news_id": news_id}, {"_id": 0})
    if not old:
        raise HTTPException(status_code=404, detail="Nie znaleziono wpisu")
    await db.news.update_one(
        {"news_id": news_id},
        {"$set": {"title": data.title, "text": data.text, "images": data.images},
         "$unset": {"image_url": ""}},
    )
    # usun z dysku zdjecia, ktore zostaly wyrzucone z wpisu
    for old_file in news_image_files(old):
        if old_file not in data.images:
            delete_from_cloudinary(old_file)
    fresh = await db.news.find_one({"news_id": news_id}, {"_id": 0})
    return news_to_public(fresh, request)


@api_router.delete("/news/{news_id}")
async def delete_news(news_id: str, user: User = Depends(require_admin)):
    old = await db.news.find_one({"news_id": news_id}, {"_id": 0})
    if not old:
        raise HTTPException(status_code=404, detail="Nie znaleziono wpisu")
    await db.news.delete_one({"news_id": news_id})
    for old_file in news_image_files(old):
        delete_from_cloudinary(old_file)
    return {"message": "Wpis usuniety"}


# ============= USTAWIENIA STRONY (godziny otwarcia) =============
# Jeden dokument w kolekcji site_settings (settings_id="hours"). Edytowalny wylacznie
# przez pracodawce w panelu; wyswietlany publicznie w Kontakt i na stronie glownej.

class BusinessHours(BaseModel):
    weekday: str = Field(min_length=1, max_length=60)  # pon.-pt.
    weekend: str = Field(min_length=1, max_length=60)  # sob.-niedz.

    @field_validator("weekday", "weekend")
    @classmethod
    def strip_hours(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Pole nie moze byc puste")
        return v


DEFAULT_HOURS = "10:00 - 21:00"
DEFAULT_BUSINESS_HOURS = {"weekday": DEFAULT_HOURS, "weekend": DEFAULT_HOURS}


@api_router.get("/settings/hours", response_model=BusinessHours)
async def get_business_hours():
    """Publiczne - uzywane w Kontakt i na stronie glownej."""
    doc = await db.site_settings.find_one({"settings_id": "hours"}, {"_id": 0})
    if not doc:
        return BusinessHours(**DEFAULT_BUSINESS_HOURS)
    return BusinessHours(weekday=doc.get("weekday") or DEFAULT_HOURS, weekend=doc.get("weekend") or DEFAULT_HOURS)


@api_router.put("/settings/hours", response_model=BusinessHours)
async def update_business_hours(data: BusinessHours, request: Request, user: User = Depends(require_admin)):
    await db.site_settings.update_one(
        {"settings_id": "hours"},
        {"$set": {"weekday": data.weekday, "weekend": data.weekend}},
        upsert=True,
    )
    await audit("hours_changed", request, user_id=user.user_id, email=user.email,
                weekday=data.weekday, weekend=data.weekend)
    return data


# ============= UZYTKOWNICY I ROLE (tylko pracodawca) =============

@api_router.get("/users", response_model=List[User])
async def get_users(user: User = Depends(require_admin)):
    users = await db.users.find({}, {"_id": 0, "password": 0}).to_list(2000)
    for u in users:
        if isinstance(u.get('created_at'), str):
            u['created_at'] = datetime.fromisoformat(u['created_at'])
    return users


@api_router.delete("/users/{user_id}")
async def delete_user(user_id: str, current_user: User = Depends(require_admin)):
    """Usun konto klienta (pracodawca nie moze usunac sam siebie)."""
    if user_id == current_user.user_id:
        raise HTTPException(status_code=400, detail="Nie mozesz usunac wlasnego konta")
    target = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if not target:
        raise HTTPException(status_code=404, detail="Nie znaleziono uzytkownika")
    if norm_email(target.get("email", "")) in STAFF_ROLES:
        raise HTTPException(status_code=400, detail="Nie mozna usunac konta pracodawcy zapisanego w kodzie")
    await db.users.delete_one({"user_id": user_id})
    await db.user_sessions.delete_many({"user_id": user_id})
    await db.wishlists.delete_many({"user_id": user_id})
    await audit("user_deleted", None, user_id=current_user.user_id, email=current_user.email, target=target.get("email"))
    return {"message": "Konto usuniete"}


@api_router.put("/users/{user_id}/role")
async def update_user_role(user_id: str, role: str, current_user: User = Depends(require_admin)):
    if role not in ["customer", "admin"]:
        raise HTTPException(status_code=400, detail="Nieprawidlowa rola")
    if user_id == current_user.user_id and role != "admin":
        raise HTTPException(status_code=400, detail="Nie mozesz odebrac sobie uprawnien pracodawcy")
    target = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if not target:
        raise HTTPException(status_code=404, detail="Nie znaleziono uzytkownika")
    if role == "customer" and norm_email(target.get("email", "")) in STAFF_ROLES:
        raise HTTPException(status_code=400, detail="To konto ma role zapisana w kodzie - nie mozna zdegradowac")
    await db.users.update_one({"user_id": user_id}, {"$set": {"role": role}})
    await audit("role_changed", None, user_id=current_user.user_id, email=current_user.email,
                target=target.get("email"), new_role=role)
    return {"message": "Rola zaktualizowana"}


# ---------------- MONTAZ ----------------
# Obrazy sa serwowane bezposrednio z Cloudinary (patrz save_uploaded_image), wiec nie
# ma tu juz lokalnego katalogu /api/uploads do montowania.
app.include_router(api_router)

cors_origins = [o.strip() for o in os.environ.get('CORS_ORIGINS', '').split(',') if o.strip()]
if not cors_origins:
    # bezpieczny domysl dla pracy lokalnej; na produkcji ustaw CORS_ORIGINS w .env
    cors_origins = ["http://localhost:3000", "http://127.0.0.1:3000"]

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=cors_origins,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)

STATE_CHANGING = {"POST", "PUT", "PATCH", "DELETE"}


@app.middleware("http")
async def csrf_origin_check(request: Request, call_next):
    """Ochrona CSRF: zadania zmieniajace dane musza pochodzic z naszej strony.
    Przegladarka zawsze dolacza naglowek Origin do zadan z innej witryny, wiec
    zadanie z cudzej strony jest odrzucane, nawet gdy ma ciasteczko sesji.
    Zadania bez Origin/Referer (skrypty, curl) przechodza - nie sa CSRF z przegladarki."""
    if request.method in STATE_CHANGING:
        origin = request.headers.get("origin")
        if not origin:
            referer = request.headers.get("referer")
            if referer:
                parsed = urlparse(referer)
                origin = f"{parsed.scheme}://{parsed.netloc}" if parsed.scheme and parsed.netloc else "null"
        if origin:
            same_host = urlparse(origin).netloc == request.headers.get("host")
            if origin not in cors_origins and not same_host:
                logger.warning("CSRF: odrzucono %s %s z origin=%s ip=%s", request.method,
                               clean_log(request.url.path), clean_log(origin), client_ip(request))
                return JSONResponse(status_code=403, content={"detail": "Niedozwolone zrodlo zadania"})
    return await call_next(request)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    if request.url.path.startswith("/api/"):
        response.headers.setdefault("Cache-Control", "no-store")  # odpowiedzi API z danymi konta nie ida do cache
    return response
