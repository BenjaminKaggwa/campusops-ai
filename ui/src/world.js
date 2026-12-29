import { THREE, V, ease, setPlan, PLAN, glowTex, cone } from "./core.js";
import { APU } from "./apu.js";
import { scenes, drone, satellite } from "./scenes.js";
import { lab, centre, backdrop } from "./rooms.js";
import { trace } from "./gear.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EXRLoader } from "three/examples/jsm/loaders/EXRLoader.js";
import labHdr from "@pmndrs/assets/hdri/lab.exr.js";
import hallHdr from "@pmndrs/assets/hdri/hall.exr.js";

const FINAL = {
  uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uV: { value: 0.5 }, uG: { value: 0.03 } },
  vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  fragmentShader:
    "uniform sampler2D tDiffuse;uniform float uT,uV,uG;varying vec2 vUv;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23))+uT)*43758.5);}void main(){vec2 d=vUv-.5;vec4 c=texture2D(tDiffuse,vUv);c.rgb*=1.-uV*smoothstep(.25,.85,length(d)*1.15);c.rgb+=(h(vUv*900.)-.5)*uG;gl_FragColor=vec4(c.rgb,1.);}",
};
const NAMES = ["Intake", "Diagnosis", "Reviewer"],
  // Where each agent hovers while working: across, then up. 0 is the middle of the screen, 1 is the edge.
  SPOTS = [
    [-0.5, 0.36],
    [0.36, 0.5],
    [0.62, 0.14],
  ],
  PLACES = { lab: "Lab 3", centre: "Centre Point" },
  HOLD = [2.4, 3, 7.2, 4.4, 1e9, 5],
  WHERE = {
    "cctv-lobby": "centre",
    "wifi-cafe": "centre",
    "door-main": "centre",
    "door-lab-3": "lab",
    "switch-lab-3": "lab",
    "wifi-lab-3": "lab",
    "cctv-lab-3": "lab",
    "meter-lab-3": "lab",
    "port-lab-3": "lab",
    "pc-lab-3": "lab",
  };

