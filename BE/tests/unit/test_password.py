"""Unit test cho băm / kiểm tra mật khẩu (src/unijob/utils/password.py)."""

from unijob.utils.password import hash_password, verify_password


def test_hash_has_expected_format():
    algorithm, iterations, salt, digest = hash_password("Unijob@123").split("$")
    assert algorithm == "pbkdf2_sha256"
    assert int(iterations) > 0
    assert salt and digest


def test_same_password_gets_different_salt():
    assert hash_password("Unijob@123") != hash_password("Unijob@123")


def test_verify_correct_password():
    assert verify_password("Unijob@123", hash_password("Unijob@123"))


def test_verify_wrong_password():
    assert not verify_password("sai-mat-khau", hash_password("Unijob@123"))


def test_hash_is_deterministic_with_fixed_salt():
    a = hash_password("123456", salt="abc", iterations=1000)
    b = hash_password("123456", salt="abc", iterations=1000)
    assert a == b


def test_verify_rejects_malformed_or_plaintext_value():
    assert not verify_password("123456", "123456")
    assert not verify_password("123456", "")
    assert not verify_password("123456", None)
    assert not verify_password("123456", "md5$1$salt$hash")
