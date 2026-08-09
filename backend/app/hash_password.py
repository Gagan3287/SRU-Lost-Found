"""
One-off script to generate a bcrypt hash for ADMIN_PASSWORD_HASH in backend/.env.
Usage:
    python app/hash_password.py <your_password>
or run interactively:
    python app/hash_password.py
"""

import sys
import getpass
from passlib.context import CryptContext

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def main():
    if len(sys.argv) > 1:
        raw_password = sys.argv[1]
    else:
        raw_password = getpass.getpass("Enter password to hash: ")
        confirm = getpass.getpass("Confirm password: ")
        if raw_password != confirm:
            print("Error: Passwords do not match.")
            sys.exit(1)

    if not raw_password:
        print("Error: Password cannot be empty.")
        sys.exit(1)

    hashed = pwd_context.hash(raw_password)
    print("\nGenerated bcrypt hash:")
    print(hashed)
    print("\nCopy the hash above and set ADMIN_PASSWORD_HASH in your backend/.env file:")
    print(f'ADMIN_PASSWORD_HASH="{hashed}"')

if __name__ == "__main__":
    main()
