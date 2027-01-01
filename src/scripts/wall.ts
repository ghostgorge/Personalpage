import { Mesh, Plane, Program, Renderer, Texture, Transform, Camera } from 'ogl';

type Item = { t: string; h: string; s: string; r: number };

const vertex = `#version 300 es
in vec3 position; in vec2 uv; out vec2 vUv;
uniform mat4 projectionMatrix, viewMatrix; uniform vec2 uPos, uSize; uniform float uK, uPop;
void main(){ vUv=uv; vec2 p=uPos+position.xy*uSize*(1.+uPop*.05);
 gl_Position=projectionMatrix*viewMatrix*vec4(p, uK*(p.x*p.x+p.y*p.y*.6)+uPop*.25, 1.); }`;
const fragment = `#version 300 es
precision highp float; uniform sampler2D tMap; uniform vec2 uSize; uniform float uR,uDim,uIn; in vec2 vUv; out vec4 color;
void main(){ float a=uSize.x/uSize.y; vec2 s=uR>a?vec2(a/uR,1.):vec2(1.,uR/a);
 vec2 uv=vec2((vUv.x-.5)*s.x+.5, 1.-(1.-vUv.y)*s.y);
 vec2 q=abs((vUv-.5)*uSize)-uSize*.5+.1; float d=length(max(q,0.))-.1; float e=max(fwidth(d),.0005);
 color=vec4(texture(tMap,uv).rgb*uDim, (1.-smoothstep(-e,e,d))*uIn); }`;

