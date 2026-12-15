"""Hạ tầng test tích hợp: gọi API thật (FastAPI TestClient) trên PostgreSQL thật.

Dữ liệu test nằm trong schema riêng `unijob_test` của database đang cấu hình ở BE/.env
(unijob_user không có quyền tạo database mới, nhưng tạo được schema trong database của mình).
Mọi kết nối psycopg2/SQLAlchemy đọc biến môi trường PGOPTIONS của libpq, nên chỉ cần đặt
search_path = unijob_test, public là toàn bộ code trong app tự dùng schema test.

Không kết nối được PostgreSQL → bỏ qua (skip) toàn bộ test tích hợp, test unit vẫn chạy.
"""
import importlib.util
import os
from contextlib import closing
from pathlib import Path

import psycopg2
import pytest
from psycopg2 import sql

TEST_SCHEMA = "unijob_test"
# Đặt trước khi tạo bất kỳ kết nối nào: libpq áp dụng cho mọi kết nối mới
os.environ["PGOPTIONS"] = f"-c search_path={TEST_SCHEMA},public"

BE_DIR = Path(__file__).resolve().parents[2]
TABLES = (
    "feedbacks", "interviews", "applications", "jobs", "messages",
    "transactions", "candidates", "employers", "admins",
)


def _load_init_db():
    spec = importlib.util.spec_from_file_location("init_db", BE_DIR / "scripts" / "init_db.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@pytest.fixture(scope="session")
def test_db():
    """Tạo schema test + bảng (chạy schema.sql). Trả về đối tượng DB() đang trỏ vào database."""
    from unijob.db.connection import DB

    init_db = _load_init_db()
    db = DB()
    try:
        with closing(init_db.connect(db, db.database)) as conn, conn.cursor() as cur:
            cur.execute(sql.SQL("CREATE SCHEMA IF NOT EXISTS {}").format(sql.Identifier(TEST_SCHEMA)))
        init_db.run_sql_file(db, init_db.SCHEMA_FILE)
    except psycopg2.OperationalError as error:
        pytest.skip(f"Không kết nối được PostgreSQL, bỏ qua test tích hợp: {error}")
    return db


@pytest.fixture(autouse=True)
def clean_tables(test_db):
    """Xóa sạch dữ liệu trước mỗi test — chỉ khi chắc chắn đang ở schema test."""
    from unijob.db.connection import DB

    with closing(psycopg2.connect(
        host=test_db.host, port=test_db.port, dbname=test_db.database,
        user=test_db.user, password=test_db.password,
    )) as conn, conn.cursor() as cur:
        conn.autocommit = True
        cur.execute("SELECT current_schema()")
        assert cur.fetchone()[0] == TEST_SCHEMA, "Không ở schema test — dừng để không xóa dữ liệu thật"
        cur.execute(sql.SQL("TRUNCATE {} CASCADE").format(
            sql.SQL(", ").join(sql.Identifier(TEST_SCHEMA, t) for t in TABLES)
        ))
    assert DB().database == test_db.database


@pytest.fixture(scope="session")
def client(test_db):
    from fastapi.testclient import TestClient

    from unijob.api.main import app
    return TestClient(app)


@pytest.fixture
def engine(test_db):
    eng = test_db.connect()["engine"]
    yield eng
    eng.dispose()


# ─── Dữ liệu mẫu ───────────────────────────────────────────────────────────────

_counter = iter(range(1, 10**6))


def candidate_payload(**overrides):
    n = next(_counter)
    data = {
        "full_name": f"Ứng viên {n}", "dob": "2004-03-12", "gender": "male",
        "email": f"uv{n}@test.vn", "password": "pw123456", "phone_number": f"09{n:08d}",
        "address": "Quận 1, TP.HCM",
    }
    data.update(overrides)
    return data


def employer_payload(**overrides):
    n = next(_counter)
    data = {
        "emp_name": f"Công ty {n}", "address": "Quận 3, TP.HCM", "website": "https://cty.vn",
        "email": f"ntd{n}@test.vn", "password": "pw123456",
        "phone_number": f"08{n:08d}", "description": "Mô tả", "field": "F&B", "scope": "10-50",
        "representative_name": "Đại diện",
    }
    data.update(overrides)
    return data


def job_payload(employer_id, **overrides):
    n = next(_counter)
    data = {
        "employer_id": employer_id, "title": f"Nhân viên phục vụ {n}", "description": "Phục vụ bàn",
        "salary_min": 25000, "salary_max": 30000, "location": "Quận 1, TP.HCM",
        "job_type": "offline", "experience": 0, "num_slot": 2,
    }
    data.update(overrides)
    return data


# Test cần payload để tự gọi API thì nhận các fixture này (không import từ conftest)
@pytest.fixture
def candidate_data():
    return candidate_payload


@pytest.fixture
def employer_data():
    return employer_payload


@pytest.fixture
def job_data():
    return job_payload


@pytest.fixture
def make_candidate(client):
    def make(**overrides):
        data = candidate_payload(**overrides)
        assert client.post("/v1/candidate/add", json=data).json()["status"] is True
        return client.get("/v1/candidate/get_by_email", params={"email": data["email"]}).json()["candidate"]
    return make


@pytest.fixture
def make_employer(client):
    def make(**overrides):
        data = employer_payload(**overrides)
        assert client.post("/v1/employer/add", json=data).json()["status"] is True
        return client.get("/v1/employer/get_by_email", params={"email": data["email"]}).json()["employer"]
    return make


@pytest.fixture
def make_job(client):
    def make(employer_id, **overrides):
        data = job_payload(employer_id, **overrides)
        res = client.post("/v1/job/add", json=data).json()
        assert res["status"] is True, res
        jobs = client.get("/v1/job/get_by_emp_id", params={"emp_id": employer_id}).json()["jobs"]
        return next(j for j in jobs if j["title"] == data["title"])
    return make
