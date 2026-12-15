"""Mọi hàm tầng DB phải bắt lỗi kết nối / SQL và trả {"status": False, "error": ...}, không ném ra ngoài."""
import pytest

from unijob.db import admin, application, candidate, emp, feedback, interview, job, message, transaction
from unijob.db.connection import DB


class BrokenEngine:
    """Engine giả: mở kết nối là lỗi (như khi PostgreSQL sập giữa chừng)."""

    def connect(self):
        raise RuntimeError("mất kết nối")

    begin = connect


CALLS = [
    (admin.get_all_employers, ()),
    (admin.get_all_candidates, ()),
    (admin.get_all_jobs, ()),
    (admin.get_all_applications, ()),
    (admin.add_admin, ("Tên", "a@x.vn", "hash")),
    (admin.get_admin_by_email, ("a@x.vn",)),
    (admin.set_candidate_locked, ("id", True)),
    (application.add_application, ({"job_id": "j"},)),
    (application.get_application_by_candidate_id, ("c",)),
    (application.get_application_by_job_id, ("j",)),
    (application.update_application_status, ("a", "rejected")),
    (candidate.add_new_candidate, ({k: "x" for k in (
        "full_name", "dob", "gender", "email", "password", "phone_number", "address")},)),
    (candidate.get_candidate_by_email, ("a@x.vn",)),
    (candidate.get_candidate_by_id, ("id",)),
    (candidate.update_candidate, ("a@x.vn", {"address": "x"})),
    (candidate.delete_candidate, ("a@x.vn",)),
    (emp.get_employer_by_email, ("a@x.vn",)),
    (emp.get_employer_by_id, ("id",)),
    (emp.add_new_employer, ({"email": "a@x.vn"},)),
    (emp.update_employer, ("a@x.vn", {"email": "a@x.vn", "address": "x"})),
    (feedback.get_feedback_by_employer_id, ("e",)),
    (feedback.add_feedback, ({"job_id": "j"},)),
    (interview.add_interview, ({"job_id": "j"},)),
    (interview.update_interview, ({"interview_id": "i", "duration": 1},)),
    (interview.get_interview_by_emp_id, ("e",)),
    (interview.get_interview_by_candidate_id, ("c",)),
    (job.add_job, ({"title": "t"},)),
    (job.delete_job, ("j",)),
    (job.update_job, ({"job_id": "j", "title": "t"},)),
    (job.search_job, ({},)),
    (job.get_job_by_id, ("j",)),
    (job.get_job_by_emp_id, ("e",)),
    (message.add_message, ({"sender_id": "a", "receiver_id": "b", "content": "c"},)),
    (message.get_conversation_by_id, ("a",)),
    (message.get_messages_by_id, ("a", "b")),
    (transaction.add_transaction, ({"user_id": "u"},)),
    (transaction.update_transaction, ({"transaction_id": "t", "status": "completed"},)),
    (transaction.get_transaction_by_id, ("u",)),
]


@pytest.mark.parametrize("fn, args", CALLS, ids=lambda v: getattr(v, "__qualname__", ""))
def test_db_function_reports_error_instead_of_raising(fn, args):
    res = fn(BrokenEngine(), *args)
    assert res["status"] is False
    assert res["error"] == "mất kết nối"


def test_add_candidate_requires_all_fields():
    res = candidate.add_new_candidate(BrokenEngine(), {"full_name": "A"})
    assert res == {"status": False, "error": "Missing required field: dob"}


def test_add_employer_and_update_without_fields():
    assert emp.add_new_employer(BrokenEngine(), {"email": None})["status"] is False
    assert candidate.update_candidate(BrokenEngine(), "a@x.vn", {"address": None}) == {
        "status": False, "error": "No valid fields to update"
    }


def test_db_connect_failure(monkeypatch):
    monkeypatch.setenv("DB_PORT", "1")  # cổng không có PostgreSQL
    res = DB().connect()
    assert res["status"] is False and res["error"]
