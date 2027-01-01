import land from '../data/land.json';

type V3 = [number, number, number];
type Fix = { t: number; lat: number; lon: number; alt: number; v: number };
type Quake = { m: number; t: number; lat: number; lon: number; km: number };
export type Sky = { iss: Fix[]; quakes: Quake[] | null };

const RAD = Math.PI / 180;
const unit = (lat: number, lon: number, r = 1): V3 => [r * Math.cos(lat * RAD) * Math.sin(lon * RAD), r * Math.sin(lat * RAD), r * Math.cos(lat * RAD) * Math.cos(lon * RAD)];

const ballFrag = `precision highp float; varying vec2 p; uniform vec3 uSun; uniform float uDark,uPx;
void main(){ float r=length(p); float in_=1.-smoothstep(1.-uPx*1.5,1.,r); vec3 n=vec3(p,sqrt(max(0.,1.-r*r))); float d=smoothstep(-.18,.3,dot(n,uSun)); float rim=pow(1.-n.z,2.6);
 vec3 day=mix(vec3(.60,.81,1.),vec3(.10,.30,.66),uDark), night=mix(vec3(.22,.36,.72),vec3(.03,.06,.17),uDark);
 vec3 c=mix(night,day,d)+rim*mix(vec3(.42,.36,.24),vec3(.20,.44,.85),uDark)*(.35+.65*d); c+=.16*pow(max(0.,dot(n,normalize(vec3(-.45,.62,.64)))),9.);
 float halo=exp(-(r-1.)*9.)*(1.-in_)*.5*smoothstep(1.3,1.02,r); vec3 hc=mix(vec3(.55,.76,1.),vec3(.30,.58,1.),uDark);
 float a=in_+halo*(1.-in_); gl_FragColor=vec4(mix(hc*halo,c,in_),a); }`;
// kind：0 陆地，1 空间站轨迹，2 地震，3 空间站，4 你的位置
const dotVert = `attribute vec3 a; attribute vec3 k; varying vec4 c; varying float vK; uniform vec3 uSun,uX,uY,uZ; uniform float uDark,uT,uDpr; uniform vec2 uC,uR;
void main(){ vec3 v=vec3(dot(a,uX),dot(a,uY),dot(a,uZ)); float r=length(v.xy); float front=max(smoothstep(0.,.25,v.z),k.x>.5&&k.x<3.5&&length(a)>1.02?step(1.,r):0.);
 gl_Position=vec4(uC+v.xy*uR,0.,1.); float d=smoothstep(-.18,.3,dot(normalize(v),uSun)); vK=k.x; float s=k.y;
 if(k.x<.5){ c=vec4(mix(mix(vec3(1.,.86,.58),vec3(.10,.30,.60),d),mix(vec3(1.,.74,.38),vec3(.80,.93,1.),d),uDark),front*(.62+.3*d)); }
 else if(k.x<1.5) c=vec4(mix(vec3(.90,.16,.42),vec3(1.,.55,.72),uDark),front*k.z);
 else if(k.x<2.5){ float f=fract(uT*.45+k.z); c=vec4(vec3(1.,.42,.16),front); s*=1.+f*1.6; vK+=f*.9; }
 else c=vec4(k.x<3.5?vec3(1.,.25,.50):vec3(1.),front);
 gl_PointSize=s*uDpr; }`;
const dotFrag = `precision highp float; varying vec4 c; varying float vK;
void main(){ float r=length(gl_PointCoord-.5)*2.; float a=1.-smoothstep(.72,1.,r); if(vK>1.95&&vK<2.95){ float f=(vK-2.)/.9; float k=1.+f*1.6; a=max((1.-smoothstep(.30,.42,r*k)),(1.-f)*.55*(1.-smoothstep(.86,1.,r))*smoothstep(.5,.9,r)); }
 if(vK>2.95){ float core=1.-smoothstep(.52,.62,r); gl_FragColor=vec4(mix(vec3(1.),vK>3.5?vec3(.04,.48,1.):c.rgb,core)*a*c.a,a*c.a); return; }
 gl_FragColor=vec4(c.rgb*a*c.a,a*c.a); }`;

/** 太阳此刻直射的地方（精确到一度左右，足够画昼夜）。 */
export function sun(now: number): V3 {
  const d = now / 86400000 - 10957.5;
  const g = (357.529 + 0.98560028 * d) * RAD;
  const l = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const ra = Math.atan2(Math.cos(23.436 * RAD) * Math.sin(l), Math.cos(l)) / RAD;
  const sidereal = (18.697374558 + 24.06570982441908 * d) * 15;
  return unit(Math.asin(Math.sin(23.436 * RAD) * Math.sin(l)) / RAD, ra - sidereal);
}

