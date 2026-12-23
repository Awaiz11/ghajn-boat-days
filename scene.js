/* Għajn: the sea, the boat and the island. three.js r160, no models or image files: everything is built here. */
if (window.THREE) {
const T = THREE, canvas = document.getElementById('sea'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), C = h => new T.Color(h);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, f) => a + (b - a) * f, ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
let gl; try { gl = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch {}
if (gl) {
let W = innerWidth, H = innerHeight, tock = 0; const phone = Math.min(W, H) < 600;
let dpr = Math.min(devicePixelRatio || 1, phone ? 1.6 : 1.75);
gl.setPixelRatio(dpr); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.toneMapping = T.NoToneMapping;
{ const k = 'shadowmap_pars_fragment', c = T.ShaderChunk[k], i = c.indexOf('#if defined( SHADOWMAP_TYPE_PCF )'), j = c.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'); /* smooth edges from 4 reads instead of 17 */
  if (i > 0 && j > i) T.ShaderChunk[k] = c.slice(0, i) + `#if defined( SHADOWMAP_TYPE_PCF )
  vec2 sp=shadowCoord.xy*shadowMapSize-.5,sf=fract(sp),sb=(floor(sp)+.5)/shadowMapSize,sx=1./shadowMapSize;sf=smoothstep(0.,1.,sf);
  shadow=mix(mix(texture2DCompare(shadowMap,sb,shadowCoord.z),texture2DCompare(shadowMap,sb+vec2(sx.x,0.),shadowCoord.z),sf.x),mix(texture2DCompare(shadowMap,sb+vec2(0.,sx.y),shadowCoord.z),texture2DCompare(shadowMap,sb+sx,shadowCoord.z),sf.x),sf.y);
  ` + c.slice(j); }
const scene = new T.Scene(), cam = new T.PerspectiveCamera(35, W / H, .1, 1600);
scene.fog = new T.FogExp2(0xffffff, .003);

/* ---------- noise ---------- */
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)], span = (a, b) => a + rnd() * (b - a);
const hash = (x, y, z) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); };
const noise = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), q = t => t * t * (3 - 2 * t), a = q(x - X), b = q(y - Y), c = q(z - Z);
  const e = (k) => mix(mix(hash(X, Y, k), hash(X + 1, Y, k), a), mix(hash(X, Y + 1, k), hash(X + 1, Y + 1, k), a), b); return mix(e(Z), e(Z + 1), c); };
const fbm = (x, y, z, o = 4) => { let a = .5, s = 0; for (; o--;) { s += a * noise(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= .5; } return s; };
/* tileable normal map, height in alpha: used by water, clouds, caustics and rock */
const nmap = (() => { const N = 256, h = new Float32Array(N * N), per = (x, y, p) => { const X = Math.floor(x), Y = Math.floor(y), q = t => t * t * t * (t * (t * 6 - 15) + 10), a = q(x - X), b = q(y - Y), g = (i, j) => hash((i % p + p) % p + p * 3, (j % p + p) % p, p); return mix(mix(g(X, Y), g(X + 1, Y), a), mix(g(X, Y + 1), g(X + 1, Y + 1), a), b); };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let s = 0, a = .5; for (let p = 6; p < 100; p *= 2) { s += a * per(i / N * p, j / N * p, p); a *= .52; } h[j * N + i] = s; }
  const d = new Uint8Array(N * N * 4), g = (i, j) => h[(j + N) % N * N + (i + N) % N];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const n = V((g(i - 1, j) - g(i + 1, j)) * 9, (g(i, j - 1) - g(i, j + 1)) * 9, 1).normalize(), k = (j * N + i) * 4; d[k] = n.x * 127 + 128; d[k + 1] = n.y * 127 + 128; d[k + 2] = n.z * 127 + 128; d[k + 3] = clamp(g(i, j)) * 255; }
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; })();

const U = { t: { value: 0 }, nm: { value: nmap }, top: { value: C('#fff') }, hor: { value: C('#fff') }, sc: { value: C('#fff') }, sd: { value: V(0, 1, 0) }, star: { value: 0 }, cloud: { value: .5 }, uw: { value: 0 }, uwc: { value: C('#0b6f9e') }, deep: { value: C('#fff') }, shal: { value: C('#fff') }, clear: { value: 0 }, tm: { value: new T.Matrix4() }, rt: { value: null }, bp: { value: V() }, spd: { value: 0 }, amp: { value: .1 }, fogd: { value: .003 }, gain: { value: 1 }, env: { value: 0 }, flood: { value: 0 } };
/* ---------- surfaces: procedural detail added to three's own materials, so light and shadow still work ---------- */
const HEAD = `varying vec3 wpos;varying vec3 lpos;uniform sampler2D nm;uniform float t,uw,flood;uniform vec3 sd;
float h2(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
/* sunlight loses red on its way through water */
vec3 sea(vec3 c,vec3 w){if(w.y>.05)return c;float d=-w.y,p=uw>.5?d*.9:d*1.1+d/max(.35,normalize(cameraPosition-w).y);return c*exp(-p*vec3(.3,.062,.05))+vec3(.0,.17,.3)*(1.-exp(-p*.085))*(1.-uw);}
void lay(inout vec3 n,out float h,vec3 b,float s,float k){vec4 x=texture2D(nm,wpos.zy*s),y=texture2D(nm,wpos.xz*s),z=texture2D(nm,wpos.xy*s);h=b.x*x.a+b.y*y.a+b.z*z.a;n+=k*(b.x*vec3(0.,x.y*2.-1.,x.x*2.-1.)+b.y*vec3(y.x*2.-1.,0.,y.y*2.-1.)+b.z*vec3(z.x*2.-1.,z.y*2.-1.,0.));}`;
const SURF = {
  rock: `float a1,a2,a3;lay(wn,a1,b,.036,.8);lay(wn,a2,b,.14,.55);lay(wn,a3,b,.45,.36);float st=texture2D(nm,vec2((wpos.x+wpos.z)*.009+a1*.05,wpos.y*.085)).a;
    vec3 c=diffuseColor.rgb;c*=.5+a1*.42+a2*.38+a3*.22;c*=.76+.42*smoothstep(.34,.62,st);c=mix(c,c*vec3(1.12,.76,.5),smoothstep(.5,.72,a1*.6+st*.4)*.55);c*=1.-.45*smoothstep(.46,.3,a2)-.2*smoothstep(.44,.3,a3);
    float wet=smoothstep(1.35,.15,wpos.y+(a2-.5)*2.4);c=mix(c,c*vec3(.34,.31,.27),wet*.9);c=mix(c,vec3(.19,.2,.09)*(.5+a3),smoothstep(.55,.05,wpos.y+(a2-.5)*1.6)*.75);
    diffuseColor.rgb=sea(c,wpos)*(uw>.5?.5:1.);`,
  stone: `vec3 c=diffuseColor.rgb;float lime=step(.24,c.g)*step(c.b*1.25,c.r)*step(c.r,c.g*2.1),up=step(.6,abs(wn.y));
    vec2 q=up>.5?wpos.xz:vec2(abs(wn.x)>.5?wpos.z:wpos.x,wpos.y);float row=floor(q.y/BH);vec2 e=vec2(q.x/BW+mod(row,2.)*.5+h2(vec2(row,3.))*.25,q.y/BH);vec2 cell=floor(e),f=fract(e);
    float fw=fwidth(e.y),far=1.-smoothstep(.18,.6,fw);float jx=min(f.x,1.-f.x)*BW,jy=min(f.y,1.-f.y)*BH,joint=1.-smoothstep(.006,.02+fw*BH,min(jx,jy));
    vec4 m4=texture2D(nm,q*.42);vec2 m2=m4.xy*2.-1.;vec3 mb=up>.5?vec3(m2.x,0.,m2.y):abs(wn.x)>.5?vec3(0.,m2.y,m2.x):vec3(m2,0.);float g2=m4.a,g1=texture2D(nm,q*.045).a,run=texture2D(nm,vec2(q.x*.16,q.y*.012)).a;
    if(lime>.5){c*=.84+(h2(cell)-.5)*.26*far+g1*.34-.06;c=mix(c,c*vec3(1.04,.86,.66),smoothstep(.52,.7,g1)*.5);c*=1.-.32*smoothstep(.55,.72,run)*(1.-up);c*=1.-joint*far*.42;c*=.9+g2*.22;c*=1.-.36*smoothstep(BASE+1.3,BASE,wpos.y+(g1-.5)*1.2)*(1.-up);wn+=mb*(.42*far+.08);}
    else{c*=.84+g2*.3;wn+=mb*.1;}
    diffuseColor.rgb=c;float pool=exp(-max(wpos.y-1.,0.)*.055)*(.3+.95*pow(.5+.5*sin(wpos.x*.33+sin(wpos.z)*2.),3.));totalEmissiveRadiance+=c*vec3(1.,.5,.17)*flood*pool*(1.-up*.7)*1.15;`,
  sand: `vec3 c=diffuseColor.rgb;float rp=texture2D(nm,wpos.xz*vec2(.045,.3)+wpos.zx*.02).a,g;vec4 s1=texture2D(nm,wpos.xz*.12),s2=texture2D(nm,wpos.xz*.5);g=s2.a;wn+=vec3(s1.x*2.-1.,0.,s1.y*2.-1.)*.35+vec3(s2.x*2.-1.,0.,s2.y*2.-1.)*.3;c*=.72+rp*.38+g*.2;
    float ca=pow(clamp(1.-abs(texture2D(nm,wpos.xz*.083+t*.007+rp*.012).a-texture2D(nm,wpos.xz*.094-t*.008).a)*7.,0.,1.),4.);diffuseColor.rgb=sea(c*(.86+ca*.42),wpos);`,
  deck: `vec3 c=diffuseColor.rgb;float w=.155,k=lpos.z/w,i=floor(k),f=fract(k);float gr=texture2D(nm,vec2(lpos.x*.22+h2(vec2(i,1.)),lpos.z*2.6)).a,gr2=texture2D(nm,vec2(lpos.x*.9,lpos.z*7.)).a;c*=.7+gr*.42+gr2*.18+(h2(vec2(i,7.))-.5)*.2;float s=smoothstep(.0,.035,f)*smoothstep(1.,.965,f);c*=.38+.62*s;diffuseColor.rgb=c;`,
  worn: `vec3 c=diffuseColor.rgb;float gr=texture2D(nm,vec2(lpos.x*.35+lpos.y*.3,lpos.z*3.+lpos.y*2.2)).a,g=texture2D(nm,lpos.xy*1.7+lpos.z).a;c*=.72+gr*.36+g*.2;diffuseColor.rgb=c;`
};
const surface = (m, kind, o = {}) => { const body = SURF[kind].replace(/BH/g, (o.bh || .42).toFixed(2)).replace(/BW/g, (o.bw || .95).toFixed(2)).replace(/BASE/g, (o.base || .6).toFixed(2));
  m.onBeforeCompile = s => { for (const k of ['nm', 't', 'uw', 'flood', 'sd']) s.uniforms[k] = U[k];
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wpos;varying vec3 lpos;').replace('#include <begin_vertex>', '#include <begin_vertex>\nlpos=position;wpos=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz);vec3 b=pow(abs(wn),vec3(4.));b/=b.x+b.y+b.z;${body}
      normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}`); };
  m.customProgramCacheKey = () => kind + JSON.stringify(o); return m; };

/* ---------- building helpers: many shapes, one draw call ---------- */
const flat = new Map(), nonIndexed = g => { if (!flat.has(g)) flat.set(g, g.index ? g.toNonIndexed() : g); return flat.get(g); };
const BOX = new T.BoxGeometry(1, 1, 1);
const bag = () => { const p = [], n = [], c = [], col = C(0), m = new T.Matrix4(), q = new T.Quaternion(), v = V(), nm = new T.Matrix3();
  const put = (g, color, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => { g = nonIndexed(g); if (color !== null) col.set(color); m.compose(V(x, y, z), q.setFromEuler(new T.Euler(rx, ry, rz)), V(sx, sy, sz)); nm.getNormalMatrix(m);
    const P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m); p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); n.push(v.x, v.y, v.z); if (color === null) { const q = g.attributes.color; c.push(q.getX(i), q.getY(i), q.getZ(i)); } else c.push(col.r, col.g, col.b); } };
  return { put, box: (color, x, y, z, w, h, d, ry = 0) => put(BOX, color, x, y + h / 2, z, w, h, d, 0, ry), mesh: mat => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return new T.Mesh(g, mat); } }; };
const grid = (f, nu, nv, flip) => { const p = [], uv = [], ix = [], v = V(); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { f(i / nu, j / nv, v); p.push(v.x, v.y, v.z); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; flip ? ix.push(a, c, b, b, c, d) : ix.push(a, b, c, b, d, c); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; };
const vc = surface(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), 'stone'), vcCity = surface(new T.MeshLambertMaterial({ vertexColors: true }), 'stone', { bh: .9, bw: 2.1, base: -1 });
const paintMat = (color, o) => new T.MeshStandardMaterial({ color, roughness: .45, ...o });

/* ---------- the luzzu ---------- */
const L = 3.4, sheer = u => .74 + .55 * Math.abs(u) ** 2.8 + (u > 0 ? .18 * u ** 3 : 0), keel = u => -.42 + .3 * Math.abs(u) ** 5, beam = u => .045 + 1.14 * Math.max(0, 1 - Math.abs(u) ** 2.5) ** .78;
const hull = (u, v, side, out) => { const a = Math.abs(u), k = a ** 1.6, r = (1 - (1 - v) ** 2.4) ** .62, w = v ** 1.15; return out.set(u * L * (1 - .13 * (1 - v) ** 1.6 * a ** 3), mix(keel(u), sheer(u), v), beam(u) * mix(r, w, k) * side); };
const shade = (hex, f) => '#' + C(hex).multiplyScalar(f).getHexString();
const vLow = u => { const a = Math.abs(u); return mix(.718, .5, ss(.5, 1, a)); };
const drawHull = (x, w, h, p) => { const Y = v => (1 - v) * h, X = u => (u + 1) / 2 * w, band = (a, b, c) => { x.fillStyle = c; x.fillRect(0, Y(b), w, Y(a) - Y(b) + 1); };
  band(0, .47, '#6e2019'); band(.47, .492, '#f3efe4'); band(.492, .72, p.hull); band(.72, .745, '#f4c328'); band(.745, .935, p.hull === '#17804f' ? '#1766bd' : p.band || '#1d8250'); band(.935, 1, '#c5281e');
  const tash = s => { x.beginPath(); x.moveTo(X(s * .24), Y(.85)); x.bezierCurveTo(X(s * .44), Y(.86), X(s * .5), Y(.965), X(s * .64), Y(.965)); x.lineTo(X(s * 1.01), Y(.965)); for (let u = 1.01; u > .56; u -= .02) x.lineTo(X(s * u), Y(vLow(u))); x.bezierCurveTo(X(s * .47), Y(.8), X(s * .38), Y(.825), X(s * .24), Y(.85)); x.closePath(); x.fillStyle = p.port; x.fill(); x.lineWidth = h * .012; x.strokeStyle = '#f8f4ea'; x.stroke(); };
  tash(1); tash(-1);
  const R = (i, k) => hash(i, k, 1);
  /* brush marks, sun fade, salt and rust, scuffs down to the primer */
  for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(${i % 2 ? '255,250,235' : '10,15,25'},${R(i, 3) * .055})`; x.fillRect(R(i, 1) * w, R(i, 2) * h, w * (.02 + R(i, 4) * .1), 1 + R(i, 5) * h * .006); }
  for (let i = 0; i < 90; i++) { const X0 = R(i, 6) * w, y0 = Y(.5 + R(i, 7) * .45), l = h * (.03 + R(i, 8) * .13), g = x.createLinearGradient(0, y0, 0, y0 + l); g.addColorStop(0, `rgba(${i % 3 ? '60,40,25' : '255,255,250'},${.05 + R(i, 9) * .14})`); g.addColorStop(1, 'rgba(60,40,25,0)'); x.fillStyle = g; x.fillRect(X0, y0, w * (.0008 + R(i, 10) * .0022), l); }
  for (let i = 0; i < 170; i++) { const v = i % 3 ? .40 + R(i, 11) * .1 : R(i, 11), a = .25 + R(i, 14) * .4; x.fillStyle = `rgba(${i % 4 ? '196,178,150' : '70,50,40'},${a})`; x.beginPath(); x.ellipse(R(i, 12) * w, Y(v), w * .0006 + R(i, 13) * w * .0024, h * .0012 + R(i, 15) * h * .003, R(i, 16) * .5, 0, 7); x.fill(); }
  const g = x.createLinearGradient(0, Y(.5), 0, Y(.33)); g.addColorStop(0, 'rgba(214,214,190,.0)'); g.addColorStop(.35, 'rgba(190,198,170,.38)'); g.addColorStop(1, 'rgba(60,72,40,.5)'); x.fillStyle = g; x.fillRect(0, Y(.5), w, Y(.0) - Y(.5));
  for (let v = .083; v < .96; v += .083) { x.fillStyle = 'rgba(8,10,16,.34)'; x.fillRect(0, Y(v), w, Math.max(1, h / 500)); x.fillStyle = 'rgba(255,255,255,.13)'; x.fillRect(0, Y(v) + h / 340, w, Math.max(1, h / 600)); } };