/** 首屏作品墙：可以拖动的弧形墙面，只在看得见的时候绘制。 */
export async function startWall(hero: HTMLElement, items: Item[]) {
  const canvas = hero.querySelector('canvas')!;
  const cap = document.getElementById('cap')!;
  const hint = cap.textContent!;
  const renderer = new Renderer({ canvas, alpha: true, antialias: true, dpr: Math.min(devicePixelRatio, 1.75), webgl: 2 });
  const gl = renderer.gl;
  if (!gl) return;
  gl.clearColor(0, 0, 0, 0);

  const small = innerWidth < 760;
  const [W, H, GAP] = [3.2, 2, 0.2];
  const [COLS, ROWS] = small ? [6, 6] : [12, 5];
  const [TW, TH] = [COLS * (W + GAP), ROWS * (H + GAP)];
  const K = 0.017;
  const D = small ? 11.5 : 9.6;
  const FOV = 46;
  const f = 1 / Math.tan((FOV * Math.PI) / 360);

  const scene = new Transform();
  const camera = new Camera(gl, { fov: FOV, near: 0.1, far: 60 });
  camera.position.set(0, 0, D);
  const geometry = new Plane(gl, { widthSegments: 14, heightSegments: 8 });
  const count = Math.min(items.length, COLS * ROWS);
  const textures = items.slice(0, count).map(() => new Texture(gl, { generateMipmaps: true, minFilter: gl.LINEAR_MIPMAP_LINEAR, flipY: true }));
  const shown = new Array<number>(count).fill(0);

  const tiles = Array.from({ length: COLS * ROWS }, (_, i) => {
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    // 精选作品排在中间几列，初次打开就能看到。
    const n = (((col + COLS - (small ? 2 : 4)) % COLS) * ROWS + ((row + 1) % ROWS)) % count;
    const program = new Program(gl, {
      vertex, fragment, transparent: true, depthTest: false,
      uniforms: {
        tMap: { value: textures[n] }, uPos: { value: [0, 0] }, uSize: { value: [W, H] }, uR: { value: items[n].r },
        uK: { value: K }, uPop: { value: 0 }, uDim: { value: 0.86 }, uIn: { value: 0 },
      },
    });
    const mesh = new Mesh(gl, { geometry, program, frustumCulled: false });
    mesh.setParent(scene);
    return { col, row, n, program, x: 0, y: 0 };
  });

  let [ox, oy, vx, vy] = [0, 0, 0, 0];
  let hot: (typeof tiles)[number] | undefined;
  let pointer: [number, number] | undefined;
  let down: { x: number; y: number; moved: number; id: number } | undefined;
  let [w, h] = [1, 1];
  const size = () => {
    w = hero.clientWidth;
    h = hero.clientHeight;
    renderer.setSize(w, h);
    camera.perspective({ aspect: w / h });
  };
  const ro = new ResizeObserver(size);
  ro.observe(hero);
  size();

  const mod = (v: number, m: number) => ((((v + m / 2) % m) + m) % m) - m / 2;
  /** 屏幕位置换算成墙面位置：墙是弯的，迭代几次就收敛。 */
  const pick = ([px, py]: [number, number]) => {
    const nx = (px / w) * 2 - 1;
    const ny = 1 - (py / h) * 2;
    let [x, y] = [0, 0];
    for (let i = 0; i < 8; i++) {
      const z = D - K * (x * x + y * y * 0.6);
      x = (nx * (w / h) * z) / f;
      y = (ny * z) / f;
    }
    return tiles.find((t) => Math.abs(x - t.x) < W / 2 && Math.abs(y - t.y) < H / 2);
  };
  const unit = () => (2 * D) / f / h;
  const at = (e: PointerEvent): [number, number] => {
    const b = canvas.getBoundingClientRect();
    return [e.clientX - b.left, e.clientY - b.top];
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    down = { x: e.clientX, y: e.clientY, moved: 0, id: e.pointerId };
    vx = vy = 0;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') pointer = at(e);
    if (!down || down.id !== e.pointerId) return;
    const [dx, dy] = [e.clientX - down.x, e.clientY - down.y];
    down.moved += Math.hypot(dx, dy);
    if (down.moved > 6 && !hero.classList.contains('drag')) {
      hero.classList.add('drag');
      canvas.setPointerCapture(e.pointerId);
    }
    [down.x, down.y] = [e.clientX, e.clientY];
    vx = dx * unit();
    vy = e.pointerType === 'mouse' ? -dy * unit() : 0;
    ox += vx;
    oy += vy;
  });
  const up = (e: PointerEvent) => {
    if (!down || down.id !== e.pointerId) return;
    const tap = e.type === 'pointerup' && down.moved <= 6;
    down = undefined;
    hero.classList.remove('drag');
    if (tap) {
      const t = pick(at(e));
      if (t && shown[t.n]) location.href = items[t.n].h;
    }
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => (pointer = undefined));

  let raf = 0;
  let last = 0;
  let lost = false;
  const draw = (now: number) => {
    raf = requestAnimationFrame(draw);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    if (!down) {
      const drift = hot ? 0 : -0.16 * dt;
      ox += vx + drift;
      oy += vy;
      const k = Math.pow(0.04, dt);
      vx *= k;
      vy *= k;
    }
    for (const t of tiles) {
      t.x = mod((t.col - COLS / 2 + 0.5) * (W + GAP) + ox, TW);
      t.y = mod((t.row - (ROWS - 1) / 2) * (H + GAP) + (t.col % 2 ? H * 0.5 : 0) + oy + 0.5, TH);
    }
    const next = pointer && !hero.classList.contains('drag') ? pick(pointer) : undefined;
    if (next !== hot) {
      hot = next;
      hero.classList.toggle('hot', Boolean(hot));
      cap.textContent = hot ? items[hot.n].t : hint;
    }
    for (const t of tiles) {
      const u = t.program.uniforms;
      u.uPos.value = [t.x, t.y];
      u.uPop.value += ((t === hot ? 1 : 0) - u.uPop.value) * Math.min(1, dt * 9);
      u.uDim.value += ((t === hot ? 1 : hot ? 0.55 : 0.86) - u.uDim.value) * Math.min(1, dt * 7);
      u.uIn.value += (shown[t.n] - u.uIn.value) * Math.min(1, dt * 4);
    }
    renderer.render({ scene, camera });
  };
  let visible = false;
  const sync = () => {
    cancelAnimationFrame(raf);
    if (visible && !document.hidden && !lost) {
      last = performance.now();
      raf = requestAnimationFrame(draw);
    }
  };
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    sync();
  });
  io.observe(hero);
  document.addEventListener('visibilitychange', sync);
  canvas.addEventListener('webglcontextlost', () => {
    lost = true;
    hero.classList.remove('live');
    sync();
  });

  const load = async (i: number) => {
    const img = new Image();
    img.decoding = 'async';
    img.src = items[i].s;
    await img.decode();
    textures[i].image = img;
    shown[i] = 1;
  };
  const queue = Array.from({ length: count }, (_, i) => i);
  let ready = 0;
  const first = Math.min(count, small ? 9 : 20);
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (queue.length) {
        await load(queue.shift()!).catch(() => {});
        if (++ready === first && !lost) hero.classList.add('live');
      }
    }),
  );
}
