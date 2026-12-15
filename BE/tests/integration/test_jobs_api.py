"""API tin tuyển dụng (/v1/job) và hồ sơ ứng tuyển (/v1/application)."""
import io
from datetime import date, timedelta

import pytest

from unijob.api.v1 import application as application_api

BAD_ID = "khong-phai-uuid"
MISSING_ID = "00000000-0000-0000-0000-000000000000"


# ─── Tin tuyển dụng ───────────────────────────────────────────────────────────

def test_job_add_get_update_delete(client, make_employer, make_job):
    e = make_employer()
    job = make_job(e["emp_id"], title="Barista ca tối")
    assert job["is_active"] is True

    got = client.get("/v1/job/get_by_id", params={"id": job["job_id"]}).json()
    assert got["status"] is True and got["job"]["title"] == "Barista ca tối"

    res = client.post("/v1/job/update", json={"job_id": job["job_id"], "is_active": False, "salary_max": 40000}).json()
    assert res == {"status": True, "message": "Job updated successfully"}
    got = client.get("/v1/job/get_by_id", params={"id": job["job_id"]}).json()["job"]
    assert got["is_active"] is False and got["salary_max"] == 40000

    assert client.delete("/v1/job/delete", params={"job_id": job["job_id"]}).json()["status"] is True
    assert client.get("/v1/job/get_by_id", params={"id": job["job_id"]}).json() == {
        "status": False, "error": "Job not found"
    }
    assert client.delete("/v1/job/delete", params={"job_id": job["job_id"]}).json() == {
        "status": False, "error": "Job not found"
    }


def test_job_errors(client, make_employer, job_data):
    e = make_employer()
    # job_type không hợp lệ → vi phạm CHECK
    res = client.post("/v1/job/add", json=job_data(e["emp_id"], job_type="khac")).json()
    assert res["status"] is False
    assert client.get("/v1/job/get_by_id", params={"id": BAD_ID}).json()["status"] is False
    assert client.get("/v1/job/get_by_emp_id", params={"emp_id": BAD_ID}).json()["status"] is False
    assert client.delete("/v1/job/delete", params={"job_id": BAD_ID}).json()["status"] is False
    assert client.post("/v1/job/update", json={"job_id": BAD_ID, "title": "x"}).json()["status"] is False


def test_job_update_requires_job_id():
    from unijob.db.job import update_job

    class FakeEngine:
        def begin(self):
            from contextlib import nullcontext
            return nullcontext(None)

    assert update_job(FakeEngine(), {"title": "x"})["status"] is False


def test_job_search_filters_and_sorts(client, make_employer, make_job):
    e = make_employer(emp_name="Cà Phê Mây")
    make_job(e["emp_id"], title="Phục vụ quán cà phê", salary_max=30000, location="Quận 1, TP. Hồ Chí Minh")
    make_job(e["emp_id"], title="Gia sư Toán", salary_max=80000, job_type="remote", location="Hà Nội")
    make_job(e["emp_id"], title="Tin đã đóng", is_active=False)
    make_job(e["emp_id"], title="Tin hết hạn", expiry_date=str(date.today() - timedelta(days=1)))

    def search(**params):
        res = client.get("/v1/job/search", params=params).json()
        assert res["status"] is True and res["count"] == len(res["jobs"])
        return [j["title"] for j in res["jobs"]]

    # Tin đóng / hết hạn không hiện
    assert sorted(search()) == ["Gia sư Toán", "Phục vụ quán cà phê"]
    # Không phân biệt dấu, tìm cả theo tên công ty
    assert search(keyword="phuc vu") == ["Phục vụ quán cà phê"]
    assert sorted(search(keyword="may")) == ["Gia sư Toán", "Phục vụ quán cà phê"]
    assert search(location="ho chi minh") == ["Phục vụ quán cà phê"]
    assert search(salary_min=50000) == ["Gia sư Toán"]
    assert search(job_type="remote") == ["Gia sư Toán"]
    assert search(sort_by="salary") == ["Gia sư Toán", "Phục vụ quán cà phê"]
    assert len(search(limit=1)) == 1


