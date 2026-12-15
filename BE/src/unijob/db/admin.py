import logging

from sqlalchemy import text

logger = logging.getLogger(__name__)


### QUERY--------------------------------------------------------------------------------
def get_all_employers(engine):
    """Retrieve all employers from the database."""
    try:
        with engine.connect() as connection:
            query = text("SELECT * FROM employers")
            result = connection.execute(query)
            return {
                "status": True,
                "employers": result.fetchall()
            }
    except Exception as error:
        return {
            "status": False,
            "error": str(error)
        }

def get_all_candidates(engine):
    """Retrieve all candidates from the database."""
    try:
        with engine.connect() as connection:
            query = text("SELECT * FROM candidates")
            result = connection.execute(query)
            return {
                "status": True,
                "candidates": result.fetchall()
            }
    except Exception as error:
        logger.error("Error retrieving candidates: %s", error)
        return {
            "status": False,
            "error": str(error)}

def get_all_jobs(engine):
    """Retrieve all jobs from the database."""
    try:
        with engine.connect() as connection:
            query = text("SELECT * FROM jobs")
            result = connection.execute(query)
            return {
                "status": True,
                "jobs": result.fetchall()
            }
    except Exception as error:
        logger.error("Error retrieving jobs: %s", error)
        return {
            "status": False,
            "error": str(error)}

def get_all_applications(engine):
    """Retrieve all applications from the database."""
    try:
        with engine.connect() as connection:
            query = text("SELECT * FROM applications")
            result = connection.execute(query)
            return {
                "status": True,
                "applications": result.fetchall()
            }
    except Exception as error:
        logger.error("Error retrieving applications: %s", error)
        return {
            "status": False,
            "error": str(error)}


### ADMIN ACCOUNT--------------------------------------------------------------------------
def add_admin(engine, full_name: str, email: str, password_hash: str) -> dict:
    """Thêm tài khoản quản trị viên (password_hash đã băm sẵn)."""
    try:
        with engine.begin() as connection:
            connection.execute(
                text("INSERT INTO admins (full_name, email, password) VALUES (:full_name, :email, :password)"),
                {"full_name": full_name, "email": email, "password": password_hash},
            )
        return {"status": True}
    except Exception as error:
        return {"status": False, "error": str(error)}


def get_admin_by_email(engine, email: str) -> dict:
    """Lấy tài khoản quản trị viên theo email (không phân biệt hoa thường); admin = None nếu không có."""
    try:
        with engine.connect() as connection:
            row = connection.execute(
                text("SELECT * FROM admins WHERE LOWER(email) = LOWER(:email)"),
                {"email": email},
            ).fetchone()
        return {"status": True, "admin": dict(row._mapping) if row else None}
    except Exception as error:
        return {"status": False, "error": str(error)}


def set_candidate_locked(engine, candidate_id: str, locked: bool) -> dict:
    """Khóa / mở khóa tài khoản ứng viên. Trả về {"status", "candidate": dict | None}."""
    try:
        with engine.begin() as connection:
            row = connection.execute(
                text(
                    "UPDATE candidates SET is_locked = :locked, updated_at = CURRENT_TIMESTAMP "
                    "WHERE candidate_id = :candidate_id "
                    "RETURNING candidate_id, email, is_locked, updated_at"
                ),
                {"locked": locked, "candidate_id": candidate_id},
            ).fetchone()
            return {"status": True, "candidate": dict(row._mapping) if row else None}
    except Exception as error:
        logger.error("Error locking candidate: %s", error)
        return {"status": False, "error": str(error)}