const hullBump = (w, h) => { const b = tex(w, h), x = b.x; x.fillStyle = '#909090'; x.fillRect(0, 0, w, h); const R = (i, k) => hash(i, k, 5); for (let i = 0; i < 2600; i++) { const c = R(i, 3) > .5 ? 255 : 0; x.fillStyle = `rgba(${c},${c},${c},${.03 + R(i, 4) * .06})`; x.fillRect(R(i, 1) * w, R(i, 2) * h, w * (.01 + R(i, 5) * .07), 1 + R(i, 6) * 2); } for (let v = .083; v < .96; v += .083) { x.fillStyle = 'rgba(0,0,0,.75)'; x.fillRect(0, (1 - v) * h - 1, w, h / 330); } for (let u = 0; u < 60; u++) for (let v = 0; v < 11; v++) { x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.arc(u / 60 * w, h * (1 - v * .083 - .04), 2, 0, 7); x.fill(); } b.t.colorSpace = T.NoColorSpace; return b.t; };
const tex = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return { c, x: c.getContext('2d'), t }; };
const sheerTube = (v, rad, side, a = -1, b = 1) => { const pts = []; for (let i = 0; i <= 40; i++) { const u = mix(a, b, i / 40), p = hull(u, typeof v === 'function' ? v(u) : v, side, V()); p.z += side * rad * .5 * ss(1, .93, Math.abs(u)); pts.push(p); } return new T.TubeGeometry(new T.CatmullRomCurve3(pts), 70, rad, 7); };
const deckGrid = (a, b, y, k, camber = 0) => grid((s, t, o) => { const u = mix(a, b, s), yy = y(u), z = Math.abs(hull(u, clamp((yy - keel(u)) / (sheer(u) - keel(u)), .02, 1), 1, V()).z) * k * (t * 2 - 1); o.set(u * L * .995, yy + camber * (1 - (t * 2 - 1) ** 2), z); }, 40, 8, true);

const makeBoat = (p, full) => {
  const g = new T.Group(), add = (geo, mat, cast = full) => { const m = new T.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = full; g.add(m); return m; };
  const skin = full ? tex(2048, 1024) : tex(512, 256); drawHull(skin.x, skin.c.width, skin.c.height, p);
  const hm = full ? new T.MeshStandardMaterial({ map: skin.t, bumpMap: hullBump(2048, 1024), bumpScale: 1.1, roughness: .36, side: T.DoubleSide }) : paintMat('#fff', { map: skin.t, roughness: .42, side: T.DoubleSide }), nu = full ? 90 : 36, nv = full ? 26 : 10;
  for (const s of [1, -1]) {
    add(grid((a, b, o) => hull(a * 2 - 1, b, s, o), nu, nv, s < 0), hm);
    add(grid((a, b, o) => { hull(mix(-.97, .97, a), mix(.52, 1, b), s, o); o.z *= .93; }, 40, 4, s > 0), surface(paintMat('#8fc7d6', { side: T.DoubleSide, roughness: .7 }), 'worn'), false);
    add(sheerTube(1, .055, s), paintMat('#ffd12e'), false); if (full) add(sheerTube(u => vLow(u) + .012, .032, s), paintMat('#f4c328'), true);
    /* washboards along the middle */
    const wash = (y0, y1, off, c) => add(grid((a, b, o) => { const u = mix(-.56, .5, a), e = ss(0, .1, a) * ss(1, .9, a); hull(u, 1, s, o); o.z += s * off; o.y += mix(y0, y1, b) * e; }, 40, 1, s < 0), paintMat(c, { side: T.DoubleSide }), false);
    wash(0, .25, 0, '#58b7d8'); if (full) { wash(.19, .26, .012, '#d2281e'); wash(.05, .08, .012, '#ffffff'); }
  }
  add(deckGrid(-.72, .74, () => .27, .93), surface(paintMat('#b5875a', { side: T.DoubleSide, roughness: .82 }), 'deck'));
  add(deckGrid(.52, .985, u => sheer(u) - .05, .95, .05), surface(paintMat('#d9cfb6', { side: T.DoubleSide, roughness: .6 }), 'deck')); add(deckGrid(-.985, -.6, u => sheer(u) - .05, .95, .05), surface(paintMat('#d9cfb6', { side: T.DoubleSide, roughness: .6 }), 'deck'));
  /* stem and stern posts */
  const post = (s, top) => { const f = [], b = []; for (let i = 0; i <= 44; i++) { const q = hull(s, i / 44, 1, V()); f.push([q.x + s * .09, q.y]); b.push([q.x - s * .1, q.y]); } const e = f[44]; f.push([e[0] + s * .05, e[1] + top * .6], [e[0] + s * .03, e[1] + top]); b.push([e[0] - s * .13, e[1] + top]);
    const sh = new T.Shape(); [...f, ...b.reverse()].forEach((q, i) => i ? sh.lineTo(...q) : sh.moveTo(...q)); const geo = new T.ExtrudeGeometry(sh, { depth: .17, bevelSize: .014, bevelThickness: .014, bevelSegments: 2 }); geo.translate(0, 0, -.085); add(geo, surface(paintMat('#efe9da', { roughness: .55 }), 'worn')); const cap = new T.Mesh(new T.BoxGeometry(.21, .13, .22), paintMat('#d2281e')); cap.position.set(e[0] - s * .045, e[1] + top + .05, 0); g.add(cap); };
  post(1, .42); post(-1, .3);
  const out = { g };
  if (!full) return out;

  /* fittings */
  const k = bag(), cyl = new T.CylinderGeometry(1, 1, 1, 16), tor = new T.TorusGeometry(1, .2, 10, 36), ball = new T.SphereGeometry(1, 18, 12), wood = '#b98350', dark = '#6a452a';
  const pad = (() => { const r = .16, q = new T.Shape(); q.moveTo(-.5 + r, -.5); q.lineTo(.5 - r, -.5); q.quadraticCurveTo(.5, -.5, .5, -.5 + r); q.lineTo(.5, .5 - r); q.quadraticCurveTo(.5, .5, .5 - r, .5); q.lineTo(-.5 + r, .5); q.quadraticCurveTo(-.5, .5, -.5, .5 - r); q.lineTo(-.5, -.5 + r); q.quadraticCurveTo(-.5, -.5, -.5 + r, -.5); const g = new T.ExtrudeGeometry(q, { depth: .5, bevelSize: .06, bevelThickness: .25, bevelSegments: 4, curveSegments: 5 }); g.translate(0, 0, -.25); g.rotateX(-Math.PI / 2); return g; })();
  const rod = (c, a, b, r, r2 = r) => { const d = b.clone().sub(a), g = new T.CylinderGeometry(r2, r, d.length(), 10); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); const m = a.clone().lerp(b, .5); g.translate(m.x, m.y, m.z); k.put(g, c); };
  /* ribs and inner stringers */
  for (const s of [1, -1]) { for (let i = 0; i < 17; i++) { const u = mix(-.74, .76, i / 16), pts = []; for (let j = 0; j <= 6; j++) { const q = hull(u, mix(.52, .985, j / 6), s, V()); q.z *= .905; pts.push(q); } k.put(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 8, .03, 5), '#dfe9e6'); }
    const st = []; for (let i = 0; i <= 24; i++) { const u = mix(-.78, .8, i / 24), q = hull(u, .86, s, V()); q.z *= .885; st.push(q); } k.put(new T.TubeGeometry(new T.CatmullRomCurve3(st), 40, .028, 6), wood); }
  /* thwarts with cushions */
  for (const [x, c] of [[-1.35, 0], [.02, 1], [1.22, 2]]) { const b = beam(x / L) * .9; k.box(wood, x, .6, 0, .4, .07, b * 2); k.box(dark, x, .53, 0, .06, .07, b * 1.96); for (const s of [1, -1]) { k.box(dark, x, .27, s * b * .62, .07, .33, .07); k.put(pad, '#f2efe6', x, .715, s * b * .47, .36, .1, b * .74); for (const o of [-.3, 0, .3]) k.box(['#1f5fae', '#c5281e', '#1f5fae'][c], x, .762, s * b * (.47 + o * .74), .37, .012, b * .07); } }
  /* engine box, hatch, life ring */
  k.box('#e9e4d6', -.62, .27, 0, .66, .44, .7); k.box('#1f5fae', -.62, .71, 0, .74, .05, .78); k.box('#c9c2b0', -.62, .76, 0, .5, .015, .5); k.put(cyl, '#8d9296', -.62, .785, .2, .02, .03, .1, 0, 0, Math.PI / 2); for (const z of [-.2, 0, .2]) k.box('#54595c', -.285, .42, z, .012, .16, .13);
  for (let i = 0; i < 4; i++) { k.put(new T.TorusGeometry(.2, .052, 10, 14, Math.PI / 3), '#e8622a', -.262, .5, 0, 1, 1, 1, 0, Math.PI / 2, i * Math.PI / 2); k.put(new T.TorusGeometry(.2, .053, 10, 8, Math.PI / 6), '#f5f2ea', -.262, .5, 0, 1, 1, 1, 0, Math.PI / 2, i * Math.PI / 2 + Math.PI / 3); }
  /* coiled line, crate, cleats, anchor, net with cork floats on the foredeck */
  const dk = x => sheer(x / L) + .0; for (let i = 0; i < 5; i++) k.put(tor, ['#d8c596', '#cbb680', '#dccb9f'][i % 3], 2.62, dk(2.62) + .03 + i * .042, .0, .2 - (i % 2) * .02, .2 - (i % 2) * .02, .16, Math.PI / 2, 0, i);
  k.box('#2b6cb5', 2.05, dk(2.05) - .01, -.34, .4, .03, .3); for (const [dx, dz, w, d] of [[-.2, 0, .02, .3], [.2, 0, .02, .3], [0, -.15, .4, .02], [0, .15, .4, .02]]) for (const y of [.03, .1, .17]) k.box('#2b6cb5', 2.05 + dx, dk(2.05) - .01 + y, -.34 + dz, w, .045, d);
  for (let i = 0; i < 9; i++) k.put(ball, i % 3 ? '#d9b24a' : '#b8793b', 2.05 + (hash(i, 1, 2) - .5) * .3, dk(2.05) + .13 + hash(i, 2, 2) * .06, -.34 + (hash(i, 3, 2) - .5) * .2, .085, .05, .075);
  for (const s of [1, -1]) { k.put(cyl, '#9aa0a4', 2.35, dk(2.35) + .05, s * .3, .02, .26, .02, 0, .4 * s, Math.PI / 2); k.put(cyl, '#9aa0a4', 2.35, dk(2.35) + .01, s * .3, .03, .07, .03); k.put(cyl, '#9aa0a4', -2.45, dk(-2.45) + .05, s * .3, .02, .24, .02, 0, -.4 * s, Math.PI / 2); }
  rod('#565b5f', V(2.75, dk(2.75) + .03, .22), V(3.12, dk(3.12) + .02, .05), .016); k.put(new T.TorusGeometry(.13, .017, 8, 18, Math.PI), '#565b5f', 2.78, dk(2.78) + .035, .2, 1, 1, 1, Math.PI / 2, 0, 1.1);
  k.put(new T.IcosahedronGeometry(1, 3), '#2f7d62', -2.2, dk(-2.2) + .04, -.12, .36, .13, .26); for (let i = 0; i < 12; i++) k.put(ball, i % 2 ? '#e98a35' : '#f0e2b0', -2.2 + Math.cos(i * 2.4) * .26, dk(-2.2) + .13 + hash(i, 4, 2) * .03, -.12 + Math.sin(i * 2.4) * .18, .035, .035, .045);
  /* oars, mast, lantern, tiller */
  for (const z of [.62, .7]) { rod('#c99a63', V(-1.9, .86, z * .8), V(1.75, .83, z), .024); k.put(pad, '#f2efe6', -2.12, .87, z * .78, .5, .03, .13); }
  rod(dark, V(.62, .27, 0), V(.62, 3.12, 0), .05, .032); k.put(ball, '#f4c328', .62, 3.15, 0, .05, .05, .05); k.put(cyl, '#4d5154', .62, .8, 0, .062, .05, .062); k.put(cyl, '#4d5154', .62, 2.2, 0, .05, .04, .05);
  k.box('#3a3e40', .74, 2.02, 0, .13, .025, .13); k.box('#3a3e40', .74, 2.24, 0, .15, .03, .15); for (const [x, z] of [[.05, .05], [-.05, .05], [.05, -.05], [-.05, -.05]]) k.box('#3a3e40', .74 + x, 2.03, z, .012, .22, .012);
  rod(dark, V(-3.3, 1.42, 0), V(-2.35, 1.5, 0), .034, .024);
  /* fenders on their lanyards */
  for (const s of [1, -1]) for (const x of [-1.95, 1.42]) { const z = s * (beam(x / L) + .1); k.put(new T.CapsuleGeometry(.1, .24, 6, 14), '#f1eee4', x, .5, z); k.put(cyl, '#1f5fae', x, .69, z, .055, .06, .055); k.put(cyl, '#1f5fae', x, .31, z, .055, .06, .055); rod('#e8dcb8', V(x, .72, z), V(x, sheer(x / L) + .06, z - s * .08), .008); }
  /* festa bunting from post to mast to post */
  const line = (a, b, sag) => new T.QuadraticBezierCurve3(a, a.clone().lerp(b, .5).add(V(0, -sag, 0)), b), l1 = line(V(3.42, 1.98, 0), V(.62, 3.1, 0), .5), l2 = line(V(.62, 3.1, 0), V(-3.4, 1.7, 0), .7);
  const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, 0, 0, -1, 0, .5, 0, 0, .5, 0, 0, 0, -1, 0, -.5, 0, 0], 3)); tri.computeVertexNormals();
  const bulbs = []; [[l1, 11], [l2, 15]].forEach(([l, n]) => { add(new T.TubeGeometry(l, 30, .009, 4), paintMat('#3b2a1c'), false); for (let i = 1; i < n; i++) { const q = l.getPoint(i / n); k.put(tri, ['#d2281e', '#ffffff', '#1268c4', '#ffd12e'][i % 4], q.x, q.y, q.z, .17, .24, 1, span(-.2, .2), span(-.3, .3)); bulbs.push(l.getPoint((i + .5) / n)); } });
  const km = k.mesh(surface(new T.MeshStandardMaterial({ vertexColors: true, roughness: .68, side: T.DoubleSide }), 'worn')); km.castShadow = km.receiveShadow = true; g.add(km);
  const bm = new T.MeshBasicMaterial({ color: '#ffffff' }), bi = new T.InstancedMesh(new T.SphereGeometry(.032, 8, 6), bm, bulbs.length), M = new T.Matrix4(); bulbs.forEach((q, i) => bi.setMatrixAt(i, M.makeTranslation(q.x, q.y - .04, q.z))); g.add(bi);
  const halo = tex(64, 64), hg = halo.x.createRadialGradient(32, 32, 0, 32, 32, 32); hg.addColorStop(0, 'rgba(255,214,140,1)'); hg.addColorStop(.25, 'rgba(255,170,80,.4)'); hg.addColorStop(1, 'rgba(255,140,50,0)'); halo.x.fillStyle = hg; halo.x.fillRect(0, 0, 64, 64);
  const pg = new T.BufferGeometry().setFromPoints(bulbs.map(q => q.clone().add(V(0, -.04, 0)))), hp = new T.Points(pg, new T.PointsMaterial({ map: halo.t, size: .5, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0, fog: false })); g.add(hp);


  /* the carved eyes */
  const eyes = [], sh = (f) => { const s = new T.Shape(); f(s); return s; }, ext = (s, d) => new T.ExtrudeGeometry(s, { depth: d, bevelSize: .006, bevelThickness: .006, bevelSegments: 2, curveSegments: 20 });
  const almond = k => sh(s => { s.moveTo(-.25 * k, -.01); s.bezierCurveTo(-.12 * k, .15 * k, .1 * k, .17 * k, .26 * k, .01); s.bezierCurveTo(.1 * k, -.13 * k, -.12 * k, -.12 * k, -.25 * k, -.01); });
  for (const s of [1, -1]) { const u = .775, v = .8, p0 = hull(u, v, s, V()), du = hull(u + .02, v, s, V()).sub(p0), dv = hull(u, v + .02, s, V()).sub(p0), n = du.cross(dv).normalize().multiplyScalar(s);
    const e = new T.Group(); e.position.copy(p0).addScaledVector(n, .004); e.lookAt(p0.clone().add(n)); e.scale.setScalar(.9); const inner = new T.Group(); inner.scale.x = s; e.add(inner); const lid = new T.Group(); inner.add(lid);
    const put = (geo, c, z, par = lid) => { const m = new T.Mesh(geo, paintMat(c, { roughness: .22 })); m.position.z = z; m.castShadow = true; par.add(m); return m; };
    put(ext(almond(1.24), .035), '#0a1626', -.03); put(ext(almond(1), .03), '#ffffff', -.005);
    const ball = new T.Group(); lid.add(ball); const disc = r => new T.CylinderGeometry(r, r, .02, 32).rotateX(Math.PI / 2);
    put(disc(.088), '#0a1626', .04, ball); put(disc(.074), '#1b7fd6', .048, ball); put(disc(.04), '#0a1626', .056, ball); const hl = put(disc(.016), '#ffffff', .064, ball); hl.position.x = .028; hl.position.y = .032;
    put(ext(sh(q => { q.moveTo(-.4, .02); q.bezierCurveTo(-.22, .28, .16, .32, .38, .1); q.bezierCurveTo(.16, .24, -.18, .2, -.4, .02); }), .03), '#d2281e', -.01, inner);
    put(ext(sh(q => { q.moveTo(-.36, -.1); q.bezierCurveTo(-.2, -.24, .12, -.27, .3, -.15); q.bezierCurveTo(.1, -.21, -.16, -.19, -.36, -.1); }), .02), '#0f5fb8', -.01, inner);
    g.add(e); eyes.push({ e, lid, ball, s }); }

  /* her name, painted on both sides */
  const nm = tex(1024, 160), nmat = paintMat('#fff', { map: nm.t, transparent: true, polygonOffset: true, polygonOffsetFactor: -4 });
  for (const s of [1, -1]) { const geo = grid((a, b, o) => { hull(mix(-.35, .27, a), mix(.745, .932, b), s, o); o.z += s * .008; }, 40, 4, s < 0); if (s < 0) { const q = geo.attributes.uv; for (let i = 0; i < q.count; i++) q.setX(i, 1 - q.getX(i)); } const m = new T.Mesh(geo, nmat); m.receiveShadow = true; g.add(m); }
  const lettering = name => { const x = nm.x; x.clearRect(0, 0, 1024, 160); let f = 150; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; do x.font = `${f}px "Rozha One",Georgia,serif`; while (x.measureText(name).width > 960 && (f -= 6) > 40); const y = 80 + f * .32; x.fillStyle = '#08263f'; x.fillText(name, 519, y + 6); x.fillStyle = '#ffffff'; x.fillText(name, 512, y); nm.t.needsUpdate = true; };
  return Object.assign(out, { eyes, bm, hp, repaint: b => { drawHull(skin.x, 2048, 1024, b); skin.t.needsUpdate = true; lettering(b.name); }, lettering });
};
const hero = makeBoat({ port: '#e39a12', hull: '#1268c4' }, true); scene.add(hero.g);
document.fonts?.load('60px "Rozha One"', 'Għajn').then(() => hero.lettering(boat.name)).catch(() => {});

