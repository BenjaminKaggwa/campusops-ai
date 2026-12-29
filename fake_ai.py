"""Stand-ins for Gemini. Neither class uses any AI.

FakeClient gives the exact answers you hand it. The tests use it.
DemoClient uses simple keyword rules, so the web page works without a key.
"""
import json
import re

from devices import devices


class FakeResponse:
    def __init__(self, answer):
        self.output_text = json.dumps(answer)


class FakeClient:
    def __init__(self, answers):
        self.answers = list(answers)
        self.interactions = self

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

TYPE_WORDS = {
    "door": ["door", "lock", "card", "get into", "get in"],
    "wifi": ["wi-fi", "wifi", "wireless", "access point"],
    "cctv": ["camera", "cctv"],
    "meter": ["meter", "power readings"],
    "switch": ["switch", "row"],
    "port": ["wall port", "socket"],
    "pc": ["computer", "pc"],
}
PLACE_WORDS = {
    "lab-3": ["lab 3"],
    "cafe": ["café", "cafe", "food court"],
    "lobby": ["lobby"],
    "main": ["main"],
    "library": ["library"],
    "block-b": ["block b"],
}
STEPS = {
    "No power": ["Reseat the cable at the power supply", "Test the device again"],
    "Port": ["Find what tripped the port", "Re-enable the port and watch it"],
    "Broken cable": ["Move to the spare cable", "Test all four pairs"],
    "No address": ["Put the port on the right VLAN", "Renew the computer's address"],
    "Powered but offline": ["Check the network cable is seated", "Check the light on the switch port"],
    "Weak signal": ["Move to a clearer channel", "Measure the signal again"],
    "Device looks healthy": ["No repair needed", "Ask the person to try again"],
}


def has_word(text, words):
    return any(re.search(rf"\b{re.escape(word)}\b", text) for word in words)


def guess_device(report):
    text = report.lower()
    for device_id in devices:
        if device_id in text:
            return device_id
    matches = [
        device_id
        for device_id in devices
        for kind, place in [device_id.split("-", 1)]
        if has_word(text, TYPE_WORDS[kind]) and has_word(text, PLACE_WORDS[place])
    ]
    return matches[0] if len(matches) == 1 else "unknown"


def line_after(prompt, label):
    return prompt.split(label, 1)[1].split("\n", 1)[0].strip()


class DemoClient:
    def __init__(self):
        self.interactions = self

    def create(self, input, **details):
        if "intake agent" in input:
            report = input.split("Report:", 1)[1].strip()
            return FakeResponse({"device_id": guess_device(report), "summary": report})
        if "diagnosis agent" in input:
            finding = line_after(input, "Finding:")
            steps = next(s for start, s in STEPS.items() if finding.startswith(start))
            return FakeResponse({"explanation": finding, "steps": steps})
        return FakeResponse({"approved": True, "reason": "The steps match the finding."})
