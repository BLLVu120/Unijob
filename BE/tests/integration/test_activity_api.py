"""API phỏng vấn, tin nhắn, đánh giá và giao dịch."""
import pytest

BAD_ID = "khong-phai-uuid"
MISSING_ID = "00000000-0000-0000-0000-000000000000"


@pytest.fixture
def people(make_candidate, make_employer, make_job):
    c, e = make_candidate(), make_employer()
    return c, e, make_job(e["emp_id"])


# ─── Phỏng vấn ────────────────────────────────────────────────────────────────

def test_interview_add_update_list(client, people):
    c, e, job = people
    res = client.post("/v1/interview/add", json={
        "job_id": job["job_id"], "emp_id": e["emp_id"], "candidate_id": c["candidate_id"],
        "time": "2026-12-20T09:00:00+07:00", "duration": 30,
    }).json()
    assert res == {"status": True, "message": "Interview added successfully"}

    by_c = client.get("/v1/interview/get_by_candidate_id", params={"candidate_id": c["candidate_id"]}).json()
    iv = by_c["interviews"][0]
    assert iv["duration"] == 30

    res = client.post("/v1/interview/update", json={"interview_id": iv["interview_id"], "duration": 45}).json()
    assert res["status"] is True
    by_e = client.get("/v1/interview/get_by_emp_id", params={"emp_id": e["emp_id"]}).json()
    assert by_e["interviews"][0]["duration"] == 45


def test_interview_errors(client):
    assert client.post("/v1/interview/add", json={"job_id": BAD_ID}).json()["status"] is False
    res = client.post("/v1/interview/update", json={"interview_id": MISSING_ID, "duration": 10}).json()
    assert res == {"status": False, "error": "Update failed"}
    assert client.post("/v1/interview/update", json={"interview_id": BAD_ID, "duration": 10}).json()["status"] is False
    assert client.get("/v1/interview/get_by_candidate_id", params={"candidate_id": BAD_ID}).json()["status"] is False
    assert client.get("/v1/interview/get_by_emp_id", params={"emp_id": BAD_ID}).json()["status"] is False


def test_interview_update_without_fields():
    # build_insert_parts báo lỗi khi mọi trường đều rỗng → bắt ở nhánh except
    from unijob.db.interview import update_interview
    assert update_interview(None, {"interview_id": None}) == {"status": False, "error": "No valid fields to insert"}


# ─── Tin nhắn ────────────────────────────────────────────────────────────────

def test_messages_conversation_and_thread(client, people):
    c, e, _ = people
    a, b = c["candidate_id"], e["emp_id"]
    for sender, receiver, content in [(a, b, "Chào anh"), (b, a, "Chào em"), (a, b, "Em muốn ứng tuyển")]:
        body = {"sender_id": sender, "receiver_id": receiver, "content": content}
        res = client.post("/v1/message/add_message", json=body)
        assert res.json()["status"] is True

    thread = client.get("/v1/message/get_messages_by_id", params={"user1_id": a, "user2_id": b}).json()
    assert [m["content"] for m in thread["messages"]] == ["Chào anh", "Chào em", "Em muốn ứng tuyển"]

    # Danh sách hội thoại: mỗi người một dòng, là tin mới nhất (khóa trả về tên "feedback")
    conv = client.get("/v1/message/get_conversation_by_id", params={"user_id": a}).json()
    assert [m["content"] for m in conv["feedback"]] == ["Em muốn ứng tuyển"]


def test_message_errors(client):
    res = client.post("/v1/message/add_message", json={"sender_id": BAD_ID, "receiver_id": BAD_ID, "content": "x"})
    assert res.json()["status"] is False
    assert client.get("/v1/message/get_conversation_by_id", params={"user_id": BAD_ID}).json()["status"] is False
    res = client.get("/v1/message/get_messages_by_id", params={"user1_id": BAD_ID, "user2_id": BAD_ID})
    assert res.json()["status"] is False


