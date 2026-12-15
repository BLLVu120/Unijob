"""API ứng viên (/v1/candidate) và nhà tuyển dụng (/v1/employer)."""

BAD_ID = "khong-phai-uuid"


# ─── Ứng viên ──────────────────────────────────────────────────────────────────

def test_candidate_add_and_get(client, candidate_data):
    data = candidate_data()
    assert client.post("/v1/candidate/add", json=data).json() == {
        "status": True, "message": "Candidate added successfully"
    }

    by_email = client.get("/v1/candidate/get_by_email", params={"email": data["email"]}).json()
    candidate = by_email["candidate"]
    assert candidate["full_name"] == data["full_name"]
    assert candidate["is_verified"] is False and candidate["is_locked"] is False

    by_id = client.get("/v1/candidate/get_by_id", params={"id": candidate["candidate_id"]}).json()
    assert by_id["candidate"]["email"] == data["email"]


def test_candidate_add_duplicate_email_fails(client, candidate_data):
    data = candidate_data()
    client.post("/v1/candidate/add", json=data)
    res = client.post("/v1/candidate/add", json=candidate_data(email=data["email"])).json()
    assert res["status"] is False
    assert "duplicate" in res["error"].lower() or "unique" in res["error"].lower()


def test_candidate_get_missing_returns_empty(client):
    res = client.get("/v1/candidate/get_by_email", params={"email": "khong@co.vn"}).json()
    assert res == {"status": True, "candidate": []}
    missing_id = "00000000-0000-0000-0000-000000000000"
    assert client.get("/v1/candidate/get_by_id", params={"id": missing_id}).json()["candidate"] == []


def test_candidate_get_by_bad_id_reports_error(client):
    res = client.get("/v1/candidate/get_by_id", params={"id": BAD_ID}).json()
    assert res["status"] is False and res["error"]


def test_candidate_update_info(client, make_candidate):
    c = make_candidate()
    res = client.post("/v1/candidate/update_info", json={
        "email": c["email"], "address": "Quận 7", "is_verified": True
    }).json()
    assert res["status"] is True
    after = client.get("/v1/candidate/get_by_email", params={"email": c["email"]}).json()["candidate"]
    assert after["address"] == "Quận 7" and after["is_verified"] is True


def test_candidate_update_errors(client, make_candidate):
    # Không có trường nào được phép sửa (full_name không nằm trong danh sách cho phép)
    c = make_candidate()
    res = client.post("/v1/candidate/update_info", json={
        "email": c["email"], "full_name": "Tên mới", "is_verified": None
    }).json()
    assert res == {"status": False, "error": "No valid fields to update"}

    res = client.post("/v1/candidate/update_info", json={"email": "khong@co.vn", "address": "x"}).json()
    assert res == {"status": False, "error": "Candidate not found"}

    res = client.post("/v1/candidate/update_info", json={"email": c["email"], "dob": "ngay-sai"}).json()
    assert res["status"] is False


def test_candidate_delete(client, make_candidate):
    c = make_candidate()
    assert client.delete("/v1/candidate/delete", params={"email": c["email"]}).json()["status"] is True
    res = client.delete("/v1/candidate/delete", params={"email": c["email"]}).json()
    assert res == {"status": False, "error": "Candidate not found"}


# ─── Nhà tuyển dụng ───────────────────────────────────────────────────────────

def test_employer_add_and_get(client, employer_data):
    data = employer_data()
    assert client.post("/v1/employer/add", json=data).json()["status"] is True
    employer = client.get("/v1/employer/get_by_email", params={"email": data["email"]}).json()["employer"]
    assert employer["emp_name"] == data["emp_name"] and employer["is_verified"] is False
    by_id = client.get("/v1/employer/get_by_id", params={"id": employer["emp_id"]}).json()
    assert by_id["employer"]["email"] == data["email"]


def test_employer_add_missing_required_fails(client):
    res = client.post("/v1/employer/add", json={"email": "thieu@test.vn"}).json()
    assert res["status"] is False


def test_employer_get_missing_and_bad_id(client):
    missing = {"status": False, "error": "Employer not found"}
    assert client.get("/v1/employer/get_by_email", params={"email": "khong@co.vn"}).json() == missing
    missing_id = "00000000-0000-0000-0000-000000000000"
    assert client.get("/v1/employer/get_by_id", params={"id": missing_id}).json() == missing
    res = client.get("/v1/employer/get_by_id", params={"id": BAD_ID}).json()
    assert res["status"] is False and res["error"] != "Employer not found"


def test_employer_update_info_and_verify(client, make_employer):
    e = make_employer()
    res = client.post("/v1/employer/update_info", json={
        "email": e["email"], "description": "Mới", "is_verified": True
    }).json()
    assert res["status"] is True
    after = client.get("/v1/employer/get_by_email", params={"email": e["email"]}).json()["employer"]
    assert after["description"] == "Mới" and after["is_verified"] is True


def test_employer_update_missing_employer(client):
    res = client.post("/v1/employer/update_info", json={"email": "khong@co.vn", "description": "x"}).json()
    assert res == {"status": False, "error": "Employer not found"}
