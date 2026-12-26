#!/usr/bin/env python3
"""Tests of forms_service.py. Standard library only, no network, no mail:

    python3 -m unittest discover -s forms-service -v

Each test talks HTTP to a real server on a free local port, the way nginx does.
"""

from __future__ import annotations

import http.client
import json
import os
import ssl
import sys
import tempfile
import threading
import time
import unittest
from http.server import ThreadingHTTPServer
from unittest import mock

for _name in ("SMTP_USER", "SMTP_PASS", "SMTP_NOAUTH", "MAIL_CC_ZH"):
    os.environ.pop(_name, None)
os.environ["LEADS_PATH"] = os.path.join(tempfile.gettempdir(), "forms-service-test", "leads.jsonl")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import forms_service as fs  # noqa: E402

fs.log.disabled = True

GOOD = {
    "form": "contact",
    "name": "Jane Doe",
    "email": "jane@example.com",
    "subject": "Motor",
    "message": "Hello",
    "locale": "en",
}


class ServiceTest(unittest.TestCase):
    def setUp(self) -> None:
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = folder.name
        self.leads_path = os.path.join(folder.name, "leads.jsonl")
        self.patch("LEADS_PATH", self.leads_path)
        self.patch("rate_limiter", fs.RateLimiter(5, 3600))
        self.patch("attempt_limiter", fs.RateLimiter(60, 3600))
        self.patch("recent_leads", fs.RecentLeads())

        server = ThreadingHTTPServer(("127.0.0.1", 0), fs.FormsHandler)
        server.daemon_threads = True
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        self.port = server.server_address[1]

    def patch(self, name: str, value: object) -> None:
        patcher = mock.patch.object(fs, name, value)
        patcher.start()
        self.addCleanup(patcher.stop)

    def post(self, payload: object, ip: str = "192.0.2.1") -> tuple[int, dict]:
        body = payload if isinstance(payload, bytes) else json.dumps(payload).encode("utf-8")
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=10)
        try:
            conn.request(
                "POST",
                "/forms/submit",
                body=body,
                headers={"Content-Type": "application/json", "Origin": "https://emotres.com", "X-Real-IP": ip},
            )
            answer = conn.getresponse()
            return answer.status, json.loads(answer.read())
        finally:
            conn.close()

    def leads(self) -> list[dict]:
        if not os.path.exists(self.leads_path):
            return []
        with open(self.leads_path, encoding="utf-8") as f:
            return [json.loads(line) for line in f]


class Allowance(ServiceTest):
    def test_a_refused_form_does_not_use_up_the_allowance(self) -> None:
        # Five slips (here: no message) and then the form filled in correctly.
        for _ in range(5):
            self.assertEqual(self.post({**GOOD, "message": ""})[0], 400)
        status, answer = self.post(GOOD)
        self.assertEqual((status, answer), (200, {"ok": True}))
        self.assertEqual([r["message"] for r in self.leads()], ["Hello"])

    def test_accepted_forms_are_still_limited_per_address(self) -> None:
        answers = [self.post({**GOOD, "message": f"Hello {i}"})[0] for i in range(6)]
        self.assertEqual(answers, [200] * 5 + [429])
        self.assertEqual(self.post(GOOD, ip="192.0.2.2")[0], 200)
        self.assertEqual(len(self.leads()), 6)

    def test_one_ipv6_connection_is_one_address(self) -> None:
        answers = [self.post({**GOOD, "message": f"Hello {i}"}, ip=f"2001:db8:a:b::{i + 1:x}")[0] for i in range(7)]
        self.assertEqual(answers, [200] * 5 + [429] * 2)
        self.assertEqual(self.post(GOOD, ip="2001:db8:a:c::1")[0], 200)
        self.assertEqual(self.leads()[1]["ip"], "2001:db8:a:b::2")          # stored as it came

    def test_a_flood_of_refused_forms_is_stopped_too(self) -> None:
        self.patch("attempt_limiter", fs.RateLimiter(10, 3600))
        answers = [self.post({"form": "contact"})[0] for _ in range(12)]
        self.assertEqual(answers, [400] * 10 + [429] * 2)