def test_job_search_validates_query(client):
    assert client.get("/v1/job/search", params={"limit": 0}).status_code == 422
    assert client.get("/v1/job/search", params={"salary_min": -1}).status_code == 422


def test_job_search_db_error(client, monkeypatch):
    from unijob.api.v1 import job as job_api
    monkeypatch.setattr(job_api, "search_job", lambda engine, criteria: {"status": False, "error": "lỗi"})
    assert client.get("/v1/job/search").json() == {"status": False, "error": "lỗi"}


# ─── Hồ sơ ứng tuyển ─────────────────────────────────────────────────────────

@pytest.fixture
def applied(client, make_candidate, make_employer, make_job):
    c, e = make_candidate(), make_employer()
    job = make_job(e["emp_id"])
    res = client.post("/v1/application/add", json={
        "job_id": job["job_id"], "candidate_id": c["candidate_id"], "cv_url": "/src/store/cv/a.pdf"
    }).json()
    assert res == {"status": True, "message": "Application added successfully"}
    return c, e, job


def test_application_list_and_update_status(client, applied):
    c, _, job = applied
    by_job = client.get("/v1/application/get_by_job_id", params={"job_id": job["job_id"]}).json()
    app = by_job["applications"][0]
    assert app["status"] == "submitted"
    by_c = client.get("/v1/application/get_by_candidate_id", params={"candidate_id": c["candidate_id"]}).json()
    assert by_c["applications"][0]["application_id"] == app["application_id"]

    res = client.post("/v1/application/update_status", json={
        "application_id": app["application_id"], "status": "recruited"
    }).json()
    assert res["status"] is True
    by_job = client.get("/v1/application/get_by_job_id", params={"job_id": job["job_id"]}).json()
    assert by_job["applications"][0]["status"] == "recruited"


def test_application_errors(client, applied):
    assert client.post("/v1/application/add", json={"job_id": BAD_ID}).json()["status"] is False
    assert client.get("/v1/application/get_by_job_id", params={"job_id": BAD_ID}).json()["status"] is False
    res = client.get("/v1/application/get_by_candidate_id", params={"candidate_id": BAD_ID}).json()
    assert res["status"] is False
    res = client.post("/v1/application/update_status", json={"application_id": MISSING_ID, "status": "rejected"})
    assert res.json() == {"status": False, "error": "Application not found"}
    # Trạng thái ngoài danh sách cho phép → vi phạm CHECK
    res = client.post("/v1/application/update_status", json={"application_id": BAD_ID, "status": "xyz"})
    assert res.json()["status"] is False


@pytest.fixture
def upload_dir(tmp_path, monkeypatch):
    monkeypatch.setattr(application_api, "UPLOAD_DIR", str(tmp_path))
    return tmp_path


def test_upload_cv_saves_pdf(client, upload_dir):
    res = client.post("/v1/application/upload_cv", files={"cv": ("cv.pdf", io.BytesIO(b"%PDF-1.4"), "application/pdf")})
    body = res.json()
    assert res.status_code == 200 and body["status"] is True
    assert body["cv_url"].startswith("/src/store/cv/") and body["cv_url"].endswith(".pdf")
    saved = list(upload_dir.iterdir())
    assert len(saved) == 1 and saved[0].read_bytes() == b"%PDF-1.4"


def test_upload_cv_rejects_non_pdf_and_large_file(client, upload_dir, monkeypatch):
    res = client.post("/v1/application/upload_cv", files={"cv": ("cv.docx", io.BytesIO(b"x"), "application/msword")})
    assert res.status_code == 500 and "Only PDF" in res.json()["error"]

    monkeypatch.setattr(application_api, "MAX_FILE_SIZE", 3)
    res = client.post("/v1/application/upload_cv", files={"cv": ("cv.pdf", io.BytesIO(b"1234"), "application/pdf")})
    assert res.status_code == 500 and "too large" in res.json()["error"]
    assert list(upload_dir.iterdir()) == []