/* ---------- light and sky ---------- */
const sun = new T.DirectionalLight('#fff', 2); sun.castShadow = true; sun.shadow.mapSize.setScalar(phone ? 2048 : 4096); Object.assign(sun.shadow.camera, { near: 1, far: 190 }); sun.shadow.bias = -.0004; sun.shadow.radius = 2.2;
const hemi = new T.HemisphereLight('#fff', '#888', 1), fill = new T.DirectionalLight('#fff', 0); scene.add(sun, sun.target, hemi, fill, fill.target);
const sky = new T.Mesh(new T.SphereGeometry(1200, 40, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: U, vertexShader: `varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `uniform float t,star,cloud,uw,gain,env;uniform vec3 top,hor,sc,sd,uwc,deep;uniform sampler2D nm;varying vec3 d;
  float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
  void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.5,y),.72));
  float s=max(dot(v,sd),0.);c+=sc*(pow(s,6.)*.16+pow(s,60.)*.35)*gain;c=mix(c,sc*1.25+.12,smoothstep(.99935,.9996,s)*gain);
  vec2 q=v.xz/(y+.13)+vec2(t*.002,0.);float k=texture2D(nm,q*vec2(.028,.05)).a*.5+texture2D(nm,q*vec2(.07,.13)+.3).a*.3+texture2D(nm,q*vec2(.19,.31)+.7).a*.14+texture2D(nm,q*vec2(.5,.7)).a*.06;float kd=smoothstep(.47,.7,k)*smoothstep(.02,.24,y)*cloud;
  vec3 cl=mix(mix(hor,vec3(1.),.45),mix(hor,top,.55),smoothstep(.52,.78,k)*.55)+sc*(.05+pow(s,8.)*.5)*gain;c=mix(c,cl,kd*.85);
  vec3 g=floor(v*190.);float r=h(g);c+=star*step(.9965,r)*smoothstep(.0,.3,y)*(.35+.65*sin(t*1.5+r*900.)*.5+.3)*smoothstep(.55,.1,length(fract(v*190.)-.5));
  c=mix(c,mix(hor*.5,deep,.6),smoothstep(.0,-.12,v.y)*env);vec3 w=uwc*mix(.5,1.,smoothstep(-1.,-.4,v.y))*(1.+smoothstep(.0,.8,v.y)*.7);c=mix(c,w,uw);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  }` })); sky.renderOrder = 10; sky.frustumCulled = false; scene.add(sky);

/* ---------- water ---------- */
const WAVE = `float wave(vec2 p){return sin(p.x*.55+t*1.1)*.5+sin(p.y*.8+p.x*.25-t*1.4)*.3+sin((p.x+p.y)*1.3+t*1.9)*.12;}`;
const waveAt = (x, z, t) => Math.sin(x * .55 + t * 1.1) * .5 + Math.sin(z * .8 + x * .25 - t * 1.4) * .3 + Math.sin((x + z) * 1.3 + t * 1.9) * .12;
const wg = new T.PlaneGeometry(2, 2, 150, 150).rotateX(-Math.PI / 2); { const q = wg.attributes.position; for (let i = 0; i < q.count; i++) for (const a of ['X', 'Z']) { const s = q['get' + a](i); q['set' + a](i, Math.sign(s) * (Math.abs(s) * 22 + Math.abs(s) ** 5 * 900)); } }
const rt = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, samples: phone ? 0 : 2 }); U.rt.value = rt.texture;
const water = new T.Mesh(wg, new T.ShaderMaterial({ transparent: true, side: T.DoubleSide, uniforms: U,
  vertexShader: `uniform float t,amp;uniform mat4 tm;varying vec3 w;varying vec4 q;${WAVE}
  void main(){vec4 p=modelMatrix*vec4(position,1.);float f=1.-smoothstep(24.,90.,distance(p.xz,cameraPosition.xz));q=tm*p;p.y+=wave(p.xz)*amp*f;w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader: `uniform float t,clear,spd,amp,uw,fogd,gain;uniform vec3 deep,shal,hor,sc,sd,bp,uwc;uniform sampler2D nm,rt;varying vec3 w;varying vec4 q;
  void main(){vec2 p=w.xz;float dist=distance(w,cameraPosition);
  vec4 a=texture2D(nm,p*.019+t*vec2(.005,.0035)),b=texture2D(nm,p*.061-t*vec2(.0085,-.011)),c=texture2D(nm,p*.19+t*vec2(-.02,.017)),e=texture2D(nm,p*.57+t*vec2(.031,-.026));
  float near=1./(1.+dist*.03);vec2 g=(a.xy*.7+b.xy*.8+c.xy*.75+e.xy*.6*near)*2.-(1.5+.75+.6*near);g*=(.15+amp*1.15);vec3 n=normalize(vec3(g.x,1.,g.y));vec3 v=normalize(cameraPosition-w);
  if(uw>.5){float r=pow(clamp(-v.y*-1.,0.,1.),1.);float up=clamp(abs(v.y),0.,1.);float win=smoothstep(.52,.8,up+g.x*.9);vec3 k=mix(uwc*(.8+.5*e.a+.6*max(g.y,0.)),vec3(.75,1.25,1.3),win);k+=pow(max(0.,1.-abs(b.a-c.a)*6.),4.)*.3*up;float fg=1.-exp(-dist*dist*.0032);k=mix(k,uwc*(1.+up*.7),fg);gl_FragColor=vec4(k,.93);
  #include <colorspace_fragment>
  return;}
  float f=.025+.975*pow(1.-max(dot(n,v),0.),5.);f=min(f*1.05,.86);
  vec2 off=g*vec2(.13,.2)*(.25+near);vec3 r=vec3(0.);float jt=(e.a-.5)*.9,sm=(.006+.1*amp)*(.35+near*.9);
  for(int i=0;i<4;i++){float s=(float(i)-1.5+jt)*sm*1.1;r+=min(texture2DProj(rt,q+vec4(off.x+s*.06,off.y+s,0.,0.)*q.w).rgb,vec3(2.2));}r*=.25;
  float tone=smoothstep(.34,.68,a.a*.55+b.a*.45);vec3 body=mix(deep,shal,tone*.3+.08+.25*max(0.,g.y));
  body*=.8+.35*max(dot(n,sd),0.);
  float cl=clear*(1.-smoothstep(34.,66.,length((p-vec2(176.,0.))*vec2(1.,1.15))+(a.a-.5)*26.));
  body=mix(body,shal,cl*.6);vec3 k=mix(body,r,f);
  vec3 rf=reflect(-v,n);float gl=pow(max(dot(rf,sd),0.),420.)*5.+pow(max(dot(rf,sd),0.),40.)*.22;gl*=smoothstep(.25,.6,e.a*.6+c.a*.4)*1.3;k+=sc*gl*gain;
  /* foam: a line round the hull and a wake */
  vec2 h=p-bp.xz;float lx=abs(h.x-.05)/3.22,hw=.93*pow(max(0.,1.-pow(lx,2.6)),.8),dd=lx<1.?abs(h.y)-hw:length(vec2((lx-1.)*3.22,h.y));
  float fo=0.;if(dd<.7||h.x<0.&&spd>.02&&h.x>-46.&&abs(h.y)<13.){float brk=texture2D(nm,p*.34+vec2(t*.03,0.)).a;fo=smoothstep(.34+spd*.3,.0,dd)*smoothstep(.36,.62,brk+.12+spd*.2)*(.5+spd*.5);
  float bx=-(h.x+1.6),wd=.55+bx*.24;if(bx>0.){float ew=smoothstep(.55+bx*.05,.0,abs(abs(h.y)-wd))+smoothstep(wd,.0,abs(h.y))*.45;fo+=ew*exp(-bx*.085)*spd*smoothstep(.38,.62,texture2D(nm,vec2(p.x*.11,p.y*.2)).a*.6+brk*.4);}}
  fo=clamp(fo,0.,1.);k=mix(k,mix(vec3(1.),hor,.25)*(.25+.75*gain),fo*.85);
  float al=mix(1.,mix(.1,1.,clamp(max(f*1.25+fo+gl*.4,smoothstep(.5,.2,v.y)),0.,1.)),cl);
  float fg=1.-exp(-dist*dist*fogd*fogd);k=mix(k,hor,fg);
  gl_FragColor=vec4(k,mix(al,1.,fg));
  #include <colorspace_fragment>
  }` })); water.frustumCulled = false; water.renderOrder = 5; scene.add(water);

