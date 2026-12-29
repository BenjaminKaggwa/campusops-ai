// Joins three things: the page, the 3D campus (src/, built into world.js) and the Python agents (server.py).
//
// A report goes through three server calls, one per agent. After each answer,
// world.advance() lets the matching part of the animation finish.

const $ = (id) => document.getElementById(id);
const satellites = new URLSearchParams(location.search).get("agents") === "satellites";

let world = null; // the 3D campus
let ready = false; // true once the rooms are loaded
let scene = { mode: "outside", step: -1, devices: [] }; // what the 3D campus is showing
let job = null; // the report being worked on
let notice = null; // a short message that isn't about a report
let ai = ""; // "gemini" or "fake"
let reports = []; // what people on campus have sent in
const seen = new Set(); // reports already shown, so only new ones light up

// ---------- talking to the Python server ----------

async function call(path, body) {
  let response;
  try {
    response = await fetch(path, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  } catch {
    throw new Error("The server isn’t answering. Check that server.py is running.");
  }
  if (response.ok) return response.json();
  const problem = await response.json().catch(() => ({}));
  throw new Error(typeof problem.detail === "string" ? problem.detail : "The server couldn’t do that.");
}

function busy() {
  return (job && !job.finished) || (scene.step >= 0 && scene.step < 6);
}

// "clicked" is a device id, or null. "number" is a report from the inbox, or -1.
function report(message, clicked = null, number = -1) {
  if (busy()) return;
  notice = null;
  // A clicked device sends its id too, so Intake knows which "this" you mean.
  job = { shown: message, message: clicked ? `${message} (${clicked})` : message, device: clicked, number };
  if (clicked) world.visit(clicked);
  work();
}

// Runs the agents in order. After an error, calling it again carries on from the same agent.
async function work() {
  const mine = job;
  mine.error = null;
  draw();
  try {
    if (!mine.ticket) {
      const answer = await call("api/tickets", { message: mine.message, number: mine.number });
      if (answer.device_id === "unknown") {
        mine.unknown = mine.finished = true;
        world.stop();
        loadReports();
        return draw();
      }
      if (answer.device_id !== mine.device) mine.offMap = !world.visit(answer.device_id);
      mine.device = answer.device_id;
      mine.ticket = answer.ticket;
      world.advance(2);
      draw();
    }
    if (!mine.plan) {
      mine.plan = await call(`api/tickets/${mine.ticket}/diagnosis`, {});
      world.advance(3);
      draw();
    }
    if (!mine.review) {
      mine.review = await call(`api/tickets/${mine.ticket}/review`, {});
      if (mine.review.approved) {
        world.advance(4);
      } else {
        mine.refused = mine.finished = true;
        world.stop();
      }
    }
  } catch (error) {
    mine.error = error.message;
  }
  draw();
}

async function decide(approved) {
  const mine = job;
  if (mine.sending) return;
  mine.sending = true;
  draw();
  try {
    mine.result = (await call(`api/tickets/${mine.ticket}/decision`, { approved })).status;
    mine.finished = true;
    approved ? world.approve() : world.reject();
  } catch (error) {
    mine.error = error.message;
  }
  mine.sending = false;
  draw();
  loadReports();
}

async function loadReports() {
  let latest;
  try {
    latest = await call("api/reports");
  } catch {
    return; // try again next time
  }
  // Only redraw when something changed, so the keyboard position isn't lost.
  if (JSON.stringify(latest) === JSON.stringify(reports)) return;
  reports = latest;
  draw();
}

function nextReport() {
  return reports.find((item) => item.state === "waiting");
}

function giveUp() {
  job.error = null;
  job.stopped = job.finished = true;
  world.stop();
  draw();
}

// ---------- choosing the words ----------

// Which step to describe. Devices that aren't in the 3D campus follow the server alone.
function currentStep() {
  // Ignore the 3D step until the agents reach this report's device.
  if (!job.offMap) return scene.dev && scene.dev.id === job.device ? scene.step : -1;
  if (job.result) return job.result === "closed" ? 6 : 7;
  return job.review ? 4 : job.plan ? 3 : 2;
}

// Returns [who is speaking, headline, detail].
function message() {
  if (notice) return notice;
  const showJob = job && (!job.finished || job.unknown || job.offMap || job.refused || job.stopped || scene.step >= 0);
  if (!showJob) {
    if (scene.mode === "entering") return ["Going in", scene.placeName, ""];
    if (scene.mode !== "inside") return ["Outside", "Choose a place to enter", "Click Lab 3 or Centre Point. Drag to look around."];
    return scene.devices.some((device) => !device.ok)
      ? ["You are inside", "Click something to report it", "Drag to look around. Click the floor to walk."]
      : [scene.placeName, "Everything here works", "Go outside to try the other place."];
  }

  const ticket = "Ticket " + job.ticket;
  if (job.error) return ["Something went wrong", job.error, job.ticket ? ticket + " is still open." : "No ticket was saved."];
  if (job.unknown) return ["Intake agent", "Which device is it?", "Say what is broken and where it is."];
  if (job.refused) return ["Reviewer agent", "Not safe to try", `${job.review.reason} ${ticket} stays open.`];
  if (job.stopped) return ["Stopped", job.ticket ? ticket + " stays open" : "No ticket was saved", "Nothing was changed."];

  const step = currentStep();
  if (!job.ticket) return ["New report", job.shown, "Intake is reading it."];
  if (step < 2) return ["Intake agent", "Matched to " + job.device, ticket + " is open."];
  if (step === 2) {
    if (job.offMap || (scene.phase > 0 && scene.phase < 4) || !scene.dev.run) return ["Diagnosis agent", "Testing " + job.device, ""];
    if (scene.phase === 0) return ["Diagnosis agent", "Following the cable", "From the switch to " + job.device + "."];
    return ["Diagnosis agent", job.plan.finding, ""];
  }
  if (step === 3) return job.review ? ["Reviewer agent", "Safe to try", job.review.reason] : ["Reviewer agent", "Checking the plan", ""];
  if (step === 4) return ["Your decision", job.plan.healthy ? `Close ${ticket.toLowerCase()}?` : "Approve this fix?", job.plan.explanation === job.plan.finding ? "" : job.plan.explanation];
  if (step === 7) return ["Rejected", ticket + " stays open", "Nothing was changed. Choose the device again to retry."];
  if (step === 5 && !job.plan.healthy && !scene.devices.find((device) => device.id === job.device).ok) return [ticket + " approved", "Running the fix", ""];
  const done = job.offMap ? job.device + " is working" : scene.dev.done;
  return [ticket + " closed", done, job.plan.healthy ? "No fault was found." : "The simulated fix worked."];
}

// What each agent is doing, for the bar at the top and the tags on the drones.
// Returns four [state, text] pairs: Intake, Diagnosis, Reviewer, You.
function agentStates() {
  const states = [["idle", "Reads the report"], ["idle", "Finds the fault"], ["idle", "Checks the fix"], ["idle", "Approve or reject"]];
  if (!job) return states;
  const step = currentStep();
  const problem = job.error ? "No answer" : "Stopped";
  const halted = job.error || job.stopped;

  if (job.unknown) states[0] = ["stopped", "Needs more detail"];
  if (job.unknown) return states;
  if (!job.ticket) {
    states[0] = halted ? ["stopped", problem] : ["working", "Reading"];
    return states;
  }
  states[0] = ["done", job.device];

  const diagnosed = job.plan && (step > 2 || job.refused || (step === 2 && scene.phase === 4));
  if (!diagnosed) {
    states[1] = halted ? ["stopped", problem] : ["working", step < 2 ? "Going there" : "Testing"];
    return states;
  }
  states[1] = ["done", job.plan.finding.split(":")[0]];

  if (job.refused) {
    states[2] = ["stopped", "Not safe"];
    return states;
  }
  if (!job.review || step < 4) {
    states[2] = halted ? ["stopped", problem] : ["working", "Checking"];
    return states;
  }
  states[2] = ["done", "Safe to try"];

  if (job.result) states[3] = job.result === "closed" ? ["done", "Approved"] : ["stopped", "Rejected"];
  else states[3] = halted ? ["stopped", problem] : ["working", "Your turn"];
  return states;
}

// ---------- drawing the page ----------

function drawAgents() {
  const states = agentStates();
  $("agents").hidden = false;
  $("agents").replaceChildren();
  ["Intake", "Diagnosis", "Reviewer", "You"].forEach((name, i) => {
    const [state, text] = states[i];
    const item = document.createElement("li");
    const title = document.createElement("b");
    const doing = document.createElement("span");
    item.className = state;
    title.textContent = name;
    doing.textContent = doing.title = text;
    item.append(document.createElement("i"), title, doing);
    $("agents").append(item);
  });
  // Outside, the drones say what they are. At work, they say what they are doing.
  const kind = ai === "gemini" ? "AI agent" : "Agent";
  world.say(states.slice(0, 3).map(([state, text]) => (state === "idle" ? kind : text)));
}

function addRows(list, tag, values) {
  for (const value of values) {
    const row = document.createElement(tag);
    row.textContent = value;
    list.append(row);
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

const STATES = { waiting: "Waiting", open: "Ticket open", closed: "Fixed", unclear: "Needs more detail" };

// The list of reports, shown on the right when you are outside.
function drawReports() {
  $("inbox").hidden = scene.mode !== "outside" || reports.length === 0;
  if ($("inbox").hidden) return;
  const waiting = reports.filter((item) => item.state === "waiting").length;
  $("waiting").textContent = waiting ? waiting + " waiting. Click one to send the agents." : "Nothing is waiting.";
  $("reports").replaceChildren();
  for (const item of reports) {
    const button = document.createElement("button");
    const label = document.createElement("span");
    const current = job && !job.finished && job.number === item.number;
    button.textContent = item.message;
    label.textContent = current ? "In progress" : STATES[item.state];
    label.className = item.state === "closed" ? "ok" : "";
    button.disabled = item.state === "closed" || Boolean(busy());
    button.onclick = () => report(item.message, null, item.number);
    if (!seen.has(item.number)) button.className = "new";
    seen.add(item.number);
    button.append(label);
    $("reports").append(button);
  }
}

function draw() {
  if (!ready) return;
  const inside = scene.mode === "inside";
  const [who, line, detail] = message();
  const step = job ? currentStep() : -1;
  const working = job && !job.finished && !job.error;
  const deciding = working && step === 4 && Boolean(job.review);

  $("stage").className = inside ? "inside" : "";
  $("title").textContent = inside ? scene.placeName : "CampusOps AI";
  $("lead").textContent = inside ? "" : (ai === "gemini" ? "Three AI agents" : "Three agents") + " work out campus network faults. You approve the fix.";
  $("note").textContent =
    (ai === "gemini" ? "Agents run on Gemini. " : "Demo mode: keyword rules, no AI. ") +
    "Simulated devices and faults." +
    (inside ? "" : " Unofficial model based on public photos.");
  drawAgents();
  $("who").textContent = who;
  $("line").textContent = line;
  $("detail").textContent = detail;
  $("leave").hidden = !inside || Boolean(busy());
  $("report").hidden = Boolean(busy()) || scene.mode === "entering";

  $("ask").hidden = !deciding && !(job && job.error);
  $("yes").textContent = job && job.error ? "Try again" : job && job.plan && job.plan.healthy ? "Close ticket" : "Approve";
  $("no").textContent = job && job.error ? "Stop" : job && job.plan && job.plan.healthy ? "Keep it open" : "Reject";
  $("yes").disabled = $("no").disabled = Boolean(job && job.sending);

  $("next").hidden = !(job && job.finished && !busy() && nextReport());
  drawReports();

  $("tests").replaceChildren();
  if (working && job.plan && step === 2 && !job.offMap) {
    for (const [name, value] of Object.entries(job.plan.tests).slice(0, scene.phase)) {
      addRows($("tests"), "dt", [name]);
      addRows($("tests"), "dd", [value]);
    }
  }
  $("steps").replaceChildren();
  if (deciding) addRows($("steps"), "li", job.plan.steps);

  $("list").replaceChildren();
  if (inside) {
    for (const device of scene.devices) {
      const current = job && !job.finished && job.device === device.id;
      addButton(device.name, current ? "In progress" : device.ok ? "Working" : "Report", device.ok, busy() && !current, () => pick(device.id));
    }
  } else if (scene.mode === "outside") {
    addButton("Lab 3", "Enter", false, false, () => enter("lab"));
    addButton("Centre Point", "Enter", false, false, () => enter("centre"));
  }
}

function enter(place) {
  if (busy()) return;
  notice = job = null;
  world.enter(place);
}

function pick(id) {
  if (busy()) return;
  const device = scene.devices.find((x) => x.id === id);
  if (device.ok) {
    job = null;
    notice = [device.name, "This is working", "Choose something else to report."];
    return draw();
  }
  report(device.report, id);
}

function fit() {
  const scale = Math.min(innerWidth / 1440, innerHeight / 810);
  $("stage").style.transform = `scale(${scale}) translate(-50%, -50%)`;
}

// ---------- starting up ----------

$("poster").src = satellites ? "images/start-satellites.jpg" : "images/start-drones.jpg";
$("leave").onclick = () => {
  notice = job = null;
  world.leave();
};
$("yes").onclick = () => (job.error ? work() : decide(true));
$("no").onclick = () => (job.error ? giveUp() : decide(false));
$("next").onclick = () => {
  const item = nextReport();
  report(item.message, null, item.number);
};
$("report").onsubmit = (event) => {
  event.preventDefault();
  const text = $("message").value.trim();
  if (!text) return $("message").focus();
  $("message").value = "";
  $("message").blur();
  report(text);
};
addEventListener("resize", fit);
fit();

function fail(line, detail) {
  $("line").textContent = line;
  $("detail").textContent = detail;
  $("report").hidden = true;
}

async function start() {
  let status;
  try {
    status = await call("api/status");
  } catch {
    return fail("The server isn’t running", "In the campusops-ai folder, run: python3 server.py");
  }
  ai = status.ai;
  try {
    world = CampusWorld.mount(
      satellites ? "orbit" : "night",
      $("scene"),
      $("labels"),
      (next) => {
        if (next.mode !== scene.mode || next.step !== scene.step) notice = null;
        scene = next;
        draw();
      },
      "Manrope",
      { day: "images/day.jpg", night: "images/night.jpg", clouds: "images/clouds.jpg", onPick: pick }
    );
  } catch (error) {
    console.error(error);
    return fail("This browser can’t show 3D", "Turn on hardware acceleration, or try Chrome on a laptop.");
  }
  // Get both rooms ready behind the still picture, so entering them is instant.
  $("detail").textContent = "Getting the rooms ready.";
  await world.prepare();
  ready = true;
  $("scene").style.opacity = $("labels").style.opacity = 1;
  world.sync(status.repaired);
  loadReports();
  // New reports keep arriving, so check for them while you are outside.
  setInterval(() => {
    if (scene.mode === "outside" && !busy()) loadReports();
  }, 5000);
}

start();
