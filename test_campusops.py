import os
import tempfile
import unittest

import tickets
from devices import diagnose


class DiagnoseTests(unittest.TestCase):
    def test_no_power(self):
        self.assertIn("No power", diagnose("door-lab-3"))

    def test_offline(self):
        self.assertIn("offline", diagnose("wifi-block-b"))

    def test_weak_signal(self):
        self.assertIn("Weak signal", diagnose("wifi-cafe"))

    def test_healthy(self):
        self.assertIn("healthy", diagnose("door-main"))

    def test_unknown_device(self):
        self.assertEqual(diagnose("nope"), "Unknown device")


class TicketTests(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.old_db = tickets.DB
        tickets.DB = os.path.join(self.folder.name, "test.db")
        tickets.setup()

    def tearDown(self):
        tickets.DB = self.old_db
        self.folder.cleanup()

    def test_create_then_close(self):
        ticket_id = tickets.create_ticket("door-lab-3", "Door is dead")
        self.assertEqual(tickets.list_tickets()[0][4], "open")
        self.assertTrue(tickets.close_ticket(ticket_id))
        self.assertEqual(tickets.list_tickets()[0][4], "closed")

    def test_close_missing_ticket(self):
        self.assertFalse(tickets.close_ticket(999))


if __name__ == "__main__":
    unittest.main()