class OddInput(ServiceTest):
    def test_half_an_emoji_does_not_lose_the_message(self) -> None:
        # A text cut in the middle of an emoji arrives as a lone surrogate.
        body = json.dumps({**GOOD, "message": "40 pcs \ud83d"}).encode("ascii")
        self.assertEqual(self.post(body), (200, {"ok": True}))
        self.assertEqual([r["message"] for r in self.leads()], ["40 pcs ?"])

    def test_a_field_of_the_wrong_type_is_refused_not_an_internal_error(self) -> None:
        for field in ("form", "name", "email", "subject", "message", "locale"):
            for value in (["x"], {"x": 1}, 7):
                with self.subTest(field=field, value=value):
                    self.patch("rate_limiter", fs.RateLimiter(5, 3600))
                    self.assertEqual(self.post({**GOOD, field: value})[0], 400)
        self.assertEqual(self.leads(), [])


class DiskTrouble(ServiceTest):
    def setUp(self) -> None:
        super().setUp()
        blocker = os.path.join(self.folder, "blocker")
        open(blocker, "w").close()
        self.patch("LEADS_PATH", os.path.join(blocker, "leads.jsonl"))  # a file where the folder should be
        self.mails: list[dict] = []

    def test_a_lead_that_cannot_be_stored_is_still_mailed(self) -> None:
        self.patch("MAIL_MODE", "noauth")
        self.patch("send_mail", self.mails.append)
        self.assertEqual(self.post(GOOD), (200, {"ok": True}))
        self.assertEqual([m["message"] for m in self.mails], ["Hello"])

    def test_the_visitor_is_told_when_it_was_neither_stored_nor_mailed(self) -> None:
        self.assertEqual(self.post(GOOD)[0], 500)  # mail is not set up
        self.patch("MAIL_MODE", "noauth")
        self.patch("send_mail", mock.Mock(side_effect=OSError("relay is down")))
        self.assertEqual(self.post(GOOD)[0], 500)


class MailTrouble(ServiceTest):
    """The visitor's answer must not wait for the mail server, and a mail that
    could not be sent must be sent later."""

    def setUp(self) -> None:
        super().setUp()
        self.patch("MAIL_MODE", "noauth")
        self.sent: list[str] = []
        self.relay_is_down = False
        self.patch("send_mail", self.send)
        self.patch("mail_queue", fs.MailQueue(os.path.join(self.folder, "mail-queue")))

    def send(self, record: dict) -> None:
        if self.relay_is_down:
            raise OSError("relay is down")
        self.sent.append(record["message"])

    def errors(self) -> list[str]:
        return [r["error"] for r in self.leads() if r.get("type") == "mail_error"]

    def waiting(self) -> list[str]:
        folder = os.path.join(self.folder, "mail-queue")
        return sorted(os.listdir(folder)) if os.path.isdir(folder) else []

    def test_the_answer_does_not_wait_for_a_slow_mail_server(self) -> None:
        release = threading.Event()
        self.patch("send_mail", lambda record: release.wait(8))
        self.addCleanup(release.set)
        fs.mail_queue.start()
        began = time.monotonic()
        self.assertEqual(self.post(GOOD), (200, {"ok": True}))
        self.assertLess(time.monotonic() - began, 3)

    def test_the_mail_goes_out_by_itself(self) -> None:
        fs.mail_queue.start()
        self.post(GOOD)
        for _ in range(100):
            if self.sent and not self.waiting():
                break
            time.sleep(0.05)
        self.assertEqual((self.sent, self.waiting(), self.errors()), (["Hello"], [], []))

    def test_a_failed_mail_is_tried_again_until_it_goes(self) -> None:
        self.relay_is_down = True
        self.post(GOOD)
        now = time.time()
        next_try = fs.mail_queue.run_due(now)
        self.assertEqual((self.sent, len(self.waiting())), ([], 1))
        self.assertEqual(self.errors(), ["relay is down"])  # visible in the leads file, as before
        self.relay_is_down = False
        fs.mail_queue.run_due(now + 1)  # too early, nothing happens
        self.assertEqual(self.sent, [])
        fs.mail_queue.run_due(next_try)
        self.assertEqual((self.sent, self.waiting()), (["Hello"], []))

    def test_a_restart_does_not_forget_a_waiting_mail(self) -> None:
        self.relay_is_down = True
        self.post(GOOD)
        fs.mail_queue.run_due(time.time())
        self.relay_is_down = False
        after_restart = fs.MailQueue(os.path.join(self.folder, "mail-queue"))
        after_restart.load()
        after_restart.run_due(time.time())
        self.assertEqual((self.sent, self.waiting()), (["Hello"], []))

    def test_it_gives_up_after_days_and_says_so_in_the_leads_file(self) -> None:
        self.relay_is_down = True
        self.post(GOOD)
        began = now = time.time()
        tries = 0
        while now is not None and tries < 50:
            now = fs.mail_queue.run_due(now)
            tries += 1
        self.assertIsNone(now)
        self.assertGreater(sum(fs.RETRY_AFTER), 24 * 3600)
        self.assertEqual(tries, len(fs.RETRY_AFTER) + 1)
        self.assertEqual(self.waiting(), [])
        self.assertEqual(len(self.errors()), 2)
        self.assertIn("gave up", self.errors()[-1])
        self.assertLess(began, time.time())

    def test_one_mail_that_cannot_be_sent_does_not_hold_the_others(self) -> None:
        def send(record: dict) -> None:
            if record["message"] == "bad":
                raise ValueError("cannot be serialised")
            self.sent.append(record["message"])

        self.patch("send_mail", send)
        self.post({**GOOD, "message": "bad"})
        self.post(GOOD)
        fs.mail_queue.run_due(time.time())
        self.assertEqual(self.sent, ["Hello"])


