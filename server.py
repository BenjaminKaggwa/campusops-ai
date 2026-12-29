"""The help desk web server. It joins the 3D page in ui/ to the Python agents.

python3 server.py          uses Gemini (needs GEMINI_API_KEY in .env)
python3 server.py --fake   uses keyword rules instead of AI, so no key is needed
"""
import sys
from pathlib import Path

import uvicorn
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from google import genai
from pydantic import BaseModel, Field

from devices import devices, diagnose, repair
from diagnosis import plan_fix
from fake_ai import DemoClient
from intake import read_report
from reviewer import review_plan
from tickets import close_ticket, create_ticket, setup

app = FastAPI(title="CampusOps AI")
client = None  # set when the server starts
jobs = {}  # ticket id -> what the agents have found so far


class Report(BaseModel):
    message: str = Field(min_length=1, max_length=500)


class Decision(BaseModel):
    approved: bool


def ask(agent, *details):
    """Run one agent. If the AI fails, tell the page instead of crashing."""
    try:
        return agent(*details, client)
    except Exception as error:
        print(f"{agent.__name__} failed: {error}")
        raise HTTPException(502, "The AI didn't answer. Wait a moment, then try again.")


def get_job(ticket_id):
    if ticket_id not in jobs:
        raise HTTPException(404, "There is no open ticket with that number.")
    return jobs[ticket_id]


@app.get("/api/status")
def status():
    return {
        "ai": "fake" if isinstance(client, DemoClient) else "gemini",
        "repaired": [d for d in devices if devices[d].get("repaired")],
    }


@app.post("/api/tickets")
def intake(report: Report):
    result = ask(read_report, report.message)
    device_id = result["device_id"]
    if device_id == "unknown":
        return {"device_id": "unknown"}
    ticket_id = create_ticket(device_id, result["summary"])
    jobs[ticket_id] = {"device_id": device_id, "summary": result["summary"]}
    return {"ticket": ticket_id, **jobs[ticket_id]}


@app.post("/api/tickets/{ticket_id}/diagnosis")
def diagnosis(ticket_id: int):
    job = get_job(ticket_id)
    job["review"] = None  # a new plan always needs a new review
    job["plan"] = ask(plan_fix, job["device_id"], job["summary"])
    tests = devices[job["device_id"]].get("tests", {})
    healthy = diagnose(job["device_id"]) == "Device looks healthy"
    return {**job["plan"], "tests": tests, "healthy": healthy}


@app.post("/api/tickets/{ticket_id}/review")
def review(ticket_id: int):
    job = get_job(ticket_id)
    if not job.get("plan"):
        raise HTTPException(409, "Diagnosis has to finish first.")
    job["review"] = ask(review_plan, job["plan"])
    return job["review"]


@app.post("/api/tickets/{ticket_id}/decision")
def decision(ticket_id: int, choice: Decision):
    job = get_job(ticket_id)
    if choice.approved:
        # A person can't approve something the reviewer hasn't passed
        if not job.get("review") or not job["review"]["approved"]:
            raise HTTPException(409, "The reviewer hasn't approved this plan.")
        repair(job["device_id"])
        devices[job["device_id"]]["repaired"] = True
        close_ticket(ticket_id)
    del jobs[ticket_id]
    return {"status": "closed" if choice.approved else "open"}


# This goes last, so /api addresses are matched first. Only ui/ is shared, never .env.
app.mount("/", StaticFiles(directory=Path(__file__).parent / "ui", html=True))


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
            sys.exit("No Gemini key found. Put GEMINI_API_KEY in .env, or run: python3 server.py --fake")
    print("Open http://localhost:8000")
    uvicorn.run(app, host="127.0.0.1", port=8000, log_level="warning")
