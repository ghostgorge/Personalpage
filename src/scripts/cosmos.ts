import { Geometry, Mesh, Plane, Program, Renderer, RenderTarget, Texture, Triangle } from 'ogl';

type Item = { t: string; h: string; s: string; r: number };
type V3 = [number, number, number];

const noise = `
float h1(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
vec3 h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*vn(p); p=p*2.03+vec3(7.1,3.7,5.3); a*=.5; } return s; }`;

const quad = `#version 300 es
in vec2 position; in vec2 uv; out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position,0.,1.); }`;

/** 星云只在开始时画一次，存成全景贴图，之后每帧直接取用。 */
const bakeFrag = `#version 300 es
precision highp float; in vec2 vUv; out vec4 color; ${noise}
void main(){ float a=vUv.x*6.2831853,b=(vUv.y-.5)*3.14159265; vec3 d=vec3(cos(b)*cos(a),sin(b),cos(b)*sin(a));
 vec3 w=vec3(fbm(d*2.1+3.),fbm(d*2.1+11.),fbm(d*2.1+23.))-.5; float n=fbm(d*2.6+w*2.4);
 float m=fbm(d*5.5+w*3.2+40.); float band=exp(-pow(dot(d,normalize(vec3(.32,.9,-.2)))*2.5+(w.x*.9),2.));
 float gas=smoothstep(.42,.86,n+band*.2), dust=smoothstep(.45,.75,m);
 vec3 c=vec3(.0016,.0020,.0034);
 c+=vec3(.006,.026,.052)*gas*(.25+band);
 c+=vec3(.15,.042,.012)*smoothstep(.55,.9,n*.62+m*.5)*band;
 c+=vec3(.022,.020,.022)*band*band; c*=1.-dust*.75*band;
 color=vec4(sqrt(max(c,0.)),1.); }`;

/** 天空和黑洞：靠近黑洞的光线按史瓦西度规逐步弯折，远处的直接看到星空。 */
const holeFrag = `#version 300 es
precision highp float; in vec2 vUv; out vec4 color; ${noise}
uniform sampler2D tSky; uniform vec3 uC,uR,uU,uF; uniform vec2 uShift; uniform float uTan,uAsp,uT,uPx,uFire,uPitch;
const float RS=.62, IN=2.7, OUT=9.4;
float layer(vec3 d,float n,float r,float cut){ vec3 p=d*n,i=floor(p),o=h3(i); if(o.x*o.y<cut) return 0.;
 vec3 q=fract(p)-.5-(h3(i+9.)-.5)*.6; float e=length(q)/(n*r); float tw=.78+.22*sin(uT*(1.+o.z*2.)+o.y*40.); return exp(-e*e)*(.35+o.z*o.z)*tw; }
vec3 sky(vec3 d,float k){ float c=cos(uPitch),s=sin(uPitch); d=vec3(d.x,c*d.y-s*d.z,s*d.y+c*d.z);
 vec3 g=texture(tSky,vec2(atan(d.z,d.x)/6.2831853+.5,asin(clamp(d.y,-1.,1.))/3.14159265+.5)).rgb; g*=g;
 float a=layer(d,150.,uPx*.8,.42)*.4+layer(d,64.,uPx*.95,.45)*.9; float b=layer(d,24.,uPx*1.5,.5)*2.6;
 return g+k*(a*vec3(.86,.92,1.)+b*mix(vec3(1.,.78,.55),vec3(.72,.86,1.),h1(floor(d*26.)))); }
float streak(float ph,float r){ vec3 p=vec3(cos(ph)*1.7,sin(ph)*1.7,r*2.6); return vn(p)*.5+vn(p*2.3+5.)*.3+vn(p*vec3(4.,4.,7.)+9.)*.28; }
vec4 disc(vec3 p,vec3 v){ float r=length(p.xz); if(r<IN||r>OUT) return vec4(0.);
 float ph=atan(p.z,p.x), w=2.1/pow(r,1.5)*3.2, k=uT*.11, f=fract(k), g=fract(k+.5), L=1./.11;
 float n=mix(streak(ph-w*g*L,r+17.),streak(ph-w*f*L,r),1.-abs(2.*f-1.));
 float x=(r-IN)/(OUT-IN), body=smoothstep(0.,.07,x)*pow(1.-x,1.55);
 float dens=body*smoothstep(.22,.85,n+.16*(1.-x)); vec3 dir=normalize(vec3(-p.z,0.,p.x));
 float be=sqrt(.5/r)*.95, dop=1./(1.+be*dot(dir,normalize(v))); float heat=(1.-x)*1.05*dop+n*.18;
 vec3 c=mix(vec3(.85,.07,.008),vec3(1.,.30,.045),smoothstep(.1,.5,heat)); c=mix(c,vec3(1.,.62,.26),smoothstep(.5,.98,heat)); c=mix(c,vec3(.86,.92,1.),smoothstep(1.05,1.5,heat));
 return vec4(c*dens*min(pow(dop,2.6),2.4)*(.62+1.15*pow(1.-x,3.))*uFire, clamp(dens*1.5,0.,.94)); }
void main(){ vec2 q=(vUv*2.-1.-uShift)*vec2(uAsp,1.)*uTan; vec3 v=normalize(uF+uR*q.x+uU*q.y), p=uC/RS;
 float tb=-dot(p,v), b=length(p+v*tb); vec3 col=vec3(0.); float a=0.; const float B=10.2;
 if(b<B){ p+=v*max(0.,tb-sqrt(B*B-b*b)); vec3 h=cross(p,v); float h2=dot(h,h); bool hole=false; float n=0.;
  p+=v*h1(vec3(gl_FragCoord.xy,1.))*.12;
  for(int i=0;i<110;i++){ float r=length(p); if(r<1.02){ hole=true; break; } if(r>B+.4&&dot(p,v)>0.) break;
   float ds=clamp((r-.9)*.16,.035,.75); ds=min(ds,max(.05,abs(p.y)*.9+.06)+step(OUT,r)); vec3 o=p; v+=-1.5*h2*p/pow(r,5.)*ds; p+=v*ds;
   if(o.y*p.y<0.){ vec4 d=disc(mix(o,p,o.y/(o.y-p.y)),v); if(n>1.5) d*=.12; n+=1.; col+=(1.-a)*d.rgb; a+=(1.-a)*d.a; if(a>.97) break; } }
  if(hole) a=1.; else if(a<.97) col+=(1.-a)*sky(normalize(v),1.); 
 } else { vec3 n=normalize(cross(cross(v,p),v)); col=sky(normalize(v-n*(2./b)*smoothstep(40.,B,b)*-1.*sign(dot(n,p))*-1.),0.); }
 col=1.-exp(-col*1.25); col=pow(col,vec3(.4545)); col+=(h1(vec3(gl_FragCoord.xy,fract(uT)))-.5)/170.; color=vec4(col,a); }`;

