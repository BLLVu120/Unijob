"""Băm và kiểm tra mật khẩu (PBKDF2-SHA256, chỉ dùng thư viện chuẩn).

Chuỗi lưu trong DB có dạng: pbkdf2_sha256$<số vòng lặp>$<salt hex>$<hash hex>
"""

import hashlib
import hmac
import secrets

ALGORITHM = "pbkdf2_sha256"
ITERATIONS = 260_000


def hash_password(password: str, *, salt: str | None = None, iterations: int = ITERATIONS) -> str:
    """Băm mật khẩu kèm salt ngẫu nhiên (truyền salt cố định chỉ để test)."""
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), iterations)
    return f"{ALGORITHM}${iterations}${salt}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    """So mật khẩu người dùng nhập với chuỗi đã băm; chuỗi sai định dạng thì trả False."""
    try:
        algorithm, iterations, salt, expected = stored.split("$")
        if algorithm != ALGORITHM:
            return False
        digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), int(iterations))
    except (AttributeError, ValueError):
        return False
    return hmac.compare_digest(digest.hex(), expected)