function orb() {
  const g = new THREE.Group(),
    co = new THREE.Mesh(new THREE.IcosahedronGeometry(0.8, 10), new THREE.MeshStandardMaterial({ color: 0x9fd8d0, roughness: 0.3, emissive: 0x3fd8c0 })),
    sh = new THREE.Mesh(
      new THREE.SphereGeometry(2, 48, 32),
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.16,
        roughness: 0.02,
        clearcoat: 1,
        envMapIntensity: 3,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    ),
    R = [1.15, 1.4, 1.65].map((q) => {
      const m = new THREE.Mesh(
        new THREE.TorusGeometry(q, 0.035, 12, 80),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0.9, emissive: 0xff7a3c, emissiveIntensity: 0 }),
      );
      g.add(m);
      return m;
    }),
    L = new THREE.PointLight(0xffffff, 0, 16, 1.6);
  g.add(co, sh, L);
  return {
    g,
    set(a, k, col) {
      co.material.emissive.set(col);
      co.material.emissiveIntensity = 0.8 + a * 2.6;
      co.scale.setScalar(1 + a * 0.14 + a * 0.05 * Math.sin(k * 6));
      L.color.set(col);
      L.intensity = 6 + a * 50;
      R.forEach((r, j) => {
        r.rotation.set(k * (0.4 + j * 0.25) * (1 + a) + j, k * 0.5 * (j % 2 ? 1 : -1), 0);
        r.material.emissiveIntensity = a;
      });
    },
  };
}
function beam() {
  // a straight beam whose ends can move
  const u = { uC: { value: new THREE.Color() }, uA: { value: 0 }, uT: { value: 0 }, uH: { value: 1 } },
    mk = (r, f) =>
      new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, 1, 12, 1, true),
        new THREE.ShaderMaterial({
          uniforms: u,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          vertexShader:
            "varying vec2 vUv;varying vec3 vN,vE;void main(){vUv=uv;vec4 p=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vE=-p.xyz;gl_Position=projectionMatrix*p;}",
          fragmentShader: `uniform vec3 uC;uniform float uA,uT,uH;varying vec2 vUv;varying vec3 vN,vE;void main(){if(vUv.y>uH)discard;float t=exp(-(uH-vUv.y)*5.);float fl=smoothstep(.7,1.,fract(vUv.y*5.-uT*1.6));float e=clamp(abs(dot(normalize(vN),normalize(vE))),0.,1.);gl_FragColor=vec4(uC*(1.+t*2.),uA*${f});}`,
        }),
      ),
    g = new THREE.Group();
  g.add(mk(0.007, "(.45+.5*t+.5*fl)"), mk(0.024, "pow(e,3.)*(.1+.35*t+.15*fl)"));
  const up = V(0, 1, 0),
    d = V(0, 0, 0);
  return {
    g,
    set(a, b, col, al, h, k) {
      g.visible = al > 0.01;
      if (!g.visible) return;
      d.copy(b).sub(a);
      const l = d.length();
      g.position.copy(a).addScaledVector(d, 0.5);
      g.quaternion.setFromUnitVectors(up, d.normalize());
      g.scale.set(1, l, 1);
      u.uC.value.set(col);
      u.uA.value = al;
      u.uH.value = h;
      u.uT.value = k;
    },
  };
}
export function mountWorld(kind, canvas, overlay, onState, font, A = {}) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  R.toneMapping = THREE.ACESFilmicToneMapping;
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFSoftShadowMap;
  const pm = new THREE.PMREMGenerator(R),
    glowT = glowTex(),
    exr = (u) => {
      const s = atob(u.split(",")[1]),
        b = new Uint8Array(s.length);
      for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
      const d = new EXRLoader().parse(b.buffer),
        t = new THREE.DataTexture(d.data, d.width, d.height, d.format, d.type);
      t.colorSpace = THREE.LinearSRGBColorSpace;
      t.minFilter = t.magFilter = THREE.LinearFilter;
      t.flipY = false;
      t.mapping = THREE.EquirectangularReflectionMapping;
      t.needsUpdate = true;
      const e = pm.fromEquirectangular(t).texture;
      t.dispose();
      return e;
    };
  let q = Math.min(1.5, window.devicePixelRatio || 1);
  const stages = [];
  const stage = (scene, cam, W) => {
    const rt = new THREE.WebGLRenderTarget(1440, 810, { type: THREE.HalfFloatType, samples: 4 }),
      comp = new EffectComposer(R, rt);
    comp.addPass(new RenderPass(scene, cam));
    if (W.ao) {
      const ao = new GTAOPass(scene, cam, 1440, 810);
      ao.updateGtaoMaterial(W.ao);
      ao.blendIntensity = 0.9;
      comp.addPass(ao);
    }
    if (W.bloom) comp.addPass(new UnrealBloomPass(new THREE.Vector2(720, 405), ...W.bloom));
    comp.addPass(new OutputPass());
    const fin = new ShaderPass(FINAL);
    fin.uniforms.uV.value = W.vignette ?? 0.32;
    fin.uniforms.uG.value = W.grain ?? 0.02;
    comp.addPass(fin);
    const s = {
      scene,
      cam,
      W,
      comp,
      fin,
      size() {
        comp.setPixelRatio(q);
        comp.setSize(1440, 810);
      },
    };
    s.size();
    stages.push(s);
    return s;
  };
  const size = () => {
    R.setPixelRatio(q);
    R.setSize(1440, 810, false);
    stages.forEach((s) => s.size());
  };
  R.setPixelRatio(q);
  R.setSize(1440, 810, false);
  // outside
  setPlan(APU);
  const os = new THREE.Scene(),
    oc = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 2000),
    OW = scenes[kind]({ THREE, R, scene: os, cam: oc, glow: glowT, room: (b = 0) => pm.fromScene(new RoomEnvironment(), b).texture, pm }, A),
    out = stage(os, oc, OW),
    y0 = kind === "layers" ? 15 : 0;
  const hot = [
    { id: "lab", at: V(-10.2, y0 + 6.7, 7.6), box: new THREE.Box3(V(-13.7, y0, 5.2), V(-3.8, y0 + 6.5, 10)), to: V(-8.7, y0 + 3.4, 9.8) },
    { id: "centre", tall: 1, at: V(2.2, y0 + 7.5, 4), box: new THREE.Box3(V(-3.8, y0, -9), V(6, y0 + 7.4, 15)), to: V(0.4, y0 + 3.6, 12) },
  ];
  let earth = null,
    earthReady = null;
  if (kind === "orbit" && A.day)
    earthReady = fetch(A.day)
      .then((r) => r.blob())
      .then(createImageBitmap)
      .then((b) => {
        earth = b;
      })
      .catch(() => {});
  const rooms = {},
    room = (id) => {
      if (rooms[id]) return rooms[id];
      const scene = new THREE.Scene(),
        cam = new THREE.PerspectiveCamera(id === "lab" ? 58 : 54, 16 / 9, 0.05, 200),
        env = exr(id === "lab" ? labHdr : hallHdr),
        sky = backdrop(kind, earth),
        S = (id === "lab" ? lab : centre)({ scene, env, sky, theme: kind });
      scene.background = new THREE.Color(kind === "night" ? 0x1a2c42 : kind === "orbit" ? 0x010205 : 0x052321);
      const k = S.scale * (id === "lab" ? 0.6 : 1) * (kind === "orbit" ? 0.74 : kind === "layers" ? 0.92 : 0.92),
        ag = [0, 1, 2].map((i) => {
          const a = kind === "orbit" ? satellite() : kind === "layers" ? orb() : drone(),
            w = new THREE.Group();
          a.g.scale.multiplyScalar(k);
          w.add(a.g);
          w.position.copy(S.idle[i]);
          scene.add(w);
          a.g.traverse((m) => {
            if (m.isPointLight) m.userData.l = 1;
          });
          return { a, w, vel: V(0, 0, 0), l: a.g.getObjectsByProperty("isPointLight", true) };
        }),
        B = [0, 1, 2].map(() => {
          const b = beam();
          scene.add(b.g);
          return b;
        }),
        scan = cone(V(0, 1, 0), V(0, 0, 0), 0.32, 0xffd9b0),
        sg = new THREE.Group();
      scan.mesh.position.set(0, -0.5, 0);
      scan.mesh.quaternion.identity();
      sg.add(scan.mesh);
      scene.add(sg);
      const pulse = new THREE.Mesh(
        new THREE.RingGeometry(0.93, 1, 72),
        new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }),
      );
      scene.add(pulse);
      const dl = new THREE.PointLight(0xff3a1c, 0, 3.5, 1.7);
      scene.add(dl);
      S.devices.forEach((d) => {
        if (d.run) {
          d.tr = trace(d.run);
          scene.add(d.tr.g);
        }
      });
      const feed = new THREE.WebGLRenderTarget(512, 288, { type: THREE.HalfFloatType });
      return (rooms[id] = {
        id,
        scene,
        cam,
        S,
        ag,
        B,
        scan,
        sg,
        pulse,
        dl,
        feed,
        st: stage(scene, cam, S),
        hits: S.devices.map((d) => {
          const m = new THREE.Mesh(new THREE.SphereGeometry(d.r, 12, 10));
          m.position.copy(d.at);
          m.updateMatrixWorld();
          m.userData.d = d;
          return m;
        }),
      });
    };
  // state
  const fixed = new Set();
  let mode = "outside",
    place = null,
    dev = null,
    step = -1,
    t = 0,
    k = 0,
    last = 0,
    fade = 0,
    fly = 0,
    goal = null,
    tick = 0,
    heal = 0,
    hover = null,
    mark = null,
    dead = false,
    seen = true,
    hotp = false,
    slow = 0,
    phase = 0,
    intro = 1,
    free = 0,
    allow = 0, // the last step the server has answered for
    target = null; // a device to walk to
  const eye = { p: V(0, 0, 0), gp: V(0, 0, 0), yaw: 0, pitch: 0, gy: 0, gt: 0 },
    look = (p, at) => {
      const d = at.clone().sub(p);
      return [Math.atan2(-d.x, -d.z), Math.atan2(d.y, Math.hypot(d.x, d.z))];
    },
    near = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a));
  let az = 0,
    el = 0;
  const cur = () => rooms[place],
    ok = (d) => fixed.has(d.id),
    left = (id) => (rooms[id] ? rooms[id].S.devices : []).filter((d) => !ok(d)).length;
  const emit = () =>
    onState({
      phase,
      mode,
      place,
      placeName: PLACES[place] || "",
      step,
      dev: dev && {
        id: dev.id,
        name: dev.name,
        run: !!dev.run,
        done: dev.done,
      },
      devices: place && rooms[place] ? rooms[place].S.devices.map((d) => ({ id: d.id, name: d.name, report: d.report, ok: ok(d) })) : [],
    });
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const arrive = () => {
    const r = room(place),
      s = r.S.start;
    eye.p.copy(s.p);
    eye.gp.copy(s.p);
    [eye.yaw, eye.pitch] = look(s.p, s.look);
    eye.gy = eye.yaw;
    eye.gt = eye.pitch;
    intro = calm.matches ? 1 : 0;
    r.S.light?.(intro);
    if (!intro) {
      const f = (eye.from = (
        s.from ||
        s.p
          .clone()
          .add(V(0, 1.5, 0))
          .addScaledVector(s.look.clone().sub(s.p).setY(0).normalize(), -1)
      ).clone());
      r.ag.forEach((g, i) => {
        g.w.position
          .copy(f)
          .addScaledVector(s.look.clone().sub(f).normalize(), -0.8 - i * 0.5)
          .add(V((i - 1) * 0.9, 0.25, (i - 1) * 0.3));
        g.vel.set(0, 0, 0);
      });
      eye.p.copy(f);
    }
    mode = "inside";
    emit();
  };
  const begin = (id) => {
    dev = cur().S.devices.find((x) => x.id === id);
    intro = 1;
    cur().S.light?.(1);
    phase = 0;
    free = 0;
    eye.gp.copy(dev.view);
    const f = look(dev.view, dev.at);
    eye.gy = near(eye.yaw, f[0]);
    eye.gt = f[1];
    step = 0;
    t = 0;
    emit();
  };
  const travel = () => {
    if (!target) return;
    if (mode === "outside" && !fly) api.enter(WHERE[target]);
    else if (mode === "inside" && place !== WHERE[target]) api.leave();
    else if (mode === "inside" && intro >= 1) {
      const id = target;
      target = null;
      begin(id);
    }
  };
  const api = {
    enter(id) {
      if (mode !== "outside" || fly) return;
      goal = hot.find((h) => h.id === id);
      place = id;
      mode = "entering";
      fly = 0;
      emit();
      if (calm.matches) {
        arrive();
        fade = 0;
      }
    },
    leave() {
      if (mode !== "inside") return;
      mode = "leaving";
      dev = null;
      step = -1;
      emit();
      if (calm.matches) {
        mode = "outside";
        place = null;
        fade = 0;
        fly = 0;
        emit();
      }
    },
    // Take the camera to a device, going in or out of buildings on the way.
    visit(id) {
      if (!WHERE[id]) return false;
      target = id;
      allow = 0;
      if (step >= 6) {
        step = -1;
        dev = null;
        emit();
      }
      return true;
    },
    // The server has answered, so the animation may run up to this step.
    advance(n) {
      allow = Math.max(allow, n);
    },
    // The line under each agent's name: [Intake, Diagnosis, Reviewer].
    say(texts) {
      texts.forEach((text, i) => (tags[i] = text));
    },
    // Devices that were already repaired when the page opened.
    sync(ids) {
      ids.forEach((id) => fixed.add(id));
      emit();
    },
    stop() {
      target = null;
      if (step < 0) return;
      step = 7;
      t = 0;
      emit();
    },
    approve() {
      if (step !== 4) return;
      step = 5;
      t = 0;
      heal = 1;
      free = 0;
      emit();
    },
    reject() {
      if (step !== 4) return;
      step = 7;
      t = 0;
      emit();
    },
    dispose() {
      dead = true;
      io.disconnect();
      R.dispose();
      R.forceContextLoss();
    },
    shot(o) {
      seen = false;
      if (o.place) {
        place = o.place;
        goal = hot[0];
        arrive();
        intro = o.intro ?? 1;
        cur().S.light?.(intro);
        if (intro < 1) o.n = 0;
        fade = 0;
        if (o.fix) o.fix.forEach((f) => fixed.add(f));
        if (o.dev) {
          dev = cur().S.devices.find((x) => x.id === o.dev);
          eye.gp.copy(dev.view);
          [eye.gy, eye.gt] = look(dev.view, dev.at);
          step = o.step ?? -1;
          t = o.t ?? 0;
          phase = o.phase ?? (step > 2 ? 4 : 0);
          if (step >= 5 && t > 1.7) fixed.add(dev.id);
        }
        if (intro >= 1) eye.p.copy(eye.gp);
        eye.yaw = eye.gy;
        eye.pitch = eye.gt;
      } else {
        mode = "outside";
        place = null;
        fade = 0;
      }
      k = o.k ?? 3;
      for (let i = 0; i < (o.n ?? 60); i++) {
        if (place) inside(0.05, false);
      }
      emit();
      paint(0.016);
      paint(0.016);
    },
    ready: OW.ready,
  };
  const tmp = V(0, 0, 0),
    up = V(0, 1, 0);
  function inside(dt, draw = true) {
    const r = cur(),
      S = r.S,
      m = Math.min(1, dt * 2.6);
    k += draw ? 0 : dt;
    if (intro < 1) {
      intro = Math.min(1, intro + (draw ? dt / 3.4 : 0));
      S.light?.(intro);
      eye.p.lerpVectors(eye.from, eye.gp, ease(intro));
      const f = look(eye.p, S.start.look);
      eye.gy = near(eye.yaw, f[0]);
      eye.gt = f[1];
    } else eye.p.lerp(eye.gp, m);
    if (dev && !free && step >= 0 && step < 6) {
      const f = look(eye.p, eye.aim || dev.at);
      eye.gy = near(eye.yaw, f[0]);
      eye.gt = Math.min(1.05, f[1]);
    }
    eye.yaw += (eye.gy - eye.yaw) * Math.min(1, dt * 4);
    eye.pitch += (eye.gt - eye.pitch) * Math.min(1, dt * 4);
    const walk = eye.p.distanceTo(eye.gp);
    r.cam.position.copy(eye.p);
    r.cam.position.y += Math.sin(k * 7) * 0.012 * Math.min(1, walk) + Math.sin(k * 0.8) * 0.004;
    r.cam.rotation.set(eye.pitch, eye.yaw, 0, "YXZ");
    r.cam.updateMatrixWorld();
    S.devices.forEach((d) => d.set(ok(d) || (d.healthy && step === 5 && dev === d), k, dt));
    const run = dev && step >= 0 && step <= 5,
      n = dev ? dev.n : null,
      sz = r.id === "lab" ? 1 : 2.1;
    const TT = dev ? t + (dev.run ? 0 : 1.9) : 0,
      B0 = dev && !ok(dev) ? (dev.brk ?? 1) : 1;
    eye.aim = null;
    S.devices.forEach((d) => {
      if (!d.tr) return;
      if (d !== dev || !run) {
        d.tr.set(0, 0, 0, 1, 0, k);
        return;
      }
      if (step === 2) {
        const h = B0 * ease(t / 2.7),
          bad = t > 2.75 && !ok(d) ? 1 : 0;
        d.tr.set(h, 0x8fd8ff, Math.min(1, t * 3), B0, bad, k);
        if (t < 2.7) eye.aim = d.tr.at;
      } else if (step === 3) d.tr.set(B0, 0x8fd8ff, 0.8, B0, ok(d) ? 0 : 1, k);
      else if (step === 4) d.tr.set(B0, 0x8fd8ff, 0.55, B0, ok(d) ? 0 : 1, k);
      else if (step === 5) {
        const h = ease(t / 1.6);
        d.tr.set(h, 0x5fffb4, 1 - ease((t - 3.4) / 1.2), 1, 0, k);
        if (t < 1.5) eye.aim = d.tr.at;
      } else d.tr.set(0, 0, 0, 1, 0, k);
    });
    const lim = r.id === "lab",
      chase = run && step === 2 && dev.tr && t < 2.8;
    r.ag.forEach((g, i) => {
      const go = run && step >= (i === 0 ? 0 : i + 1) && step < 5;
      let p;
      if (go) {
        // Pick a spot on the screen for each agent, so all three stay in shot.
        const [sx, sy] = SPOTS[i],
          far = dev.view.distanceTo(dev.at) * 0.7,
          half = Math.tan(THREE.MathUtils.degToRad(r.cam.fov / 2)) * far,
          ahead = dev.at.clone().sub(dev.view).normalize(),
          side = ahead.clone().cross(up).normalize(),
          above = side.clone().cross(ahead);
        p = dev.view
          .clone()
          .addScaledVector(ahead, far)
          .addScaledVector(side, sx * half * (16 / 9))
          .addScaledVector(above, sy * half);
      } else p = S.idle[i].clone();
      p.y += Math.sin(k * 1.4 + i * 2) * 0.035 * sz;
      const d = g.w.position.distanceTo(p);
      if (chase && i === 1) {
        const a = dev.tr.at;
        p = a.clone().add(
          tmp
            .set(eye.p.x - a.x, 0, eye.p.z - a.z)
            .normalize()
            .multiplyScalar(0.75),
        );
        p.y = Math.max(1.3, Math.min(2.45, a.y - 0.3));
      }
      if (lim) {
        p.x = Math.max(-5.75, Math.min(5.8, p.x));
        p.z = Math.max(-4.1, Math.min(4.2, p.z));
      }
      const far = p.distanceTo(g.w.position);
      if (far > 1.4 && !chase) p.y += Math.min(0.3, far * 0.06);
      const acc = V(0, 0, 0),
        S2 = Math.max(1, Math.ceil(dt / 0.017)),
        h2 = dt / S2,
        ks = chase ? 30 : 10;
      for (let q = 0; q < S2; q++) {
        acc
          .copy(p)
          .sub(g.w.position)
          .clampLength(0, 1.6 * sz)
          .multiplyScalar(ks)
          .addScaledVector(g.vel, -(chase ? 9 : 5.4));
        g.vel.addScaledVector(acc, h2);
        g.w.position.addScaledVector(g.vel, h2);
      }
      const face = chase && i === 1 ? dev.tr.at : go ? dev.at : eye.p,
        y = Math.atan2(face.x - g.w.position.x, face.z - g.w.position.z);
      g.w.rotation.y = near(g.w.rotation.y, y) * 0.08 + g.w.rotation.y * 0.92;
      {
        const Y = g.w.rotation.y,
          s = Math.sin(Y),
          c = Math.cos(Y),
          K = (kind === "orbit" ? 0.09 : 0.2) / sz,
          cl = (v) => Math.max(-0.42, Math.min(0.42, v)),
          u = Math.min(1, dt * 7);
        g.w.rotation.order = "YXZ";
        g.w.rotation.x += (cl((g.vel.x * s + g.vel.z * c) * K) - g.w.rotation.x) * u;
        g.w.rotation.z += (cl(-(g.vel.x * c - g.vel.z * s) * K) - g.w.rotation.z) * u;
      }
      const a = run && (step === i + 1 || (step === 0 && i === 0 && t > 1)) ? 1 : 0;
      g.on = (g.on ?? 0) + (a - (g.on ?? 0)) * Math.min(1, dt * 6);
      g.a.set(g.on, k, g.on > 0.1 ? 0xff8a4c : kind === "layers" ? 0x3fd8c0 : 0xbfe0ff);
      g.l.forEach((q) => {
        q.intensity *= lim ? 0.022 : 0.1;
        q.distance = 6;
      });
    });
    const A = (i) => r.ag[i].w.position,
      h = ease(t / 0.7),
      D = dev ? dev.at : null;
    if (run && step === 0) r.B[0].set(D, A(0), 0xff5a34, 1, ease((t - 0.3) / 1.2), k);
    else if (run && step >= 1 && step < 5) r.B[0].set(D, A(0), 0xff5a34, 0.35, 1, k);
    else r.B[0].set(D || up, A(0), 0, 0, 0, k);
    r.B[1].set(A(0), A(1), 0xffb27a, run && step >= 2 && step < 5 ? (step === 2 ? 1 : 0.4) : 0, step === 2 ? h : 1, k);
    r.B[2].set(A(1), A(2), 0xffb27a, run && step >= 3 && step < 5 ? (step === 3 ? 1 : 0.4) : 0, step === 3 ? h : 1, k);
    const sa = run && step === 2 ? (chase ? 0.55 : ease((TT - 3) / 0.5) * (1 - ease((TT - 6.4) / 0.5))) : 0;
    if (sa > 0.01) {
      const a = A(1),
        to = chase ? dev.tr.at : D,
        l = a.distanceTo(to) - 0.02,
        w = chase ? 0.16 : dev.r * 1.7;
      r.sg.position.copy(a);
      r.sg.quaternion.setFromUnitVectors(tmp.set(0, -1, 0), to.clone().sub(a).normalize());
      r.sg.scale.set(w, l, w);
    }
    r.scan.set(sa * (lim ? 0.62 : 1.5), k);
    r.pulse.visible = !!dev;
    if (dev) {
      const good = ok(dev) || dev.healthy,
        p5 = step === 5 ? (t * 0.7) % 1 : (k * 0.55) % 1;
      r.pulse.position.copy(dev.at).addScaledVector(n, 0.12);
      r.pulse.quaternion.setFromUnitVectors(tmp.set(0, 0, 1), n.clone().normalize());
      r.pulse.scale.setScalar(dev.r * (0.5 + p5 * (step === 5 ? 2.4 : 0.8)));
      r.pulse.material.color.set(good ? 0x4dffb0 : 0xff4a28);
      r.pulse.material.opacity = (1 - p5) * (step === 5 ? 0.9 : 0.55);
      r.dl.position.copy(dev.at).addScaledVector(n, 0.35);
      r.dl.color.set(good ? 0x4dffb0 : 0xff3a1c);
      r.dl.intensity = (lim ? 0.7 : 1) * (good ? (step === 5 ? 2.4 * (1 - ease((t - 2.6) / 1)) : 0) : 1.1 + 0.7 * Math.sin(k * 5.5)) * sz;
    } else r.dl.intensity = 0;
    const f = S.feed,
      live = fixed.has(f.id);
    if (live && draw && tick % 5 === 0) {
      f.m.map = r.dead0;
      r.scene.traverse(() => {});
      const tm = R.toneMapping,
        sh = R.shadowMap.autoUpdate;
      R.shadowMap.autoUpdate = false;
      f.m.map = f.dead;
      R.setRenderTarget(r.feed);
      R.clear();
      R.render(r.scene, f.cam);
      R.setRenderTarget(null);
      R.shadowMap.autoUpdate = sh;
      R.toneMapping = tm;
    }
    const mp = live ? r.feed.texture : f.dead;
    if (f.m.map !== mp) {
      f.m.map = mp;
      f.m.needsUpdate = true;
    }
  }
  const c2 = overlay.getContext("2d"),
    pin = (cam, at, text, col, on, down, big) => {
      const p = at.clone().project(cam);
      if (p.z > 1 || Math.abs(p.x) > 1.05 || Math.abs(p.y) > 1.05) return;
      const x = (p.x + 1) * 720,
        y = (1 - p.y) * 405,
        h = (big ? (big > 1 ? 96 : 46) : 26) * (down ? -1 : 1),
        f = big ? 20 : 17;
      c2.font = `600 ${f}px ${font}, sans-serif`;
      const w = c2.measureText(text).width + 28,
        H = f + 17,
        Y = y - h - (down ? 0 : H);
      c2.strokeStyle = c2.fillStyle = col;
      c2.lineWidth = 1.5;
      c2.beginPath();
      c2.moveTo(x, y);
      c2.lineTo(x, y - h);
      c2.stroke();
      const u = (k * 0.8) % 1;
      c2.globalAlpha = 1 - u;
      c2.beginPath();
      c2.arc(x, y, 4 + u * 17, 0, 7);
      c2.stroke();
      c2.globalAlpha = 1;
      c2.beginPath();
      c2.arc(x, y, 4, 0, 7);
      c2.fill();
      c2.fillStyle = on ? col : "rgba(8,14,20,.86)";
      c2.beginPath();
      c2.roundRect(x - w / 2, Y, w, H, 8);
      c2.fill();
      c2.stroke();
      c2.fillStyle = on ? "#0a1016" : "#fff";
      c2.textAlign = "center";
      c2.fillText(text, x, Y + H / 2 + f * 0.35);
    };
  // The name over each agent, and what it is doing. "big" is for the agent at work.
  const tags = ["", "", ""];
  function agentTag(x, y, i, big) {
    const sub = big ? tags[i] : "";
    c2.textAlign = "center";
    c2.font = `500 15px ${font}, sans-serif`;
    const wide = sub ? c2.measureText(sub).width : 0;
    c2.font = `700 ${big ? 20 : 16}px ${font}, sans-serif`;
    const w = Math.max(wide, c2.measureText(NAMES[i]).width) + 26,
      h = sub ? 52 : big ? 36 : 28;
    x = Math.max(w / 2 + 8, Math.min(1432 - w / 2, x));
    y = Math.max(h + 104, y);
    c2.fillStyle = "rgba(8,14,20,.86)";
    c2.beginPath();
    c2.roundRect(x - w / 2, y - h, w, h, 8);
    c2.fill();
    c2.fillStyle = "#fff";
    c2.fillText(NAMES[i], x, y - h + (big ? 24 : 20));
    if (sub) {
      c2.fillStyle = "#ffc79a";
      c2.font = `500 15px ${font}, sans-serif`;
      c2.fillText(sub, x, y - 10);
    }
  }
  function paint(dt) {
    tick++;
    let st = out;
    const lookIn = place && (mode === "inside" || mode === "leaving");
    if (mode === "entering") {
      fly = Math.min(1, fly + dt / 1.6);
      fade = ease((fly - 0.72) / 0.28);
      if (fly >= 1) {
        arrive();
        fade = 1;
      }
    } else if (mode === "leaving") {
      fade = Math.min(1, fade + dt * 2.6);
      if (fade >= 1) {
        mode = "outside";
        fly = 1;
        emit();
      }
    } else {
      fade = Math.max(0, fade - dt * 2.6);
      if (mode === "outside" && fly > 0) {
        fly = Math.max(0, fly - dt / 1.7);
        if (!fly) {
          place = null;
          emit();
        }
      }
    }
    c2.setTransform(2, 0, 0, 2, 0, 0);
    c2.clearRect(0, 0, 1440, 810);
    if (mode === "inside" || mode === "leaving") {
      inside(dt);
      const r = cur();
      st = r.st;
      R.toneMappingExposure = r.S.exposure;
      if (mark) {
        const p = V(mark.x, 0.02, mark.z).project(r.cam);
        mark.a -= dt * 0.8;
        if (mark.a > 0 && p.z < 1) {
          c2.globalAlpha = mark.a;
          c2.strokeStyle = "#fff";
          c2.lineWidth = 2;
          c2.beginPath();
          c2.ellipse((p.x + 1) * 720, (1 - p.y) * 405, 26, 9, 0, 0, 7);
          c2.stroke();
          c2.globalAlpha = 1;
        }
      }
      const busy = step >= 0 && step < 6;
      if (fade < 0.3 && intro > 0.75) {
        r.S.devices.forEach((d) => {
          if (busy && d !== dev) return;
          if (dev === d && step >= 0 && step < 5) return;
          pin(r.cam, d.pin, d.name, ok(d) ? "#5ff0b8" : "#ff8a5c", hover === d.id, d.pinDown);
        });
        if (busy)
          r.ag.forEach((g, i) => {
            const p = g.w.position.clone();
            p.y += 0.17 * (r.id === "lab" ? 1 : 2.6);
            const s = p.project(r.cam);
            if (s.z > 1) return;
            agentTag((s.x + 1) * 720, (1 - s.y) * 405, i, g.on > 0.3);
          });
      }
    } else {
      const L = rooms.lab ? left("lab") / 7 : 1,
        z = ease(fly),
        a = OW.az + az * (1 - z) + (OW.sway ?? 0.16) * Math.sin(k * 0.13) * (1 - z),
        e = THREE.MathUtils.lerp(Math.max(0.06, Math.min(1.35, OW.el + el)), 0.1, z),
        w = goal && fly ? OW.look.clone().lerp(goal.to, ease(fly * 1.25)) : OW.look,
        r = THREE.MathUtils.lerp(OW.dist, 5, z),
        AZ = THREE.MathUtils.lerp(a, 0.04, z);
      heal = Math.max(0, heal - dt * 0.12);
      OW.update({ i: 0, t: 0, k, act: [0, 0, 0], desk: 0, bad: L ? 0.35 + 0.65 * L : 0, ok: L ? 0 : 1, scan: 0 });
      oc.position.set(w.x + r * Math.sin(AZ) * Math.cos(e), w.y + r * Math.sin(e), w.z + r * Math.cos(AZ) * Math.cos(e));
      oc.lookAt(w);
      oc.updateMatrixWorld();
      R.toneMappingExposure = OW.exposure ?? 1;
      if (fly < 0.05 && mode === "outside") {
        OW.labels(0, [0, 0, 0])
          .filter((l) => NAMES.includes(l.text))
          .forEach((l) => {
            const p = l.at.clone().project(oc);
            if (p.z > 1) return;
            agentTag((p.x + 1) * 720, (1 - p.y) * 405 - (l.bare ? 0 : 14), NAMES.indexOf(l.text), true);
          });
        hot.forEach((h) => {
          const n = rooms[h.id] ? left(h.id) : -1;
          pin(oc, h.at, n === 0 ? `${PLACES[h.id]}: all fixed` : `Enter ${PLACES[h.id]}`, n === 0 ? "#5ff0b8" : "#ff8a5c", hover === h.id, 0, h.tall ? 2 : 1);
        });
      }
    }
    st.fin.uniforms.uT.value = (k * 7) % 10;
    st.comp.render(dt);
    if (fade > 0.003) {
      c2.globalAlpha = fade;
      c2.fillStyle = "#05080c";
      c2.fillRect(0, 0, 1440, 810);
      c2.globalAlpha = 1;
    }
  }
  const frame = (now) => {
    if (dead) return;
    requestAnimationFrame(frame);
    if (!seen) {
      last = 0;
      return;
    }
    if (!hotp && mode === "outside" && !fly && last && now - last < 38) return;
    const raw = last ? (now - last) / 1000 : 0;
    last = now;
    const dt = Math.min(0.1, raw);
    k += dt;
    if (step >= 0 && step < 6) {
      t += dt;
      // Step n + 1 needs an answer from the server. Until then, hold just before the end.
      const wait = step < 4 && allow < step + 1,
        T2 = t + (dev.run ? 0 : 1.9);
      if (wait) t = Math.min(t, step === 2 ? 5.3 - (dev.run ? 0 : 1.9) : HOLD[step]);
      if (step === 2) {
        const ph = T2 > 5.6 ? 4 : T2 > 4.8 ? 3 : T2 > 3.9 ? 2 : T2 > 3 ? 1 : 0;
        if (ph !== phase) {
          phase = ph;
          emit();
        }
      }
      if (step === 5 && t > (dev.run ? 1.5 : 0.3) && !ok(dev)) {
        fixed.add(dev.id);
        emit();
      }
      if (!wait && (step === 2 ? T2 : t) > HOLD[step]) {
        if (step === 5) {
          step = 6;
        } else step++;
        t = 0;
        emit();
      }
    }
    if (raw > 0.07) {
      if (++slow > 20 && q > 0.75) {
        q = Math.max(0.75, q - 0.25);
        size();
        slow = 0;
      }
    } else slow = Math.max(0, slow - 1);
    travel();
    paint(dt);
  };
  const io = new IntersectionObserver((e) => {
    seen = e[0].isIntersecting;
  });
  io.observe(canvas);
  // pointer: drag to look, click a device, click the floor to walk
  const ray = new THREE.Raycaster(),
    P = new THREE.Vector2(),
    at = (e) => {
      const b = overlay.getBoundingClientRect();
      P.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2);
    };
  let down = null;
  const pinHit = (cam, list) => {
    let best = null,
      bd = 0.055;
    list.forEach(([id, p, dn, big]) => {
      const s = p.clone().project(cam);
      if (s.z > 1) return;
      const dy = s.y + (dn ? -1 : 1) * (big ? (big > 1 ? 0.28 : 0.16) : 0.1),
        d = Math.min(Math.hypot((s.x - P.x) * 1.1, s.y - P.y), Math.abs(P.x - s.x) < 0.1 && Math.abs(P.y - dy) < 0.055 ? 0.01 : 9);
      if (d < bd) {
        bd = d;
        best = id;
      }
    });
    return best;
  };
  const probe = () => {
    if (mode === "outside" && !fly) {
      const n = pinHit(
        oc,
        hot.map((h) => [h.id, h.at, 0, h.tall ? 2 : 1]),
      );
      if (n) return n;
      ray.setFromCamera(P, oc);
      const v = V(0, 0, 0);
      let b = null,
        m = 1e9;
      hot.forEach((h) => {
        if (ray.ray.intersectBox(h.box, v)) {
          const d = v.distanceTo(oc.position);
          if (d < m) {
            m = d;
            b = h.id;
          }
        }
      });
      return b;
    }
    if (mode === "inside") {
      const r = cur(),
        n = pinHit(
          r.cam,
          r.S.devices.map((d) => [d.id, d.pin, d.pinDown]),
        );
      if (n) return n;
      ray.setFromCamera(P, r.cam);
      const h = ray.intersectObjects(r.hits)[0];
      return h ? h.object.userData.d.id : null;
    }
    return null;
  };
  overlay.addEventListener("pointerdown", (e) => {
    at(e);
    down = { x: e.clientX, y: e.clientY, m: 0, w: overlay.getBoundingClientRect().width };
    overlay.setPointerCapture?.(e.pointerId);
  });
  overlay.addEventListener("pointermove", (e) => {
    at(e);
    if (down) {
      const s = 1440 / down.w,
        dx = (e.clientX - down.x) * s,
        dy = (e.clientY - down.y) * s;
      down.m += Math.abs(dx) + Math.abs(dy);
      down.x = e.clientX;
      down.y = e.clientY;
      if (down.m > 6) {
        if (mode === "inside") {
          free = 1;
          if (intro < 1) {
            intro = 1;
            cur().S.light?.(1);
          }
          eye.gy += dx * 0.0026;
          eye.gt = Math.max(-0.9, Math.min(1.05, eye.gt + dy * 0.0022));
        } else if (mode === "outside") {
          az -= dx * 0.004;
          el = Math.max(-0.14, Math.min(0.8, el + dy * 0.003));
        }
      }
    } else {
      hover = probe();
      overlay.style.cursor = hover ? "pointer" : "grab";
    }
  });
  overlay.addEventListener("pointerup", () => {
    const c = down && down.m <= 6;
    down = null;
    if (!c) return;
    const h = probe();
    if (h) {
      mode === "outside" ? api.enter(h) : A.onPick?.(h);
      return;
    }
    if (mode === "inside" && !(step >= 0 && step < 6)) {
      const r = cur();
      ray.setFromCamera(P, r.cam);
      const p = V(0, 0, 0);
      if (ray.ray.intersectPlane(new THREE.Plane(up, 0), p) && p.distanceTo(eye.p) < 40) {
        const b = r.S.bounds;
        p.x = Math.max(b[0], Math.min(b[1], p.x));
        p.z = Math.max(b[2], Math.min(b[3], p.z));
        mark = { x: p.x, z: p.z, a: 1 };
        eye.gp.set(p.x, r.S.start.p.y, p.z);
        if (step >= 6) {
          step = -1;
          dev = null;
          emit();
        }
      }
    }
  });
  overlay.addEventListener("pointercancel", () => {
    down = null;
  });
  overlay.addEventListener("pointerenter", () => {
    hotp = true;
  });
  overlay.addEventListener("pointerleave", () => {
    hotp = false;
    hover = null;
  });
  requestAnimationFrame(frame);
  emit();
  // Build a room, prepare its shaders, and draw it once out of sight.
  // Without this, the first Enter has to do it all and the animation freezes.
  const prepare = async (id) => {
    const r = room(id),
      s = r.S.start,
      hidden = [];
    r.cam.position.copy(s.p);
    r.cam.lookAt(s.look);
    r.S.light?.(1);
    r.S.devices.forEach((d) => d.set(false, 0, 0));
    R.setRenderTarget(r.st.comp.renderTarget1); // so the shaders match the ones used later
    const compiled = R.compileAsync(r.scene, r.cam);
    R.setRenderTarget(null);
    await compiled;
    if (dead) return;
    r.scene.traverse((o) => {
      if (!o.visible) {
        hidden.push(o);
        o.visible = true;
      }
    });
    r.st.comp.render(0.016);
    hidden.forEach((o) => (o.visible = false));
  };
  api.prepare = async () => {
    await earthReady;
    for (const id of ["lab", "centre"]) {
      if (dead) return;
      await prepare(id);
      await new Promise((done) => setTimeout(done, 30));
    }
  };
  return api;
}
window.CampusWorld = { mount: mountWorld };
