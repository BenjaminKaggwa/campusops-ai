# CampusOps AI

A help desk for campus network faults. It takes a fault report, diagnoses the device and saves a ticket.

**Status: in progress.** The rule-based diagnosis and ticket storage work today. The AI agents are not built yet.

All devices and faults are simulated. No real campus systems or data are used.

## Working now

- Diagnoses simulated Wi-Fi and door access faults
- Saves tickets in SQLite, and lists and closes them
- Has unit tests

## Planned

- [ ] Intake agent: turns a message into a structured ticket
- [ ] Diagnosis agent: uses the rule-based checks as a tool
- [ ] Reviewer agent: rejects unsupported fixes
- [ ] Human approval before a ticket is closed
- [ ] Accuracy test on 20 simulated faults
- [ ] FastAPI web page

## Run it

Needs Python 3. There is nothing else to install.

```bash
python3 devices.py
python3 tickets.py
python3 -m unittest
```
