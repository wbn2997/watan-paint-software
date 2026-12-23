from __future__ import annotations

import html
import json
import logging
import urllib.error
import urllib.request
from dataclasses import dataclass
from typing import Protocol

from app.core.config import settings

logger = logging.getLogger(__name__)

BREVO_SMTP_EMAIL_ENDPOINT = "https://api.brevo.com/v3/smtp/email"


@dataclass
class EmailMessage:
    to_email: str
    to_name: str
    subject: str
    html_content: str
    text_content: str


class EmailAdapter(Protocol):
    def send(self, message: EmailMessage) -> dict: ...


class MockEmailAdapter:
    """In-memory mock adapter used only when EMAIL_USE_MOCK_ADAPTER=true (e.g. unit tests)."""

    def __init__(self) -> None:
        self.sent_messages: list[EmailMessage] = []

    def send(self, message: EmailMessage) -> dict:
        self.sent_messages.append(message)
        logger.info(
            "MockEmailAdapter recorded email to=%s subject=%s",
            message.to_email,
            message.subject,
        )
        return {"provider": "mock", "messageId": f"mock-{len(self.sent_messages)}"}


class BrevoEmailAdapter:
    """Brevo transactional email adapter using Brevo v3 REST API."""

    def send(self, message: EmailMessage) -> dict:
        api_key = (settings.brevo_api_key or "").strip()
        if not api_key or api_key == "<BREVO_API_KEY>":
            raise RuntimeError(
                "BREVO_API_KEY is not configured. Set BREVO_API_KEY in backend environment variables."
            )

        payload = {
            "sender": {
                "email": settings.brevo_sender_email,
                "name": settings.brevo_sender_name,
            },
            "replyTo": {
                "email": settings.brevo_reply_to_email or settings.brevo_sender_email,
                "name": settings.brevo_sender_name,
            },
            "to": [
                {
                    "email": message.to_email,
                    "name": message.to_name or message.to_email,
                }
            ],
            "subject": message.subject,
            "htmlContent": message.html_content,
            "textContent": message.text_content,
        }

        body_bytes = json.dumps(payload).encode("utf-8")
        request = urllib.request.Request(
            BREVO_SMTP_EMAIL_ENDPOINT,
            data=body_bytes,
            method="POST",
            headers={
                "accept": "application/json",
                "content-type": "application/json",
                "api-key": api_key,
            },
        )
        try:
            with urllib.request.urlopen(request, timeout=15) as response:
                raw = response.read().decode("utf-8")
                parsed = json.loads(raw) if raw else {}
                logger.info(
                    "Brevo email sent to=%s status=%s messageId=%s",
                    message.to_email,
                    response.status,
                    parsed.get("messageId"),
                )
                return parsed
        except urllib.error.HTTPError as exc:
            error_body = exc.read().decode("utf-8", errors="replace")
            logger.error(
                "Brevo email delivery failed status=%s to=%s detail=%s",
                exc.code,
                message.to_email,
                error_body[:300],
            )
            raise RuntimeError(f"Brevo API error ({exc.code}).") from exc
        except urllib.error.URLError as exc:
            logger.error("Brevo network error to=%s reason=%s", message.to_email, exc.reason)
            raise RuntimeError("Unable to reach Brevo email service.") from exc


class EmailService:
    def __init__(self) -> None:
        self.mock_adapter = MockEmailAdapter()
        self.brevo_adapter = BrevoEmailAdapter()

    def _adapter(self) -> EmailAdapter:
        if settings.email_use_mock_adapter:
            return self.mock_adapter
        if (settings.email_provider or "brevo").strip().lower() == "brevo":
            return self.brevo_adapter
        raise RuntimeError(f"Unsupported EMAIL_PROVIDER: {settings.email_provider}")

    def send_password_reset_email(
        self,
        *,
        to_email: str,
        full_name: str,
        reset_url: str,
        expire_minutes: int,
    ) -> dict:
        safe_name = html.escape(full_name or "Customer")
        safe_url = html.escape(reset_url, quote=True)
        subject = "Reset Your WATAN Account Password"
        html_content = f"""<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head>
<body style="margin:0;padding:0;background-color:#F5F8F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#172B20;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:28px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#FFFFFF;border:1px solid #E2EAE3;border-radius:14px;overflow:hidden;">
          <tr>
            <td style="background:#0B3D25;padding:24px 28px;text-align:center;">
              <div style="font-size:22px;font-weight:800;letter-spacing:2px;color:#FFFFFF;">WATAN</div>
              <div style="font-size:11px;letter-spacing:1.6px;color:#9CE6B4;margin-top:4px;">AUTO REFINISH PAINT</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 12px;font-size:20px;color:#0B3D25;">Password Reset Request</h1>
              <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#34483D;">
                Hello {safe_name},
              </p>
              <p style="margin:0 0 22px;font-size:14px;line-height:1.6;color:#34483D;">
                We received a request to reset the password for your WATAN Auto Refinish Paint account.
                Tap the button below to choose a new password. This link is valid for <strong>{expire_minutes} minutes</strong> and can only be used once.
              </p>
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 auto 22px;">
                <tr>
                  <td align="center" style="border-radius:10px;background:#168443;">
                    <a href="{safe_url}" target="_blank" rel="noopener noreferrer"
                       style="display:inline-block;padding:13px 28px;font-size:15px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:10px;">
                      Reset Password
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 8px;font-size:12px;color:#64736A;">
                If the button above does not open, copy and paste this link into your mobile browser:
              </p>
              <p style="margin:0 0 20px;font-size:12px;word-break:break-all;color:#168443;">
                <a href="{safe_url}" style="color:#168443;">{safe_url}</a>
              </p>
              <hr style="border:none;border-top:1px solid #E2EAE3;margin:20px 0;" />
              <p style="margin:0;font-size:12px;line-height:1.5;color:#64736A;">
                If you did not request a password reset, you can safely ignore this email. Your password will remain unchanged.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""
        text_content = (
            f"Hello {full_name or 'Customer'},\n\n"
            "We received a request to reset your WATAN Auto Refinish Paint account password.\n"
            f"Open this link within {expire_minutes} minutes to set a new password (one-time use):\n\n"
            f"{reset_url}\n\n"
            "If you did not request this, you can safely ignore this email.\n"
        )
        return self._adapter().send(
            EmailMessage(
                to_email=to_email,
                to_name=full_name or to_email,
                subject=subject,
                html_content=html_content,
                text_content=text_content,
            )
        )


email_service = EmailService()