const blurFrag = `#version 300 es
precision highp float; in vec2 vUv; out vec4 color; uniform sampler2D tMap; uniform vec2 uDir; uniform float uCut;
void main(){ vec3 s=vec3(0.); float t=0.; for(int i=-7;i<=7;i++){ float w=exp(-float(i*i)/22.); vec3 c=texture(tMap,vUv+uDir*float(i)).rgb; s+=max(c*c-uCut,0.)*w; t+=w; } color=vec4(sqrt(s/t),1.); }`;

const showFrag = `#version 300 es
precision highp float; in vec2 vUv; out vec4 color; uniform sampler2D tMap,tGlow; uniform float uMask,uDim;
void main(){ vec4 c=texture(tMap,vUv); vec3 g=texture(tGlow,vUv).rgb; color=vec4((c.rgb+g*g*.55)*uDim, mix(1.,c.a,uMask)); }`;

const project = `uniform vec3 uC,uR,uU,uF; uniform vec2 uShift; uniform float uTan,uAsp;
vec4 proj(vec3 p){ vec3 d=p-uC; float w=dot(d,uF); return vec4(dot(d,uR)/(uTan*uAsp)+uShift.x*w, dot(d,uU)/uTan+uShift.y*w, 0., w); }`;

const cardVert = `#version 300 es
in vec3 position; in vec2 uv; out vec2 vUv; ${project} uniform vec3 uP,uX,uY; uniform vec2 uSize;
void main(){ vUv=uv; gl_Position=proj(uP+uX*position.x*uSize.x+uY*position.y*uSize.y); }`;
const cardFrag = `#version 300 es
precision highp float; in vec2 vUv; out vec4 color; uniform sampler2D tMap; uniform vec2 uSize; uniform float uRatio,uDim,uIn,uShow,uHot,uBack;
void main(){ float a=uSize.x/uSize.y; vec2 s=uRatio>a?vec2(a/uRatio,1.):vec2(1.,uRatio/a); vec2 uv=vec2((vUv.x-.5)*s.x+.5,1.-(1.-vUv.y)*s.y);
 vec2 q=abs((vUv-.5)*uSize)-uSize*.5+.09; float d=length(max(q,0.))-.09, e=max(fwidth(d),.0005);
 vec3 c=texture(tMap,uv).rgb*uDim; float rim=smoothstep(-.035,0.,d); vec3 warm=mix(vec3(1.,.62,.3),vec3(1.,.9,.75),vUv.y);
 c+=warm*rim*(.16+.5*pow(vUv.y,2.)+uHot*.5)*uDim; c=mix(c,c*vec3(1.,.72,.55),uBack*.45); color=vec4(c,(1.-smoothstep(-e,e,d))*uIn*uShow); }`;

