"""Zasiewanie przykladowych ksiazek (opcjonalne).
Konto pracodawcy tworzy sie samo przy pierwszym logowaniu/rejestracji
adresu z listy STAFF_ROLES w server.py (wartosc "admin") - nie ma zadnych domyslnych hasel.

Uruchomienie:  python seed.py
"""
import asyncio
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

client = AsyncIOMotorClient(os.environ.get('MONGO_URL', 'mongodb://localhost:27017'))
db = client[os.environ.get('DB_NAME', 'miedzywierszami')]

SAMPLE_BOOKS = [
    {"title": "Lalka", "author": "Boleslaw Prus",
     "description": "Klasyka polskiej literatury - historia Stanislawa Wokulskiego.",
     "genre": "Obyczajowe"},
    {"title": "Zbrodnia i kara", "author": "Fiodor Dostojewski",
     "description": "Psychologiczny dramat o winie i odkupieniu.",
     "genre": "Dramat"},
    {"title": "Maly Ksiaze", "author": "Antoine de Saint-Exupery",
     "description": "Ponadczasowa opowiesc dla malych i duzych.",
     "genre": "Dla dzieci i młodzieży"},
]


async def seed():
    if await db.books.count_documents({}) == 0:
        for b in SAMPLE_BOOKS:
            await db.books.insert_one({
                "book_id": f"book_{uuid.uuid4().hex[:12]}",
                "image_url": "/images/book-placeholder.webp",
                "created_at": datetime.now(timezone.utc).isoformat(),
                **b,
            })
        print(f"Dodano {len(SAMPLE_BOOKS)} przykladowe ksiazki.")
    else:
        print("Ksiazki juz istnieja - pomijam.")

if __name__ == "__main__":
    asyncio.run(seed())
