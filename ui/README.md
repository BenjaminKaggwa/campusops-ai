# CampusOps AI: the 3D interface

Walk into a campus building, click a broken device, and watch three agents work on it.
Intake matches the report to a device, Diagnosis follows the cable and tests it,
Reviewer checks the plan, and a person approves or rejects the fix.

**This is a simulation.** The reports, readings and answers are scripted.
It is not connected to the Python agents in this repository yet.

## Run it

```bash
cd ui
python3 -m http.server 8000
```

Open http://localhost:8000 for drones, or http://localhost:8000/?agents=satellites for satellites.
A laptop with a graphics chip works best.

## What you can click

| Device | Fault |
| --- | --- |
| Door access | The PoE splitter has no power, so the lock releases |
| Switch | Port 18 shut itself down after an error |
| Access point | Weak signal on a crowded channel |
| Camera | Has power but no link |
| Smart meter | Readings have stopped |
| Wall port | One pair in the cable is broken |
| Computer | No address from DHCP |

Centre Point has a camera, an access point, and a main door that turns out to be fine.

## Files

- `index.html`, `style.css`, `app.js`: the page, words and buttons
- `src/`: the 3D campus, rooms, equipment and animation
- `world.js`: `src/` built into one file

After changing anything in `src/`, run `npm install` once, then `npm run build`.

## Credits

- [three.js](https://threejs.org) (MIT)
- Room lighting from [@pmndrs/assets](https://github.com/pmndrs/assets) (CC0)
- Earth images from [three-globe](https://github.com/vasturiano/three-globe) (MIT)

The campus is an unofficial model based on public photos. Lab 3 and every device, fault and reading are invented.
