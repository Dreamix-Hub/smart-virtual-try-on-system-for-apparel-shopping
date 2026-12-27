"""Make an account an admin, or take admin away. Run inside backend/:

    uv run python -m scripts.make_admin someone@example.com
    uv run python -m scripts.make_admin someone@example.com --revoke

The account must exist and have a verified email. Uses DATABASE_URL from .env. After the
first admin exists, admins can change roles from the admin pages too."""

import argparse
import asyncio

from sqlalchemy import select

from db.models import User, UserRole
from db.session import session_factory


async def main(email: str, revoke: bool) -> int:
    async with session_factory() as db:
        user = (await db.execute(select(User).where(User.email == email.strip().lower()))).scalar_one_or_none()
        if user is None:
            print(f"No account with the email {email}.")
            return 1
        if not user.is_email_verified:
            print(f"{user.email} hasn't verified their email yet. Verify it first.")
            return 1
        role = UserRole.USER if revoke else UserRole.ADMIN
        if user.role == role:
            print(f"{user.email} is already {'not an admin' if revoke else 'an admin'}.")
            return 0
        user.role = role
        await db.commit()
        print(f"{user.email} is {'no longer an admin' if revoke else 'now an admin'}.")
        return 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Make an account an admin (or take it away).")
    parser.add_argument("email")
    parser.add_argument("--revoke", action="store_true", help="make the account a normal user again")
    args = parser.parse_args()
    raise SystemExit(asyncio.run(main(args.email, args.revoke)))
