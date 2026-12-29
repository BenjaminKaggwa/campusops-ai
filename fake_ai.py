"""Stand-ins for Gemini. There is no AI in this file.

FakeClient gives back the answers you hand it. The tests use it.
DemoClient uses simple keyword rules, so the page works without a key.
"""
import json

from devices import devices


class FakeResponse:
    def __init__(self, answer):
        self.output_text = json.dumps(answer)


class FakeClient:
    def __init__(self, answers):
        self.answers = list(answers)
        self.interactions = self  # so client.interactions.create() works, like Gemini's

    def create(self, **details):
        return FakeResponse(self.answers.pop(0))


DEMO_ANSWERS = [
    {"device_id": "door-lab-3", "summary": "User cannot get into lab 3."},
    {
        "explanation": "The door reader has no power.",
        "steps": ["Check the power supply is on.", "Test the door with a card."],
    },
    {"approved": True, "reason": "The steps are safe and match the finding."},
]

# Words that tell us the kind of device
KIND_WORDS = {
    "wall port": "port",
    "socket": "port",
    "door": "door",
    "card": "door",
    "get into": "door",
    "wi-fi": "wifi",
    "wifi": "wifi",
    "wireless": "wifi",
    "camera": "cctv",
    "cctv": "cctv",
    "meter": "meter",
    "switch": "switch",
    "computer": "pc",
    "pc": "pc",
}

# Words that tell us the place
PLACE_WORDS = {
    "lab 3": "lab-3",
    "café": "cafe",
    "cafe": "cafe",
    "lobby": "lobby",
    "main": "main",
    "library": "library",
    "block b": "block-b",
}

# How to fix each finding. The key is how the finding starts.
STEPS = {
    "No power": ["Reseat the cable at the power supply", "Test the device again"],
    "Port": ["Find what tripped the port", "Re-enable the port and watch it"],
    "Broken cable": ["Move to the spare cable", "Test all four pairs"],
    "No address": ["Put the port on the right VLAN", "Renew the computer's address"],
    "Powered but offline": ["Check the network cable is seated", "Check the light on the switch port"],
    "Weak signal": ["Move to a clearer channel", "Measure the signal again"],
    "Device looks healthy": ["No repair needed", "Ask the person to try again"],
}


def find_word(text, words):
    """Return what the first matching word means, or None."""
    for word in words:
        if word in text:
            return words[word]
    return None


def guess_device(report):
    text = report.lower()

    # The report might already contain the id, like "door-lab-3"
    for device_id in devices:
        if device_id in text:
            return device_id

    kind = find_word(text, KIND_WORDS)
    place = find_word(text, PLACE_WORDS)
    if kind is None or place is None:
        return "unknown"

    device_id = kind + "-" + place
    if device_id in devices:
        return device_id
    return "unknown"


def choose_steps(finding):
    for start in STEPS:
        if finding.startswith(start):
            return STEPS[start]
    return ["Ask a technician to look at it"]


class DemoClient:
    def __init__(self):
        self.interactions = self

    def create(self, input, **details):
        # Each agent's prompt says which agent it is
        if "intake agent" in input:
            report = input.split("Report:")[1].strip()
            answer = {"device_id": guess_device(report), "summary": report}
        elif "diagnosis agent" in input:
            finding = input.split("Finding:")[1].strip()
            answer = {"explanation": finding, "steps": choose_steps(finding)}
        else:
            answer = {"approved": True, "reason": "The steps match the finding."}
        return FakeResponse(answer)
