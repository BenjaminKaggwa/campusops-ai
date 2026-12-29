import os
import tempfile
import unittest

import tickets
from fake_ai import DEMO_ANSWERS, FakeClient
from main import handle_report


class AgentTests(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.old_db = tickets.DB
        tickets.DB = os.path.join(self.folder.name, "test.db")
        tickets.setup()

    def tearDown(self):
        tickets.DB = self.old_db
        self.folder.cleanup()

    def status(self):
        return tickets.list_tickets()[0][4]

    def test_approved_fix_closes_ticket(self):
        handle_report("lab 3", FakeClient(DEMO_ANSWERS), lambda plan: True)
        self.assertEqual(self.status(), "closed")

    def test_human_says_no(self):
        handle_report("lab 3", FakeClient(DEMO_ANSWERS), lambda plan: False)
        self.assertEqual(self.status(), "open")

    def test_reviewer_says_no(self):
        answers = DEMO_ANSWERS[:2] + [{"approved": False, "reason": "Unsafe"}]
        # The human would say yes, but the reviewer must stop it first
        handle_report("lab 3", FakeClient(answers), lambda plan: True)
        self.assertEqual(self.status(), "open")

    def test_made_up_device_is_unknown(self):
        answers = [{"device_id": "toaster", "summary": "Broken"}]
        result = handle_report("help", FakeClient(answers), lambda plan: True)
        self.assertIn("Need more information", result)
        self.assertEqual(tickets.list_tickets(), [])


if __name__ == "__main__":
    unittest.main()
