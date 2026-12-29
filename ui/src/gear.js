// Network equipment for Lab 3. Everything here is generic and invented: no real site, address or make.
import { THREE, V, rng, inst, canvasTex } from "./core.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
const BOX = new THREE.BoxGeometry(1, 1, 1),
  std = (color, roughness = 0.6, metalness = 0, x = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...x });
const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const rbox = (w, h, d, m, r = 0.012) => {
  const q = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m);
  q.castShadow = q.receiveShadow = true;
  return q;
};
const text = (c, s, x, y, px, col, al = "left", w = 600) => {
  c.fillStyle = col;
  c.font = `${w} ${px}px Manrope, Arial, sans-serif`;
  c.textAlign = al;
  c.textBaseline = "middle";
  c.fillText(s, x, y);
};

// straight runs with rounded corners, so a cable looks dressed rather than bent
export function route(pts, r = 0.09) {
  const p = new THREE.CurvePath();
  let a = pts[0].clone();
  for (let i = 1; i < pts.length; i++) {
    const b = pts[i],
      n = pts[i + 1],
      d = b
        .clone()
        .sub(pts[i - 1])
        .normalize();
    if (!n) {
      p.add(new THREE.LineCurve3(a, b.clone()));
      break;
    }
    const k = Math.min(r, b.distanceTo(pts[i - 1]) / 2.1, b.distanceTo(n) / 2.1),
      s = b.clone().addScaledVector(d, -k),
      e = b.clone().addScaledVector(n.clone().sub(b).normalize(), k);
    p.add(new THREE.LineCurve3(a, s));
    p.add(new THREE.QuadraticBezierCurve3(s, b.clone(), e));
    a = e;
  }
  return p;
}
export const cable = (g, curve, color, r = 0.0095) => {
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 160, r, 7), std(color, 0.45));
  m.castShadow = true;
  g.add(m);
  return m;
};
// light that runs along a cable, stops at the fault, and runs through once it is fixed
export function trace(curve) {
  const u = {
    uH: { value: 0 },
    uB: { value: 1 },
    uA: { value: 0 },
    uF: { value: 0 },
    uT: { value: 0 },
    uC: { value: new THREE.Color() },
    uL: { value: curve.getLength() },
  };
  const mk = (r, f) =>
    new THREE.Mesh(
      new THREE.TubeGeometry(curve, 220, r, 10),
      new THREE.ShaderMaterial({
        uniforms: u,
        ...ADD,
        vertexShader:
          "varying vec2 vUv;varying vec3 vN,vE;void main(){vUv=uv;vec4 p=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vE=-p.xyz;gl_Position=projectionMatrix*p;}",
        fragmentShader: `uniform float uH,uB,uA,uF,uT,uL;uniform vec3 uC;varying vec2 vUv;varying vec3 vN,vE;void main(){float x=vUv.x,d=(uH-x)*uL;float on=step(x,uH);float t=on*exp(-max(d,0.)*1.7);float fl=on*smoothstep(.55,1.,fract(x*uL*1.4-uT*1.5));vec3 c=uC*(on*.32+t*2.2+fl*.7);float bad=step(uB,x)*uF;c=mix(c,vec3(1.,.16,.06)*(.25+.55*step(.5,fract(x*uL*5.)))*(.6+.4*sin(uT*7.)),bad);float e=clamp(abs(dot(normalize(vN),normalize(vE))),0.,1.);gl_FragColor=vec4(c,uA*${f});}`,
      }),
    );
  const g = new THREE.Group(),
    L = new THREE.PointLight(0xffffff, 0, 3.2, 1.6),
    core = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 12), new THREE.MeshBasicMaterial({ ...ADD }));
  g.add(mk(0.016, "1."), mk(0.06, "pow(e,2.6)*.38"), core, L);
  g.visible = false;
  const at = V(0, 0, 0);
  return {
    g,
    at,
    set(h, col, a, brk, bad, k) {
      g.visible = a > 0.01;
      curve.getPointAt(Math.min(0.999, Math.max(0.001, h)), at);
      if (!g.visible) return at;
      u.uH.value = h;
      u.uC.value.set(col);
      u.uA.value = a;
      u.uB.value = brk;
      u.uF.value = bad;
      u.uT.value = k;
      core.position.copy(at);
      L.position.copy(at);
      L.position.y -= 0.12;
      core.material.color.set(bad > 0.5 ? 0xff4a24 : col).multiplyScalar(3 * a);
      core.scale.setScalar(bad > 0.5 ? 1.3 + 0.5 * Math.sin(k * 9) : 1);
      L.color.copy(core.material.color).multiplyScalar(0.35);
      L.intensity = 1.5 * a;
      return at;
    },
  };
}
export function trays(g, runs) {
  // wire-basket tray: [x0,z0,x1,z1,y]
  const m = [],
    W = 0.24;
  runs.forEach(([x0, z0, x1, z1, y]) => {
    const L = Math.hypot(x1 - x0, z1 - z0),
      ax = Math.abs(x1 - x0) > Math.abs(z1 - z0),
      cx = (x0 + x1) / 2,
      cz = (z0 + z1) / 2;
    [-0.5, -0.17, 0.17, 0.5].forEach((o) => m.push(ax ? [cx, y, cz + o * W, L, 0.007, 0.007] : [cx + o * W, y, cz, 0.007, 0.007, L]));
    [-0.5, 0.5].forEach((o) => m.push(ax ? [cx, y + 0.07, cz + o * W, L, 0.007, 0.007] : [cx + o * W, y + 0.07, cz, 0.007, 0.007, L]));
    for (let i = 0; i <= L / 0.14; i++) {
      const t = i * 0.14 - L / 2;
      if (ax) {
        m.push([cx + t, y, cz, 0.006, 0.006, W]);
        [-0.5, 0.5].forEach((o) => m.push([cx + t, y + 0.035, cz + o * W, 0.006, 0.07, 0.006]));
      } else {
        m.push([cx, y, cz + t, W, 0.006, 0.006]);
        [-0.5, 0.5].forEach((o) => m.push([cx + o * W, y + 0.035, cz + t, 0.006, 0.07, 0.006]));
      }
    }
    for (let i = 0; i <= L / 1.6; i++) {
      const t = i * 1.6 - L / 2;
      m.push(ax ? [cx + t, (y + 3.15) / 2, cz + W * 0.55, 0.012, 3.15 - y, 0.012] : [cx + W * 0.55, (y + 3.15) / 2, cz + t, 0.012, 3.15 - y, 0.012]);
    }
  });
  g.add(inst(BOX, std(0xb9bec4, 0.32, 0.85), m));
}
export function accessPoint(g, at) {
  const m = new THREE.Group();
  m.position.copy(at);
  const wh = std(0xf5f6f7, 0.32),
    b = rbox(0.42, 0.06, 0.42, wh, 0.03),
    pl = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 28), std(0xc9ced2, 0.4, 0.4)),
    led = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.008, 12, 56), new THREE.MeshBasicMaterial()),
    port = rbox(0.05, 0.02, 0.03, std(0x16181b, 0.4));
  pl.position.y = 0.04;
  led.rotation.x = Math.PI / 2;
  led.position.y = -0.031;
  port.position.set(0.12, 0.035, -0.2);
  m.add(b, pl, led, port);
  g.add(m);
  return { m, led };
}
export function wifi(g, at) {
  const { m, led } = accessPoint(g, at),
    R = [0, 1, 2, 3, 4].map(() => {
      const q = new THREE.Mesh(new THREE.TorusGeometry(1, 0.006, 6, 90), new THREE.MeshBasicMaterial({ ...ADD }));
      q.rotation.x = -Math.PI / 2;
      m.add(q);
      return q;
    });
  let v = 0;
  return (ok, k, dt = 0.016) => {
    v += ((ok ? 1 : 0) - v) * Math.min(1, dt * 1.6);
    led.material.color.set(ok ? 0x46b4ff : 0xff9a3c).multiplyScalar(ok ? 3.4 : Math.sin(k * 5) > 0 ? 3 : 0.6);
    R.forEach((q, i) => {
      const u = (k * (0.2 + v * 0.16) + i / 5) % 1,
        s = 0.24 + u * (0.9 + v * 3.6);
      q.scale.set(s, s, 1);
      q.position.y = -0.08 - u * (0.25 + v * 1.7);
      q.material.color.set(ok ? 0x5fd0ff : 0xff8a3c);
      q.material.opacity = Math.sin(u * Math.PI) * (0.55 * v + (1 - v) * (Math.sin(k * 11 + i * 3) > -0.2 ? 0.5 : 0.06));
    });
  };
}
const panel = (w, h, f) => canvasTex(w, h, f);
export function rack(g, x, z) {
  const m = new THREE.Group();
  m.position.set(x, 0, z);
  g.add(m);
  const blk = std(0x15181c, 0.42, 0.55),
    st = std(0x9aa1a8, 0.3, 0.85),
    W = 0.62,
    D = 0.7,
    Hh = 2.05;
  const put = (q, a, b, c) => {
    q.position.set(a, b, c);
    m.add(q);
    return q;
  };
  [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ].forEach(([a, b]) => put(rbox(0.045, Hh, 0.045, blk, 0.006), (a * D) / 2, Hh / 2, (b * W) / 2));
  put(rbox(D, 0.05, W + 0.05, blk), 0, 0.03, 0);
  put(rbox(D, 0.04, W + 0.05, blk), 0, Hh, 0);
  put(rbox(0.02, Hh, W, std(0x1b1f24, 0.5, 0.5)), -D / 2, Hh / 2, 0);
  [-1, 1].forEach((s) => {
    const p = put(
      new THREE.Mesh(
        new THREE.BoxGeometry(D - 0.06, Hh - 0.1, 0.008),
        new THREE.MeshPhysicalMaterial({ color: 0x20262c, roughness: 0.1, transparent: true, opacity: 0.55, depthWrite: false }),
      ),
      0,
      Hh / 2,
      (s * W) / 2,
    );
    p.castShadow = false;
  });
  [-1, 1].forEach((s) => put(rbox(0.012, Hh - 0.12, 0.028, st, 0.003), D / 2 - 0.03, Hh / 2, s * (W / 2 - 0.06)));
  const X = D / 2 - 0.03,
    unit = (y, h, d, tex, mat) => {
      put(rbox(d, h - 0.006, W - 0.13, mat || blk, 0.004), X - d / 2, y, 0);
      const f = put(new THREE.Mesh(new THREE.PlaneGeometry(W - 0.13, h - 0.008), std(0xffffff, 0.42, 0.15, { map: tex })), X + 0.001, y, 0);
      f.rotation.y = Math.PI / 2;
      return f;
    };
  const jack = (c, x, y, s = 1, lab) => {
    c.fillStyle = "#8d949b";
    c.fillRect(x - 2, y - 2, 46 * s + 4, 40 * s + 4);
    c.fillStyle = "#050607";
    c.fillRect(x, y, 46 * s, 40 * s);
    c.fillStyle = "#c9a24a";
    for (let i = 0; i < 8; i++) c.fillRect(x + (7 + i * 4.2) * s, y + 3 * s, 2 * s, 9 * s);
    if (lab) text(c, lab, x + 23 * s, y - 12, 15, "#e8ebee", "center");
  };
  const PX = (i) => 60 + i * 62 + ((i / 6) | 0) * 22,
    ZP = (i) => -((PX(i) + 23) / 1660 - 0.5) * (W - 0.13);
  const patch = (t) =>
    panel(1660, 150, (c) => {
      c.fillStyle = "#1b1e22";
      c.fillRect(0, 0, 1660, 150);
      for (let i = 0; i < 24; i++) jack(c, PX(i), 62, 1, String(i + 1));
      text(c, t, 1626, 24, 20, "#aab2ba", "right");
    });
  const sw = panel(1660, 150, (c) => {
    const q = c.createLinearGradient(0, 0, 0, 150);
    q.addColorStop(0, "#3a4047");
    q.addColorStop(1, "#25292e");
    c.fillStyle = q;
    c.fillRect(0, 0, 1660, 150);
    for (let i = 0; i < 24; i++) jack(c, PX(i), 62);
    text(c, "PoE switch  sw-lab-3", 60, 24, 22, "#dfe5ea");
  });
  const vent = (t, col = "#1a1d21") =>
    panel(1660, 300, (c) => {
      c.fillStyle = col;
      c.fillRect(0, 0, 1660, 300);
      c.fillStyle = "rgba(0,0,0,.6)";
      for (let y = 90; y < 270; y += 22) for (let q = 60; q < 1600; q += 34) c.fillRect(q, y, 24, 11);
      if (t) text(c, t, 60, 45, 34, "#c5ccd3");
    });
  const nvr = panel(1660, 300, (c) => {
    c.fillStyle = "#23272c";
    c.fillRect(0, 0, 1660, 300);
    for (let i = 0; i < 4; i++) {
      c.fillStyle = "#121417";
      c.fillRect(430 + i * 290, 40, 268, 220);
      c.strokeStyle = "#50565d";
      c.lineWidth = 4;
      c.strokeRect(430 + i * 290, 40, 268, 220);
      c.fillStyle = "#3b4148";
      c.fillRect(450 + i * 290, 205, 228, 30);
    }
    text(c, "Video recorder", 50, 70, 36, "#dfe5ea");
    text(c, "nvr-lab-3", 50, 120, 28, "#98a1aa");
  });
  unit(1.86, 0.052, 0.16, patch("Patch panel A"));
  unit(1.79, 0.052, 0.4, sw, std(0x2b3036, 0.4, 0.5));
  unit(1.72, 0.052, 0.16, patch("Patch panel B"));
  unit(1.6, 0.1, 0.3, vent(""));
  unit(1.42, 0.13, 0.5, nvr);
  unit(1.2, 0.2, 0.2, vent(""));
  unit(0.92, 0.1, 0.5, vent("Server"));
  unit(0.8, 0.1, 0.5, vent("Server"));
  unit(0.32, 0.3, 0.55, vent("Battery backup", "#202328"));
  put(
    new THREE.Mesh(
      new THREE.PlaneGeometry(0.3, 0.075),
      std(0xffffff, 0.5, 0, {
        map: panel(480, 120, (c) => {
          c.fillStyle = "#f2f3f4";
          c.fillRect(0, 0, 480, 120);
          text(c, "Rack L3", 240, 62, 62, "#15181c", "center", 700);
        }),
      }),
    ),
    D / 2 + 0.024,
    1.98,
    0,
  ).rotation.y = Math.PI / 2;
  // patch cords
  const r = rng(4),
    C = [0x2f7fd6, 0xe7b52c, 0xd8dde2, 0x35a86b, 0xd4553a];
  for (let i = 0; i < 22; i++)
    if (i !== 9 && i !== 20) {
      const a = V(X + 0.004, 1.853, ZP(i)),
        j = (i + ((r() * 3) | 0)) % 24,
        b = V(X + 0.004, i % 3 ? 1.782 : 1.713, ZP(j)),
        o = 0.06 + r() * 0.05;
      const cv = new THREE.CatmullRomCurve3([
        a,
        a.clone().add(V(0.03, -0.002, 0)),
        V(X + o, (a.y + b.y) / 2 - 0.012 - r() * 0.02, (a.z + b.z) / 2),
        b.clone().add(V(0.03, -0.002, 0)),
        b,
      ]);
      const q = new THREE.Mesh(new THREE.TubeGeometry(cv, 26, 0.0044, 6), std(C[i % 5], 0.42));
      q.castShadow = true;
      m.add(q);
      [a, b].forEach((e) => put(rbox(0.026, 0.012, 0.012, std(0xe4e8ec, 0.25), 0.003), e.x + 0.012, e.y, e.z));
    }
  // status lights
  const n = 24,
    lm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0042, 8, 6), new THREE.MeshBasicMaterial(), n + 9),
    o = new THREE.Object3D(),
    col = new THREE.Color();
  for (let i = 0; i < n + 9; i++) {
    i < n
      ? o.position.set(X + 0.004, 1.804, ZP(i))
      : i < n + 4
        ? o.position.set(X + 0.004, 1.375, 0.5 * (W - 0.13) - ((560 + (i - n) * 290) / 1660) * (W - 0.13))
        : o.position.set(X + 0.004, [0.95, 0.83, 0.43, 0.43, 0.43][i - n - 4], -0.2 + (i > n + 6 ? (i - n - 6) * 0.03 : 0));
    o.updateMatrix();
    lm.setMatrixAt(i, o.matrix);
    lm.setColorAt(i, col.set(0));
  }
  m.add(lm);
  let last = -1;
  const big = put(
    new THREE.Mesh(new THREE.RingGeometry(0.016, 0.021, 32), new THREE.MeshBasicMaterial({ ...ADD, side: THREE.DoubleSide })),
    X + 0.012,
    1.782,
    ZP(17),
  );
  big.rotation.y = Math.PI / 2;
  return {
    port: V(x + X + 0.05, 1.79, z + ZP(17)),
    set(ok, k) {
      big.material.color.set(ok ? 0x4dffb0 : 0xff5a24).multiplyScalar(ok ? 0.9 : 1.2 + Math.sin(k * 6));
      const q = (k * 9) | 0;
      if (q === last) return;
      last = q;
      for (let i = 0; i < n + 9; i++) {
        const on = i < n ? Math.sin(q * 1.7 + i * i * 2.3) > -0.35 : i < n + 4 ? Math.sin(q * 2.9 + i * 5) > 0.1 : true;
        if (i === 17 && !ok) col.set(0xff8a1c).multiplyScalar(3);
        else col.set(i >= n + 6 ? 0x6fc8ff : 0x48ff9c).multiplyScalar(on ? 2.8 : 0.12);
        lm.setColorAt(i, col);
      }
      lm.instanceColor.needsUpdate = true;
    },
  };
}
export function meter(g, x, y, z) {
  const m = new THREE.Group();
  m.position.set(x, y, z);
  m.rotation.y = Math.PI / 2;
  g.add(m);
  const put = (q, a, b, c) => {
      q.position.set(a, b, c);
      m.add(q);
      return q;
    },
    gr = std(0xd6d9db, 0.5),
    wh = std(0xf1f2f3, 0.38),
    bk = std(0x1a1d21, 0.4);
  put(rbox(0.56, 0.78, 0.03, gr, 0.01), 0, 0, 0.015);
  [
    [-0.27, 0, 0.02, 0.78],
    [0.27, 0, 0.02, 0.78],
  ].forEach((q) => put(rbox(q[2], q[3], 0.13, gr, 0.006), q[0], q[1], 0.065));
  [[0.38], [-0.38]].forEach((q) => put(rbox(0.56, 0.02, 0.13, gr, 0.006), 0, q[0], 0.065));
  [0.2, -0.17].forEach((q) => put(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.035, 0.01), std(0xb8bdc2, 0.3, 0.8)), 0, q, 0.035));
  const lcd = document.createElement("canvas");
  lcd.width = 400;
  lcd.height = 200;
  const c = lcd.getContext("2d"),
    lt = new THREE.CanvasTexture(lcd);
  lt.colorSpace = THREE.SRGBColorSpace;
  lt.anisotropy = 4;
  put(rbox(0.27, 0.29, 0.085, wh, 0.012), -0.1, 0.19, 0.08);
  put(new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.11), new THREE.MeshBasicMaterial({ map: lt, color: 0xd8d8d8 })), -0.1, 0.24, 0.124);
  put(
    new THREE.Mesh(
      new THREE.PlaneGeometry(0.22, 0.05),
      std(0xffffff, 0.5, 0, {
        map: panel(440, 100, (q) => {
          q.fillStyle = "#f1f2f3";
          q.fillRect(0, 0, 440, 100);
          text(q, "Smart meter", 10, 34, 40, "#22272c");
          text(q, "meter-lab-3", 10, 78, 28, "#6b747d");
        }),
      }),
    ),
    -0.1,
    0.12,
    0.124,
  );
  const led = put(new THREE.Mesh(new THREE.SphereGeometry(0.007, 10, 8), new THREE.MeshBasicMaterial()), 0.012, 0.1, 0.125);
  put(rbox(0.1, 0.17, 0.07, std(0x2e6f8e, 0.4), 0.008), 0.14, 0.2, 0.075);
  const l2 = put(new THREE.Mesh(new THREE.SphereGeometry(0.006, 10, 8), new THREE.MeshBasicMaterial()), 0.14, 0.25, 0.114);
  for (let i = 0; i < 9; i++) {
    put(rbox(0.047, 0.16, 0.07, wh, 0.005), -0.2 + i * 0.05, -0.17, 0.075);
    put(rbox(0.022, 0.045, 0.025, bk, 0.004), -0.2 + i * 0.05, -0.16, 0.117);
  }
  const W = [0xa3492f, 0x2b2f35, 0x8b9197, 0x3a78c4];
  for (let i = 0; i < 8; i++) {
    const a = -0.19 + i * 0.05;
    const q = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([V(a, -0.09, 0.07), V(a + 0.01, -0.03, 0.06), V(-0.2 + i * 0.032, 0.02, 0.06), V(-0.2 + i * 0.032, 0.05, 0.075)]),
        16,
        0.006,
        6,
      ),
      std(W[i % 4], 0.45),
    );
    m.add(q);
  }
  const gl = put(
    new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.74, 0.006),
      new THREE.MeshPhysicalMaterial({ color: 0xeaf4f6, roughness: 0.03, transparent: true, opacity: 0.1, envMapIntensity: 2.4, depthWrite: false }),
    ),
    0,
    0,
    0.134,
  );
  gl.castShadow = false;
  let last = null,
    kwh = 4821.62;
  return (ok, k) => {
    led.material.color.set(0xff4a30).multiplyScalar(Math.sin(k * 8) > 0.8 ? 5 : 0.15);
    l2.material.color.set(ok ? 0x4dffb0 : 0xff8a1c).multiplyScalar(ok ? (Math.sin(k * 14) > -0.3 ? 3 : 0.4) : Math.sin(k * 4) > 0 ? 3 : 0.2);
    const q = `${ok}${(k * 2) | 0}`;
    if (q === last) return;
    last = q;
    kwh += 0.01;
    c.fillStyle = ok ? "#b8d9c0" : "#c9cba9";
    c.fillRect(0, 0, 400, 200);
    text(c, kwh.toFixed(2), 380, 84, 88, "#18211c", "right", 700);
    text(c, "kWh", 380, 160, 38, "#2b3832", "right");
    text(c, ok ? "Sending" : "No link", 20, 160, 38, ok ? "#1c5a38" : "#a0301a", "left", 700);
    lt.needsUpdate = true;
  };
}
export function wallPort(g, x, y, z) {
  const m = new THREE.Group();
  m.position.set(x, y, z);
  m.rotation.y = Math.PI / 2;
  g.add(m);
  const put = (q, a, b, c) => {
      q.position.set(a, b, c);
      m.add(q);
      return q;
    },
    wh = std(0xf4f5f5, 0.35),
    bk = std(0x0b0d0f, 0.4);
  put(rbox(0.24, 0.17, 0.02, wh, 0.008), 0, 0, 0.01);
  [-0.055, 0.055].forEach((a) => {
    put(rbox(0.055, 0.05, 0.012, std(0xd9dcde, 0.4), 0.004), a, -0.012, 0.02);
    put(rbox(0.036, 0.03, 0.006, bk, 0.002), a, -0.012, 0.027);
  });
  put(
    new THREE.Mesh(
      new THREE.PlaneGeometry(0.2, 0.035),
      std(0xffffff, 0.5, 0, {
        map: panel(400, 70, (c) => {
          c.fillStyle = "#f4f5f5";
          c.fillRect(0, 0, 400, 70);
          text(c, "L3-14", 112, 38, 44, "#22272c", "center", 700);
          text(c, "L3-15", 290, 38, 44, "#22272c", "center", 700);
        }),
      }),
    ),
    0,
    0.056,
    0.0215,
  );
  // tone generator clipped to the port
  const q = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([V(-0.055, -0.012, 0.03), V(-0.055, -0.02, 0.09), V(0.02, -0.12, 0.1), V(0.1, -0.2, 0.06), V(0.13, -0.27, 0.05)]),
      40,
      0.0055,
      8,
    ),
    std(0xe7b52c, 0.45),
  );
  m.add(q);
  const t = put(rbox(0.13, 0.23, 0.045, std(0x23282e, 0.5), 0.018), 0.14, -0.38, 0.04);
  put(rbox(0.138, 0.06, 0.05, std(0xe08a1e, 0.5), 0.018), 0.14, -0.29, 0.04);
  t.castShadow = true;
  const dc = document.createElement("canvas");
  dc.width = 200;
  dc.height = 220;
  const c = dc.getContext("2d"),
    dt = new THREE.CanvasTexture(dc);
  dt.colorSpace = THREE.SRGBColorSpace;
  put(new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.11), new THREE.MeshBasicMaterial({ map: dt })), 0.14, -0.395, 0.0635);
  const W = ["#f08a2c", "#3f9be0", "#46b070", "#a5653a"];
  let last = null;
  return (ok, k) => {
    const s = `${ok}${(k * 5) | 0}`;
    if (s === last) return;
    last = s;
    c.fillStyle = "#0c1418";
    c.fillRect(0, 0, 200, 220);
    for (let i = 0; i < 4; i++) {
      const y = 44 + i * 44,
        bad = !ok && i === 2;
      c.strokeStyle = W[i];
      c.lineWidth = 9;
      c.globalAlpha = bad && ((k * 5) | 0) % 2 ? 0.35 : 1;
      c.beginPath();
      c.moveTo(46, y);
      c.lineTo(bad ? 92 : 178, y);
      c.stroke();
      c.globalAlpha = 1;
      text(c, String(i + 1), 22, y, 26, "#dfe7ea", "center");
      if (bad) text(c, "open", 142, y, 28, "#ff7a5c", "center", 700);
    }
    dt.needsUpdate = true;
  };
}
export function doorKit(g, W, z, zl) {
  // controller, card reader, break glass, exit button, PoE splitter and electromagnetic lock
  const put = (q, x, y, zz) => {
      q.position.set(x, y, zz);
      g.add(q);
      return q;
    },
    X = -W + 0.07,
    blk = std(0x0e1013, 0.25, 0.3),
    wh = std(0xf0f1f1, 0.4),
    st = std(0xb4bac0, 0.26, 0.9);
  const sc = document.createElement("canvas");
  sc.width = 260;
  sc.height = 420;
  const c = sc.getContext("2d"),
    t = new THREE.CanvasTexture(sc);
  t.colorSpace = THREE.SRGBColorSpace;
  put(rbox(0.045, 0.25, 0.155, blk, 0.014), X + 0.022, 1.24, z);
  const f = put(new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.226), new THREE.MeshBasicMaterial({ map: t })), X + 0.0465, 1.24, z);
  f.rotation.y = Math.PI / 2;
  put(rbox(0.05, 0.13, 0.13, std(0x1f8a4c, 0.4), 0.012), X + 0.025, 1.53, z);
  const bg = put(
    new THREE.Mesh(
      new THREE.PlaneGeometry(0.11, 0.11),
      std(0xffffff, 0.3, 0, {
        map: panel(220, 220, (q) => {
          q.fillStyle = "#1f8a4c";
          q.fillRect(0, 0, 220, 220);
          q.fillStyle = "#f4f6f4";
          q.fillRect(26, 52, 168, 116);
          text(q, "Break", 110, 92, 40, "#1a1d20", "center", 700);
          text(q, "glass", 110, 134, 40, "#1a1d20", "center", 700);
        }),
      }),
    ),
    X + 0.0515,
    1.53,
    z,
  );
  bg.rotation.y = Math.PI / 2;
  put(rbox(0.02, 0.12, 0.08, st, 0.006), X + 0.01, 0.99, z);
  const eb = put(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 28), std(0xdfe5e8, 0.25, 0.5)), X + 0.024, 0.99, z);
  eb.rotation.z = Math.PI / 2;
  const em = put(rbox(0.055, 0.075, 0.52, st, 0.006), X + 0.045, 2.185, zl),
    eled = put(new THREE.Mesh(new THREE.SphereGeometry(0.009, 12, 10), new THREE.MeshBasicMaterial()), X + 0.076, 2.2, zl - 0.2);
  put(rbox(0.045, 0.1, 0.14, blk, 0.01), X + 0.025, 2.6, z);
  const pl = put(new THREE.Mesh(new THREE.SphereGeometry(0.007, 10, 8), new THREE.MeshBasicMaterial()), X + 0.05, 2.62, z + 0.04);
  const tr = std(0xf3f3f1, 0.5);
  put(rbox(0.03, 1.0, 0.05, tr, 0.004), X + 0.012, 2.1, z);
  put(rbox(0.03, 0.05, zl - z - 0.24, tr, 0.004), X + 0.012, 2.36, (z + zl - 0.2) / 2);
  void em;
  let last = null;
  return (ok, k) => {
    eled.material.color.set(ok ? 0x4dffb0 : 0x3a0d08).multiplyScalar(ok ? 3 : 1);
    pl.material.color.set(ok ? 0x4dffb0 : 0xff2a14).multiplyScalar(ok ? 2.6 : Math.sin(k * 5) > 0 ? 3 : 0.2);
    if (last === ok) return;
    last = ok;
    c.fillStyle = ok ? "#0d1a22" : "#07080a";
    c.fillRect(0, 0, 260, 420);
    if (ok) {
      text(c, "Locked", 130, 60, 46, "#6cf0bb", "center", 700);
      text(c, "Tap card", 130, 112, 32, "#dbe6ec", "center");
    }
    for (let i = 0; i < 12; i++) {
      const x = 58 + (i % 3) * 72,
        y = 186 + ((i / 3) | 0) * 58;
      c.strokeStyle = ok ? "#3f6a80" : "#1c2126";
      c.lineWidth = 3;
      c.beginPath();
      c.arc(x, y, 23, 0, 7);
      c.stroke();
      text(c, "123456789*0#"[i], x, y + 1, 26, ok ? "#e8f1f5" : "#2c3339", "center");
    }
    t.needsUpdate = true;
  };
}
