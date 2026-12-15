"""API quản trị (/v1/admin) và xác thực (/v1/verification)."""
import pytest

from unijob.api.v1 import admin as admin_api
from unijob.api.v1 import verification as verification_api
from unijob.db.admin import add_admin
from unijob.utils.password import hash_password
from unijob.verification import otp_store


@pytest.fixture
def admin_account(engine):
    assert add_admin(engine, "Quản trị", "Admin@Test.vn", hash_password("Unijob@123"))["status"] is True
    return {"email": "admin@test.vn", "password": "Unijob@123"}


def test_admin_login(client, admin_account):
    res = client.post("/v1/admin/login", json={"email": " ADMIN@test.vn ", "password": "Unijob@123"}).json()
    assert res["status"] is True
    assert res["admin"]["full_name"] == "Quản trị" and "password" not in res["admin"]


@pytest.mark.parametrize("email, password", [("admin@test.vn", "sai"), ("khong@co.vn", "Unijob@123")])
def test_admin_login_rejects(client, admin_account, email, password):
    res = client.post("/v1/admin/login", json={"email": email, "password": password}).json()
    assert res == {"status": False, "error": "Sai email hoặc mật khẩu"}


def test_add_admin_duplicate_email(engine, admin_account):
    assert add_admin(engine, "Khác", "Admin@Test.vn", "x")["status"] is False


def test_admin_lists(client, make_candidate, make_employer, make_job):
    c, e = make_candidate(), make_employer()
    job = make_job(e["emp_id"])
    client.post("/v1/application/add", json={
        "job_id": job["job_id"], "candidate_id": c["candidate_id"], "cv_url": "/cv/a.pdf"
    })
    for path, key in [("get_all_candidates", "candidates"), ("get_all_employers", "employers"),
                      ("get_all_jobs", "jobs"), ("get_all_applications", "applications")]:
        res = client.get(f"/v1/admin/{path}").json()
        assert res["status"] is True and len(res[key]) == 1, path


def test_lock_candidate(client, make_candidate):
    c = make_candidate()
    res = client.post("/v1/admin/lock_candidate", json={"candidate_id": c["candidate_id"], "locked": True}).json()
    assert res["status"] is True and res["candidate"]["is_locked"] is True
    after = client.get("/v1/candidate/get_by_email", params={"email": c["email"]}).json()["candidate"]
    assert after["is_locked"] is True

    res = client.post("/v1/admin/lock_candidate", json={"candidate_id": c["candidate_id"], "locked": False}).json()
    assert res["candidate"]["is_locked"] is False


def test_lock_candidate_errors(client):
    missing = "00000000-0000-0000-0000-000000000000"
    res = client.post("/v1/admin/lock_candidate", json={"candidate_id": missing, "locked": True}).json()
    assert res == {"status": False, "error": "Không tìm thấy ứng viên"}
    assert client.post("/v1/admin/lock_candidate", json={"candidate_id": "abc", "locked": True}).status_code == 422


@pytest.mark.parametrize("path, fn", [
    ("get_all_candidates", "get_all_candidates"), ("get_all_employers", "get_all_employers"),
    ("get_all_jobs", "get_all_jobs"), ("get_all_applications", "get_all_applications"),
])
def test_admin_lists_report_db_errors(client, monkeypatch, path, fn):
    monkeypatch.setattr(admin_api, fn, lambda engine: {"status": False, "error": "lỗi"})
    assert client.get(f"/v1/admin/{path}").json() == {"status": False, "error": "lỗi"}


def test_admin_endpoints_report_db_errors(client, monkeypatch):
    monkeypatch.setattr(admin_api, "get_admin_by_email", lambda engine, email: {"status": False, "error": "lỗi"})
    assert client.post("/v1/admin/login", json={"email": "a", "password": "b"}).json()["error"] == "lỗi"
    monkeypatch.setattr(admin_api, "set_candidate_locked", lambda *a: {"status": False, "error": "lỗi"})
    body = {"candidate_id": "00000000-0000-0000-0000-000000000000", "locked": True}
    assert client.post("/v1/admin/lock_candidate", json=body).json()["error"] == "lỗi"


def test_admin_endpoints_report_connection_errors(client, monkeypatch):
    class BrokenDB:
        def connect(self):
            return {"status": False, "error": "không kết nối được"}

    monkeypatch.setattr(admin_api, "DB", BrokenDB)
    assert client.post("/v1/admin/login", json={"email": "a", "password": "b"}).json()["error"] == "không kết nối được"
    body = {"candidate_id": "00000000-0000-0000-0000-000000000000", "locked": True}
    assert client.post("/v1/admin/lock_candidate", json=body).json()["error"] == "không kết nối được"


# ─── Xác thực: OTP email ─────────────────────────────────────────

def test_send_and_verify_otp(client, monkeypatch):
    sent = {}

    def fake_send(email, otp):
        sent[email] = otp
        return {"success": True, "message": "ok"}

    monkeypatch.setattr(verification_api.verifier, "send_email_otp", fake_send)
    res = client.post("/v1/verification/send_otp", json={"email": "ntd@test.vn"}).json()
    assert res["status"] is True and "ntd@test.vn" in res["message"]

    wrong = client.post("/v1/verification/verify_otp", json={"email": "ntd@test.vn", "otp": "000000x"}).json()
    assert wrong == {"status": False, "error": "Mã OTP không hợp lệ hoặc đã hết hạn"}
    ok = client.post("/v1/verification/verify_otp", json={"email": "ntd@test.vn", "otp": sent["ntd@test.vn"]}).json()
    assert ok["status"] is True


def test_send_otp_failure_discards_code(client, monkeypatch):
    monkeypatch.setattr(
        verification_api.verifier, "send_email_otp",
        lambda email, otp: {"success": False, "message": "SendGrid lỗi"},
    )
    res = client.post("/v1/verification/send_otp", json={"email": "loi@test.vn"}).json()
    assert res == {"status": False, "error": "SendGrid lỗi"}
    assert "loi@test.vn" not in otp_store._store