/* mirror pass */
const mir = new T.PerspectiveCamera(), clipP = new T.Plane(), q4 = new T.Vector4(), bias = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
const mirror = () => { const d = cam.getWorldDirection(V()), up = V(0, 1, 0).applyQuaternion(cam.quaternion), p = cam.position; mir.position.set(p.x, -p.y, p.z); mir.up.set(up.x, -up.y, up.z); mir.lookAt(p.x + d.x, -(p.y + d.y), p.z + d.z); mir.updateMatrixWorld(); mir.projectionMatrix.copy(cam.projectionMatrix); mir.projectionMatrix.elements[8] *= -1; /* the mirror image is flipped, so its lens shift is too */
  U.tm.value.copy(bias).multiply(mir.projectionMatrix).multiply(mir.matrixWorldInverse);
  clipP.setFromNormalAndCoplanarPoint(V(0, 1, 0), V(0, .02, 0)).applyMatrix4(mir.matrixWorldInverse); const c = q4.set(clipP.normal.x, clipP.normal.y, clipP.normal.z, clipP.constant), e = mir.projectionMatrix.elements, qx = (Math.sign(c.x) + e[8]) / e[0], qy = (Math.sign(c.y) + e[9]) / e[5], qw = (1 + e[10]) / e[14];
  c.multiplyScalar(2 / (c.x * qx + c.y * qy - c.z + c.w * qw)); e[2] = c.x; e[6] = c.y; e[10] = c.z + 1; e[14] = c.w;
  water.visible = false; const sa = gl.shadowMap.autoUpdate, sn = gl.shadowMap.needsUpdate; gl.shadowMap.autoUpdate = gl.shadowMap.needsUpdate = false; gl.setRenderTarget(rt); gl.clear(); gl.render(scene, mir); gl.setRenderTarget(null); gl.shadowMap.autoUpdate = sa; gl.shadowMap.needsUpdate = sn; water.visible = true; };

/* ---------- limestone ---------- */
const rock = surface(new T.MeshLambertMaterial({ vertexColors: true }), 'rock'), rockD = surface(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), 'rock');
const rockColour = (geo, f) => { const p = geo.attributes.position, c = [], k = C(0), a = C('#e6d8b8'), b = C('#c2a880'), e = C('#a8a294'), g = C('#77804a'); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = noise(x * .13, y * .6, z * .13); k.copy(a).lerp(b, n).lerp(e, ss(.45, .7, noise(x * .05, y * .09, z * .05 + 4)) * .7); if (f) k.lerp(g, f(x, y, z, n)); c.push(k.r, k.g, k.b); } geo.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return geo; };
/* push a surface in and out along its own normal: big folds, broken ledges, fine chips */
const erode = (g, amp = 1, loop) => { const p = g.attributes.position, n = g.attributes.normal, c = p.count; if (loop) { const w = loop + 1; for (let i = 0; i < w; i++) { const j = c - w + i, x = n.getX(i) + n.getX(j), y = n.getY(i) + n.getY(j), z = n.getZ(i) + n.getZ(j), l = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / l, y / l, z / l); n.setXYZ(j, x / l, y / l, z / l); } }
  for (let i = 0; i < c; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = fbm(x * .055 + 5, y * .07, z * .055, 4) - .47, b = fbm(x * .19 + 9, y * .34, z * .19, 4) - .47, r = 1 - Math.abs(2 * noise(x * .1 + 3, y * .15, z * .1) - 1), L = y * .42 + a * 4, f = L - Math.floor(L), led = ss(0, .2, f) - ss(.7, 1, f), d = (a * 7.5 + b * 3 - r * r * 1.3 + led * .55) * amp; p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d * .45, z + n.getZ(i) * d); } g.computeVertexNormals();
  if (loop) { const w = loop + 1; for (let i = 0; i < w; i++) { const j = c - w + i, x = n.getX(i) + n.getX(j), y = n.getY(i) + n.getY(j), z = n.getZ(i) + n.getZ(j), l = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / l, y / l, z / l); n.setXYZ(j, x / l, y / l, z / l); } } return g; };
const rough = (o, amt, s = .09) => { const n = fbm(o.x * s, o.y * s * 1.7, o.z * s, 5) - .48, led = (Math.abs((o.y * .42 + n * 2.2) % 1 + 1) % 1); return (n * 2.6 + (led < .5 ? .16 : -.16)) * amt; };

