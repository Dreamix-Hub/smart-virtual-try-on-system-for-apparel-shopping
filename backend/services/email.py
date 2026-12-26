"""Outgoing email.

EMAIL_BACKEND=console prints each message to the log, so local development
needs no mail account. EMAIL_BACKEND=smtp sends through any SMTP provider
(Brevo, Resend, Mailgun, Amazon SES, Gmail...). Sending runs in a background
task so requests don't wait on the mail server.
"""

import smtplib
import ssl
from dataclasses import dataclass
from email.message import EmailMessage
from email.utils import make_msgid
from functools import lru_cache
from typing import Protocol

from starlette.concurrency import run_in_threadpool

from config import settings
from core.logging_config import logger


@dataclass(frozen=True)
class Email:
    to: str
    subject: str
    text: str
    html: str


class EmailSender(Protocol):
    async def send(self, email: Email) -> None: ...


class ConsoleEmailSender:
    async def send(self, email: Email) -> None:
        logger.info(
            "\n----- email (EMAIL_BACKEND=console) -----\nTo: %s\nSubject: %s\n\n%s\n-----------------------------------------",
            email.to,
            email.subject,
            email.text,
        )


class SmtpEmailSender:
    async def send(self, email: Email) -> None:
        await run_in_threadpool(self._send_sync, email)

    def _send_sync(self, email: Email) -> None:
        message = EmailMessage()
        message["From"] = settings.email_from
        message["To"] = email.to
        message["Subject"] = email.subject
        message["Message-ID"] = make_msgid(domain=settings.email_from.rsplit("@", 1)[-1].strip(">"))
        message.set_content(email.text)
        message.add_alternative(email.html, subtype="html")

        context = ssl.create_default_context()
        smtp_cls = smtplib.SMTP_SSL if settings.smtp_ssl else smtplib.SMTP
        kwargs = {"context": context} if settings.smtp_ssl else {}
        with smtp_cls(settings.smtp_host, settings.smtp_port, timeout=20, **kwargs) as smtp:
            if settings.smtp_starttls and not settings.smtp_ssl:
                smtp.starttls(context=context)
            if settings.smtp_username and settings.smtp_password:
                smtp.login(settings.smtp_username, settings.smtp_password.get_secret_value())
            smtp.send_message(message)


@lru_cache
def get_email_sender() -> EmailSender:
    """FastAPI dependency (overridable in tests)."""
    return SmtpEmailSender() if settings.email_backend == "smtp" else ConsoleEmailSender()


async def send_safely(sender: EmailSender, email: Email) -> None:
    """Background-task wrapper: log failures instead of crashing the worker."""
    try:
        await sender.send(email)
    except Exception:
        logger.exception("Failed to send email %r to %s", email.subject, email.to)


# --- templates --------------------------------------------------------------


def _link(path: str, token: str) -> str:
    return f"{settings.frontend_url.rstrip('/')}{path}?token={token}"


def _html(heading: str, intro: str, button: str, url: str, outro: str) -> str:
    # Inline styles only: most mail clients ignore <style> blocks.
    return f"""<!doctype html>
<html><body style="margin:0;padding:32px 16px;background:#faf7f2;font-family:Helvetica,Arial,sans-serif;color:#1f1a17">
  <div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e8e0d4;border-radius:16px;padding:32px">
    <p style="margin:0 0 24px;letter-spacing:6px;font-size:14px">&#9670; SENEXA</p>
    <h1 style="margin:0 0 12px;font-family:Georgia,serif;font-weight:normal;font-size:26px">{heading}</h1>
    <p style="margin:0 0 24px;line-height:1.6;color:#5c524a">{intro}</p>
    <p style="margin:0 0 24px"><a href="{url}" style="display:inline-block;background:#8a2a3b;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:bold">{button}</a></p>
    <p style="margin:0 0 8px;font-size:13px;color:#5c524a">Or paste this link into your browser:</p>
    <p style="margin:0 0 24px;font-size:13px;word-break:break-all"><a href="{url}" style="color:#8a2a3b">{url}</a></p>
    <p style="margin:0;font-size:13px;line-height:1.6;color:#5c524a">{outro}</p>
  </div>
</body></html>"""


def verification_email(to: str, token: str, hours: int) -> Email:
    url = _link("/verify-email", token)
    return Email(
        to=to,
        subject="Confirm your email for SENEXA",
        text=(
            "Welcome to SENEXA!\n\n"
            f"Confirm your email address by opening this link:\n{url}\n\n"
            f"The link works for {hours} hours. If you didn't create a SENEXA account, you can ignore this email."
        ),
        html=_html(
            "Confirm your email",
            "Welcome to SENEXA! Confirm your email address to finish setting up your account.",
            "Confirm email",
            url,
            f"The link works for {hours} hours. If you didn't create a SENEXA account, you can ignore this email.",
        ),
    )


def password_reset_email(to: str, token: str, minutes: int) -> Email:
    url = _link("/reset-password", token)
    return Email(
        to=to,
        subject="Reset your SENEXA password",
        text=(
            "Someone asked to reset the password for your SENEXA account.\n\n"
            f"Choose a new password here:\n{url}\n\n"
            f"The link works for {minutes} minutes and can be used once. "
            "If it wasn't you, ignore this email: your password stays the same."
        ),
        html=_html(
            "Reset your password",
            "Someone asked to reset the password for your SENEXA account. Choose a new one with the button below.",
            "Choose a new password",
            url,
            f"The link works for {minutes} minutes and can be used once. If it wasn't you, ignore this email: your password stays the same.",
        ),
    )