const dustVert = `#version 300 es
in vec4 seed; out float vA; out float vW; ${project} uniform float uT,uSide,uDpr,uSpin; 
void main(){ float r=6.4+seed.x*5.6, ph=seed.y*6.2831853-uSpin*(.6+seed.z*.7)-uT*.35/pow(r,.8); vec3 p=vec3(cos(ph)*r,(seed.w-.5)*.55*(.3+seed.x),sin(ph)*r);
 gl_Position=proj(p); float w=gl_Position.w; bool front=dot(p,uF)<0.; vA=(front==(uSide>0.)&&w>.8)?(.25+.75*seed.z)*smoothstep(.8,3.,w):0.; vW=seed.w; gl_PointSize=uDpr*clamp((9.+22.*pow(seed.z,6.))/w,1.,7.); }`;
const dustFrag = `#version 300 es
precision highp float; in float vA; in float vW; out vec4 color; uniform float uIn;
void main(){ float d=length(gl_PointCoord-.5)*2.; color=vec4(mix(vec3(1.,.55,.25),vec3(.95,.93,.9),vW),vA*uIn*.75*pow(max(0.,1.-d),1.6)); }`;

const starVert = `#version 300 es
in vec4 star; out vec3 vC; uniform vec3 uC,uR,uU,uF; uniform vec2 uShift; uniform float uTan,uAsp,uPitch,uDpr,uT,uDim;
void main(){ float c=cos(uPitch),s=sin(uPitch); vec3 d=vec3(star.x,c*star.y+s*star.z,-s*star.y+c*star.z); float w=dot(d,uF);
 gl_Position=vec4(dot(d,uR)/(uTan*uAsp)+uShift.x*w,dot(d,uU)/uTan+uShift.y*w,0.,w); float k=star.w, big=pow(k,18.);
 float tw=.8+.2*sin(uT*(1.+k*3.)+k*90.); vC=mix(vec3(1.,.82,.64),vec3(.80,.90,1.),fract(k*57.))*(.22+.5*k*k+big*1.2)*tw*uDim*smoothstep(6.1,6.7,length(cross(uC,d)));
 gl_PointSize=uDpr*(1.15+.55*k+1.9*big); }`;
const starFrag = `#version 300 es
precision highp float; in vec3 vC; out vec4 color; void main(){ float d=length(gl_PointCoord-.5)*2.; color=vec4(vC,1.-smoothstep(.45,1.,d)); }`;

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mixv = (a: V3, b: V3, k: number): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const ease = (v: number) => 1 - Math.pow(1 - clamp(v, 0, 1), 3);

