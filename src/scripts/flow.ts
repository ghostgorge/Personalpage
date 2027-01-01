type Card = { el: HTMLElement; link: HTMLAnchorElement; img: HTMLImageElement; d: DOMStringMap };

const frag = `precision highp float; uniform vec2 uRes; uniform sampler2D a,b; uniform float uMix,uT,uDark; uniform vec3 a1,a2,a3,b1,b2,b3;
const vec2 N=vec2(12.,8.);
vec3 soft(sampler2D t,vec2 uv){ vec2 p=clamp(uv,.04,.96)*N-.5,i=floor(p),f=p-i; f=f*f*f*(f*(f*6.-15.)+10.); return texture2D(t,(i+f+.5)/N).rgb; }
vec3 wall(sampler2D t,vec3 c1,vec3 c2,vec3 c3,vec2 u){ vec2 q=u-.5; float r=length(q),g=uT*.05+r*1.9; q=mat2(cos(g),-sin(g),sin(g),cos(g))*q;
 q+=.13*vec2(sin(uT*.17+q.y*5.),cos(uT*.13+q.x*4.)); vec3 c=(soft(t,q*.9+.5)*2.+soft(t,q*.55+vec2(.5+.12*sin(uT*.09),.45))+soft(t,-q.yx*.7+.5))*.25;
 float l=dot(c,vec3(.3,.59,.11)); float s=length(c-l); c=mix(vec3(l),c,2.1); vec3 k=mix(c1,c2,smoothstep(-.3,.38,q.x+.16*sin(uT*.11+q.y*3.))); k=mix(k,c3,.9*smoothstep(-.02,.46,q.y+.16*sin(uT*.07+q.x*4.)));
 return mix(c,k,mix(.94,.78,smoothstep(.02,.18,s))); }
float h(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.23)))*43758.55); }
void main(){ vec2 u=gl_FragCoord.xy/uRes; u.y=1.-u.y; vec3 c=clamp(mix(wall(a,a1,a2,a3,u),wall(b,b1,b2,b3,u),uMix),0.,1.);
 float l=dot(c,vec3(.3,.59,.11)); vec3 w=c+(.74-l)*.8; w=mix(clamp(w,0.,1.),vec3(1.),.52); vec3 d=c*mix(.62,.34,smoothstep(.15,.75,l)); d=mix(d,vec3(.035,.04,.085),.38);
 gl_FragColor=vec4(mix(w,d,uDark)+(h(gl_FragCoord.xy)-.5)/200.,1.); }`;

/** 三种颜色：封面的主色，加上色环上隔开的两种。黄绿色虚化后显脏，往青色方向挪。 */
const clean = (h: number) => (h > 62 && h < 160 ? 200 + (h - 62) * 0.2 : h);
const trio = (h: number) => [clean(h), clean((clean(h) + 95) % 360), clean((clean(h) + 155) % 360)];

