# CampusOps AI

A help desk for campus network faults, run by three AI agents. You report a problem, the agents work out
what is wrong, and a person approves the fix.

![The agents checking a door in Lab 3](ui/images/screenshot.jpg)

All devices, faults and repairs are simulated. No real campus systems or data are used.
The 3D campus is an unofficial model based on public photos.

## How it works

1. **Intake** reads the report, picks the device and opens a ticket. If the report is unclear, it asks which device you mean.
2. **Diagnosis** gets the device's readings and a finding from rule-based checks, then writes the steps to fix it.
3. **Reviewer** rejects a plan that is unsafe or does not match the finding.
4. **You** approve or reject. The server refuses an approval if the reviewer has not passed the plan.

The finding always comes from the rules in `devices.py`, so the AI explains faults but does not decide them.

## Run it

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python3 server.py --fake
```

Open http://localhost:8000. `--fake` uses keyword rules instead of AI, so it needs no key.

To use Gemini, put `GEMINI_API_KEY=your-key` in a file called `.env`, then run `python3 server.py`.

To use the terminal instead of the 3D page, run `python3 main.py --fake`.

## Files

| File | What it does |
| --- | --- |
| `devices.py` | The simulated devices and the rule-based checks |
| `tickets.py` | Saves tickets in SQLite |
| `intake.py`, `diagnosis.py`, `reviewer.py` | The three agents |
| `server.py` | The FastAPI server that joins the agents to the page |
| `main.py` | The same help desk in the terminal |
| `fake_ai.py` | Stand-ins for Gemini, for tests and `--fake` |
| `ui/` | The 3D page |

## Test it

```bash
python3 -m unittest
```

The tests use the stand-ins, so they check the code and the approval rules, not how good Gemini's answers are.

## Progress

- [x] Rule-based diagnosis and ticket storage
- [x] Intake, Diagnosis and Reviewer agents
- [x] Human approval before a ticket is closed
- [x] 3D web page joined to the agents
- [ ] Full run with Gemini
- [ ] Accuracy test on 20 simulated faults