/* Marsaxlokk */
const lime = ['#eed6a4', '#e6c78f', '#f3e1b8', '#dfbd83', '#f0d0a0'], doors = ['#1268c4', '#d2281e', '#17804f', '#6f1f1a', '#0e8a9b'];
const village = new T.Group(); scene.add(village); {
  const b = bag(), cone = new T.ConeGeometry(1, 1, 4), dome = new T.SphereGeometry(1, 24, 12, 0, 7, 0, Math.PI / 2), cy = new T.CylinderGeometry(1, 1, 1, 14);
  b.box('#cdb07c', -30, -1, -34, 170, 1.75, 22); b.box('#b8975f', -30, -1, -23, 170, 1.1, .7);
  const pane = (X, Y, z, w, h) => { b.box('#141c24', X, Y, z + .02, w, h, .03); b.box('#e8e2d2', X, Y, z + .05, .05, h, .04); b.box('#e8e2d2', X, Y + h * .62, z + .05, w, .05, .04); };
  const surround = (c, X, Y, z, w, h) => { const d = .15; for (const q of [-1, 1]) b.box(c, X + q * (w / 2 + .07), Y - .02, z + d / 2, .14, h + .04, d); b.box(c, X, Y + h, z + .1, w + .44, .17, .22); b.box(c, X, Y - .13, z + .13, w + .42, .13, .3); };
  const shutters = (D, X, Y, z, w, h) => { for (const q of [-1, 1]) { const x0 = X + q * (w / 2 + .34); b.box(D, x0, Y, z + .19, .38, h, .05); for (let i = 0; i < 8; i++) b.put(BOX, shade(D, i % 2 ? .72 : .9), x0, Y + .1 + i * (h - .2) / 8 + .06, z + .225, .29, .075, .03, .5); } };
  const door = (D, c, X, Y, z) => { surround(c, X, Y, z, 1, 2.15); b.box(D, X, Y, z + .03, 1, 1.72, .07); b.box(shade(D, .6), X, Y, z + .055, .03, 1.72, .05); for (const q of [-1, 1]) for (const [y0, h0] of [[.16, .5], [.82, .74]]) { b.box(shade(D, .78), X + q * .25, Y + y0, z + .06, .34, h0, .04); b.box(D, X + q * .25, Y + y0 + .05, z + .075, .25, h0 - .1, .04); } pane(X, Y + 1.76, z + .02, 1, .38); for (const q of [-1, 1]) b.put(cy, '#d9a93a', X + q * .09, Y + .98, z + .13, .035, .05, .035, Math.PI / 2); b.box(shade(c, .92), X, Y - .16, z + .32, 1.7, .16, .5); };
  const gallarija = (G, c, X, Y, z, w = 1.5) => { const d = .82, h = 2; b.box(shade(c, .97), X, Y - .16, z + d / 2, w + .24, .16, d + .16); for (const q of [-.4, 0, .4]) { b.box(c, X + q * w, Y - .42, z + .24, .15, .26, .48); b.box(c, X + q * w, Y - .62, z + .13, .15, .22, .26); }
    b.box(G, X, Y, z + d / 2, w, .82, d); b.box('#121a22', X, Y + .82, z + d / 2, w - .1, .86, d - .1); b.box(G, X, Y + 1.66, z + d / 2, w, .3, d); b.box(shade(G, .8), X, Y + 1.94, z + d / 2, w + .16, .07, d + .12);
    const n = Math.round(w / .42); for (let i = 0; i <= n; i++) b.box(G, X - w / 2 + .03 + i * (w - .06) / n, Y + .8, z + d - .02, .07, .9, .07); for (const q of [-1, 1]) { for (const e of [.02, d * .5]) b.box(G, X + q * (w / 2 - .02), Y + .8, z + e + .03, .07, .9, .07); b.box(G, X + q * (w / 2 - .02), Y + 1.24, z + d / 2, .06, .05, d); } b.box(G, X, Y + 1.24, z + d - .02, w, .05, .06);
    for (let i = 0; i < n; i++) { const x0 = X - w / 2 + (i + .5) * w / n; b.box(shade(G, .72), x0, Y + .13, z + d + .005, w / n - .1, .56, .03); b.box(G, x0, Y + .19, z + d + .015, w / n - .19, .44, .03); } };
  const rail = (X, Y, z, w) => { b.box('#e9d7ad', X, Y - .15, z + .42, w, .15, .9); for (const q of [-.38, .38]) b.box('#dcc592', X + q * w, Y - .5, z + .2, .16, .36, .4); b.box('#22282c', X, Y + .9, z + .84, w - .06, .045, .045); for (let i = 0; i <= Math.round(w / .16); i++) b.box('#22282c', X - w / 2 + .05 + i * (w - .1) / Math.round(w / .16), Y, z + .84, .022, .9, .022); };
  const house = (x, z, w, h) => { const c = pick(lime), D = pick(doors), up = Math.max(2, Math.floor((h - .5) / 2.75)); h = up * 2.75 + .45; b.box(c, x, .6, z - 3, w - .05, h, 6); b.box(shade(c, .95), x, .6, z + .02, w - .05, .42, .16);
    b.box(c, x, .6 + 2.72, z + .03, w, .13, .16); b.box(c, x, .6 + h - .32, z + .07, w, .14, .24); b.box(c, x, .6 + h - .18, z + .12, w + .06, .16, .36); b.box(c, x, .6 + h, z - .1, w - .04, .62, .26); b.box(c, x, .6 + h + .62, z - .1, w, .09, .34);
    const n = Math.max(2, Math.round(w / 2)), hasB = rnd() < .75, bi = Math.floor(rnd() * n); for (let f = 0; f < up; f++) for (let i = 0; i < n; i++) { const X = x + (i + .5) / n * w - w / 2, Y = .74 + f * 2.75; if (!f) { if ((i + (n > 2 ? 1 : 0)) % 2 === 0) door(D, c, X, Y, z); else { surround(c, X, Y + .7, z, .85, 1.25); pane(X, Y + .7, z, .85, 1.25); for (let q = 0; q < 5; q++) b.box('#22282c', X - .32 + q * .16, Y + .7, z + .1, .025, 1.25, .025); } }
      else if (hasB && i === bi) gallarija(D, c, X, Y + .22, z, Math.min(1.7, w / n - .3)); else if (rnd() < .22 && w / n > 1.8) { rail(X, Y + .12, z, 1.7); surround(c, X, Y + .12, z, .95, 2); b.box(D, X, Y + .12, z + .04, .95, 2, .05); pane(X, Y + .75, z + .04, .75, 1.2); } else { surround(c, X, Y + .55, z, .82, 1.4); pane(X, Y + .55, z, .82, 1.4); if (rnd() < .7) shutters(D, X, Y + .55, z, .82, 1.4); } }
    /* pipes, lamps, roof clutter */
    b.put(cy, '#8f8a7c', x + w / 2 - .12, .6 + h / 2, z + .1, .045, h, .045); if (rnd() < .5) { b.put(cy, pick(['#d8d5cc', '#2f6fb0', '#e6e3da']), x + span(-w / 3, w / 3), .6 + h + .9, z - 2.6, .5, 1.2, .5); } if (rnd() < .6) { const ax = x + span(-w / 3, w / 3); b.put(cy, '#5a5f63', ax, .6 + h + 1.3, z - 1.6, .022, 2.6, .022); for (const y of [2, 2.25, 2.5]) b.box('#5a5f63', ax, .6 + h + y, z - 1.6, .7 - (y - 2) * .5, .02, .02); } if (rnd() < .5) b.box(shade(c, .93), x - w * .2, .6 + h, z - 4.2, 2.2, 2.3, 2.4); };
  let x = -70; while (x < 40) { const w = span(4.2, 6.8); if (x + w > -33.5 && x < -15.5) { x = -15.5; continue; } house(x + w / 2, -28.5 + span(-.5, .3), w, span(5.2, 9.6)); x += w; }
  x = -110; while (x < 44) { const w = span(5, 8), c = shade(pick(lime), .93); const h = span(8, 12.5); b.box(c, x + w / 2, .6, -39, w, h, 6); b.box(shade(c, .95), x + w / 2, .6 + h, -36.1, w, .5, .3); for (let q = 1; q < w - .8; q += 1.7) { b.box(c, x + q, h - 1.3, -35.95, 1, 1.5, .1); b.box('#18212a', x + q, h - 1.2, -35.9, .72, 1.25, .1); b.box(pick(doors), x + q - .2, h - 1.2, -35.86, .3, 1.25, .1); } if (rnd() < .45) b.box(shade(c, .9), x + w * .4, 9, -39, 2, 5, 2); x += w; }
  /* parish church: two bell towers, pediment, dome behind */
  const S = '#f3dcae', cx = -24.5; b.box(S, cx, .6, -32, 9, 9.6, 7); b.box(shade(S, .9), cx, 10.2, -31.8, 9.4, .4, 7.6); b.put(cone, S, cx, 11.6, -28.9, 3.6, 2.2, .9, 0, Math.PI / 4); b.box('#6f1f1a', cx, .6, -28.4, 1.9, 3.6, .2); b.box(shade(S, .8), cx, 4.4, -28.42, 2.4, .3, .4); b.put(cy, '#33475a', cx, 7.4, -28.45, .95, .15, .95, Math.PI / 2);
  for (const s of [-1, 1]) { b.box(S, cx + s * 6, .6, -31, 3.1, 11.4, 3.4); b.box(shade(S, .88), cx + s * 6, 12, -31, 3.5, .35, 3.8); b.box(S, cx + s * 6, 12.3, -31, 2.6, 3, 2.8); b.box('#33475a', cx + s * 6, 12.8, -29.58, 1, 1.9, .08); b.box('#33475a', cx + s * 6 + 1.29, 12.8, -31, .08, 1.9, 1); b.put(dome, '#c0392b', cx + s * 6, 15.3, -31, 1.5, 1.7, 1.5); b.box('#33475a', cx + s * 6, 17, -31, .09, 1, .09); for (const q of [-1, 1]) b.box(shade(S, .84), cx + s * 6 + q * 1.4, .6, -29.28, .3, 11.4, .1); }
  b.put(cy, S, cx, 12, -36, 3.3, 3.4, 3.3); b.put(dome, '#c0392b', cx, 13.7, -36, 3.5, 3.5, 3.5); b.put(cy, S, cx, 17.6, -36, .6, 1.2, .6); b.put(dome, '#c0392b', cx, 18.2, -36, .7, .8, .7);
  for (let i = 0; i < 16; i++) { const X = -100 + i * 9.4; b.put(cy, '#3d2b1f', X, 2.4, -24.4, .06, 3.6, .06); b.put(new T.SphereGeometry(1, 8, 6), '#fff2cf', X, 4.3, -24.4, .2, .24, .2); }
  const cz = -28.5; for (const q of [-4.3, -2.5, 2.5, 4.3]) { b.box(S, cx + q, .6, cz + .16, .55, 8.9, .3); b.box(shade(S, 1.02), cx + q, 9.2, cz + .18, .75, .35, .42); b.box(S, cx + q, .6, cz + .2, .72, .5, .42); } b.box(S, cx, 9.55, cz + .22, 9.7, .3, .6); b.box(S, cx, 9.85, cz + .3, 10, .18, .8); b.box(S, cx, 5.6, cz + .16, 9.2, .22, .34);
  b.put(new T.TorusGeometry(1, .13, 8, 28), S, cx, 7.4, cz + .12, 1.02, 1.02, 1.2); for (let i = 0; i < 4; i++) b.box('#d9cda8', cx, 7.38, cz + .14, .06, 1.86, .05, 0); surround(S, cx, .6, cz, 1.95, 3.7); for (const q of [-1, 1]) { b.box('#5c1c18', cx + q * .48, .7, cz + .12, .9, 3.4, .1); for (const y of [.9, 2, 3.1]) b.box('#7a2a24', cx + q * .48, y, cz + .19, .62, .8, .05); surround(S, cx + q * 3.4, 2.2, cz, .8, 1.7); pane(cx + q * 3.4, 2.2, cz, .8, 1.7);
    for (const y of [4.6, 8.4]) { b.box(S, cx + q * 6, y, -29.2, 3.3, .2, .4); } b.put(cy, '#f3efe2', cx + q * 6, 10.3, -29.24, .72, .12, .72, Math.PI / 2); b.put(new T.TorusGeometry(1, .1, 6, 24), S, cx + q * 6, 10.3, -29.2, .78, .78, .8); b.box('#1a1a1a', cx + q * 6, 10.28, -29.15, .05, .5, .04); b.put(BOX, '#1a1a1a', cx + q * 6 + .16, 10.3, -29.15, .36, .05, .04); surround(S, cx + q * 6, 5.4, -29.3, .8, 1.8); pane(cx + q * 6, 5.4, -29.3, .8, 1.8); for (const e of [-1, 1]) b.box(S, cx + q * 6 + e * .95, 12.4, -29.55, .42, 2.8, .2); }
  for (let i = 0; i < 3; i++) b.box(shade(S, .93), cx, .6 - .001 + i * .0, cz + 1.3 - i * .32, 5 - i * .5, .14 * (i + 1), .5);
  /* the quay: net piles, bollards, tables and chairs, fish crates */
  for (let i = 0; i < 26; i++) { const X = -66 + i * 4 + span(-1.2, 1.2), g = new T.IcosahedronGeometry(1, 3), q = g.attributes.position; if (X > -8 && X < 24) continue; for (let j = 0; j < q.count; j++) { const n = .7 + .6 * noise(q.getX(j) * 2.6 + i, q.getY(j) * 2.6, q.getZ(j) * 2.6); q.setXYZ(j, q.getX(j) * n, Math.max(-.2, q.getY(j) * n), q.getZ(j) * n); } g.computeVertexNormals(); b.put(g, pick(['#3e8f7c', '#c9a03a', '#8a3b2c', '#2f5f8f', '#b56a35']), X, .85, -24 + span(-.5, .3), span(.7, 1.2), span(.4, .7), span(.5, .8)); }
  for (let i = 0; i < 18; i++) { b.put(cy, '#2a2d30', -64 + i * 6, .95, -23.15, .16, .6, .16); b.put(dome, '#2a2d30', -64 + i * 6, 1.24, -23.15, .22, .14, .22); }
  for (let i = 0; i < 10; i++) for (let j = 0; j < 3; j++) b.box(j % 2 ? '#e9e6dd' : '#2b6cb5', -60 + i * 11 + (j % 2) * .1, .78 + j * .26, -25.2, .8, .24, .55);
  const chair = (X, Z, r) => { const q = (dx, dz) => [X + Math.cos(r) * dx + Math.sin(r) * dz, Z - Math.sin(r) * dx + Math.cos(r) * dz]; for (const [dx, dz] of [[-.17, -.17], [.17, -.17], [-.17, .17], [.17, .17]]) { const [a, d] = q(dx, dz); b.box('#e8e4da', a, .76, d, .035, .42, .035); } b.box('#1f5fae', X, 1.17, Z, .42, .05, .42, r); const [a, d] = q(0, -.19); b.box('#1f5fae', a, 1.3, d, .42, .34, .04, r); };
  for (let i = 0; i < 11; i++) { const X = -10.5 + i * 3.4; b.put(cy, '#f4f1e8', X, 1.42, -25.6, .48, .04, .48); b.put(cy, '#8d9296', X, 1.1, -25.6, .035, .68, .035); chair(X - .75, -25.6, Math.PI / 2); chair(X + .75, -25.6, -Math.PI / 2); chair(X, -24.85, Math.PI); }
  /* parasols on the quay */
  for (let i = 0; i < 11; i++) { const X = -10.5 + i * 3.4; b.put(cy, '#c9b48a', X, 1.95, -25.6, .035, 2.6, .035); b.put(new T.ConeGeometry(1, 1, 8, 1, true), '#f3ece0', X, 3.15, -25.6, 1.5, .55, 1.5); b.put(new T.CylinderGeometry(1, 1, 1, 8, 1, true), '#e4dac6', X, 2.8, -25.6, 1.5, .16, 1.5); }
  const vm = b.mesh(vc); vm.castShadow = vm.receiveShadow = true; village.add(vm);
  const hill = grid((s, t, o) => { const X = mix(-260, 220, s); o.set(X, -1 + Math.sin(t * Math.PI * .5) * (9 + 9 * fbm(X * .02, 3, 1)), -58 - t * 90); }, 80, 8, true); village.add(new T.Mesh(rockColour(hill, (x, y, z, n) => .75), rock));
  [[-9.5, -14.5, .25, '#17804f', '#ffe23f'], [8.5, -17, -.2, '#d2281e', '#e39a12'], [-20, -10.5, .12, '#58b7d8', '#d2281e'], [17.5, -11.5, .35, '#1268c4', '#ffe23f'], [-31, -17, -.1, '#1268c4', '#e39a12'], [-15, -19.5, 0, '#f7f4ea', '#d2281e']].forEach(([x, z, r, h, p], i) => { const m = makeBoat({ hull: h, port: p, band: i % 2 ? '#d2281e' : '#1f8a55' }, false).g; m.position.set(x, 0, z); m.rotation.y = r; m.scale.setScalar(span(.82, 1)); m.userData.bob = i; village.add(m); });
}
/* the south cliffs and the Blue Grotto arch */
const cliffs = new T.Group(); cliffs.position.x = 86; scene.add(cliffs); {
  const inner = a => { const s = mix(-.12, Math.PI + .12, a), k = Math.sin(s); return [-Math.cos(s) * (10.5 + 1.3 * Math.sin(s * 3)), k * 12.5 + Math.sin(s * 5) * .7 - 1]; };
  const outer = a => a < .28 ? [mix(-74, -58, a / .28), mix(-3, 25, ss(0, .7, a / .28))] : a < .86 ? [mix(-58, 15, (a - .28) / .58), 25 - 5 * ss(.45, .86, a) + Math.sin(a * 23) * .9] : [mix(15, 23, (a - .86) / .14), mix(20, -3, ((a - .86) / .14) ** .8)];
  const arch = grid((a, b, o) => { const i = inner(a), e = outer(a), f = b * 4, D = 6.5; let r, x; if (f < 1.1) { r = 0; x = mix(D, -D, f / 1.1); } else if (f < 2.4) { r = (f - 1.1) / 1.3; x = -D - 2 * r + Math.sin(r * 3) * 1.4; } else if (f < 2.9) { r = 1; x = mix(-D - 2, D + 2, (f - 2.4) / .5); } else { r = 1 - (f - 2.9) / 1.1; x = D + 2 * r; }
    const R = r ** 1.35; o.set(x, mix(i[1], e[1], R), mix(i[0], e[0], R)); }, 300, 200, false); erode(arch, 1, 300);
  const am = new T.Mesh(rockColour(arch, (x, y, z, n) => ss(18, 23, y + n * 4) * .75), rockD); am.castShadow = am.receiveShadow = true; cliffs.add(am);
  const wall = (x0, x1, z, h, turn) => { const g = grid((s, t, o) => { const X = mix(x0, x1, s), hh = h * (.8 + .4 * fbm(X * .05, 2, z)), k = Math.min(1, t * 1.7), d = Math.max(0, t * 1.7 - 1); o.set(X, k * hh - 2 + d * 4, z - k * 2.5 - d * 60 + Math.sin(X * .13) * 3.5); }, 240, 80, false); erode(g, 1.15); const m = new T.Mesh(rockColour(g, (x, y, z2, n) => ss(h * .8, h * .98, y + n * 3) * .7), rockD); m.receiveShadow = true; m.rotation.y = turn; cliffs.add(m); };
  wall(-70, 60, -52, 26, 0);
  for (const [x, z, s] of [[-17, 14, 2.6], [15, -14, 3.2], [24, 17, 2.2], [-26, -20, 3]]) { const g = grid((u, v, o) => { const a = u * Math.PI * 2, e = (v - .5) * Math.PI; o.set(x + Math.cos(a) * Math.cos(e) * s * 1.25, Math.sin(e) * s * .85, z - Math.sin(a) * Math.cos(e) * s); }, 60, 40, false); erode(g, .45); const m = new T.Mesh(rockColour(g), rockD); m.castShadow = m.receiveShadow = true; cliffs.add(m); }
}
/* the lagoon: islets, watchtower, sand, seagrass */
const under = new T.Group(); under.position.x = 176; scene.add(under); const lagoon = new T.Group(); lagoon.position.x = 176; scene.add(lagoon); const FLOOR = -5.6, floorY = (x, z) => FLOOR - 11 * ss(20, 62, Math.hypot(x, z * 1.1)) + (fbm(x * .06, 1, z * .06, 3) - .45) * 1.5; {
  const islet = (x, z, rx, rz, h, sd) => { const g = grid((s, t, o) => { const a = s * Math.PI * 2, e = 1 + .5 * (fbm(Math.cos(a) * 1.7 + sd, Math.sin(a) * 1.7, sd, 4) - .45) * 1.8, r = t; const y = r < .72 ? h * (1 + .12 * noise(Math.cos(a) * r * 5, sd, Math.sin(a) * r * 5)) : r < .84 ? mix(h, -.6, ss(.72, .84, r)) : mix(-.6, FLOOR - .5, (r - .84) / .16); o.set(x + Math.cos(a) * rx * e * r, y, z + Math.sin(a) * rz * e * r); }, 170, 70, false); erode(g, .55); const m = new T.Mesh(rockColour(g, (X, y, Z, n) => ss(h * .85, h * 1.1, y + n) * .6), rockD); m.castShadow = m.receiveShadow = true; lagoon.add(m); };
  islet(-19, -20, 13, 10, 3.2, 2); islet(24, -18, 15, 11, 4.4, 9); islet(15, 31, 10, 7, 2.2, 5); islet(-24, 19, 8, 7, 1.7, 12);
  const b = bag(), S = '#ead09c'; b.box(shade(S, .92), 25, 4, -19, 7, 1.8, 7); b.box(S, 25, 5.4, -19, 5, 7, 5); b.box(shade(S, .88), 25, 9.8, -19, 5.3, .25, 5.3); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { b.box(S, 25 + sx * 2.3, 12.2, -19 + sz * 2.3, 1.3, 1.9, 1.3); } for (const s of [-1, 1]) b.box('#33475a', 25 + s, 8.6, -16.48, .5, .9, .06); const tm = b.mesh(vc); tm.castShadow = tm.receiveShadow = true; lagoon.add(tm);
  const sand = surface(new T.MeshLambertMaterial({ vertexColors: true }), 'sand');
  const fg = grid((s, t, o) => { const q = v => Math.sign(v - .5) * (Math.abs(v - .5) * 90 + (Math.abs(v - .5) * 2) ** 4 * 95), x = q(s), z = q(t); o.set(x, floorY(x, z), z); }, 170, 170, true), p = fg.attributes.position, c = [], k = C(0); for (let i = 0; i < p.count; i++) { const n = fbm(p.getX(i) * .075 + 4, 7, p.getZ(i) * .075, 4), far = ss(9, 18, Math.hypot(p.getX(i) - 1, p.getZ(i))); k.set('#fdf0d2').lerp(C('#24443a'), ss(.49, .57, n) * .94 * far); c.push(k.r, k.g, k.b); } fg.setAttribute('color', new T.Float32BufferAttribute(c, 3)); const f = new T.Mesh(fg, sand); f.receiveShadow = true; lagoon.add(f);
  /* seagrass */
  const blade = new T.PlaneGeometry(.05, 1, 1, 5).translate(0, .5, 0), N = phone ? 5000 : 14000, gm = new T.MeshLambertMaterial({ color: '#5c8f45', side: T.DoubleSide }); { const q = blade.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i); q.setX(i, q.getX(i) * (1 - y * y * .8)); } } gm.onBeforeCompile = s => { s.uniforms.t = U.t; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float t;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph=instanceMatrix[3].x*.6+instanceMatrix[3].z*.4;transformed.x+=(sin(t*1.1+ph+position.y*1.4)*.22+.12)*position.y*position.y;transformed.z+=cos(t*.8+ph)*.12*position.y;'); };
  const im = new T.InstancedMesh(blade, gm, N), M = new T.Matrix4(), Q = new T.Quaternion(); let i = 0, guard = 0; while (i < N && guard++ < 60000) { const x = span(-26, 24), z = span(-26, 18), n = fbm(x * .075 + 4, 7, z * .075, 4); if (n < .5 || Math.hypot(x - 1, z) < 8 + rnd() * 2) continue; M.compose(V(x, floorY(x, z) - .05, z), Q.setFromAxisAngle(V(0, 1, 0), rnd() * 6), V(1, span(.45, 1.15), 1)); im.setMatrixAt(i++, M); } im.count = i; im.frustumCulled = false; under.add(im);
  /* anchor line */
  const a = V(3.4, .9, 0), z = V(8, floorY(8, -8), -8), ln = new T.QuadraticBezierCurve3(a, V(5, -4.2, -3), z); lagoon.add(new T.Mesh(new T.TubeGeometry(ln, 30, .018, 6), paintMat('#e8d9b0')));
}
/* fish, light shafts, drifting specks */
const NF = phone ? 90 : 190, fish = []; let fm; {
  const hgt = q => .165 * Math.max(0, Math.sin(Math.PI * clamp(q) ** .62)) ** .8 + .024 * q + .001, wid = q => .062 * Math.max(0, Math.sin(Math.PI * clamp(q) ** .55)) ** .8 + .006;
  const body = grid((a, c, o) => { const q = a, th = c * Math.PI * 2; o.set(.5 - q, Math.cos(th) * hgt(q), Math.sin(th) * wid(q)); }, 30, 28, true), P = body.attributes.position, col = [], k = C(0); for (let i = 0; i < P.count; i++) { const q = .5 - P.getX(i), e = P.getY(i) / hgt(q); k.set('#b9c7cc').lerp(C('#4b6874'), ss(.45, .95, e)).lerp(C('#eef3f2'), ss(-.2, -.8, e)); const st = Math.abs(((e * 3.6 + 10) % 1) - .5); if (Math.abs(e) < .75 && q > .2) k.lerp(C('#d8a93c'), ss(.16, .05, st) * .85); if (q < .17) k.lerp(C('#8fa0a4'), .5); if (q > .985 - .02) k.set('#7f9298'); col.push(k.r, k.g, k.b); } body.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  const b = bag(), fin = pts => { const q = new T.Shape(); pts.forEach((e, i) => i ? q.lineTo(...e) : q.moveTo(...e)); return new T.ShapeGeometry(q); }; b.put(body, null); b.put(fin([[-.46, .02], [-.7, .17], [-.62, 0], [-.7, -.17], [-.46, -.02]]), '#8ea0a2'); b.put(fin([[.2, .13], [.12, .2], [-.1, .19], [-.32, .09], [-.3, .05], [0, .14]]), '#8c9c98'); b.put(fin([[-.05, -.13], [-.12, -.19], [-.32, -.08], [-.28, -.05]]), '#a5b2ae'); b.put(fin([[.14, -.13], [.04, -.2], [.04, -.13]]), '#a5b2ae');
  const eb = new T.SphereGeometry(1, 12, 8); for (const z of [1, -1]) { b.put(eb, '#e6c35a', .39, .03, z * .034, .026, .026, .014); b.put(eb, '#0a0f14', .392, .03, z * .043, .015, .015, .009); b.put(fin([[.17, -.02], [.05, .02], [.04, -.05]]), '#c6cfca', .06, -.02, z * .068, 1, 1, 1, 0, z * .35); }
  const fmat = new T.MeshStandardMaterial({ vertexColors: true, metalness: .35, roughness: .34, side: T.DoubleSide }); fmat.onBeforeCompile = q => { q.uniforms.t = U.t; q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nuniform float t;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat e=.5-position.x;transformed.z+=sin(t*9.+instanceMatrix[3].x*2.+instanceMatrix[3].y*5.-e*4.)*.1*e*e;'); };
  fm = new T.InstancedMesh(b.mesh(null).geometry, fmat, NF); fm.frustumCulled = false; under.add(fm);
  for (let i = 0; i < NF; i++) { const g = i % 3; fish.push({ r: [4.2, 6.6, 9.4][g] + span(-1, 1) * (1 + g * .4), y: [-3.3, -4.1, -2.5][g] + span(-.6, .6), a: [0, 2.5, 4.2][g] + (rnd() + rnd() + rnd() - 1.5) * 1.3, s: [.13, .1, -.08][g], k: span(.42, .72), p: rnd() * 6 }); }
}
const specks = new T.Points(new T.BufferGeometry().setFromPoints(Array.from({ length: 260 }, () => V(span(-9, 9), span(-6, -.4), span(-9, 9)))), new T.PointsMaterial({ color: '#dffaff', size: .022, transparent: true, opacity: .6 })); under.add(specks);

/* Valletta */
const city = new T.Group(); city.position.set(300, 0, -62); city.scale.setScalar(.72); scene.add(city); const winMat = new T.MeshBasicMaterial({ vertexColors: true }); {
  const b = bag(), w = bag(), dome = new T.SphereGeometry(1, 40, 20, 0, 7, 0, Math.PI / 2), cy = new T.CylinderGeometry(1, 1, 1, 24), hex = new T.CylinderGeometry(1, 1, 1, 6), S = '#e9cc94';
  const bastion = (x, z, wd, h) => { b.box(S, x, -2, z, wd, h + 2, 14); b.box(shade(S, .84), x, -2, z + 1.1, wd + 1.4, h * .45 + 2, 14); b.box(shade(S, 1.05), x, h - 1, z + .25, wd + .5, .4, 14.2); b.box(S, x, h, z + 6.6, wd, .9, .8); };
  bastion(-70, -66, 70, 8.5); bastion(-14, -61, 44, 10); bastion(42, -65, 66, 8.5); bastion(104, -70, 58, 7); bastion(-128, -72, 60, 6);
    b.box(shade(S, .8), 0, -1.5, -56, 270, 2.1, 6); for (let i = 0; i < 40; i++) { b.put(cy, '#3a3f42', -130 + i * 6.7, 1.9, -53.4, .06, 2.7, .06); w.box('#ffd9a0', -130 + i * 6.7, 3.2, -53.4, .3, .34, .3); }
    /* the arcaded garden on the bastion, cypress and carob behind it */
    for (let i = 0; i < 15; i++) { const X = 14 + i * 2.7, Z = -58.4; b.box(S, X, 9.4, Z, .62, 3.6, .9); b.put(new T.TorusGeometry(1.03, .22, 6, 14, Math.PI), S, X + 1.35, 12.6, Z, 1, 1, 2); b.box('#1c2430', X + 1.35, 9.4, Z - 1.2, 2.1, 3.9, .1); } b.box(S, 33, 13.7, -58.4, 41.5, .9, 1); b.box(shade(S, 1.05), 33, 14.6, -58.4, 42, .22, 1.3);
    for (let i = 0; i < 34; i++) { const X = span(-122, 122), g = i % 3; if (X > 10 && X < 56) continue; if (g) b.put(new T.IcosahedronGeometry(1, 2), pick(['#3f4f2a', '#4d5c33', '#35452a']), X, 10.5, -68 + span(-1, 1), span(1.3, 2.3), span(1.1, 1.9), 1.5); else b.put(new T.SphereGeometry(1, 10, 8), '#2f3f28', X, 12.5, -68, .8, 3.4, .8); }
  for (const [x, z, y] of [[-35.5, -53.6, 9.6], [7.5, -53.6, 9.6], [74, -57.6, 8.2]]) { b.put(hex, S, x, y + 1.5, z, 1.15, 3.4, 1.15); b.put(dome, shade(S, .9), x, y + 3.2, z, 1.4, 1.2, 1.4); b.box('#33475a', x, y + 1.4, z + 1.02, .5, .9, .1); }
  for (let t = 0; t < 6; t++) { let x = -150 + span(0, 4); while (x < 140) { const wd = span(3.6, 7), z = -71 - t * 4.6, y = 8 + t * 2.5 - Math.abs(x) * .035, h = span(5.4, 8.6), c = pick(lime); b.box(shade(c, .96 - t * .015), x + wd / 2, y - 6, z, wd - .05, h + 6, 5); b.box(shade(c, 1.02), x + wd / 2, y + h - .3, z + .1, wd + .06, .2, 5.2); b.box(c, x + wd / 2, y + h, z + 2.3, wd, .55, .3); if (rnd() < .3) b.box(shade(c, .9), x + wd * .3, y + h, z - 1, 1.6, 1.7, 1.8); if (rnd() < .25) b.put(cy, pick(['#cfccc2', '#4a78a8']), x + wd * .7, y + h + .7, z - .5, .5, 1.3, .5); if (rnd() < .35) b.box('#5a5f63', x + wd * .5, y + h, z, .06, 2.6, .06);
      const n = Math.max(2, Math.floor(wd / 1.35)); for (let f = 0; f < 3; f++) for (let i = 0; i < n; i++) { const X = x + (i + .5) / n * wd, Y = y + h - 1.9 - f * 1.95; const bal = rnd() < .24; if (bal) { const D = pick(doors); b.box(D, X, Y - .35, z + 2.85, 1.05, .62, .75); b.box(D, X, Y + .85, z + 2.85, 1.05, .22, .75); b.box(D, X - .48, Y, z + 2.85, .1, 1, .75); b.box(D, X + .48, Y, z + 2.85, .1, 1, .75); b.box(shade(c, .9), X, Y - .48, z + 2.8, 1.2, .14, .8); } else { b.box(shade(c, 1.04), X, Y + .92, z + 2.55, .82, .14, .22); b.box(shade(c, .95), X, Y - .12, z + 2.55, .82, .12, .24); if (rnd() < .4) { const D = pick(doors); b.box(D, X - .4, Y, z + 2.55, .24, .92, .1); b.box(D, X + .4, Y, z + 2.55, .24, .92, .1); } } const on = rnd() < .4; w.box(on ? pick(['#ffcf7d', '#ffb650', '#ffe0a8', '#ff9f3d']) : pick(['#141d28', '#1b2733', '#10161e']), X, Y, z + (bal ? 3.02 : 2.53), bal ? .84 : .5, bal ? .85 : .92, .04); } x += wd; } }
  /* Carmelite dome */
  const dx = 2, dz = -92; b.box(S, dx, 10, dz, 17, 14, 15); b.put(cy, S, dx, 26, dz, 7.6, 6, 7.6); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; b.box(shade(S, .86), dx + Math.sin(a) * 7.7, 23.2, dz + Math.cos(a) * 7.7, .7, 5.8, .6, a); w.box(i % 2 ? '#ffd27a' : '#ffb84f', dx + Math.sin(a + .2) * 7.62, 24.6, dz + Math.cos(a + .2) * 7.62, .95, 2.8, .1, a + .2); } b.put(cy, shade(S, .9), dx, 29.3, dz, 8.3, .6, 8.3); b.put(dome, '#d9b988', dx, 29.5, dz, 7.7, 11, 7.7); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; b.put(new T.TorusGeometry(1, .02, 5, 20, Math.PI / 2), '#c5a26e', dx, 29.5, dz, 7.75, 11.1, 7.75, 0, a, 0); } b.put(cy, S, dx, 41.6, dz, 1.5, 3, 1.5); b.put(dome, '#d9b988', dx, 43, dz, 1.7, 1.9, 1.7); b.box('#33475a', dx, 44.8, dz, .14, 1.8, .14); b.box('#33475a', dx, 45.7, dz, .8, .14, .14);
  /* St Paul's spire */
  const px = 21, pz = -86; b.box(S, px, 8, pz, 5.4, 21, 5.4); b.box(shade(S, .86), px, 29, pz, 6, .5, 6); b.box(S, px, 29.5, pz, 4.5, 5, 4.5); w.box('#ffd27a', px, 30.4, pz + 2.28, 1.3, 2.9, .06); b.box(shade(S, .86), px, 34.5, pz, 5, .4, 5); b.put(new T.CylinderGeometry(1, 1, 1, 8), S, px, 36.4, pz, 1.9, 3.4, 1.9); b.put(new T.ConeGeometry(1, 1, 8), '#d9b988', px, 44.4, pz, 2, 12.8, 2); for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.put(new T.ConeGeometry(1, 1, 6), S, px + sx * 2, 36, pz + sz * 2, .4, 2.4, .4);
  city.add(b.mesh(vcCity)); city.add(w.mesh(winMat));
  for (let i = 0; i < 7; i++) { const m = makeBoat({ hull: pick(['#1766bd', '#17804f', '#58b7d8', '#c5281e']), port: pick(['#e39a12', '#ffe23f', '#d2281e']) }, false).g; m.position.set(-44 + i * 15 + span(-3, 3), 0, -48 + span(-1.5, 1.5)); m.rotation.y = span(-.4, .4); m.scale.setScalar(1.05); city.add(m); }
}
/* gulls */
const gulls = Array.from({ length: 5 }, (_, i) => { const g = new T.Group(), m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: '#5a646c' }), wing = s => { const q = grid((a, c, o) => { const ch = mix(.26, .05, a ** 1.6), le = .1 + .1 * Math.sin(a * Math.PI * .9) - .3 * a * a; o.set(le - ch * c, .1 * Math.sin(a * Math.PI * .75) - .03 * c * c, s * a * 1.05); }, 14, 3, s > 0), p = q.attributes.position, c = [], k = C(0); for (let j = 0; j < p.count; j++) { const a = Math.abs(p.getZ(j)) / 1.05; k.set('#dfe5e8').lerp(C('#aab4ba'), ss(.05, .4, a)); if (a > .84) k.set('#23282c'); c.push(k.r, k.g, k.b); } q.setAttribute('color', new T.Float32BufferAttribute(c, 3)); const h = new T.Mesh(q, m); g.add(h); return h; };
  const a = wing(1), b = wing(-1), bb = bag(), sp = new T.SphereGeometry(1, 14, 10); bb.put(sp, '#ffffff', 0, 0, 0, .27, .075, .075); bb.put(sp, '#ffffff', .24, .03, 0, .085, .06, .055); bb.put(new T.ConeGeometry(1, 1, 8), '#e9a928', .35, .02, 0, .018, .09, .018, 0, 0, -Math.PI / 2); bb.put(new T.ConeGeometry(1, 1, 6), '#ffffff', -.3, 0, 0, .1, .2, .02, 0, 0, -Math.PI / 2); g.add(bb.mesh(m)); g.scale.setScalar(.85); scene.add(g); return { g, a, b, r: 9 + i * 3.2, h: 6.2 + i * 1.1, p: i * 1.3, s: .2 + i * .02 }; });



