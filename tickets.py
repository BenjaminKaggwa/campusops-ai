import sqlite3
from devices import diagnose

DB = "campusops.db"

def setup():
    with sqlite3.connect(DB) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS tickets (
                id INTEGER PRIMARY KEY,
                device_id TEXT NOT NULL,
                message TEXT NOT NULL,
                diagnosis TEXT,
                status TEXT DEFAULT 'open'
            )
        """)

def create_ticket(device_id, message):
    diagnosis = diagnose(device_id)
    with sqlite3.connect(DB) as conn:
        cursor = conn.execute(
            "INSERT INTO tickets (device_id, message, diagnosis) VALUES (?, ?, ?)",
            (device_id, message, diagnosis),
        )
        return cursor.lastrowid

def list_tickets():
    with sqlite3.connect(DB) as conn:
        return conn.execute("SELECT * FROM tickets").fetchall()

def find_open_ticket(device_id):
    """Find the open ticket for a device, so repeat reports don't make duplicates."""
    for ticket_id, ticket_device, message, diagnosis, status in list_tickets():
        if ticket_device == device_id and status == "open":
            return ticket_id
    return None

def get_status(wanted_id):
    for ticket_id, ticket_device, message, diagnosis, status in list_tickets():
        if ticket_id == wanted_id:
            return status
    return None

def close_ticket(ticket_id):
    with sqlite3.connect(DB) as conn:
        cursor = conn.execute(
            "UPDATE tickets SET status = ? WHERE id = ?", ("closed", ticket_id)
        )
        return cursor.rowcount == 1

if __name__ == "__main__":
    setup()
    create_ticket("wifi-block-b", "Wi-Fi is down in Block B")
    create_ticket("door-lab-3", "Lab 3 door won't read my card")
    for ticket in list_tickets():
        print(ticket)
