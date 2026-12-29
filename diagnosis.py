import json

from google import genai

from devices import devices, diagnose
from intake import MODEL, read_report
from tickets import create_ticket, list_tickets, setup

SCHEMA = {
    "type": "object",
    "properties": {
        "explanation": {"type": "string"},
        "steps": {"type": "array", "items": {"type": "string"}},
    },
    "required": ["explanation", "steps"],
}


def plan_fix(device_id, summary, client):
    finding = diagnose(device_id)
    prompt = f"""You are the diagnosis agent for a campus IT help desk.
Explain the fault in one simple sentence, then give 2 to 4 steps to fix it.
Use only the facts below. Do not invent other faults.

Report: {summary}
Device: {device_id}
Readings: {devices[device_id]}
Finding: {finding}"""

    response = client.interactions.create(
        model=MODEL,
        input=prompt,
        response_format={
            "type": "text",
            "mime_type": "application/json",
            "schema": SCHEMA,
        },
    )
    plan = json.loads(response.output_text)
    if not isinstance(plan["steps"], list):
        raise ValueError("The plan has no list of steps")
    plan["finding"] = finding
    return plan


if __name__ == "__main__":
    setup()
    client = genai.Client()
    report = read_report(input("What's the problem? "), client)

    if report["device_id"] == "unknown":
        print("I can't tell which device this is. Please give the location.")
    else:
        plan = plan_fix(report["device_id"], report["summary"], client)
        create_ticket(report["device_id"], report["summary"])
        print("Finding:", plan["finding"])
        print("Explanation:", plan["explanation"])
        for number, step in enumerate(plan["steps"], start=1):
            print(f"{number}. {step}")
        print("Ticket saved:", list_tickets()[-1])
