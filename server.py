"""The help desk web server. It joins the 3D page in ui/ to the Python agents.

python3 server.py          uses Gemini (needs GEMINI_API_KEY in .env)
python3 server.py --fake   uses keyword rules instead of AI, so no key is needed
"""
import sys
import time

import uvicorn
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from google import genai
from pydantic import BaseModel, Field

from devices import devices, repair
from diagnosis import plan_fix
from fake_ai import DemoClient
from intake import read_report
from reports import REPORTS
from reviewer import review_plan
from tickets import close_ticket, create_ticket, find_open_ticket, get_status, setup

app = FastAPI(title="CampusOps AI")

client = None  # Gemini or the demo rules. Chosen when the server starts.
jobs = {}  # ticket number -> what the agents have found so far
inbox = {}  # report number -> its ticket number, or "unclear"
start_time = time.time()

AI_PROBLEM = "The AI didn't answer. Wait a moment, then try again."


# ---------- what the page sends us ----------

class Report(BaseModel):
    message: str = Field(min_length=1, max_length=500)
    number: int = Field(default=-1, lt=len(REPORTS))  # -1 means it was typed or clicked, not taken from the inbox


class Decision(BaseModel):
    approved: bool


# ---------- small helpers ----------

def get_job(ticket_id):
    if ticket_id not in jobs:
        raise HTTPException(404, "There is no open ticket with that number.")
    return jobs[ticket_id]


def get_report_state(number):
    if number not in inbox:
        return "waiting"
    if inbox[number] == "unclear":
        return "unclear"
    return get_status(inbox[number])


# ---------- what the page can ask for ----------

@app.get("/api/status")
def status():
    ai = "gemini"
    if isinstance(client, DemoClient):
        ai = "fake"

    repaired = []
    for device_id in devices:
        if "repaired" in devices[device_id]:
            repaired.append(device_id)

    return {"ai": ai, "repaired": repaired}


@app.get("/api/reports")
def list_reports():
    seconds = time.time() - start_time
    arrived = []
    for number, report in enumerate(REPORTS):
        if seconds >= report["after"]:
            arrived.append({
                "number": number,
                "message": report["message"],
                "state": get_report_state(number),
            })
    return arrived


# Step 1: Intake reads the report and opens a ticket
@app.post("/api/tickets")
def intake(report: Report):
    try:
        result = read_report(report.message, client)
    except Exception as error:
        print("Intake failed:", error)
        raise HTTPException(502, AI_PROBLEM)

    device_id = result["device_id"]
    if device_id == "unknown":
        if report.number >= 0:
            inbox[report.number] = "unclear"
        return {"device_id": "unknown"}

    # If this device already has an open ticket, use that one
    ticket_id = find_open_ticket(device_id)
    if ticket_id is None:
        ticket_id = create_ticket(device_id, result["summary"])

    if report.number >= 0:
        inbox[report.number] = ticket_id
    jobs[ticket_id] = {
        "device_id": device_id,
        "summary": result["summary"],
        "plan": None,
        "review": None,
    }
    return {"ticket": ticket_id, "device_id": device_id}


# Step 2: Diagnosis checks the device and writes a plan
@app.post("/api/tickets/{ticket_id}/diagnosis")
def diagnosis(ticket_id: int):
    job = get_job(ticket_id)
    try:
        plan = plan_fix(job["device_id"], job["summary"], client)
    except Exception as error:
        print("Diagnosis failed:", error)
        raise HTTPException(502, AI_PROBLEM)

    job["plan"] = plan
    job["review"] = None  # a new plan always needs a new review
    return {
        "finding": plan["finding"],
        "explanation": plan["explanation"],
        "steps": plan["steps"],
        "tests": devices[job["device_id"]]["tests"],
        "healthy": plan["finding"] == "Device looks healthy",
    }


# Step 3: Reviewer checks the plan is safe
@app.post("/api/tickets/{ticket_id}/review")
def review(ticket_id: int):
    job = get_job(ticket_id)
    plan = job["plan"]
    if plan is None:
        raise HTTPException(409, "Diagnosis has to finish first.")
    try:
        result = review_plan(plan, client)
    except Exception as error:
        print("Review failed:", error)
        raise HTTPException(502, AI_PROBLEM)

    # If Diagnosis made a new plan while we waited, this review is out of date
    if job["plan"] is not plan:
        raise HTTPException(409, "The plan changed. Review it again.")
    job["review"] = result
    return result


# Step 4: a person says yes or no
@app.post("/api/tickets/{ticket_id}/decision")
def decision(ticket_id: int, choice: Decision):
    job = get_job(ticket_id)

    if not choice.approved:
        del jobs[ticket_id]
        return {"status": "open"}

    # Nobody can approve a plan that the reviewer hasn't passed
    if job["review"] is None or not job["review"]["approved"]:
        raise HTTPException(409, "The reviewer hasn't approved this plan.")

    if job["plan"]["finding"] != "Device looks healthy":
        repair(job["device_id"])
    close_ticket(ticket_id)
    del jobs[ticket_id]
    return {"status": "closed"}


# This goes last, so the /api addresses above are checked first.
# Only the ui folder is shared, so nobody can open .env.
app.mount("/", StaticFiles(directory="ui", html=True))


if __name__ == "__main__":
    load_dotenv()
    setup()
    if "--fake" in sys.argv:
        client = DemoClient()
        print("FAKE MODE: simple keyword rules, no AI")
    else:
        try:
            client = genai.Client()
        except ValueError:
            print("No Gemini key found. Put GEMINI_API_KEY in .env,")
            print("or run: python3 server.py --fake")
            sys.exit(1)
    print("Open http://localhost:8000")
    uvicorn.run(app, host="127.0.0.1", port=8000, log_level="warning")
