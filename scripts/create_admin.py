#!/usr/bin/env python3
"""Create the main administrator account, or reset its password.

Usage:
    python scripts/create_admin.py --email you@company.com --company "شركتي"
    python scripts/create_admin.py --email you@company.com --company "شركتي" --password 'S3cret!Pass'

With no ``--password`` a strong one is generated and printed once. The account
is idempotent: running it again for an existing email resets that password and
unlocks the account instead of failing, which is what you want when you are
locked out of a deployment you own.

The company is provisioned the same way sign-up provisions it, so the new admin
lands on a working chart of accounts rather than an empty shell.
"""
from __future__ import annotations

import argparse
import pathlib
import secrets
import string
import sys
from datetime import UTC, datetime

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))

from sqlalchemy import select

from app.core.security import hash_password
from app.db.models import Company, Membership, User
from app.db.session import SessionLocal
from app.services.onboarding import provision_company


def generate_password(length: int = 20) -> str:
    """A password that satisfies the API rules and is safe to paste in a shell."""
    alphabet = string.ascii_letters + string.digits + "!@#%^&*-_=+"
    while True:
        candidate = "".join(secrets.choice(alphabet) for _ in range(length))
        if (
            any(c.islower() for c in candidate)
            and any(c.isupper() for c in candidate)
            and any(c.isdigit() for c in candidate)
            and any(c in "!@#%^&*-_=+" for c in candidate)
        ):
            return candidate


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--email", required=True, help="login email of the administrator")
    parser.add_argument("--company", required=True, help="company name to create if missing")
    parser.add_argument("--password", help="password to set; generated when omitted")
    parser.add_argument("--full-name", default="مدير النظام", help="display name")
    args = parser.parse_args()

    email = args.email.strip().lower()
    password = args.password or generate_password()
    if len(password) < 8:
        print("error: password must be at least 8 characters", file=sys.stderr)
        return 2

    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == email))
        created_user = user is None
        if user is None:
            user = User(email=email, full_name=args.full_name, password_hash=hash_password(password))
            db.add(user)
            db.flush()
        else:
            # A reset must also clear the lockout, or the new password is
            # rejected for another fifteen minutes.
            user.password_hash = hash_password(password)
            user.failed_login_count = 0
            user.locked_until = None
            user.is_active = True

        membership = db.scalar(
            select(Membership).where(
                Membership.user_id == user.id, Membership.is_active.is_(True)
            )
        )
        created_company = False
        if membership is None:
            company = db.scalar(select(Company).where(Company.name == args.company))
            if company is None:
                company = Company(
                    name=args.company,
                    legal_name=args.company,
                    country="EG",
                    base_currency="EGP",
                )
                provision_company(db, company=company, owner_id=user.id, role="owner")
                created_company = True
            else:
                db.add(Membership(user_id=user.id, company_id=company.id, role="owner"))
        db.commit()

        print("=" * 62)
        print("  MS-Factory — main administrator")
        print("=" * 62)
        print(f"  email    : {email}")
        print(f"  password : {password}")
        print(f"  company  : {membership.company.name if membership else args.company}")
        print(f"  user     : {'created' if created_user else 'updated (password reset)'}")
        if created_company:
            print("  chart    : provisioned (31 accounts)")
        print(f"  at       : {datetime.now(UTC):%Y-%m-%d %H:%M UTC}")
        print("=" * 62)
        if created_user or not args.password:
            print("  Save the password now; it is not stored in readable form.")
        return 0
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
