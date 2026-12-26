"""
mailer.py — the one place this service sends mail from.

Same shape as forms-service: SMTP settings from the environment, two modes
(authenticated login, or an IP-allowlisted relay with no secret), and nothing
sent at all until one of them is configured.

Sending is OFF by default, deliberately. A shop that mails customers the
moment it is deployed is a shop that mails customers before anyone has read
what it says. `SHOP_MAIL_ENABLED=1` turns it on, once the owner has approved
the wording.
"""

from __future__ import annotations

import logging
import os
import smtplib
import ssl
from email.message import EmailMessage

log = logging.getLogger("shop.mail")

SMTP_HOST = os.environ.get("SMTP_HOST", "smtp.gmail.com")
SMTP_PORT = int(os.environ.get("SMTP_PORT", "587"))
SMTP_USER = os.environ.get("SMTP_USER", "").strip()
SMTP_PASS = os.environ.get("SMTP_PASS", "").strip()
SMTP_NOAUTH = os.environ.get("SMTP_NOAUTH", "").strip() in ("1", "true", "True", "yes")
SMTP_TIMEOUT = float(os.environ.get("SMTP_TIMEOUT", "20"))

MAIL_FROM = os.environ.get("MAIL_FROM", "").strip() or SMTP_USER
# A copy of every order confirmation, so somebody human knows an order exists
# even if the ERP hand-off is having a bad day.
MAIL_BCC = os.environ.get("SHOP_MAIL_BCC", "").strip()

ENABLED = os.environ.get("SHOP_MAIL_ENABLED", "").strip() in ("1", "true", "True", "yes")


class MailError(Exception):
    """Sending failed in a way worth retrying."""


def configured() -> bool:
    """True when mail is switched on AND has somewhere to send from."""
    if not ENABLED or not MAIL_FROM:
        return False
    return bool(SMTP_USER and SMTP_PASS) or SMTP_NOAUTH


def describe() -> str:
    if not ENABLED:
        return "off (SHOP_MAIL_ENABLED is not set)"
    if not MAIL_FROM:
        return "off (no MAIL_FROM)"
    if SMTP_USER and SMTP_PASS:
        return f"auth via {SMTP_HOST}:{SMTP_PORT}"
    if SMTP_NOAUTH:
        return f"relay, no login, via {SMTP_HOST}:{SMTP_PORT}"
    return "off (no credentials and SMTP_NOAUTH is not set)"


def send(to: str, subject: str, text: str, html_body: str | None = None,
         bcc: bool = True, pdf: tuple[str, bytes] | None = None) -> None:
    """Send one message, with one PDF (name, bytes) if given.

    Raises MailError so the outbox can retry."""
    if not configured():
        raise MailError(f"mail is {describe()}")

    msg = EmailMessage()
    msg["From"] = MAIL_FROM
    msg["To"] = to
    msg["Subject"] = subject
    if MAIL_BCC and bcc:
        msg["Bcc"] = MAIL_BCC
    msg.set_content(text)
    if html_body:
        msg.add_alternative(html_body, subtype="html")
    if pdf:
        msg.add_attachment(pdf[1], maintype="application", subtype="pdf", filename=pdf[0])

    try:
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=SMTP_TIMEOUT) as smtp:
            smtp.ehlo()
            try:
                smtp.starttls(context=ssl.create_default_context())
                smtp.ehlo()
            except smtplib.SMTPNotSupportedError:
                if not SMTP_NOAUTH:
                    raise
            if SMTP_USER and SMTP_PASS:
                smtp.login(SMTP_USER, SMTP_PASS)
            smtp.send_message(msg)
    except (smtplib.SMTPException, OSError) as exc:
        raise MailError(str(exc)) from exc

    # Never log the address in full: the log is not the place for a customer's
    # e-mail. Enough to see that one went out, and to which domain.
    domain = to.rsplit("@", 1)[-1] if "@" in to else "?"
    log.info("sent %r to a recipient at %s", subject, domain)
