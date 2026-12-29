devices = {
    "wifi-block-b": {"type": "wifi", "power": True, "online": False, "signal": 0},
    "wifi-library": {"type": "wifi", "power": True, "online": True, "signal": 85},
    "wifi-cafe": {"type": "wifi", "power": True, "online": True, "signal": 20},
    "door-lab-3": {"type": "door", "power": False, "online": False},
    "door-main": {"type": "door", "power": True, "online": True},
}

def diagnose(device_id):
    device = devices.get(device_id)
    if device is None:
        return "Unknown device"
    if not device["power"]:
        return "No power: check the power supply"
    if not device["online"]:
        return "Powered but offline: check the network cable or switch port"
    if device["type"] == "wifi" and device["signal"] < 40:
        return "Weak signal: check for interference or move the access point"
    return "Device looks healthy"

if __name__ == "__main__":
    for device_id in devices:
        print(device_id, "->", diagnose(device_id))
