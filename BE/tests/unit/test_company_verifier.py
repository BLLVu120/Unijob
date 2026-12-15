"""Unit test cho phần gửi OTP qua email (không gọi SendGrid thật)."""
import os

import pytest

from unijob.verification import company_verifier
from unijob.verification.company_verifier import CompanyVerifier


def test_email_template_file_exists():
    # Đường dẫn mẫu email OTP phải trỏ đúng tới BE/form/email_verification.html
    assert os.path.exists(os.path.abspath(company_verifier._TEMPLATE_PATH))


# ─── Gửi OTP qua SendGrid (giả lập client) ────────────────────────────────────

class FakeSendGrid:
    sent = []
    fail = False

    def __init__(self, api_key):
        self.api_key = api_key

    def send(self, message):
        if FakeSendGrid.fail:
            raise RuntimeError("SendGrid từ chối")
        FakeSendGrid.sent.append(message)


@pytest.fixture
def sendgrid(monkeypatch):
    FakeSendGrid.sent, FakeSendGrid.fail = [], False
    monkeypatch.setenv("SENDGRID_API_KEY", "SG.test")
    monkeypatch.setattr(company_verifier, "SendGridAPIClient", FakeSendGrid)
    return FakeSendGrid


def test_send_email_otp_requires_api_key(monkeypatch):
    monkeypatch.delenv("SENDGRID_API_KEY", raising=False)
    result = CompanyVerifier().send_email_otp("a@x.vn", "123456")
    assert result == {"success": False, "message": "SENDGRID_API_KEY chưa được cấu hình"}


def test_send_email_otp_uses_template(sendgrid):
    result = CompanyVerifier().send_email_otp("a@x.vn", "123456")
    assert result["success"] is True
    html = sendgrid.sent[0].get()["content"][0]["value"]
    assert "123456" in html and "{{OTP}}" not in html


def test_send_email_otp_falls_back_without_template(sendgrid, monkeypatch):
    monkeypatch.setattr(company_verifier, "_TEMPLATE_PATH", "khong/ton/tai.html")
    assert CompanyVerifier().send_email_otp("a@x.vn", "654321")["success"] is True
    assert "654321" in sendgrid.sent[0].get()["content"][0]["value"]


def test_send_email_otp_reports_sendgrid_error(sendgrid):
    sendgrid.fail = True
    result = CompanyVerifier().send_email_otp("a@x.vn", "123456")
    assert result == {"success": False, "message": "SendGrid từ chối"}