/* fireworks */
const NB = 12, NP = 150, fw = { pos: Array.from({ length: NB }, () => V(0, -999, 0)), born: new Float32Array(NB).fill(-99), col: Array.from({ length: NB }, () => C('#fff')), i: 0 }; const fwMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: U.t, bp: { value: fw.pos }, bt: { value: fw.born }, bc: { value: fw.col }, px: { value: 1 } }, vertexShader: `attribute vec3 dir;attribute vec2 id;uniform vec3 bp[${NB}];uniform float bt[${NB}];uniform vec3 bc[${NB}];uniform float t,px;varying vec3 c;varying float a;void main(){int i=int(id.x+.5);float g=t-bt[i],e=1.-exp(-g*1.9);vec3 p=bp[i]+dir*15.*e-vec3(0.,1.5*g*g,0.);a=step(0.,g)*pow(clamp(1.-g/2.8,0.,1.),1.3)*(.7+.3*sin(g*40.+id.y*50.)*step(1.2,g));c=mix(vec3(1.),bc[i],smoothstep(.0,.35,g));vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=a>0.?px*(1150.*(.5+id.y*.7))/-m.z:0.;}`, fragmentShader: `varying vec3 c;varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*(1.6*smoothstep(1.,.0,d)+3.*smoothstep(.45,.0,d)),a*smoothstep(1.,.1,d));}` });
{ const d = [], id = []; for (let b = 0; b < NB; b++) for (let i = 0; i < NP; i++) { const y = 1 - 2 * (i + .5) / NP, r = Math.sqrt(1 - y * y), a = i * 2.39996, k = i % 5 ? 1 : .55; d.push(Math.cos(a) * r * k, y * k, Math.sin(a) * r * k); id.push(b, rnd()); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(NB * NP * 3), 3)); g.setAttribute('dir', new T.Float32BufferAttribute(d, 3)); g.setAttribute('id', new T.Float32BufferAttribute(id, 2)); const m = new T.Points(g, fwMat); m.frustumCulled = false; scene.add(m); fw.m = m; }
const burst = (x, y, z, t, c) => { const i = fw.i++ % NB; fw.pos[i].set(x, y, z); fw.born[i] = t; fw.col[i].set(c || pick(['#ff4d3a', '#ffc83a', '#58b7ff', '#6dff9e', '#ffffff', '#ff7ad1'])); };

