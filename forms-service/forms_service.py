#!/usr/bin/env python3
"""
forms_service.py — self-hosted replacement for Formspree.

Serves POST /forms/submit, OPTIONS /forms/submit (CORS preflight) and
GET /forms/health for the emotres.com marketing site (a static Next.js
export with no server of its own). Every submission is written to a local
JSONL file FIRST (so a mail outage can never lose a lead), then the visitor
is answered, and the email notification is sent in the background and tried
again for about two days if the mail server does not take it.

Python standard library only — no pip dependencies. See README.md for
install/operate instructions and forms.env.example for configuration.
"""

from __future__ import annotations

import ipaddress
import json
import logging
import os
import re
import smtplib
import ssl
import sys
import threading
import time
import uuid
from datetime import datetime, timezone
from email.message import EmailMessage
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from socketserver import BaseServer

# --------------------------------------------------------------------------
# Configuration (all from environment — see forms.env.example)
# --------------------------------------------------------------------------

PORT = int(os.environ.get("PORT", "8095"))

_default_origins = "https://emotres.com,https://www.emotres.com,http://localhost:3000"
ALLOWED_ORIGINS = {
    o.strip()
    for o in os.environ.get("ALLOWED_ORIGINS", _default_origins).split(",")
    if o.strip()
}

MAX_BODY_BYTES = 32768

# Accepted forms per client address and window.
RATE_LIMIT = int(os.environ.get("RATE_LIMIT", "5"))
RATE_WINDOW = int(os.environ.get("RATE_WINDOW", "3600"))
# Everything an address sends, refused forms included. It only stops a flood,
# so it is far above what a person correcting a form ever needs.
ATTEMPT_LIMIT = int(os.environ.get("ATTEMPT_LIMIT", "60"))

LEADS_PATH = os.environ.get("LEADS_PATH", "/srv/motres/forms/leads.jsonl")

SMTP_HOST = os.environ.get("SMTP_HOST", "smtp.gmail.com")
SMTP_PORT = int(os.environ.get("SMTP_PORT", "587"))
SMTP_USER = os.environ.get("SMTP_USER", "").strip()
SMTP_PASS = os.environ.get("SMTP_PASS", "").strip()
SMTP_NOAUTH = os.environ.get("SMTP_NOAUTH", "").strip() in ("1", "true", "True", "yes")
MAIL_TO = os.environ.get("MAIL_TO", "sales@emotres.com")
MAIL_FROM = os.environ.get("MAIL_FROM", "").strip() or SMTP_USER or MAIL_TO
# Extra recipients (comma separated) of leads sent from the Chinese site (locale "zh"): put in Cc so they get
# the lead straight away; Reply-To stays the customer.  Kept in the server env file, not in the repository.
MAIL_CC_ZH = [a.strip() for a in os.environ.get("MAIL_CC_ZH", "").split(",") if a.strip()]

# Mail sending mode, decided once at startup:
#   "auth"    — SMTP_USER + SMTP_PASS set -> STARTTLS, login, send (app password required).
#   "noauth"  — neither set but SMTP_NOAUTH=1 -> STARTTLS if offered, send with no login
#               (Google Workspace SMTP relay with the server's IP allowlisted — no secret needed).
#   "none"    — nothing configured -> leads are stored only, no mail is sent.
if SMTP_USER and SMTP_PASS:
    MAIL_MODE = "auth"
elif SMTP_NOAUTH:
    MAIL_MODE = "noauth"
else:
    MAIL_MODE = "none"

EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
VALID_FORMS = {"contact", "quote"}
VALID_LOCALES = {"en", "sl", "zh"}
# Hidden fields that a person never sees. The site sends "leave_empty". It used
# to send "company", a name that browsers fill in by themselves, so that a real
# enquiry could look like a robot's; still read for pages opened before that.
TRAP_FIELDS = ("leave_empty", "company")

# --------------------------------------------------------------------------
# Logging — stdout only (journald captures it under systemd). Never log
# SMTP_PASS or any other secret.
# --------------------------------------------------------------------------

logging.basicConfig(
    stream=sys.stdout,
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(message)s",
)
log = logging.getLogger("forms_service")

if MAIL_MODE == "none":
    log.warning(
        "mail is NOT configured (no SMTP_USER/SMTP_PASS and SMTP_NOAUTH is not set) — "
        "leads will be stored on disk only, no email notifications will be sent"
    )
elif MAIL_MODE == "auth":
    log.info("mail mode: auth (SMTP login with app password) via %s:%s", SMTP_HOST, SMTP_PORT)
