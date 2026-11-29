"""JEDNORAZOWE SPRZATANIE BAZY UZYTKOWNIKOW.

Usuwa z bazy WSZYSTKIE konta uzytkownikow OPROCZ adresow podanych w zmiennej
srodowiskowej KEEP_EMAILS (po przecinku), np.:
  KEEP_EMAILS="jan@example.com,anna@example.com" python cleanup_users.py
oraz czysci role pracodawcow (staff_roles) nienalezace do tych adresow.
Usuwa tez sesje i listy zyczen skasowanych kont.

Uruchomienie:  python cleanup_users.py
(poprosi o potwierdzenie - wpisz TAK)
"""
import asyncio
import os
from pathlib import Path
from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

KEEP_EMAILS = {e.strip().lower() for e in os.environ.get("KEEP_EMAILS", "").split(",") if e.strip()}
if not KEEP_EMAILS:
    raise SystemExit("Podaj adresy do zachowania w zmiennej KEEP_EMAILS (po przecinku) - inaczej skasowane zostaloby wszystko.")

client = AsyncIOMotorClient(os.environ.get('MONGO_URL', 'mongodb://localhost:27017'))
db = client[os.environ.get('DB_NAME', 'miedzywierszami')]


async def main():
    users = await db.users.find({}, {"_id": 0, "user_id": 1, "email": 1, "name": 1}).to_list(10000)
    to_delete = [u for u in users if (u.get("email") or "").lower().strip() not in KEEP_EMAILS]
    keep = [u for u in users if (u.get("email") or "").lower().strip() in KEEP_EMAILS]

    print(f"Kont w bazie: {len(users)}")
    print(f"Zostana:      {[u['email'] for u in keep] or 'brak (utworza sie przy logowaniu)'}")
    print(f"Do usuniecia: {len(to_delete)}")
    for u in to_delete:
        print(f"  - {u.get('email')} ({u.get('name')})")

    if not to_delete:
        print("Nic do usuniecia.")
    else:
        answer = input("\nNa pewno usunac te konta? Wpisz TAK: ")
        if answer.strip().upper() != "TAK":
            print("Anulowano.")
            return
        ids = [u["user_id"] for u in to_delete]
        r1 = await db.users.delete_many({"user_id": {"$in": ids}})
        r2 = await db.user_sessions.delete_many({"user_id": {"$in": ids}})
        r3 = await db.wishlists.delete_many({"user_id": {"$in": ids}})
        print(f"Usunieto kont: {r1.deleted_count}, sesji: {r2.deleted_count}, list zyczen: {r3.deleted_count}")

    # role pracodawcow (baza) - zostaw tylko te dwa adresy
    r4 = await db.staff_roles.delete_many({"email": {"$nin": list(KEEP_EMAILS)}})
    print(f"Usunieto rol pracodawcow (z bazy): {r4.deleted_count}")
    print("Gotowe.")

if __name__ == "__main__":
    asyncio.run(main())
