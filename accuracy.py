"""Checks how often Intake picks the right device, using 20 simulated reports.

python3 accuracy.py          asks Gemini (20 requests, a few seconds apart)
python3 accuracy.py --fake   scores the keyword rules, to compare against
"""
import sys
import time

from dotenv import load_dotenv
from google import genai

from fake_ai import DemoClient
from intake import read_report

CASES = [
    ("The lab 3 door won't lock", "door-lab-3"),
    ("My card does nothing at lab 3", "door-lab-3"),
    ("Lab 3 is standing open and nobody can shut it properly", "door-lab-3"),
    ("Is the main entrance stuck?", "door-main"),
    ("The main door feels loose", "door-main"),
    ("Café Wi-Fi keeps dropping", "wifi-cafe"),
    ("I can't stay online while I eat lunch at the cafe", "wifi-cafe"),
    ("Wi-Fi in lab 3 is really slow", "wifi-lab-3"),
    ("No wireless anywhere in Block B", "wifi-block-b"),
    ("Can someone check the library Wi-Fi?", "wifi-library"),
    ("Lobby camera is black", "cctv-lobby"),
    ("Security can't see the lobby on their screen", "cctv-lobby"),
    ("The lab 3 camera went dark this morning", "cctv-lab-3"),
    ("We stopped getting electricity readings from lab 3", "meter-lab-3"),
    ("Several wired machines in lab 3 lost their network at the same moment", "switch-lab-3"),
    ("The network socket on the wall in lab 3 is dead", "port-lab-3"),
    ("One PC in lab 3 says it has no connection", "pc-lab-3"),
    ("The internet isn't working", "unknown"),
    ("Something is broken upstairs", "unknown"),
    ("The projector in lab 3 won't turn on", "unknown"),
]


def score(client, pause):
    correct = 0
    for message, expected in CASES:
        result = read_report(message, client)
        answer = result["device_id"]
        if answer == expected:
            correct = correct + 1
            print("right:", message, "->", answer)
        else:
            print("WRONG:", message, "->", answer, "but it should be", expected)
        time.sleep(pause)
    return correct


if __name__ == "__main__":
    load_dotenv()
    if "--fake" in sys.argv:
        correct = score(DemoClient(), 0)
    else:
        correct = score(genai.Client(), 7)  # wait 7 seconds between requests
    print(correct, "out of", len(CASES), "correct")
