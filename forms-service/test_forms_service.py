#!/usr/bin/env python3
"""Tests of forms_service.py. Standard library only, no network, no mail:

    python3 -m unittest discover -s forms-service -v

Each test talks HTTP to a real server on a free local port, the way nginx does.
"""

from __future__ import annotations

import http.client
import json
import os
import sys
import tempfile
import threading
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


if __name__ == "__main__":
    unittest.main()
