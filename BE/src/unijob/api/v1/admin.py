
from uuid import UUID

from fastapi import APIRouter
from pydantic import BaseModel

from unijob.db.admin import (
    get_admin_by_email,
    get_all_applications,
    get_all_candidates,
    get_all_employers,
    get_all_jobs,
    set_candidate_locked,
)
from unijob.db.connection import DB
from unijob.utils.password import verify_password

router = APIRouter(
    prefix="/admin",
    tags=["Admin"]
)

LOGIN_FAILED = "Sai email hoặc mật khẩu"


class AdminLoginRequest(BaseModel):
    email: str
    password: str


class CandidateLockRequest(BaseModel):
    candidate_id: UUID
    locked: bool


@router.post("/login")
def admin_login(body: AdminLoginRequest):
    """Đăng nhập cho quản trị viên. Trả về hồ sơ (không kèm mật khẩu)."""
    connection = DB().connect()
    if connection["status"] is False:
        return {"status": False, "error": connection["error"]}

    stmt = get_admin_by_email(connection["engine"], body.email.strip())
    if stmt["status"] is False:
        return {"status": False, "error": stmt["error"]}

    admin = stmt["admin"]
    # Sai email hay sai mật khẩu đều báo chung một lỗi, không lộ email nào tồn tại
    if not admin or not verify_password(body.password, admin["password"]):
        return {"status": False, "error": LOGIN_FAILED}

    admin.pop("password")
    return {"status": True, "admin": admin}


@router.get("/get_all_candidates")
def get_candidates():
    db = DB()
    connection = db.connect()
    engine = connection["engine"]

    stmt = get_all_candidates(engine)

    if stmt['status'] is False:
        return {
            "status": False,
            "error": stmt['error']
        }
    candidates = [dict(row._mapping) for row in stmt["candidates"]]
    return {
        "status": True,
        "candidates": candidates
    }

@router.get("/get_all_employers")
def get_employers():
    db = DB()
    connection = db.connect()
    engine = connection["engine"]

    stmt = get_all_employers(engine)

    if stmt['status'] is False:
        return {
            "status": False,
            "error": stmt['error']
        }
    employers = [dict(row._mapping) for row in stmt["employers"]]
    return {
        "status": True,
        "employers": employers
    }

@router.get("/get_all_jobs")
def get_jobs():
    db = DB()
    connection = db.connect()
    engine = connection["engine"]

    stmt = get_all_jobs(engine)

    if stmt['status'] is False:
        return {
            "status": False,
            "error": stmt['error']
        }
    jobs = [dict(row._mapping) for row in stmt["jobs"]]
    return {
        "status": True,
        "jobs": jobs
    }

@router.get("/get_all_applications")
def get_applications():
    db = DB()
    connection = db.connect()
    engine = connection["engine"]

    stmt = get_all_applications(engine)

    if stmt['status'] is False:
        return {
            "status": False,
            "error": stmt['error']
        }
    applications = [dict(row._mapping) for row in stmt["applications"]]
    return {
        "status": True,
        "applications": applications
    }


@router.post("/lock_candidate")
def lock_candidate(body: CandidateLockRequest):
    """Khóa (locked=true) hoặc mở khóa (locked=false) tài khoản ứng viên."""
    connection = DB().connect()
    if connection["status"] is False:
        return {"status": False, "error": connection["error"]}

    stmt = set_candidate_locked(connection["engine"], str(body.candidate_id), body.locked)
    if stmt["status"] is False:
        return {"status": False, "error": stmt["error"]}
    if stmt["candidate"] is None:
        return {"status": False, "error": "Không tìm thấy ứng viên"}

    return {"status": True, "candidate": stmt["candidate"]}
