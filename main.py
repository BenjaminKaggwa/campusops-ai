import sys

from google import genai

from diagnosis import plan_fix
from fake_ai import DemoClient
from intake import read_report
from reviewer import review_plan
from tickets import close_ticket, create_ticket, find_open_ticket, setup


def ask_human(plan):
    print("Finding:", plan["finding"])
    print("Explanation:", plan["explanation"])
    for number, step in enumerate(plan["steps"], start=1):
        print(f"{number}. {step}")
    return input("Approve this fix? (y/n) ").strip().lower() == "y"


def handle_report(message, client, approve):
    report = read_report(message, client)
    if report["device_id"] == "unknown":
        return "Need more information: which device or location?"

    ticket_id = find_open_ticket(report["device_id"])
    if ticket_id is None:
        ticket_id = create_ticket(report["device_id"], report["summary"])
    plan = plan_fix(report["device_id"], report["summary"], client)
    review = review_plan(plan, client)

    if not review["approved"]:
        return f"Ticket {ticket_id} stays open. Reviewer said no: {review['reason']}"
    if not approve(plan):
        return f"Ticket {ticket_id} stays open. A person said no."

    close_ticket(ticket_id)
    return f"Ticket {ticket_id} closed."


if __name__ == "__main__":
    setup()
    if "--fake" in sys.argv:
        client = DemoClient()
        print("FAKE MODE: simple keyword rules, no AI")
    else:
        try:
            client = genai.Client()
        except ValueError:
            print("No Gemini key found. Put GEMINI_API_KEY in .env,")
            print("or run: python3 main.py --fake")
            sys.exit(1)
    print(handle_report(input("What's the problem? "), client, ask_human))