elif MAIL_MODE == "noauth":
    log.info("mail mode: noauth (IP-allowlisted relay, no login) via %s:%s", SMTP_HOST, SMTP_PORT)

# --------------------------------------------------------------------------
# Rate limiter — sliding window per client IP, in memory.
# --------------------------------------------------------------------------


class RateLimiter:
    MAX_TRACKED_IPS = 10000

    def __init__(self, limit: int, window_seconds: int):
        self.limit = limit
        self.window = window_seconds
        self._hits: dict[str, list[float]] = {}
        self._lock = threading.Lock()

    def check_and_record(self, ip: str) -> bool:
        """Returns True if this request is allowed (and records it), False if
        the IP is already at/over the limit for the current window."""
        now = time.time()
        cutoff = now - self.window
        with self._lock:
            if len(self._hits) > self.MAX_TRACKED_IPS:
                # Drop IPs whose window has fully expired, so a long bot run
                # cannot grow this dict without bound.
                self._hits = {k: v for k, v in self._hits.items() if v and v[-1] > cutoff}
            hits = [t for t in self._hits.get(ip, []) if t > cutoff]
            if len(hits) >= self.limit:
                self._hits[ip] = hits
                return False
            hits.append(now)
            self._hits[ip] = hits
            return True


rate_limiter = RateLimiter(RATE_LIMIT, RATE_WINDOW)
attempt_limiter = RateLimiter(ATTEMPT_LIMIT, RATE_WINDOW)


class RecentLeads:
    """Knows the leads of the last hour, so that the same form sent again,
    because its answer got lost on the way, does not become a second lead."""

    WINDOW = 3600

    def __init__(self) -> None:
        self._taken: dict[tuple[str, ...], float] = {}
        self._lock = threading.Lock()

    @staticmethod
    def _key(record: dict) -> tuple[str, ...]:
        return (record["form"], record["email"].lower(), record["name"], record["subject"], record["message"])

    def known(self, record: dict) -> bool:
        with self._lock:
            return self._taken.get(self._key(record), 0.0) > time.time() - self.WINDOW

    def remember(self, record: dict) -> None:
        now = time.time()
        with self._lock:
            self._taken = {k: t for k, t in self._taken.items() if t > now - self.WINDOW}
            self._taken[self._key(record)] = now


recent_leads = RecentLeads()

# --------------------------------------------------------------------------
# Lead storage — append-only JSONL, flushed + fsynced before we ever try to
# send mail, so a mail outage can never lose a lead.
# --------------------------------------------------------------------------

_storage_lock = threading.Lock()


def _ensure_leads_dir() -> None:
    d = os.path.dirname(LEADS_PATH)
    if d:
        os.makedirs(d, exist_ok=True)


def append_jsonl(record: dict) -> None:
    _ensure_leads_dir()
    line = json.dumps(record, ensure_ascii=False)
    with _storage_lock:
        with open(LEADS_PATH, "a", encoding="utf-8") as f:
            f.write(line + "\n")
            f.flush()
            os.fsync(f.fileno())


# --------------------------------------------------------------------------
# Validation
# --------------------------------------------------------------------------


def validate(data: dict) -> str | None:
    """Returns an engineer-readable error string, or None if the payload is valid."""
    form = data.get("form")
    if not isinstance(form, str) or form not in VALID_FORMS:
        return "form must be 'contact' or 'quote'"

    name = data.get("name")
    if not isinstance(name, str) or not (1 <= len(name.strip()) <= 100):
        return "name is required and must be 1-100 characters"

    email = data.get("email")
    if not isinstance(email, str) or len(email) > 200 or not EMAIL_RE.match(email.strip()):
        return "email must be a valid address of at most 200 characters"

    subject = data.get("subject") or ""
    if not isinstance(subject, str) or len(subject) > 200:
        return "subject must be at most 200 characters"

    message = data.get("message")
    if not isinstance(message, str) or not (1 <= len(message.strip()) <= 5000):
        return "message is required and must be 1-5000 characters"

    locale = data.get("locale")
    if locale is not None and (not isinstance(locale, str) or locale not in VALID_LOCALES):
        return "locale must be 'en', 'sl' or 'zh' when present"

    return None


def clean_text(value: str) -> str:
    """Half an emoji (a lone surrogate, from a text cut in the wrong place) cannot be
    written as UTF-8. Replace it; the rest of the message must not be lost over it."""
    return value.encode("utf-8", "replace").decode("utf-8").strip()