class MailConnection(unittest.TestCase):
    def test_mail_goes_over_tls_with_the_usual_settings(self) -> None:
        for mode, logins in (("auth", 1), ("noauth", 0)):
            with self.subTest(mode=mode), mock.patch.object(fs, "MAIL_MODE", mode), \
                    mock.patch.object(fs, "MAIL_FROM", "shop@example.com"), mock.patch.object(fs.smtplib, "SMTP") as connect:
                smtp = connect.return_value.__enter__.return_value
                fs.send_mail(GOOD)
                context = smtp.starttls.call_args.kwargs["context"]
                self.assertEqual((context.verify_mode, context.check_hostname), (ssl.CERT_REQUIRED, True))
                self.assertEqual((smtp.login.call_count, smtp.send_message.call_count), (logins, 1))


class Repeats(ServiceTest):
    def test_the_same_form_sent_twice_is_one_lead(self) -> None:
        # The first answer got lost on the way, so the visitor pressed the button again.
        answers = [self.post(GOOD), self.post(GOOD), self.post({**GOOD, "message": " Hello "})]
        self.assertEqual(answers, [(200, {"ok": True})] * 3)
        self.assertEqual(len(self.leads()), 1)

    def test_a_repeat_does_not_use_up_the_allowance(self) -> None:
        for _ in range(6):
            self.post(GOOD)
        self.assertEqual(self.post({**GOOD, "message": "Another question"})[0], 200)
        self.assertEqual([r["message"] for r in self.leads()], ["Hello", "Another question"])

    def test_the_same_words_are_a_new_lead_from_somebody_else_or_another_day(self) -> None:
        self.post(GOOD)
        self.post({**GOOD, "email": "john@example.com"})
        self.post({**GOOD, "form": "quote"})
        self.assertEqual(len(self.leads()), 3)
        with mock.patch.object(fs.time, "time", return_value=time.time() + 24 * 3600):
            self.post(GOOD)
        self.assertEqual(len(self.leads()), 4)


class Trap(ServiceTest):
    """The hidden field only a robot fills in."""

    def test_a_form_with_the_hidden_field_filled_in_is_dropped(self) -> None:
        for field in ("leave_empty", "company"):  # "company": pages opened before the field was renamed
            with self.subTest(field=field):
                self.assertEqual(self.post({**GOOD, field: "buy now"}), (200, {"ok": True}))
        self.assertEqual(self.leads(), [])

    def test_an_empty_hidden_field_is_no_obstacle(self) -> None:
        self.assertEqual(self.post({**GOOD, "leave_empty": "", "company": " "})[0], 200)
        self.assertEqual(len(self.leads()), 1)


if __name__ == "__main__":
    unittest.main()
