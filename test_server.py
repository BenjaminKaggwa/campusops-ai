import copy
import os
import tempfile
import unittest

from fastapi import HTTPException

import devices
import server
import tickets
from fake_ai import DEMO_ANSWERS, DemoClient, FakeClient, guess_device


class ServerTests(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.old_db = tickets.DB
        self.old_devices = copy.deepcopy(devices.devices)
        tickets.DB = os.path.join(self.folder.name, "test.db")
        tickets.setup()
        server.jobs.clear()
        server.inbox.clear()
        server.client = DemoClient()

    def tearDown(self):
        tickets.DB = self.old_db
        devices.devices.clear()
        devices.devices.update(self.old_devices)
        self.folder.cleanup()

    def report(self, message="The lab 3 door won't lock"):
        return server.intake(server.Report(message=message))["ticket"]

    def decide(self, ticket, approved):
        return server.decision(ticket, server.Decision(approved=approved))

    def test_approved_fix_repairs_device_and_closes_ticket(self):
        ticket = self.report()
        self.assertIn("No power", server.diagnosis(ticket)["finding"])
        self.assertTrue(server.review(ticket)["approved"])
        self.decide(ticket, True)
        self.assertEqual(tickets.list_tickets()[0][4], "closed")
        self.assertIn("healthy", devices.diagnose("door-lab-3"))

    def test_rejected_fix_changes_nothing(self):
        ticket = self.report()
        server.diagnosis(ticket)
        server.review(ticket)
        self.decide(ticket, False)
        self.assertEqual(tickets.list_tickets()[0][4], "open")
        self.assertIn("No power", devices.diagnose("door-lab-3"))

    def test_person_cannot_skip_the_reviewer(self):
        ticket = self.report()
        server.diagnosis(ticket)
        with self.assertRaises(HTTPException):
            self.decide(ticket, True)
        self.assertEqual(tickets.list_tickets()[0][4], "open")

    def test_person_cannot_overrule_the_reviewer(self):
        server.client = FakeClient(DEMO_ANSWERS[:2] + [{"approved": False, "reason": "Unsafe"}])
        ticket = self.report()
        server.diagnosis(ticket)
        server.review(ticket)
        with self.assertRaises(HTTPException):
            self.decide(ticket, True)

    def test_unclear_report_makes_no_ticket(self):
        result = server.intake(server.Report(message="no wifi"))
        self.assertEqual(result, {"device_id": "unknown"})
        self.assertEqual(tickets.list_tickets(), [])

    def test_repeat_report_joins_the_open_ticket(self):
        self.assertEqual(self.report(), self.report("Lab 3 door is still broken"))
        self.assertEqual(len(tickets.list_tickets()), 1)

    def test_inbox_follows_the_ticket(self):
        first = server.list_reports()[0]
        self.assertEqual(first["state"], "waiting")
        report = server.Report(message=first["message"], number=0)
        ticket = server.intake(report)["ticket"]
        self.assertEqual(server.list_reports()[0]["state"], "open")
        server.diagnosis(ticket)
        server.review(ticket)
        self.decide(ticket, True)
        self.assertEqual(server.list_reports()[0]["state"], "closed")

    def test_ai_failure_is_reported(self):
        server.client = FakeClient([])  # no answers left, so it breaks
        with self.assertRaises(HTTPException) as caught:
            self.report()
        self.assertEqual(caught.exception.status_code, 502)

    def test_reviewer_must_clearly_say_yes(self):
        for answer in ["false", "true", None]:
            server.client = FakeClient(DEMO_ANSWERS[:2] + [{"approved": answer, "reason": "?"}])
            ticket = self.report()
            server.diagnosis(ticket)
            server.review(ticket)
            with self.assertRaises(HTTPException):
                self.decide(ticket, True)

    def test_badly_shaped_plan_is_reported(self):
        bad_plan = {"explanation": "No power", "steps": "Turn it on"}
        server.client = FakeClient([DEMO_ANSWERS[0], bad_plan])
        ticket = self.report()
        with self.assertRaises(HTTPException) as caught:
            server.diagnosis(ticket)
        self.assertEqual(caught.exception.status_code, 502)

    def test_healthy_device_is_not_marked_repaired(self):
        ticket = self.report("Is the main door locking properly?")
        server.diagnosis(ticket)
        server.review(ticket)
        self.decide(ticket, True)
        self.assertNotIn("repaired", devices.devices["door-main"])

    def test_every_device_can_be_diagnosed(self):
        for device_id in list(devices.devices):
            ticket = self.report(f"Something is wrong ({device_id})")
            self.assertTrue(server.diagnosis(ticket)["steps"])


class GuessTests(unittest.TestCase):
    def test_finds_the_right_device(self):
        self.assertEqual(guess_device("I can't get into lab 3"), "door-lab-3")
        self.assertEqual(guess_device("The café Wi-Fi keeps dropping"), "wifi-cafe")
        self.assertEqual(guess_device("Lab 3 camera is black"), "cctv-lab-3")


if __name__ == "__main__":
    unittest.main()