/* ---------- the day: one key per story stop ---------- */
/* az: camera angle round the boat (0 = looking back from the bow, 90 = from starboard), el: height angle, sx/sy: where the boat sits on a wide screen, mx/my/md on a phone */
const K = [
  { bx: 0, az: 40, el: 7.5, d: 10.6, tx: .7, ty: 1.45, sx: .19, sy: -.01, my: .17, md: 1.12, top: '#2c69b8', hor: '#ffd8c0', sc: '#ffc283', si: 3.3, sd: [.55, .46, .7], sky: '#b9d2ea', gr: '#7d6a55', hi: 1.15, deep: '#0f3f4c', shal: '#2f8288', cl: .9, amp: .05, fog: .0042, gain: .7, star: 0, clear: 0, fi: .0, night: 0, sh: 44, ox: -14, oz: -12, scr: .42, ex: 1.06, ev: .75, flood: 0 },
  { bx: 0, az: 76, el: 6.5, d: 13, tx: 0, ty: 1.3, sx: .2, sy: .03, my: .31, md: 1.12, top: '#2f74bb', hor: '#f8e6cc', sc: '#ffe0b4', si: 3.5, sd: [.5, .6, .65], sky: '#c3daee', gr: '#7d6a55', hi: 1.15, deep: '#0f4658', shal: '#318d96', cl: .7, amp: .05, fog: .0036, gain: .6, star: 0, clear: 0, fi: 0, night: 0, sh: 44, ox: -4, oz: -12, scr: 0, ex: 1.04, ev: .75, flood: 0 },
  { bx: 57, az: 192, el: 6.5, d: 18.5, tx: 5, ty: 2.9, sx: .06, sy: .05, my: .12, md: 1.05, top: '#1f6dbd', hor: '#bcdcec', sc: '#fff0d6', si: 3.9, sd: [-.62, .62, .48], sky: '#b4d4f0', gr: '#3f6f86', hi: 1.1, deep: '#032c5e', shal: '#0d6fae', cl: .7, amp: .12, fog: .0034, gain: .8, star: 0, clear: 0, fi: 0, night: 0, sh: 46, ox: 22, oz: -12, scr: .62, ex: 1, ev: .7, flood: 0 },
  { bx: 176, az: 118, el: 68, d: 29, tx: 0, ty: -.6, sx: -.17, sy: 0, my: .16, md: 1, top: '#1b72c8', hor: '#c4ecf6', sc: '#fff6e6', si: 4.2, sd: [-.62, 1, .5], sky: '#d6ecfb', gr: '#6ab0b4', hi: 1.25, deep: '#04506f', shal: '#18a9b4', cl: .5, amp: .05, fog: .003, gain: .5, star: 0, clear: 1, fi: 0, night: 0, sh: 30, ox: 0, oz: 0, scr: -.5, ex: 1.02, ev: .7, flood: 0 },
  { bx: 176, az: 50, el: -11, d: 11.5, tx: .4, ty: -1.55, sx: .13, sy: .05, my: .14, md: .8, top: '#1b72c8', hor: '#c4ecf6', sc: '#fff6e6', si: 3.4, sd: [-.62, 1, .5], sky: '#bfe0ec', gr: '#7f8c86', hi: 1.7, deep: '#04506f', shal: '#18a9b4', cl: .5, amp: .07, fog: .003, gain: .5, star: 0, clear: 1, fi: 1.7, night: 0, sh: 24, ox: 0, oz: 0, scr: .55, ex: 1.05, ev: .8, flood: 0 },
  { bx: 300, az: 99, el: 4, d: 17, tx: 0, ty: 4.4, sx: .07, sy: .02, my: .14, md: 1.1, top: '#1f2f6c', hor: '#ff9a62', sc: '#ff7f3a', si: 2.6, sd: [-.16, .2, -1], sky: '#7a84c6', gr: '#54415f', hi: 1.2, deep: '#0c1838', shal: '#4d3f63', cl: .8, amp: .06, fog: .0018, gain: 1, star: .1, clear: 0, fi: .5, night: .5, sh: 12, ox: 0, oz: 0, scr: .68, ex: 1.05, ev: .8, flood: .1 },
  { bx: 306, az: 87, el: 4.6, d: 18, tx: 0, ty: 4.6, sx: -.17, sy: -.02, my: .2, md: 1.05, top: '#040a1f', hor: '#1d2c58', sc: '#9db8f5', si: .75, sd: [.5, .55, .7], sky: '#3a5490', gr: '#141a34', hi: .75, deep: '#030918', shal: '#0d1f42', cl: .4, amp: .05, fog: .002, gain: .1, star: 1, clear: 0, fi: 0, night: 1, sh: 12, ox: 0, oz: 0, scr: -.7, ex: 1.1, ev: .9, flood: 1 }
];
K.forEach(k => { for (const c of ['top', 'hor', 'sc', 'sky', 'gr', 'deep', 'shal']) k[c] = C(k[c]); k.sd = V(...k.sd).normalize(); });
const mats = new Set(); scene.traverse(o => { if (o.material && o.material.isMeshStandardMaterial) mats.add(o.material); });
const N = {}, sample = s => { const i = Math.min(K.length - 2, Math.floor(s)), g = s - i, a = K[i], b = K[i + 1]; for (const k in a) { const f = i === 2 ? (k === 'bx' ? ss(.04, .72, g) * .72 + ss(.6, .95, g) * .28 : ss(.6, .97, g)) : ss(.1, .9, g); if (typeof a[k] === 'number') N[k] = mix(a[k], b[k], f); else if (a[k].isColor) (N[k] ||= C(0)).copy(a[k]).lerp(b[k], f); else (N[k] ||= V()).copy(a[k]).lerp(b[k], f).normalize(); } return N; };

/* the sky at each stop, baked once so varnish, brass and fish scales have something to reflect */
const pm = new T.PMREMGenerator(gl), envs = (() => { const es = new T.Scene(); es.add(sky); U.env.value = 1; const out = K.map(k => { for (const c of ['top', 'hor', 'deep', 'sc']) U[c].value.copy(k[c]); U.sd.value.copy(k.sd); U.cloud.value = k.cl; U.gain.value = k.gain * .8; return pm.fromScene(es, .01, 1, 3000).texture; }); U.env.value = 0; scene.add(sky); return out; })();

/* film: HDR frame, bloom, then a soft photographic curve */
const HF = T.HalfFloatType, film = new T.WebGLRenderTarget(2, 2, { type: HF, samples: phone ? 2 : 4 }), b1 = new T.WebGLRenderTarget(2, 2, { type: HF, depthBuffer: false }), b2 = b1.clone(), b3 = b1.clone(), b4 = b1.clone();
const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
const pass = (f, u) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;' + f });
const bright = pass(`uniform sampler2D a;uniform vec2 p;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(float(i%2)-.5,float(i/2)-.5)*2.;vec3 s=min(texture2D(a,u+o*p).rgb,vec3(6.));c+=s*smoothstep(.85,1.7,max(s.r,max(s.g,s.b)));}gl_FragColor=vec4(c*.25,1.);}`, { a: { value: null }, p: { value: new T.Vector2() } });
const blur = pass(`uniform sampler2D a;uniform vec2 p;void main(){vec3 c=texture2D(a,u).rgb*.227;vec2 d=p*1.385,e=p*3.231;c+=(texture2D(a,u+d).rgb+texture2D(a,u-d).rgb)*.316+(texture2D(a,u+e).rgb+texture2D(a,u-e).rgb)*.0703;gl_FragColor=vec4(c,1.);}`, { a: { value: null }, p: { value: new T.Vector2() } });
const grade = pass(`uniform sampler2D a,b,d;uniform float ex,scr,t,tall,uw;
  vec3 curve(vec3 c){float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b)),st=.76-.04;if(p<st)return c;float q=1.-st,n=1.-q*q/(p+q-st);c*=n/p;float g=1.-1./(.15*(p-n)+1.);return mix(c,vec3(n),g);}
  void main(){vec3 c=texture2D(a,u).rgb;c+=texture2D(b,u).rgb*.34+texture2D(d,u).rgb*.42;c*=ex;if(uw>.5){vec2 q=u-vec2(.66,1.3);q.x*=1.6;float an=atan(q.x,-q.y),r=.5+.5*sin(an*19.+t*.22)*sin(an*31.-t*.17);r=r*r*r*.7+pow(.5+.5*sin(an*53.+t*.3),4.)*.3*r;c+=vec3(.16,.62,.72)*r*smoothstep(1.25,.25,-q.y)*smoothstep(1.1,.2,abs(an))*.55;}
  float side=tall>.5?smoothstep(.62,.12,u.y):scr>0.?smoothstep(.62,.02,u.x):smoothstep(.36,.98,u.x);c*=1.-abs(scr)*side*(tall>.5?1.05:1.);
  c*=1.-.34*smoothstep(.8,1.,u.y);vec2 v=u-.5;c*=1.-dot(v,v)*.34;c=curve(c);
  vec3 s=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));s=mix(s,s*s*(3.-2.*s),.22);float l=dot(s,vec3(.3,.59,.11));s=mix(vec3(l),s,1.06);
  s+=(fract(sin(dot(gl_FragCoord.xy+mod(t*60.,97.),vec2(12.9898,78.233)))*43758.5453)-.5)*.016;gl_FragColor=vec4(s,1.);}`, { a: { value: film.texture }, b: { value: b2.texture }, d: { value: b4.texture }, ex: { value: 1 }, scr: { value: 0 }, t: U.t, tall: { value: 0 }, uw: U.uw });
