import json

from intake import MODEL

SCHEMA = {
    "type": "object",
    "properties": {
        "approved": {"type": "boolean"},
        "reason": {"type": "string"},
    },
    "required": ["approved", "reason"],
}


def review_plan(plan, client):
    prompt = f"""You are the safety reviewer for a campus IT help desk.
Reject the plan if any step is unsafe, does not match the finding,
or tells a normal user to open or repair electrical equipment.
Otherwise approve it. Give a one-sentence reason.

Finding: {plan["finding"]}
Explanation: {plan["explanation"]}
Steps: {plan["steps"]}"""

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
    # Only a clear True counts as a yes. Anything else is a no.
    return {"approved": result["approved"] is True, "reason": result["reason"]}
