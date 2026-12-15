"""Tạo tài khoản quản trị viên (bảng admins), mật khẩu được băm trước khi lưu.

Đọc thông tin kết nối DB từ BE/.env. Mật khẩu được hỏi khi chạy (không hiện trên màn hình).

Chạy (từ thư mục BE):
    python scripts/create_admin.py --email admin@unijob.vn --name "Quản trị viên"
"""

import argparse
import getpass
import sys

from unijob.db.admin import add_admin
from unijob.db.connection import DB
from unijob.utils.password import hash_password


def main():
    parser = argparse.ArgumentParser(description="Tạo tài khoản quản trị viên.")
    parser.add_argument("--email", required=True)
    parser.add_argument("--name", required=True, help="họ tên hiển thị")
    args = parser.parse_args()

    password = getpass.getpass("Mật khẩu: ")
    if len(password) < 6:
        sys.exit("Lỗi: mật khẩu cần ít nhất 6 ký tự.")
    if password != getpass.getpass("Nhập lại mật khẩu: "):
        sys.exit("Lỗi: hai lần nhập mật khẩu không khớp.")

    connection = DB().connect()
    if connection["status"] is False:
        sys.exit(f"Lỗi kết nối DB: {connection['error']}")

    result = add_admin(connection["engine"], args.name.strip(), args.email.strip().lower(), hash_password(password))
    if result["status"] is False:
        sys.exit(f"Lỗi: {result['error']}")
    print(f"Đã tạo tài khoản quản trị viên {args.email}.")


if __name__ == "__main__":
    main()