const run = (m, src, to, w, h) => { if (src) { m.uniforms.a.value = src.texture; m.uniforms.p.value.set(w, h); } quad.material = m; gl.setRenderTarget(to); gl.render(qs, qc); };
const develop = () => { run(bright, film, b1, 1 / film.width, 1 / film.height); run(blur, b1, b2, 1 / b1.width, 0); run(blur, b2, b1, 0, 1 / b1.height); run(blur, b1, b3, 1.4 / b1.width, 0); run(blur, b3, b4, 0, 1.4 / b3.height); run(blur, b4, b3, 2.6 / b3.width, 0); run(blur, b3, b4, 0, 2.6 / b3.height); run(blur, b1, b2, .01 / b1.width, 0); run(grade, null, null); };

/* ---------- frame ---------- */
const mouse = { x: 0, y: 0, sx: 0, sy: 0 }; addEventListener('pointermove', e => { mouse.x = e.clientX / W * 2 - 1; mouse.y = e.clientY / H * 2 - 1; }, { passive: true });
/* quality rungs: r = share of the screen's pixels each way, aa = smoothing, m = mirror size, me = mirror every n frames, sh = shadows every n frames, sm = shadow map */
const RUNGS = [{ r: 1, aa: 4, m: .6, me: 1, sh: 1, sm: phone ? 2048 : 4096 }, { r: 1, aa: 2, m: .5, me: 1, sh: 2, sm: 2048 }, { r: 1, aa: 0, m: .42, me: 2, sh: 4, sm: 2048 }, { r: .86, aa: 0, m: .4, me: 2, sh: 4, sm: 2048 }, { r: .74, aa: 0, m: .38, me: 2, sh: 5, sm: 2048 }, { r: .62, aa: 0, m: .36, me: 3, sh: 6, sm: 1024 }]; const full = dpr; const asked = new URLSearchParams(location.search).get('q'); /* ?q=0 best, ?q=5 lightest */
let rung = asked !== null ? clamp(+asked | 0, 0, 5) : phone ? 1 : 0, Q = RUNGS[rung], ready = 0, since = 0; gl.shadowMap.autoUpdate = false;
const setRung = n => { rung = n; canvas.dataset.quality = n; Q = RUNGS[n]; dpr = Math.max(n < 3 ? Math.min(1, full) : .6, full * Q.r); if (film.samples !== Q.aa) { film.samples = Q.aa; film.dispose(); } if (sun.shadow.mapSize.x !== Q.sm) { sun.shadow.mapSize.setScalar(Q.sm); sun.shadow.map?.dispose(); sun.shadow.map = null; } size(); tock = 0; };
const size = () => { W = innerWidth; H = innerHeight; gl.setPixelRatio(dpr); gl.setSize(W, H, false); const k = Q.m; rt.setSize(Math.max(2, W * dpr * k | 0), Math.max(2, H * dpr * k | 0)); const fw2 = W * dpr | 0, fh2 = H * dpr | 0; film.setSize(fw2, fh2); b1.setSize(fw2 >> 2, fh2 >> 2); b2.setSize(fw2 >> 2, fh2 >> 2); b3.setSize(fw2 >> 3, fh2 >> 3); b4.setSize(fw2 >> 3, fh2 >> 3); cam.aspect = W / H; fwMat.uniforms.px.value = H * dpr / 900; };
let lastW = 0; const onSize = () => { if (innerWidth === lastW && Math.abs(innerHeight - H) < 120 && phone) return; lastW = innerWidth; size(); }; addEventListener('resize', onSize); onSize();
const WARM = C('#ffb765'), M4 = new T.Matrix4(), Q4 = new T.Quaternion(), E = new T.Euler(), tgt = V(), one = V();
let t = 0, last = 0, cur = null, intro = 0, seen = 0, prevX = 0, spd = 0, nextFw = 0, blink = 3, slow = 0, frames = 0, mix0 = { port: C('#e39a12') };
/* before the scene fades in, time a few real frames and start on the rung this machine can hold */
const px = new Uint8Array(4), tryOut = now => { const g = gl.getContext(), sync = () => g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); setRung(rung); draw(now); draw(now); sync(); const hid = boat.hidden; boat.hidden = false; for (; asked === null;) { for (let i = 0; i < 5; i++) draw(now); sync(); let ms = 1e3; for (let r = 0; r < 2; r++) { const a = performance.now(); for (let i = 0; i < 4; i++) draw(now); sync(); ms = Math.min(ms, (performance.now() - a) / 4); } if (ms < 24 || rung === RUNGS.length - 1) break; setRung(rung + 1); }
  boat.hidden = hid; ready = 1; if (intro < 1) intro = 0; last = 0; since = performance.now(); const all = [village, cliffs, lagoon, under, city, fw.m], was = all.map(o => o.visible); all.forEach(o => o.visible = true); gl.setRenderTarget(film); try { gl.compileAsync(scene, cam).catch(() => {}); } catch {} gl.setRenderTarget(null); all.forEach((o, i) => o.visible = was[i]); };
const frame = now => {
  requestAnimationFrame(frame); if (document.hidden) return; if (!ready) return tryOut(now); draw(now); /* the test takes a moment, so the first real frame waits for a fresh clock */
};
const draw = now => {
  const raw = last ? Math.max(0, (now - last) / 1000) : .016; last = now; const dt = Math.min(raw, .09);
  if (boat.hidden || ready && document.documentElement.classList.contains('open')) return;
  /* if frames still come late, step down one rung */
  if (ready && asked === null && raw < .3 && now - since > 5000 && document.hasFocus() && ++frames > 20) { slow = slow * .94 + Math.min(raw, .06) * .06; if (slow > .034 && rung < RUNGS.length - 1) { setRung(rung + 1); frames = 0; slow = .016; } }
  tock++; gl.shadowMap.needsUpdate = tock < 4 || tock % Q.sh === 0;
  t += calm ? 0 : dt; U.t.value = t;
  const goal = boat.story || 0; if (cur === null) { cur = goal; intro = calm || goal > .3 ? 1 : 0; } cur = calm ? goal : mix(cur, goal, 1 - Math.exp(-dt * 4.2)); if (Math.abs(cur - goal) < .0004) cur = goal;
  const k = sample(cur), tall = W / H < 1, near = tall ? k.md * (1 + (1 - W / H) * .95) : W / H < 1.35 ? 1.18 : 1;

  /* boat */
  const bx = k.bx, y = waveAt(bx, 0, t) * k.amp; const v = (bx - prevX) / Math.max(dt, .001); prevX = bx; spd = mix(spd, clamp(Math.abs(v) / 14), .08); if (calm) spd = cur > 1.2 && cur < 2.6 ? .5 : 0; const sail = Math.max(spd, ss(1.4, 2, cur) * ss(2.75, 2.4, cur) * .45); U.spd.value = sail;
  hero.g.position.set(bx, y - .02, 0); hero.g.rotation.set((waveAt(bx, 1.2, t) - waveAt(bx, -1.2, t)) * k.amp * -.5 + Math.sin(t * .9) * .012, 0, (waveAt(bx + 2.5, 0, t) - waveAt(bx - 2.5, 0, t)) * k.amp * .16 + sail * .025); U.bp.value.set(bx, 0, 0);
  if (boat.changed !== seen) { seen = boat.changed; hero.repaint(boat); }

  /* camera */
  if (intro < 1) intro = Math.min(1, intro + dt / 3.4); const io = 1 - (1 - intro) ** 3, sway = calm ? 0 : 1; mouse.sx = mix(mouse.sx, mouse.x, .05); mouse.sy = mix(mouse.sy, mouse.y, .05);
  const az = (mix(58, k.az, io) + mouse.sx * -3 * sway) * Math.PI / 180, el = (mix(3, k.el, io) + mouse.sy * 1.4 * sway * (k.el > 20 ? .5 : 1)) * Math.PI / 180, d = mix(2.7, k.d * near, io);
  tgt.set(bx + mix(2.45, k.tx, io), mix(1.02, k.ty, io), mix(.35, 0, io)); cam.position.set(tgt.x + Math.cos(az) * Math.cos(el) * d, tgt.y + Math.sin(el) * d, tgt.z + Math.sin(az) * Math.cos(el) * d);
  if (cam.position.y < -4.3) cam.position.y = -4.3; if (Math.abs(cam.position.y) < .35) cam.position.y = cam.position.y < 0 ? -.35 : .35; cam.lookAt(tgt);
  const sx = (tall ? 0 : k.sx * (W / H < 1.35 ? .8 : 1)) * io, sy = (tall ? k.my : k.sy) * io; cam.setViewOffset(W, H, -sx * W, sy * H, W, H); cam.updateMatrixWorld();
  const uw = cam.position.y < 0 ? 1 : 0; U.uw.value = uw;

  /* light */
  for (const c of ['top', 'hor', 'deep', 'shal', 'sc']) U[c].value.copy(k[c]); U.sd.value.copy(k.sd); U.star.value = k.star; U.cloud.value = k.cl; U.clear.value = ss(110, 150, bx) * ss(235, 205, bx); U.amp.value = k.amp; U.fogd.value = k.fog; U.gain.value = k.gain;
  U.uwc.value.set('#0a6f96'); scene.fog.color.copy(uw ? U.uwc.value : k.hor); scene.fog.density = uw ? .057 : k.fog;
  const lit = k.sd; const sc = sun.shadow.camera, sh = k.sh; if (sc.right !== sh) { sc.left = sc.bottom = -sh; sc.right = sc.top = sh; sc.updateProjectionMatrix(); sun.shadow.normalBias = .012 + sh * .0014; } sun.target.position.set(bx + k.ox, 0, k.oz); sun.position.set(bx + k.ox + lit.x * 90, Math.max(.12, lit.y) * 90, k.oz + lit.z * 90); sun.color.copy(k.sc); sun.intensity = k.si; hemi.color.copy(k.sky); hemi.groundColor.copy(k.gr); hemi.intensity = k.hi; fill.position.copy(cam.position); fill.target.position.copy(tgt); fill.color.copy(k.sky).lerp(WARM, k.night * .8); fill.intensity = k.fi + ss(.5, 1, k.night) * .95;
  sky.position.copy(cam.position); water.position.set(bx, 0, 0);
  const nt = k.night; hero.bm.color.setRGB(mix(.85, 4, nt), mix(.83, 2.6, nt), mix(.75, 1.1, nt)); hero.hp.material.opacity = nt * .85; hero.hp.visible = nt > .02; winMat.color.setScalar(mix(.3, 1.9, nt));

  /* which places exist right now */
  village.visible = bx < 52; cliffs.visible = bx > 4 && bx < 172; lagoon.visible = bx > 92 && bx < 268; under.visible = uw === 1; city.visible = bx > 196;
  if (village.visible) village.children.forEach(m => { if (m.userData.bob !== undefined) { const p = m.userData.bob; m.position.y = Math.sin(t * .9 + p * 2) * .04; m.rotation.x = Math.sin(t * .8 + p) * .03; } });
  if (uw) { specks.position.y = Math.sin(t * .2) * .3; fish.forEach((f, i) => { const a = f.a + t * f.s, r = f.r + Math.sin(t * .4 + f.p) * .4, sg = Math.sign(f.s); E.set(0, -a - sg * Math.PI / 2 , 0); M4.compose(tgt.clone().set(Math.cos(a) * r, f.y + Math.sin(t * .6 + f.p) * .2, Math.sin(a) * r), Q4.setFromEuler(E), one.setScalar(f.k * ss(4.2, 6.2, Math.hypot(176 + Math.cos(a) * r - cam.position.x, f.y - cam.position.y, Math.sin(a) * r - cam.position.z)) + .001)); fm.setMatrixAt(i, M4); }); fm.instanceMatrix.needsUpdate = true; }
  gulls.forEach(g => { g.g.visible = !uw && cur < 4.7; const a = t * g.s + g.p; g.g.position.set(bx + (cur > 1.5 && cur < 2.7 ? 9 : -3) + Math.cos(a) * g.r, g.h + Math.sin(t * .5 + g.p), -11 + Math.sin(a) * g.r * .5); g.g.rotation.set(.3, -a - Math.PI / 2, 0); const w = Math.sin(t * 6 + g.p * 3) * .5 * (.4 + .6 * ss(-.2, .5, Math.sin(t * .7 + g.p))); g.a.rotation.x = -w; g.b.rotation.x = w; });

  /* the eyes look at the pointer and blink now and then */
  blink -= dt; const lid = intro < .2 && !calm ? ss(.05, .16, intro) : blink < .16 && !calm ? Math.abs(blink / .08 - 1) : 1; if (blink < 0) blink = 2.5 + rnd() * 5;
  hero.eyes.forEach(e => { e.lid.scale.y = Math.max(.06, lid); const face = Math.cos(az), px = clamp(mouse.sx - sx * 2, -1, 1), wander = calm ? 0 : Math.sin(t * .5) * .2; e.ball.position.set((px + wander) * .075 * (e.s > 0 ? 1 : 1), clamp(-(mouse.sy + sy * 2), -1, 1) * .02, 0); });

  /* fireworks: a few by themselves at night, a full show when seats are saved */
  fw.m.visible = cur > 5.35; if (fw.m.visible && !calm) { if (boat.cheer) { boat.cheer = 0; fw.show = 16; nextFw = t; } if (t >= nextFw && cur > 5.6) { const big = fw.show > 0; if (big) fw.show--; burst(bx + span(-52, 34), span(27, 37), span(-150, -138), t); nextFw = t + (big ? span(.12, .45) : span(2.2, 5)); } }

  mats.forEach(m => m.envMapIntensity = k.ev); scene.environment = envs[Math.round(cur)]; grade.uniforms.ex.value = k.ex; grade.uniforms.scr.value = k.scr; grade.uniforms.tall.value = tall ? 1 : 0; U.flood.value = k.flood;
  if (!uw && (tock < 4 || tock % Q.me === 0)) mirror(); gl.setRenderTarget(film); gl.render(scene, cam); develop(); if (ready && !canvas.classList.contains('on')) canvas.classList.add('on');
};
requestAnimationFrame(frame);
}}
