"""Khởi tạo database cho BE mà không cần Docker.

Đọc thông tin kết nối từ BE/.env (DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD),
tạo database nếu chưa có, rồi chạy src/unijob/db/schema.sql. Thêm --seed để nạp dữ liệu mẫu.
Chạy lại nhiều lần không sao (schema và seed đều dùng IF NOT EXISTS / ON CONFLICT).

Cần cài project trước (pip install -e ".[dev]") để import được package unijob.

Chạy (từ thư mục BE):
    python scripts/init_db.py
    python scripts/init_db.py --seed
"""

import argparse
import sys
from contextlib import closing
from pathlib import Path

import psycopg2
from psycopg2 import sql

from unijob.db.connection import DB

BE_DIR = Path(__file__).resolve().parent.parent
SCHEMA_FILE = BE_DIR / "src" / "unijob" / "db" / "schema.sql"
SEED_FILE = BE_DIR / "scripts" / "seed.sql"


def connect(db, database):
    conn = psycopg2.connect(
        host=db.host, port=db.port, dbname=database, user=db.user, password=db.password
    )
    conn.autocommit = True
    return conn


def create_database_if_missing(db):
    # Kết nối vào database mặc định "postgres" để tạo database của dự án
    # closing() thay cho "with conn": "with conn" của psycopg2 mở transaction, CREATE DATABASE sẽ lỗi
    with closing(connect(db, "postgres")) as conn, conn.cursor() as cur:
        cur.execute("SELECT 1 FROM pg_database WHERE datname = %s", (db.database,))
        if cur.fetchone():
            print(f"Database '{db.database}' đã có sẵn.")
            return
        cur.execute(sql.SQL("CREATE DATABASE {} ENCODING 'UTF8'").format(sql.Identifier(db.database)))
        print(f"Đã tạo database '{db.database}'.")


def run_sql_file(db, path):
    with closing(connect(db, db.database)) as conn, conn.cursor() as cur:
        cur.execute(path.read_text(encoding="utf-8"))
    print(f"Đã chạy {path.relative_to(BE_DIR)}.")


def main():
    parser = argparse.ArgumentParser(description="Khởi tạo database cho Unijob BE.")
    parser.add_argument("--seed", action="store_true", help="nạp thêm dữ liệu mẫu (scripts/seed.sql)")
    args = parser.parse_args()

    db = DB()
    print(f"Kết nối PostgreSQL tại {db.host}:{db.port} với user '{db.user}'.")
    try:
        create_database_if_missing(db)
        run_sql_file(db, SCHEMA_FILE)
        if args.seed:
            run_sql_file(db, SEED_FILE)
    except psycopg2.Error as error:
        print(f"Lỗi: {error}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