# --------------------------------------------------------------------------
# Mail
# --------------------------------------------------------------------------


def _header_safe(value: str) -> str:
    """Collapse CR/LF: a newline pasted into a name or subject would otherwise
    make the Subject header unserialisable and silently lose the notification."""
    return " ".join(value.split())


def build_message(record: dict) -> EmailMessage:
    form = record["form"]
    name = _header_safe(record["name"])
    subject_field = _header_safe(record.get("subject") or "")

    if form == "quote":
        subject_line = f"[emotres.com] Quote request — {name}"
    else:
        subject_line = f"[emotres.com] Contact — {subject_field or name}"

    # Written to be read, not parsed: who wrote and what they wrote. The date
    # and subject are already the message's own Date and Subject headers, and
    # the lead id, IP and raw fields stay in leads.jsonl where they belong.
    form_label = "Quote form" if form == "quote" else "Contact form"
    lang = {"en": "English", "sl": "Slovenian", "zh": "Chinese"}.get(record.get("locale") or "en", "")
    footer = f"{form_label} on emotres.com" + (f" · {lang}" if lang else "")
    body = "\n".join(
        [
            f"{record['name']} <{record['email']}>",
            "",
            record["message"],
            "",
            "--",
            footer,
        ]
    )

    msg = EmailMessage()
    msg["Subject"] = subject_line
    msg["From"] = MAIL_FROM
    msg["To"] = MAIL_TO
    if record.get("locale") == "zh" and MAIL_CC_ZH:
        msg["Cc"] = ", ".join(MAIL_CC_ZH)
    msg["Reply-To"] = record["email"]
    msg.set_content(body, charset="utf-8")
    return msg


def send_mail(record: dict) -> None:
    """Raises on failure — caller is responsible for catching and logging."""
    msg = build_message(record)
    with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=10) as smtp:
        smtp.ehlo()
        if MAIL_MODE == "auth":
            smtp.starttls(context=ssl.create_default_context())
            smtp.ehlo()
            smtp.login(SMTP_USER, SMTP_PASS)
        elif MAIL_MODE == "noauth":
            if smtp.has_extn("starttls"):
                smtp.starttls(context=ssl.create_default_context())
                smtp.ehlo()
        smtp.send_message(msg)


# --------------------------------------------------------------------------
# HTTP handler
# --------------------------------------------------------------------------


# Seconds until the next try, after the first failed one, the second, and so on.
RETRY_AFTER = (60, 300, 1800, 7200, 21600, 43200, 86400)


class MailQueue:
    """Sends the notification mails behind the answer to the visitor.

    Every waiting mail is also a small file, so that a restart does not forget
    it. The file goes away when the mail is sent or given up; the lead itself
    is in the leads file either way.
    """

    def __init__(self, folder: str):
        self.folder = folder
        # lead id -> (when it is due, failed tries so far, the lead)
        self._waiting: dict[str, tuple[float, int, dict]] = {}
        self._changed = threading.Condition()

    def _path(self, lead_id: str) -> str:
        return os.path.join(self.folder, f"{lead_id}.json")

    def add(self, record: dict) -> None:
        try:
            os.makedirs(self.folder, exist_ok=True)
            with open(self._path(record["id"]), "w", encoding="utf-8") as f:
                json.dump(record, f, ensure_ascii=False)
        except OSError as e:
            log.error("mail for lead id=%s waits in memory only: %s", record["id"], e)
        with self._changed:
            self._waiting[record["id"]] = (time.time(), 0, record)
            self._changed.notify()

    def load(self) -> None:
        """Take up the mails a previous run could not send any more."""
        if not os.path.isdir(self.folder):
            return
        for name in sorted(os.listdir(self.folder)):
            if not name.endswith(".json"):
                continue
            try:
                with open(os.path.join(self.folder, name), encoding="utf-8") as f:
                    record = json.load(f)
                self._waiting[record["id"]] = (time.time(), 0, record)
            except (OSError, ValueError, KeyError, TypeError) as e:
                log.error("cannot read the waiting mail %s: %s", name, e)

    def run_due(self, now: float) -> float | None:
        """Try every mail that is due. Returns when the next one is, None when none waits."""
        with self._changed:
            due = [(i, tries, rec) for i, (when, tries, rec) in self._waiting.items() if when <= now]
        for lead_id, tries, record in due:
            self._try(lead_id, tries, record, now)
        return self._next_due()

    def _next_due(self) -> float | None:
        with self._changed:
            return min((when for when, _, _ in self._waiting.values()), default=None)

    def _try(self, lead_id: str, tries: int, record: dict, now: float) -> None:
        try:
            send_mail(record)
        except Exception as e:  # noqa: BLE001 - one bad mail must not hold the others
            log.error("mail send failed id=%s try=%s error=%s", lead_id, tries + 1, e)
            if tries < len(RETRY_AFTER):
                if tries == 0:
                    self._note_error(lead_id, str(e))
                with self._changed:
                    self._waiting[lead_id] = (now + RETRY_AFTER[tries], tries + 1, record)
                return
            self._note_error(lead_id, f"gave up after {tries + 1} tries: {e}")
        with self._changed:
            self._waiting.pop(lead_id, None)
        try:
            os.remove(self._path(lead_id))
        except FileNotFoundError:
            pass
        except OSError as e:
            log.error("cannot remove the sent mail id=%s from the queue: %s", lead_id, e)

    def _note_error(self, lead_id: str, error: str) -> None:
        try:
            append_jsonl({"type": "mail_error", "id": lead_id, "error": error})
        except Exception:
            log.exception("failed to record mail_error for id=%s", lead_id)

    def _run(self) -> None:
        while True:
            try:
                self.run_due(time.time())
            except Exception:
                log.exception("mail queue")
                time.sleep(60)
            with self._changed:
                due = self._next_due()  # the lock is re-entrant, and a mail may have come in meanwhile
                pause = None if due is None else due - time.time()
                if pause is None or pause > 0:
                    self._changed.wait(pause)

    def start(self) -> None:
        threading.Thread(target=self._run, name="mail", daemon=True).start()