/** 在已知的几个时刻之间推算空间站的位置。 */
export function issAt(list: Fix[], t: number): { p: V3; lat: number; lon: number; alt: number; v: number } | undefined {
  const i = list.findIndex((x, n) => n < list.length - 1 && t >= x.t && t <= list[n + 1].t);
  if (i < 0) return;
  const [a, b] = [list[i], list[i + 1]];
  const k = (t - a.t) / (b.t - a.t);
  const [u, w] = [unit(a.lat, a.lon), unit(b.lat, b.lon)];
  const ang = Math.acos(Math.min(1, u[0] * w[0] + u[1] * w[1] + u[2] * w[2]));
  const s = Math.sin(ang) || 1;
  const p = u.map((x, n) => (x * Math.sin((1 - k) * ang) + w[n] * Math.sin(k * ang)) / s) as V3;
  return { p, lat: Math.asin(p[1]) / RAD, lon: Math.atan2(p[0], p[2]) / RAD, alt: a.alt + (b.alt - a.alt) * k, v: a.v + (b.v - a.v) * k };
}

export function startGlobe(box: HTMLElement) {
  const canvas = box.querySelector('canvas')!;
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) return;
  const build = (vert: string, frag: string) => {
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : undefined;
  };
  const ball = build(`attribute vec2 q; varying vec2 p; uniform vec2 uC,uR; void main(){ p=(q-uC)/uR; gl_Position=vec4(q,0.,1.); }`, ballFrag);
  const dots = build(dotVert, dotFrag);
  if (!ball || !dots) return;
  const at = (p: WebGLProgram) => (n: string) => gl.getUniformLocation(p, n);
  const [ub, ud] = [at(ball), at(dots)];
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

  const bits = atob(land.bits);
  const ground: number[] = [];
  for (let i = 0; i < land.n; i++)
    if (bits.charCodeAt(i >> 3) & (1 << (i & 7))) ground.push(...unit(Math.asin(1 - (2 * (i + 0.5)) / land.n) / RAD, ((i * 137.50776405003785) % 360) - 180), 0, 3.1, 0);
  const [fixed, moving] = [gl.createBuffer(), gl.createBuffer()];
  gl.bindBuffer(gl.ARRAY_BUFFER, fixed);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(ground), gl.STATIC_DRAW);

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let sky: Sky = { iss: [], quakes: null };
  let me: V3 | undefined;
  let [yaw, pitch, aimYaw, aimPitch] = [105, 22, 105, 22];
  let idle = 9;
  const tags = { me: box.querySelector<HTMLElement>('[data-tag=me]')!, iss: box.querySelector<HTMLElement>('[data-tag=iss]')!, quake: box.querySelector<HTMLElement>('[data-tag=quake]')! };
  let chosen: Quake | undefined;

  let [raf, seen, last] = [0, false, 0];
  const draw = (stamp: number) => {
    raf = calm ? 0 : requestAnimationFrame(draw);
    const dt = Math.min(0.05, (stamp - last) / 1000);
    last = stamp;
    const now = Date.now();
    const dpr = Math.min(2, devicePixelRatio || 1);
    const [cw, ch] = [canvas.clientWidth, canvas.clientHeight];
    const [w, h] = [Math.round(cw * dpr), Math.round(ch * dpr)];
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
    if (!hold && (idle += dt) > 6 && !calm) aimYaw += dt * 3;
    const ease = calm ? 1 : 1 - Math.exp(-dt * 6);
    yaw += (aimYaw - yaw) * ease;
    pitch += (aimPitch - pitch) * ease;
    const R = Math.min(cw * 0.44, ch * 0.43);
    const [cy, sy, cp, sp] = [Math.cos(yaw * RAD), Math.sin(yaw * RAD), Math.cos(pitch * RAD), Math.sin(pitch * RAD)];
    const [X, Y, Z]: V3[] = [[cy, 0, -sy], [-sy * sp, cp, -cy * sp], [sy * cp, sp, cy * cp]];
    const turn = (v: V3): V3 => [X, Y, Z].map((m) => m[0] * v[0] + m[1] * v[1] + m[2] * v[2]) as V3;
    const light = turn(sun(now));
    const dark = Number(document.documentElement.dataset.theme !== 'light');
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const scale = [(2 * R) / cw, (2 * R) / ch] as const;

    gl.useProgram(ball);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    const q = gl.getAttribLocation(ball, 'q');
    gl.enableVertexAttribArray(q);
    gl.vertexAttribPointer(q, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(ub('uC'), 0, 0);
    gl.uniform2f(ub('uR'), ...scale);
    gl.uniform3fv(ub('uSun'), light);
    gl.uniform1f(ub('uDark'), dark);
    gl.uniform1f(ub('uPx'), 1 / (R * dpr));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disableVertexAttribArray(q);

    const extra: number[] = [];
    for (const k of sky.quakes ?? []) extra.push(...unit(k.lat, k.lon, 1.004), 2, 9 + (k.m - 4.5) * 5, (k.t / 977) % 1);
    for (let m = -14; m <= 29; m += 0.5) {
      const p = issAt(sky.iss, now / 1000 + m * 60)?.p;
      if (p) extra.push(...(p.map((x) => x * 1.07) as V3), 1, m < 0 ? 2.4 : 2, m < 0 ? 0.35 + (m + 14) / 24 : 0.7 - m / 48);
    }
    const iss = issAt(sky.iss, now / 1000)?.p.map((x) => x * 1.07) as V3 | undefined;
    if (me) extra.push(...me, 4, 15, 0);
    if (iss) extra.push(...iss, 3, 15, 0);
    gl.useProgram(dots);
    const [a, k] = [gl.getAttribLocation(dots, 'a'), gl.getAttribLocation(dots, 'k')];
    gl.uniform2f(ud('uC'), 0, 0);
    gl.uniform2f(ud('uR'), ...scale);
    gl.uniform3fv(ud('uSun'), light);
    gl.uniform3fv(ud('uX'), X);
    gl.uniform3fv(ud('uY'), Y);
    gl.uniform3fv(ud('uZ'), Z);
    gl.uniform1f(ud('uDark'), dark);
    gl.uniform1f(ud('uT'), calm ? 0 : stamp / 1000);
    for (const [buf, n, size] of [[fixed, ground.length / 6, Math.max(0.55, R / 250)], [moving, extra.length / 6, 1]] as const) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      if (buf === moving) gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(extra), gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(a);
      gl.enableVertexAttribArray(k);
      gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 24, 0);
      gl.vertexAttribPointer(k, 3, gl.FLOAT, false, 24, 12);
      gl.uniform1f(ud('uDpr'), dpr * size);
      gl.drawArrays(gl.POINTS, 0, n);
    }

    const pin = (el: HTMLElement, v?: V3) => {
      const p = v && turn(v);
      const on = p && (p[2] > 0.12 || Math.hypot(p[0], p[1]) > 1.02);
      el.style.opacity = on ? '1' : '0';
      if (!p) return;
      const x = cw / 2 + p[0] * R;
      const half = el.offsetWidth / 2 + 4;
      el.style.transform = `translate(${Math.max(half, Math.min(cw - half, x)) - el.offsetWidth / 2}px, ${ch / 2 - p[1] * R + 12}px)`;
    };
    pin(tags.me, me);
    pin(tags.iss, iss);
    pin(tags.quake, chosen && unit(chosen.lat, chosen.lon));
    view = { turn, R, cw, ch };
  };
  let view: { turn: (v: V3) => V3; R: number; cw: number; ch: number } | undefined;
  const sync = () => {
    cancelAnimationFrame(raf);
    if (!seen || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(draw);
  };

  let hold: { x: number; y: number; yaw: number; pitch: number } | undefined;
  canvas.addEventListener('pointerdown', (e) => {
    hold = { x: e.clientX, y: e.clientY, yaw: aimYaw, pitch: aimPitch };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!hold || !view) return;
    aimYaw = hold.yaw - ((e.clientX - hold.x) / view.R) * 57;
    aimPitch = Math.max(-75, Math.min(75, hold.pitch + ((e.clientY - hold.y) / view.R) * 57));
    if (calm) sync();
  });
  const drop = (e: PointerEvent) => {
    if (hold && view && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) < 6 && e.type === 'pointerup') {
      // 点地震圆点，显示震级和时间
      const r = canvas.getBoundingClientRect();
      const [x, y] = [(e.clientX - r.left - view.cw / 2) / view.R, -(e.clientY - r.top - view.ch / 2) / view.R];
      let best = 22 / view.R;
      chosen = undefined;
      for (const q of sky.quakes ?? []) {
        const p = view.turn(unit(q.lat, q.lon));
        const d = Math.hypot(p[0] - x, p[1] - y);
        if (p[2] > 0.1 && d < best) [best, chosen] = [d, q];
      }
      if (chosen) {
        const ago = Math.max(1, Math.round((Date.now() - chosen.t) / 60000));
        tags.quake.textContent = `${chosen.m.toFixed(1)} 级，深 ${Math.max(0, Math.round(chosen.km))} 公里，${ago < 60 ? `${ago} 分钟` : `${Math.round(ago / 60)} 小时`}前`;
      }
      if (calm) sync();
    }
    hold = undefined;
    idle = 0;
  };
  canvas.addEventListener('pointerup', drop);
  canvas.addEventListener('pointercancel', drop);
  canvas.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: [-15, 0], ArrowRight: [15, 0], ArrowUp: [0, 12], ArrowDown: [0, -12] }[e.key];
    if (!step) return;
    e.preventDefault();
    idle = 0;
    aimYaw += step[0];
    aimPitch = Math.max(-75, Math.min(75, aimPitch + step[1]));
    if (calm) sync();
  });
  new IntersectionObserver(([e]) => ((seen = e.isIntersecting), sync())).observe(box);
  new ResizeObserver(sync).observe(box);
  document.addEventListener('visibilitychange', sync);
  addEventListener('stylechange', sync);
  const face = (lat: number, lon: number) => {
    idle = 0;
    aimYaw = yaw + ((((lon - yaw) % 360) + 540) % 360) - 180;
    aimPitch = Math.max(-40, Math.min(40, lat * 0.7));
    sync();
  };
  return {
    sky: (s: Sky) => ((sky = s), sync()),
    here: (lat: number, lon: number) => ((me = unit(lat, lon)), face(lat, lon)),
    face,
  };
}