def test_add_message_requires_fields():
    from unijob.db.message import add_message
    assert add_message(None, {"sender_id": "a"})["error"] == "Missing required field: receiver_id"


# ─── Đánh giá ────────────────────────────────────────────────────────────────

def _apply(client, c, job, status):
    client.post("/v1/application/add", json={
        "job_id": job["job_id"], "candidate_id": c["candidate_id"], "cv_url": "/cv/a.pdf"
    })
    app = client.get("/v1/application/get_by_job_id", params={"job_id": job["job_id"]}).json()["applications"][0]
    client.post("/v1/application/update_status", json={"application_id": app["application_id"], "status": status})


def _feedback(c, e, job, **extra):
    return {"job_id": job["job_id"], "emp_id": e["emp_id"], "candidate_id": c["candidate_id"], "rate": 5, **extra}


def test_feedback_only_for_recruited_once(client, people):
    c, e, job = people
    _apply(client, c, job, "screening")
    res = client.post("/v1/feedback/add_feedback", json=_feedback(c, e, job)).json()
    assert res == {"status": False, "error": "Chỉ ứng viên đã được nhận mới có thể đánh giá"}

    _apply(client, c, job, "recruited")
    ok = client.post("/v1/feedback/add_feedback", json=_feedback(c, e, job, comment="Tốt")).json()
    assert ok == {"status": True, "message": "Feedback added successfully"}
    again = client.post("/v1/feedback/add_feedback", json=_feedback(c, e, job)).json()
    assert again == {"status": False, "error": "Bạn đã đánh giá nhà tuyển dụng cho công việc này"}

    listed = client.get("/v1/feedback/get_feedback_by_employer_id", params={"emp_id": e["emp_id"]}).json()
    assert [(f["rate"], f["comment"]) for f in listed["feedbacks"]] == [(5, "Tốt")]


def test_feedback_validation_and_errors(client, people, make_employer):
    c, e, job = people
    other = make_employer()
    res = client.post("/v1/feedback/add_feedback", json=_feedback(c, other, job)).json()
    assert res == {"status": False, "error": "Tin tuyển dụng không thuộc nhà tuyển dụng này"}
    assert client.post("/v1/feedback/add_feedback", json=_feedback(c, e, job, rate=6)).status_code == 422
    res = client.post("/v1/feedback/add_feedback", json={**_feedback(c, e, job), "job_id": BAD_ID}).json()
    assert res["status"] is False
    assert client.get("/v1/feedback/get_feedback_by_employer_id", params={"emp_id": BAD_ID}).json()["status"] is False


# ─── Giao dịch ───────────────────────────────────────────────────────────────

def test_transaction_add_update_list(client, people):
    _, e, _ = people
    tx_id = "11111111-2222-3333-4444-555555555555"
    res = client.post("/v1/transaction/add", json={
        "transaction_id": tx_id, "user_id": e["emp_id"], "amount": 500000, "provider_id": "VNP1"
    }).json()
    assert res["status"] is True

    res = client.post("/v1/transaction/update", json={"transaction_id": tx_id, "status": "completed"}).json()
    assert res == {"status": True, "message": "Transaction updated successfully"}

    listed = client.get("/v1/transaction/get_transaction_by_id", params={"id": e["emp_id"]}).json()
    tx = listed["transactions"][0]
    assert (tx["amount"], tx["currency"], tx["status"]) == (500000, "VND", "completed")


def test_transaction_errors(client):
    assert client.post("/v1/transaction/add", json={"user_id": BAD_ID, "amount": 1}).json()["status"] is False
    res = client.post("/v1/transaction/update", json={"transaction_id": MISSING_ID, "status": "completed"}).json()
    assert res == {"status": False, "error": "Transaction not found"}
    res = client.post("/v1/transaction/update", json={"transaction_id": BAD_ID, "status": "completed"}).json()
    assert res["status"] is False
    assert client.get("/v1/transaction/get_transaction_by_id", params={"id": BAD_ID}).json()["status"] is False
