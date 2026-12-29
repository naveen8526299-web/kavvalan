"""CLI utility to inspect the local mock blockchain registry integrity."""

from backend.app.database.session import SessionLocal, init_db
from backend.app.services.blockchain_service import verify_chain_integrity


def main() -> None:
    init_db()
    db = SessionLocal()
    try:
        result = verify_chain_integrity(db)
        print("KAAVAL Scam Fingerprint Registry Status")
        for key, value in result.items():
            print(f"  {key}: {value}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
