# Simulated devices. "tests" holds the readings the diagnosis agent sees.
devices = {
    "wifi-block-b": {
        "type": "wifi",
        "power": True,
        "online": False,
        "signal": 0,
        "tests": {},
    },
    "wifi-library": {
        "type": "wifi",
        "power": True,
        "online": True,
        "signal": 85,
        "tests": {},
    },
    "wifi-cafe": {
        "type": "wifi",
        "power": True,
        "online": True,
        "signal": 20,
        "tests": {
            "Signal": "-79 dBm",
            "Channel": "11, shared with 6 others",
            "Power over Ethernet": "13.1 W",
        },
    },
    "wifi-lab-3": {
        "type": "wifi",
        "power": True,
        "online": True,
        "signal": 18,
        "tests": {
            "Signal": "-82 dBm",
            "Channel": "6, shared with 4 others",
            "Power over Ethernet": "12.9 W",
        },
    },
    "door-lab-3": {
        "type": "door",
        "power": False,
        "online": False,
        "tests": {
            "Ping the controller": "No reply",
            "Power at the PoE splitter": "0 W",
            "Lock loop": "Open, so the door released",
        },
    },
    "door-main": {
        "type": "door",
        "power": True,
        "online": True,
        "tests": {
            "Ping the controller": "Replies in 2 ms",
            "Power at the PoE splitter": "7.1 W",
            "Lock loop": "Holding",
        },
    },
    "cctv-lobby": {
        "type": "cctv",
        "power": True,
        "online": False,
        "tests": {
            "Ping the camera": "No reply",
            "Power over Ethernet": "6.4 W",
            "Link light": "Off",
        },
    },
    "cctv-lab-3": {
        "type": "cctv",
        "power": True,
        "online": False,
        "tests": {
            "Ping the camera": "No reply",
            "Power over Ethernet": "6.2 W",
            "Link light": "Off",
        },
    },
    "meter-lab-3": {
        "type": "meter",
        "power": True,
        "online": False,
        "tests": {
            "Display": "On",
            "Ping the meter": "No reply",
            "Last reading": "3 hours ago",
        },
    },
    "switch-lab-3": {
        "type": "switch",
        "power": True,
        "online": True,
        "port_18_off": True,
        "tests": {
            "Ping the switch": "Replies in 1 ms",
            "Port 18": "Err-disabled",
            "PoE in use": "112 of 370 W",
        },
    },
    "port-lab-3": {
        "type": "port",
        "power": True,
        "online": False,
        "broken_cable": True,
        "tests": {
            "Tone traced to": "Patch panel A, port 14",
            "Continuity": "Pair 3 is open",
            "Break is at": "31 m of 42 m",
        },
    },
    "pc-lab-3": {
        "type": "pc",
        "power": True,
        "online": False,
        "no_address": True,
        "tests": {
            "Link light": "On",
            "Ping the computer": "No reply",
            "Its address": "169.254.18.7, self-assigned",
        },
    },
}


def diagnose(device_id):
    device = devices.get(device_id)
    if device is None:
        return "Unknown device"
    elif device["power"] == False:
        return "No power: check the power supply"
    elif "port_18_off" in device:
        return "Port 18 shut itself down: find the cause, then re-enable it"
    elif "broken_cable" in device:
        return "Broken cable: pair 3 is open"
    elif "no_address" in device:
        return "No address from DHCP: check the port's VLAN"
    elif device["online"] == False:
        return "Powered but offline: check the network cable or switch port"
    elif device["type"] == "wifi" and device["signal"] < 40:
        return "Weak signal: check for interference or move the access point"
    else:
        return "Device looks healthy"


def repair(device_id):
    """Pretend the approved fix was carried out."""
    device = devices[device_id]
    device["power"] = True
    device["online"] = True
    device["repaired"] = True
    device["tests"] = {}  # the old readings no longer apply
    if device["type"] == "wifi":
        device["signal"] = 90
    for problem in ["port_18_off", "broken_cable", "no_address"]:
        if problem in device:
            del device[problem]


if __name__ == "__main__":
    for device_id in devices:
        print(device_id, "->", diagnose(device_id))
