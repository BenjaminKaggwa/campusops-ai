import json

from dotenv import load_dotenv
from google import genai

from devices import devices
from tickets import create_ticket, list_tickets, setup

load_dotenv()

MODEL = "gemini-3.5-flash"

SCHEMA = {
    "type": "object",
    "properties": {
        "device_id": {"type": "string", "enum": list(devices) + ["unknown"]},
        "summary": {"type": "string"},
    },
    "required": ["device_id", "summary"],
}


def read_report(message, client):
    prompt = f"""You are the intake agent for a campus IT help desk.
Pick the device this report is about. If it is unclear, use "unknown".
Write a one-sentence summary. Do not guess the cause.

Devices: {list(devices)}
Report: {message}"""

    response = client.interactions.create(
        model=MODEL,
        input=prompt,
        response_format={
            "type": "text",
            "mime_type": "application/json",
            "schema": SCHEMA,
        },
    )
    result = json.loads(response.output_text)
    if not isinstance(result["summary"], str):
        raise ValueError("The summary is missing")
    if result["device_id"] not in devices:
        result["device_id"] = "unknown"
    return result


if __name__ == "__main__":
    setup()
    report = input("What's the problem? ")
    result = read_report(report, genai.Client())
    print(result)

    if result["device_id"] == "unknown":
        print("I can't tell which device this is. Please give the location.")
    else:
        create_ticket(result["device_id"], result["summary"])
        print("Ticket saved:", list_tickets()[-1])