/** 背景：把当前作品的封面虚化成流动的颜色。画布只有屏幕的一半大，很省电。 */
function makeWall(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return;
  const shader = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }'));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(prog, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const loc = { res: u('uRes'), mix: u('uMix'), t: u('uT'), dark: u('uDark'), a: u('a'), b: u('b'), a1: u('a1'), a2: u('a2'), a3: u('a3'), b1: u('b1'), b2: u('b2'), b3: u('b3') };
  const pad = document.createElement('canvas');
  [pad.width, pad.height] = [12, 8];
  const ctx = pad.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  const rgb = (h: number, c: number) => {
    ctx.fillStyle = `oklch(0.74 ${Math.min(0.17, 0.09 + c * 1.1)} ${h})`;
    ctx.fillRect(0, 0, 1, 1);
    return [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((v) => v / 255);
  };
  const tex = () => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return { t, k1: [0.5, 0.5, 0.5], k2: [0.5, 0.5, 0.5], k3: [0.5, 0.5, 0.5] };
  };
  let [from, to] = [tex(), tex()];
  let [mix, dark, first] = [1, -1, true];
  return {
    set(img: HTMLImageElement, hue: number, chroma: number) {
      if (!first) [from, to] = [to, from];
      [to.k1, to.k2, to.k3] = trio(hue).map((h) => rgb(h, chroma));
      ctx.drawImage(img, 0, 0, 12, 8);
      for (const x of first ? [from, to] : [to]) {
        gl.bindTexture(gl.TEXTURE_2D, x.t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, pad);
        [x.k1, x.k2, x.k3] = [to.k1, to.k2, to.k3];
      }
      mix = first ? 1 : 0;
      first = false;
    },
    draw(now: number, dt: number, wantDark: boolean) {
      const [w, h] = [Math.ceil(innerWidth / 2), Math.ceil(canvas.clientHeight / 2)];
      if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
      gl.viewport(0, 0, w, h);
      mix = Math.min(1, mix + dt / 1.3);
      dark = dark < 0 ? Number(wantDark) : dark + (Number(wantDark) - dark) * Math.min(1, dt * 6);
      gl.uniform2f(loc.res, w, h);
      gl.uniform1f(loc.mix, mix * mix * (3 - 2 * mix));
      gl.uniform1f(loc.t, now);
      gl.uniform1f(loc.dark, dark);
      [from, to].forEach((x, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, x.t);
        gl.uniform1i(i ? loc.b : loc.a, i);
        gl.uniform3fv(i ? loc.b1 : loc.a1, x.k1);
        gl.uniform3fv(i ? loc.b2 : loc.a2, x.k2);
        gl.uniform3fv(i ? loc.b3 : loc.a3, x.k3);
      });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

/** “流光”主题的首屏：立体翻动的作品封面。 */
export function startFlow(root: HTMLElement, canvas: HTMLCanvasElement) {
  const html = document.documentElement;
  const deck = root.querySelector<HTMLElement>('.deck')!;
  const cards: Card[] = [...deck.children].map((el) => {
    const link = el.querySelector('a')!;
    return { el: el as HTMLElement, link, img: link.querySelector('img')!, d: link.dataset };
  });
  const N = cards.length;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const [name, sub, open, more, play] = [$('.now strong'), $('.now span'), $<HTMLAnchorElement>('.open'), $<HTMLAnchorElement>('.more-info'), $<HTMLButtonElement>('.play')];
  const wall = calm ? undefined : makeWall(canvas);

  let [pos, goal, cur, W] = [0, 0, -1, 1];
  let [auto, hover, visible] = [!calm, false, true];
  const mod = (i: number) => ((i % N) + N) % N;
  const near = (i: number) => ((((i - pos + N / 2) % N) + N) % N) - N / 2;

  const place = () => {
    cards.forEach((c, i) => {
      const d = near(i);
      const a = Math.max(-1, Math.min(1, d));
      const s = c.el.style;
      const far = Math.abs(d);
      s.transform = `translate3d(${(a * 0.66 + (d - a) * 0.25) * W}px, 0, ${-Math.abs(a) * W * 0.34}px) rotateY(${-a * 56}deg)`;
      s.zIndex = String(100 - Math.round(far * 10));
      s.opacity = String(Math.max(0, Math.min(1, 5 - far)));
      s.visibility = far > 5 ? 'hidden' : 'visible';
      s.setProperty('--shade', String(Math.min(0.5, Math.abs(a) * 0.16 + Math.max(0, far - 1) * 0.09)));
    });
  };
  const sharpen = async (c: Card) => {
    if (!c.d.large) return;
    const big = new Image();
    big.src = c.d.large;
    delete c.d.large;
    await big.decode().catch(() => {});
    if (big.naturalWidth) c.img.src = big.src;
  };
  let token = 0;
  const show = async (i: number) => {
    if (i === cur) return;
    cur = i;
    const c = cards[i];
    const mine = ++token;
    name.textContent = c.d.title!;
    sub.textContent = c.d.sub!;
    more.href = c.link.href;
    open.hidden = !c.d.url;
    if (c.d.url) [open.href, open.textContent] = [c.d.url, c.d.label!];
    more.classList.toggle('line', Boolean(c.d.url));
    cards.forEach((x, n) => (n === i ? x.link.setAttribute('aria-current', 'true') : x.link.removeAttribute('aria-current')));
    if (!calm) $('.now').animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.7,.2,1)' });
    c.img.loading = 'eager';
    await c.img.decode().catch(() => {});
    if (mine !== token) return;
    wall?.set(c.img, Number(c.d.h), Number(c.d.c));
    canvas.classList.add('on');
    sharpen(c);
    setTimeout(() => mine === token && [1, -1].forEach((k) => sharpen(cards[mod(i + k)])), 700);
  };

  let [last, raf, frame, wait] = [0, 0, 0, 0];
  let drag: { x: number; from: number; moved: number; id: number; v: number; t: number } | undefined;
  let clock = 20;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const real = Math.max(0.001, (now - last) / 1000);
    const dt = Math.min(0.05, real);
    last = now;
    clock += dt;
    if (!drag && Math.abs(goal - pos) > 0.0004) {
      pos = calm ? goal : pos + (goal - pos) * (1 - Math.exp(-dt * 7.5));
      if (Math.abs(goal - pos) <= 0.0004) pos = goal;
      place();
    }
    if (auto && visible && !hover && !drag && (wait += Math.min(1, real)) > 5) {
      wait = 0;
      go(goal + 1);
    }
    if (wall && ++frame % 2 === 0) wall.draw(clock, dt * 2, html.dataset.theme !== 'light');
  };
  const go = (to: number) => {
    goal = to;
    wait = 0;
    show(mod(Math.round(goal)));
  };
  const setAuto = (v: boolean) => {
    auto = v;
    play.setAttribute('aria-label', v ? '暂停自动播放' : '自动播放');
    play.classList.toggle('off', !v);
  };
  const on = () => html.dataset.style !== 'hole' && !document.hidden;
  const sync = () => {
    cancelAnimationFrame(raf);
    if (!on()) return;
    measure();
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };
  const measure = () => {
    W = cards[0].el.offsetWidth || 1;
    place();
  };

  deck.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    drag = { x: e.clientX, from: pos, moved: 0, id: e.pointerId, v: 0, t: e.timeStamp };
  });
  deck.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 6 && !deck.hasPointerCapture(e.pointerId)) {
      deck.setPointerCapture(e.pointerId);
      setAuto(false);
    }
    const next = drag.from - dx / (W * 0.5);
    drag.v = (next - pos) / Math.max(1, e.timeStamp - drag.t);
    drag.t = e.timeStamp;
    drag.moved = Math.max(drag.moved, Math.abs(dx));
    pos = goal = next;
    place();
    show(mod(Math.round(pos)));
  });
  let moved = 0;
  const drop = (e: PointerEvent) => {
    if (!drag || drag.id !== e.pointerId) return;
    moved = drag.moved;
    const v = e.timeStamp - drag.t < 80 ? drag.v : 0;
    drag = undefined;
    if (moved > 6) go(Math.round(pos + Math.max(-3, Math.min(3, v * 140))));
  };
  deck.addEventListener('pointerup', drop);
  deck.addEventListener('pointercancel', drop);
  deck.addEventListener('dragstart', (e) => e.preventDefault());
  deck.addEventListener('click', (e) => {
    const i = cards.findIndex((c) => c.el.contains(e.target as Node));
    const d = i < 0 ? 0 : Math.round(near(i));
    if (moved > 6 || d) {
      e.preventDefault();
      if (moved <= 6) setAuto(false), go(Math.round(goal) + d);
    }
    moved = 0;
  });
  let gap = 0;
  deck.addEventListener(
    'wheel',
    (e) => {
      if (Math.abs(e.deltaX) < Math.abs(e.deltaY) * 1.2) return;
      e.preventDefault();
      if (Math.abs(e.deltaX) < 12 || e.timeStamp - gap < 260) return;
      gap = e.timeStamp;
      setAuto(false);
      go(Math.round(goal) + Math.sign(e.deltaX));
    },
    { passive: false },
  );
  cards.forEach((c, i) =>
    c.link.addEventListener('focus', () => {
      if (c.link.matches(':focus-visible')) setAuto(false), go(Math.round(goal) + Math.round(near(i)));
    }),
  );
  $('.back').addEventListener('click', () => (setAuto(false), go(Math.round(goal) - 1)));
  $('.fwd').addEventListener('click', () => (setAuto(false), go(Math.round(goal) + 1)));
  play.addEventListener('click', () => setAuto(!auto));
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    setAuto(false);
    go(Math.round(goal) + (e.key === 'ArrowRight' ? 1 : -1));
  });
  root.addEventListener('pointerenter', (e) => (hover = e.pointerType === 'mouse'));
  root.addEventListener('pointerleave', () => (hover = false));
  new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0.3 }).observe(root);
  new ResizeObserver(measure).observe(deck);
  document.addEventListener('visibilitychange', sync);
  addEventListener('stylechange', sync);
  setAuto(auto);
  root.classList.add('ready');
  show(0);
  sync();
}
