// The words and buttons around the 3D campus. The 3D part is in src/ and built into world.js.
// It calls draw(state) whenever something changes, and this file updates the page.

const $ = (id) => document.getElementById(id);
const satellites = new URLSearchParams(location.search).get("agents") === "satellites";
let world = null;

// Returns [who is speaking, headline, detail] for the current step.
function message(s) {
  const d = s.dev;
  if (s.mode === "entering") return ["Going in", s.placeName, ""];
  if (s.mode !== "inside") return ["Outside", "Choose a place to enter", "Click Lab 3 or Centre Point. Drag to look around."];
  if (!d || s.step < 0) {
    const broken = s.devices.some((x) => !x.ok);
    return broken
      ? ["You are inside", "Click something to report it", "Drag to look around. Click the floor to walk."]
      : [s.placeName, "Everything here works", "Go outside to try the other place."];
  }
  const ticket = "Ticket " + s.ticket;
  switch (s.step) {
    case 0: return ["New report", d.report, "Intake is on its way."];
    case 1: return ["Intake agent", "Matched to " + d.id, ticket + " is open."];
    case 2:
      if (s.phase > 3) return ["Diagnosis agent", d.finding, ""];
      if (s.phase > 0 || !d.run) return ["Diagnosis agent", "Testing " + d.id, ""];
      return ["Diagnosis agent", "Following the cable", "From the switch to " + d.id + "."];
    case 3: return ["Reviewer agent", d.healthy ? "No repair needed" : "Safe to try", d.note || "The steps match the finding and don’t ask anyone to open equipment."];
    case 4: return ["Your decision", d.healthy ? "Close ticket " + s.ticket + "?" : "Approve this fix?", d.steps.join(". ") + "."];
    case 5: {
      const fixed = d.healthy || s.devices.find((x) => x.id === d.id).ok;
      return [ticket + " approved", fixed ? d.done : "Running the fix", d.healthy ? "No fault was found." : "The approved steps were carried out."];
    }
    case 6: return [ticket + " closed", d.done, "Choose another device, or click the floor to walk."];
    default: return ["Rejected", ticket + " stays open", "Nothing was changed. Choose the device again to retry."];
  }
}

function addButton(name, status, ok, waiting, onClick) {
  const button = document.createElement("button");
  const label = document.createElement("span");
  button.textContent = name;
  button.className = waiting ? "waiting" : "";
  label.textContent = status;
  label.className = ok ? "ok" : "";
  button.append(label);
  button.onclick = onClick;
  $("list").append(button);
}

function draw(s) {
  const inside = s.mode === "inside";
  const working = s.step >= 0 && s.step < 6;
  const [who, line, detail] = message(s);
  $("title").textContent = inside ? s.placeName : "CampusOps AI";
  $("note").textContent = !inside
    ? "AI agents that triage campus network faults. Unofficial model based on public photos. Simulated devices and faults."
    : s.place === "lab" ? "An invented room. Simulated devices and faults." : "Loosely based on public photos. Simulated devices and faults.";
  $("who").textContent = who;
  $("line").textContent = line;
  $("detail").textContent = detail;
  $("leave").hidden = !inside;
  $("ask").hidden = !(inside && s.step === 4);
  $("approve").textContent = s.dev && s.dev.healthy ? "Close ticket" : "Approve";

  $("tests").replaceChildren();
  if (inside && s.dev && s.step === 2) {
    for (const [name, value] of (s.dev.tests || []).slice(0, s.phase)) {
      const dt = document.createElement("dt"), dd = document.createElement("dd");
      dt.textContent = name;
      dd.textContent = value;
      $("tests").append(dt, dd);
    }
  }

  $("list").replaceChildren();
  if (inside) {
    for (const device of s.devices) {
      const current = s.dev && s.dev.id === device.id;
      const status = current && working && s.step < 5 ? "In progress" : device.ok ? "Working" : "Reported";
      addButton(device.name, status, device.ok, working && !current, () => world.pick(device.id));
    }
  } else if (s.mode === "outside") {
    addButton("Lab 3", "Enter", false, false, () => world.enter("lab"));
    addButton("Centre Point", "Enter", false, false, () => world.enter("centre"));
  }
}

function fit() {
  const scale = Math.min(innerWidth / 1440, innerHeight / 810);
  $("stage").style.transform = `scale(${scale}) translate(-50%, -50%)`;
}

addEventListener("resize", fit);
fit();
$("poster").src = satellites ? "images/start-satellites.jpg" : "images/start-drones.jpg";
$("leave").onclick = () => world.leave();
$("approve").onclick = () => world.approve();
$("reject").onclick = () => world.reject();

try {
  world = CampusWorld.mount(satellites ? "orbit" : "night", $("scene"), $("labels"), draw, "Manrope", {
    day: "images/day.jpg", night: "images/night.jpg", clouds: "images/clouds.jpg"
  });
} catch (error) {
  console.error(error);
  $("line").textContent = "This browser can’t show 3D";
  $("detail").textContent = "Turn on hardware acceleration, or try Chrome on a laptop.";
}
