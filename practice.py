import tickets
from devices import devices, diagnose

tickets.DB = "practice.db"
tickets.setup()

# 1. Make a new device
devices["wifi-gym"] = {"type": "wifi", "power": True, "online": True, "signal": 90}
print("1.", diagnose("wifi-gym"))

# 2. Weaken the signal
devices["wifi-gym"]["signal"] = 15
print("2.", diagnose("wifi-gym"))

# 3. Take it offline
devices["wifi-gym"]["online"] = False
print("3.", diagnose("wifi-gym"))

# 4. Cut the power
devices["wifi-gym"]["power"] = False
print("4.", diagnose("wifi-gym"))

# 5. Save a ticket
ticket_id = tickets.create_ticket("wifi-gym", "No internet in the gym")
print("5.", tickets.list_tickets()[-1])

# 6. Close it
print("6.", tickets.close_ticket(ticket_id))
print("7.", tickets.list_tickets()[-1])