/** 首页的太空：固定在整页背后的黑洞和星空，首屏有作品封面沿轨道绕行。 */
export async function startCosmos(hero: HTMLElement, canvas: HTMLCanvasElement, items: Item[]) {
  const root = document.documentElement;
  const cap = document.getElementById('cap')!;
  /** 竖屏构图，条件要和首页样式里的一致 */
  const slim = matchMedia('(max-width: 760px) and (orientation: portrait), (max-aspect-ratio: 17/20)');
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const renderer = new Renderer({ canvas, alpha: false, antialias: true, dpr, webgl: 2, powerPreference: 'high-performance' });
  const gl = renderer.gl;
  if (!gl || !renderer.isWebgl2) throw new Error('没有 WebGL 2');
  renderer.autoClear = false;

  const view = {
    uC: { value: [0, 0, 1] as V3 }, uR: { value: [1, 0, 0] as V3 }, uU: { value: [0, 1, 0] as V3 }, uF: { value: [0, 0, -1] as V3 },
    uShift: { value: [0, 0] }, uTan: { value: 0.36 }, uAsp: { value: 1 },
  };
  const time = { value: 0 };
  const tri = new Triangle(gl);
  const off = { depthTest: false, depthWrite: false, cullFace: false as unknown as number };
  const pass = (fragment: string, uniforms: Record<string, unknown>, transparent = false) => {
    const program = new Program(gl, { vertex: quad, fragment, uniforms, transparent, ...off });
    return { program, mesh: new Mesh(gl, { geometry: tri, program, frustumCulled: false }), u: program.uniforms };
  };
  const target = (w: number, h: number, wrap: number = gl.CLAMP_TO_EDGE) => new RenderTarget(gl, { width: w, height: h, depth: false, wrapS: wrap });

  const pano = target(1536, 768, gl.REPEAT);
  renderer.render({ scene: pass(bakeFrag, {}).mesh, target: pano, clear: false });

  let main = target(8, 8);
  let [b1, b2] = [target(8, 8), target(8, 8)];
  const hole = pass(holeFrag, { ...view, tSky: { value: pano.texture }, uT: time, uPx: { value: 0.001 }, uFire: { value: 0 }, uPitch: { value: 0 } });
  const blur = pass(blurFrag, { tMap: { value: main.texture }, uDir: { value: [0, 0] }, uCut: { value: 0 } });
  const show = pass(showFrag, { tMap: { value: main.texture }, tGlow: { value: b2.texture }, uMask: { value: 0 }, uDim: { value: 1 } }, true);

  // 轨道上的封面
  const radius = () => (slim.matches ? 10.4 : 9.2);
  const [CW, CH] = [2.36, 1.475];
  const N = Math.min(items.length, 21);
  const plane = new Plane(gl);
  const cards = items.slice(0, N).map((it, i) => {
    const tex = new Texture(gl, { generateMipmaps: true, minFilter: gl.LINEAR_MIPMAP_LINEAR, flipY: true });
    const program = new Program(gl, {
      vertex: cardVert, fragment: cardFrag, transparent: true, ...off,
      uniforms: {
        ...view, tMap: { value: tex }, uP: { value: [0, 0, 0] as V3 }, uX: { value: [1, 0, 0] as V3 }, uY: { value: [0, 1, 0] as V3 },
        uSize: { value: [CW, CH] }, uRatio: { value: it.r }, uDim: { value: 1 }, uIn: { value: 0 }, uShow: { value: 1 }, uHot: { value: 0 }, uBack: { value: 0 },
      },
    });
    // 精选的前几个从正前方往两边排开
    const slot = i % 2 ? (i + 1) / 2 : -i / 2;
    return { ...it, tex, program, slot, mesh: new Mesh(gl, { geometry: plane, program, frustumCulled: false }), ready: 0, hot: 0, w: 1, front: false };
  });

  const seeds = new Float32Array(900 * 4).map(() => Math.random());
  const dustProgram = new Program(gl, {
    vertex: dustVert, fragment: dustFrag, transparent: true, ...off,
    uniforms: { ...view, uT: time, uSide: { value: 1 }, uDpr: { value: dpr }, uSpin: { value: 0 }, uIn: { value: 0 } },
  });
  dustProgram.setBlendFunc(gl.SRC_ALPHA, gl.ONE);
  const dust = new Mesh(gl, { mode: gl.POINTS, geometry: new Geometry(gl, { seed: { size: 4, data: seeds } }), program: dustProgram, frustumCulled: false });

  // 远处的星星按屏幕的实际分辨率单独画，保持清晰
  const sphere = new Float32Array(11000 * 4);
  for (let i = 0; i < sphere.length; i += 4) {
    const [z, a] = [Math.random() * 2 - 1, Math.random() * Math.PI * 2];
    const r = Math.sqrt(1 - z * z);
    sphere.set([r * Math.cos(a), z, r * Math.sin(a), Math.random()], i);
  }
  const starProgram = new Program(gl, { vertex: starVert, fragment: starFrag, transparent: true, ...off, uniforms: { ...view, uT: time, uPitch: hole.u.uPitch, uDpr: { value: dpr }, uDim: show.u.uDim } });
  starProgram.setBlendFunc(gl.SRC_ALPHA, gl.ONE);
  const stars = new Mesh(gl, { mode: gl.POINTS, geometry: new Geometry(gl, { star: { size: 4, data: sphere } }), program: starProgram, frustumCulled: false });

  // 画质：先按屏幕大小估计，再按实际帧率往下调
  canvas.style.width = canvas.style.height = '';
  let [w, h, q, skip] = [1, 1, 1, 1];
  const build = () => {
    const [mw, mh] = [Math.max(2, Math.round(w * q)), Math.max(2, Math.round(h * q))];
    for (const t of [main, b1, b2]) gl.deleteFramebuffer(t.buffer), gl.deleteTexture(t.texture.texture);
    main = target(mw, mh);
    [b1, b2] = [target(Math.ceil(mw / 5), Math.ceil(mh / 5)), target(Math.ceil(mw / 5), Math.ceil(mh / 5))];
    show.u.tMap.value = main.texture;
    show.u.tGlow.value = b2.texture;
  };
  const size = () => {
    const [nw, nh] = [innerWidth, canvas.clientHeight];
    if (!nh || (nw === w && nh === h)) return;
    [w, h] = [nw, nh];
    renderer.setSize(w, h);
    canvas.style.width = canvas.style.height = '';
    q = Math.min(q === 1 ? dpr : q, Math.sqrt(1.6e6 / (w * h)));
    build();
  };
  size();
  addEventListener('resize', size);

  let [spin, vel, t0, now0, mx, my, px, py] = [0, 0, 0, 0, 0, 0, 0, 0];
  let pointer: [number, number] | undefined;
  let down: { x: number; y: number; moved: number; id: number } | undefined;
  let hot: (typeof cards)[number] | undefined;

  const aim = (s: number) => {
    const narrow = slim.matches;
    const mid = w / h < 1.25;
    const el = ((narrow ? 33 : 15.5) + clamp(s, 0, 1) * 20 + py * 3) * (Math.PI / 180);
    const az = px * 0.14;
    const roll = (narrow ? -0.1 : -0.13) + px * 0.015;
    const D = narrow ? 19 : 16.2;
    const F: V3 = [-Math.sin(az) * Math.cos(el), -Math.sin(el), -Math.cos(az) * Math.cos(el)];
    const X: V3 = [Math.cos(az), 0, -Math.sin(az)];
    const Y: V3 = [X[1] * F[2] - X[2] * F[1], X[2] * F[0] - X[0] * F[2], X[0] * F[1] - X[1] * F[0]];
    const [c, n] = [Math.cos(roll), Math.sin(roll)];
    view.uF.value = F;
    view.uC.value = [-F[0] * D, -F[1] * D, -F[2] * D];
    view.uR.value = [X[0] * c + Y[0] * n, X[1] * c + Y[1] * n, X[2] * c + Y[2] * n];
    view.uU.value = [Y[0] * c - X[0] * n, Y[1] * c - X[1] * n, Y[2] * c - X[2] * n];
    view.uTan.value = Math.tan(((narrow ? 24 : 20.5) * Math.PI) / 180);
    view.uAsp.value = w / h;
    view.uShift.value = [narrow ? 0.12 : mid ? 0.3 : 0.34, (narrow ? 0.56 : 0.26) + clamp(s, 0, 1.2) * 1.7];
    hole.u.uPx.value = (2 * view.uTan.value) / (h * q);
    return { X, F };
  };
  const toScreen = (p: V3): [number, number, number] => {
    const d = mixv(p, view.uC.value, -1);
    const z = dot(d, view.uF.value);
    const nx = dot(d, view.uR.value) / (view.uTan.value * view.uAsp.value * z) + view.uShift.value[0];
    const ny = dot(d, view.uU.value) / (view.uTan.value * z) + view.uShift.value[1];
    return [((nx + 1) / 2) * w, ((1 - ny) / 2) * h, z];
  };
  const corners = (c: (typeof cards)[number]) => {
    const u = c.program.uniforms;
    const [sx, sy] = u.uSize.value as number[];
    return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => toScreen(mixv(mixv(u.uP.value, u.uX.value, (a * sx) / 2), u.uY.value, (b * sy) / 2)));
  };
  const pick = ([x, y]: [number, number]) =>
    [...cards].sort((a, b) => a.w - b.w).find((c) => {
      if (!c.front || !c.ready) return false;
      const k = corners(c);
      return k.every((a, i) => {
        const b = k[(i + 1) % 4];
        return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) >= 0;
      });
    });

  hero.addEventListener('pointerdown', (e) => {
    if (e.button || (e.target as Element).closest('a')) return;
    down = { x: e.clientX, y: e.clientY, moved: 0, id: e.pointerId };
    vel = 0;
  });
  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') {
      pointer = (e.target as Element).closest('a') ? undefined : [e.clientX, e.clientY];
      mx = (e.clientX / w) * 2 - 1;
      my = (e.clientY / h) * 2 - 1;
    }
    if (!down || down.id !== e.pointerId) return;
    const dx = e.clientX - down.x;
    down.moved += Math.hypot(dx, e.clientY - down.y);
    if (down.moved > 6 && !hero.classList.contains('drag')) {
      hero.classList.add('drag');
      hero.setPointerCapture(e.pointerId);
    }
    [down.x, down.y] = [e.clientX, e.clientY];
    vel = (dx * 2 * 7.2 * view.uTan.value) / h / radius();
    spin += vel;
  });
  const up = (e: PointerEvent) => {
    if (!down || down.id !== e.pointerId) return;
    const tap = e.type === 'pointerup' && down.moved <= 6;
    down = undefined;
    hero.classList.remove('drag');
    const c = tap && pick([e.clientX, e.clientY]);
    if (c) location.href = c.h;
  };
  hero.addEventListener('pointerup', up);
  hero.addEventListener('pointercancel', up);
  hero.addEventListener('pointerleave', () => (pointer = undefined));

  let [raf, last, frame, slow, seen, dead] = [0, 0, 0, 0, 0, false];
  let label = '';
  let settled = false;
  let before: { avg: number; q: number } | undefined;
  const stop = () => {
    dead = true;
    cancelAnimationFrame(raf);
    root.classList.remove('space');
    hero.classList.add('still');
  };
  const draw = (now: number) => {
    raf = requestAnimationFrame(draw);
    const s = scrollY / (hero.offsetHeight || 1);
    const past = s > 1.05;
    frame++;
    if (past && frame % 2) return;
    const raw = (now - last) / 1000;
    last = now;
    const dt = clamp(raw || 0.016, 0.001, 0.05);
    now0 += dt;
    time.value = now0;

    // 连续偏慢就降画质，最低画质还很卡就换成静态图
    if (!past && frame > 20 && raw < 1) {
      slow += raw;
      if (++seen === 40) {
        const avg = slow / seen;
        if (!settled && avg > 0.021) {
          // 降了画质也没变快，说明是屏幕或省电模式限制了帧率，恢复原来的画质
          if (before && avg > before.avg * 0.93 && avg < 0.04) (q = before.q), build(), (settled = true);
          else if (q > 0.34) (before = { avg, q }), (q = Math.max(0.33, q * 0.7)), build();
          else if (skip < 3) skip = 3;
          else if (avg > 0.09) return stop();
        }
        slow = seen = 0;
      }
    }

    px += (mx - px) * Math.min(1, dt * 2.5);
    py += (my - py) * Math.min(1, dt * 2.5);
    if (!down) {
      spin += vel + (hot ? 0 : 0.045 * dt);
      vel *= Math.pow(0.05, dt);
    }
    const { X } = aim(s);
    const age = now0 - t0;
    hole.u.uFire.value = ease(age / 1.8) * 1.15;
    hole.u.uPitch.value = scrollY * 0.00022 - now0 * 0.0016;
    show.u.uDim.value = 1 - 0.45 * clamp((s - 0.55) / 0.5, 0, 1);

    const arrive = ease((age - 0.25) / 2);
    const fade = 1 - clamp((s - 0.45) / 0.35, 0, 1);
    const step = (Math.PI * 2) / N;
    let best: (typeof cards)[number] | undefined;
    for (const c of cards) {
      const u = c.program.uniforms;
      const a = c.slot * step + spin - (1 - arrive) * 2.6 + -step * 0.5;
      const r = radius() * (0.18 + 0.82 * arrive);
      const [sa, ca] = [Math.sin(a), Math.cos(a)];
      const p: V3 = [sa * r, 0.12 + c.hot * 0.16, ca * r];
      const yaw = sa * 0.62;
      const size = (slim.matches ? 1.12 : 1) * (0.25 + 0.75 * arrive) * (1 + c.hot * 0.07);
      u.uP.value = p;
      u.uX.value = [X[0] * Math.cos(yaw), 0, X[2] * Math.cos(yaw) - Math.sin(yaw)];
      // 竖屏视角更高，封面往镜头方向仰一些，避免看起来被压扁
      u.uY.value = slim.matches ? mixv([0, 0.25, 0], view.uU.value, 0.78) : [0, 1, 0];
      u.uSize.value = [CW * size, CH * size];
      c.w = dot(mixv(p, view.uC.value, -1), view.uF.value);
      c.front = dot(p, view.uF.value) < 0;
      c.hot += ((c === hot ? 1 : 0) - c.hot) * Math.min(1, dt * 9);
      u.uHot.value = c.hot;
      const near = clamp((ca + 1) / 2, 0, 1);
      u.uBack.value = 1 - near;
      u.uDim.value += ((0.42 + 0.55 * near) * (hot && c !== hot ? 0.62 : 1) - u.uDim.value) * Math.min(1, dt * 7);
      // 经过标题后面的封面淡出，不挡文字
      const [cx, cy] = toScreen(p);
      const clear = slim.matches ? clamp((cy - 90) / 50, 0, 1) : cy > h * 0.64 ? 1 : clamp((cx / w - 0.4) / 0.12, 0, 1);
      u.uIn.value = c.ready ? clamp(u.uIn.value + dt * 1.6, 0, 1) : 0;
      u.uShow.value += (clear * fade - u.uShow.value) * Math.min(1, dt * 6);
      if (c.front && c.ready && (!best || c.w < best.w)) best = c;
    }

    const next = pointer && !hero.classList.contains('drag') && s < 0.6 ? pick(pointer) : undefined;
    if (next !== hot) {
      hot = next;
      hero.classList.toggle('hot', Boolean(hot));
    }
    const named = hot ?? best;
    if (named && arrive > 0.97) {
      if (label !== named.t) cap.textContent = label = named.t;
      const k = corners(named);
      cap.style.transform = `translate(${k[0][0].toFixed(1)}px, ${(k[0][1] + scrollY - hero.offsetTop).toFixed(1)}px) rotate(${Math.atan2(k[1][1] - k[0][1], k[1][0] - k[0][0]).toFixed(4)}rad) translateY(-100%)`;
      cap.style.opacity = String(fade);
    }

    if (frame % skip === 0) {
      renderer.render({ scene: hole.mesh, target: main, clear: false });
      if (!past) {
        blur.u.tMap.value = main.texture;
        blur.u.uDir.value = [2.2 / b1.width, 0];
        blur.u.uCut.value = 0.2;
        renderer.render({ scene: blur.mesh, target: b1, clear: false });
        blur.u.tMap.value = b1.texture;
        blur.u.uDir.value = [0, 2.2 / b1.height];
        blur.u.uCut.value = 0;
        renderer.render({ scene: blur.mesh, target: b2, clear: false });
      }
    }
    show.u.uMask.value = 0;
    renderer.render({ scene: show.mesh, clear: false });
    renderer.render({ scene: stars, clear: false });
    if (past) return;
    const d = dustProgram.uniforms;
    d.uSpin.value = spin;
    d.uIn.value = arrive * fade;
    const order = cards.filter((c) => (c.program.uniforms.uIn.value as number) > 0).sort((a, b) => b.w - a.w);
    d.uSide.value = -1;
    renderer.render({ scene: dust, clear: false });
    for (const c of order) if (!c.front) renderer.render({ scene: c.mesh, clear: false });
    show.u.uMask.value = 1;
    renderer.render({ scene: show.mesh, clear: false });
    for (const c of order) if (c.front) renderer.render({ scene: c.mesh, clear: false });
    d.uSide.value = 1;
    renderer.render({ scene: dust, clear: false });
  };
  const sync = () => {
    cancelAnimationFrame(raf);
    if (document.hidden || dead || root.dataset.style !== 'hole') return;
    size();
    last = performance.now();
    slow = seen = 0;
    raf = requestAnimationFrame(draw);
  };
  document.addEventListener('visibilitychange', sync);
  addEventListener('stylechange', sync);
  canvas.addEventListener('webglcontextlost', stop);

  const load = async (c: (typeof cards)[number]) => {
    const img = new Image();
    img.decoding = 'async';
    img.src = c.s;
    await img.decode();
    c.tex.image = img;
    c.ready = 1;
  };
  const all = cards.map((c) => load(c).catch(() => {}));
  await Promise.race([Promise.all(all.slice(0, 7)), new Promise((r) => setTimeout(r, 2500))]);
  root.classList.add('space');
  sync();
}