mail_queue = MailQueue(os.path.join(os.path.dirname(LEADS_PATH) or ".", "mail-queue"))


class FormsHandler(BaseHTTPRequestHandler):
    server_version = "motres-forms/1.0"
    protocol_version = "HTTP/1.1"  # every response sets Content-Length

    def log_message(self, fmt: str, *args) -> None:  # noqa: A003 - stdlib signature
        # Route the default per-request access log through our logger instead
        # of stderr, so everything lands in one place under journald.
        log.info("%s - %s", self.address_string(), fmt % args)

    # -- helpers -----------------------------------------------------------

    def _counted_ip(self) -> str:
        """The address the limits count: one IPv6 connection has a whole /64,
        so that is one address; an IPv4 address is counted as it is."""
        ip = self._client_ip()
        try:
            address = ipaddress.ip_address(ip.strip("[]").split("%", 1)[0])
        except ValueError:
            return ip
        if address.version == 6 and not address.ipv4_mapped:
            return str(ipaddress.ip_network((int(address), 64), strict=False))
        return str(getattr(address, "ipv4_mapped", None) or address)

    def _client_ip(self) -> str:
        # X-Real-IP is set by nginx from $remote_addr and the client cannot
        # forge it. X-Forwarded-For it can: nginx appends to whatever header
        # the client already sent, so the FIRST hop is attacker-controlled and
        # only the last one is ours — trusting the first would let a bot slip
        # the rate limit by rotating fake values.
        real = (self.headers.get("X-Real-IP") or "").strip()
        if real:
            return real
        xff = self.headers.get("X-Forwarded-For")
        if xff:
            last = xff.split(",")[-1].strip()
            if last:
                return last
        return self.client_address[0]

    def _origin_headers(self) -> list[tuple[str, str]]:
        origin = self.headers.get("Origin")
        headers = [("Vary", "Origin")]
        if origin and origin in ALLOWED_ORIGINS:
            headers.append(("Access-Control-Allow-Origin", origin))
        return headers

    def _send_json(self, status: int, payload: dict, extra_headers: list[tuple[str, str]] | None = None) -> None:
        body = json.dumps(payload).encode("utf-8")
        try:
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            for k, v in self._origin_headers():
                self.send_header(k, v)
            if extra_headers:
                for k, v in extra_headers:
                    self.send_header(k, v)
            self.end_headers()
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError):
            pass

    # -- routes --------------------------------------------------------

    def do_OPTIONS(self) -> None:  # noqa: N802 - stdlib method name
        try:
            if self.path != "/forms/submit":
                self._send_json(404, {"ok": False, "error": "not found"})
                return
            self.send_response(204)
            for k, v in self._origin_headers():
                self.send_header(k, v)
            self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.send_header("Access-Control-Max-Age", "86400")
            self.send_header("Content-Length", "0")
            self.end_headers()
        except Exception:
            log.exception("unhandled error in OPTIONS handler")
            try:
                self._send_json(500, {"ok": False, "error": "internal error"})
            except Exception:
                pass

    def do_GET(self) -> None:  # noqa: N802
        try:
            if self.path == "/forms/health":
                self._send_json(200, {"ok": True})
                return
            self._send_json(404, {"ok": False, "error": "not found"})
        except Exception:
            log.exception("unhandled error in GET handler")
            try:
                self._send_json(500, {"ok": False, "error": "internal error"})
            except Exception:
                pass

    def do_POST(self) -> None:  # noqa: N802
        try:
            self._handle_submit()
        except Exception:
            # A worker thread must never die on an unhandled exception.
            log.exception("unhandled error in POST handler")
            try:
                self._send_json(500, {"ok": False, "error": "internal error"})
            except Exception:
                pass

    def _handle_submit(self) -> None:
        if self.path != "/forms/submit":
            self._send_json(404, {"ok": False, "error": "not found"})
            return

        ip = self._client_ip()

        length_header = self.headers.get("Content-Length")
        try:
            length = int(length_header) if length_header is not None else 0
        except ValueError:
            self._send_json(400, {"ok": False, "error": "invalid Content-Length"})
            return

        if length > MAX_BODY_BYTES:
            # Drain and discard so the connection can be reused/closed cleanly.
            self.rfile.read(length)
            self._send_json(400, {"ok": False, "error": "request body too large (max 32768 bytes)"})
            return

        raw = self.rfile.read(length) if length > 0 else b""

        counted = self._counted_ip()
        if not attempt_limiter.check_and_record(counted):
            self._send_json(429, {"ok": False, "error": "rate_limited"})
            return

        try:
            data = json.loads(raw.decode("utf-8")) if raw else {}
        except (json.JSONDecodeError, UnicodeDecodeError):
            self._send_json(400, {"ok": False, "error": "request body must be valid JSON"})
            return

        if not isinstance(data, dict):
            self._send_json(400, {"ok": False, "error": "request body must be a JSON object"})
            return

        # Honeypot — checked before real validation so a bot filling it in
        # (usually along with garbage in the other fields) is dropped
        # silently without needing valid name/email/message.
        if any(isinstance(data.get(f), str) and data[f].strip() for f in TRAP_FIELDS):
            log.info("spam dropped (honeypot filled) ip=%s", ip)
            self._send_json(200, {"ok": True})
            return

        error = validate(data)
        if error:
            self._send_json(400, {"ok": False, "error": error})
            return

        locale = data.get("locale") or "en"
        record = {
            "id": str(uuid.uuid4()),
            "ts": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z",
            "form": data["form"],
            "locale": locale,
            "name": clean_text(data["name"]),
            "email": clean_text(data["email"]),
            "subject": clean_text(data.get("subject") or ""),
            "message": clean_text(data["message"]),
            "ip": ip,
            "user_agent": self.headers.get("User-Agent", ""),
            "referer": self.headers.get("Referer", ""),
        }

        if recent_leads.known(record):
            log.info("the same form again, already taken form=%s ip=%s", record["form"], ip)
            self._send_json(200, {"ok": True})
            return

        # Counted here, not on arrival: a visitor who corrects the form a few
        # times must still have his allowance when it is finally right.
        if not rate_limiter.check_and_record(counted):
            self._send_json(429, {"ok": False, "error": "rate_limited"})
            return

        try:
            append_jsonl(record)
        except OSError as e:
            # A full or read-only disk. The mail can still carry the lead; only
            # when that fails as well is the visitor told that it did not work.
            log.error("lead NOT stored id=%s error=%s", record["id"], e)
            if MAIL_MODE == "none":
                raise
            send_mail(record)
            recent_leads.remember(record)
            self._send_json(200, {"ok": True})
            return
        recent_leads.remember(record)
        log.info("lead stored id=%s form=%s ip=%s", record["id"], record["form"], ip)

        if MAIL_MODE != "none":
            mail_queue.add(record)
        self._send_json(200, {"ok": True})


# --------------------------------------------------------------------------
# Entry point
# --------------------------------------------------------------------------


def main() -> None:
    _ensure_leads_dir()
    if MAIL_MODE != "none":
        mail_queue.load()
        mail_queue.start()
    server: BaseServer = ThreadingHTTPServer(("127.0.0.1", PORT), FormsHandler)
    log.info("forms_service listening on 127.0.0.1:%s (leads: %s)", PORT, LEADS_PATH)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
