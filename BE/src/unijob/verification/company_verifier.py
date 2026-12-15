import os
from typing import Any, Dict

from dotenv import load_dotenv
from sendgrid import SendGridAPIClient
from sendgrid.helpers.mail import Mail

# src/unijob/verification → unijob → src → BE/.env
load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), "..", "..", "..", ".env"))

# src/unijob/verification → unijob → src → BE/form/email_verification.html
_TEMPLATE_PATH = os.path.join(os.path.dirname(__file__), "..", "..", "..", "form", "email_verification.html")


class CompanyVerifier:
    def send_email_otp(self, email: str, otp: str) -> Dict[str, Any]:
        """
        Gửi email chứa mã OTP xác thực qua SendGrid.
        """
        api_key = os.getenv("SENDGRID_API_KEY")
        if not api_key:
            return {"success": False, "message": "SENDGRID_API_KEY chưa được cấu hình"}

        template_path = os.path.abspath(_TEMPLATE_PATH)
        try:
            with open(template_path, "r", encoding="utf-8") as f:
                html_content = f.read()
            html_content = html_content.replace("{{OTP}}", otp)
        except FileNotFoundError:
            # Fallback nếu không có template
            html_content = (
                '<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;'
                'border:1px solid #e5e7eb;border-radius:8px;">'
                '<h2 style="color:#2563eb;">Xác thực tài khoản doanh nghiệp</h2>'
                '<p>Mã OTP của bạn là:</p>'
                '<div style="font-size:32px;font-weight:bold;letter-spacing:8px;color:#1e40af;'
                f'text-align:center;padding:16px 0;">{otp}</div>'
                '<p style="color:#6b7280;font-size:13px;">Mã có hiệu lực trong <strong>5 phút</strong>. '
                'Không chia sẻ mã này với bất kỳ ai.</p>'
                '</div>'
            )

        message = Mail(
            from_email=os.getenv("SENDGRID_FROM_EMAIL", "no-reply@example.com"),
            to_emails=email,
            subject="Mã OTP xác thực tài khoản doanh nghiệp - Unijob",
            html_content=html_content,
        )

        try:
            sg = SendGridAPIClient(api_key)
            sg.send(message)
            return {"success": True, "message": "Gửi OTP thành công"}
        except Exception as e:
            return {"success": False, "message": str(e)}
