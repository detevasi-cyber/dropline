// Shared look: material patches (baked terrain light, aerial haze), sky, and the camera-style post chain.
import * as THREE from 'three';
const v3 = (...a) => new THREE.Vector3(...a);
export const U = { // one set of uniforms shared by every material
  uTime: { value: 0 }, uFast: { value: 0 }, tSky: { value: null }, uSun: { value: v3(0, 1, 0) }, uFogA: { value: new THREE.Vector4(1e-4, .002, 0, 0) }, uFogC: { value: v3(.6, .7, .8) }, uFogS: { value: v3(1, .9, .7) }, uWind: { value: new THREE.Vector4(1, 0, .3, .5) },
  tNear: { value: null }, uNear: { value: new THREE.Vector3() }, tNoise: { value: null }, uCanopy: { value: 0 }, uLens: { value: 0 }, uRider: { value: v3() }, uBack: { value: v3() }, tBack: { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) }, // tBack, uBack: light that sunlit walls give back into the streets, a map of it and how strong
};
export const MODE = { extra: null, thin: null }; // set by js/ultra.js while that setting is on: a last touch on every material made from then on
const FOG = `vec3 haze(vec3 c, vec3 v) { float d = length(v); vec3 r = v / max(d, .001); float k = uFogA.y * r.y, s = abs(k * d) < 1e-3 ? d : (1. - exp(-k * d)) / k; // haze thins with height
  float o = uFogA.x * exp(-uFogA.y * (cameraPosition.y - uFogA.z)) * s; vec3 T = exp(-o * vec3(.72, 1., 1.38)); float g = pow(max(dot(r, uSun), 0.), 6.); return c * T + mix(uFogC, uFogS, g) * (1. - T); }`;
const PARS = `uniform vec3 uSun; uniform vec4 uFogA; uniform vec3 uFogC, uFogS; uniform float uTime; varying vec3 vCam; ${FOG}\nfloat sunVis = 1.; vec3 ambVis = vec3(1.); float leafy = 0.;`;
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace('getSunLightInfo( sunLight, directLight );', 'getSunLightInfo( sunLight, directLight ); directLight.color *= sunVis;');
if (!LIGHTS.includes('*= sunVis')) throw new Error('three.js light shader changed');
// opts: low (lies flat on the ground), vertPars, vert (after begin_vertex), vertBegin (replaces begin_vertex), normal (after beginnormal_vertex), pars, map, rough, nrm, light, mask, key
export function patch(m, o = {}) {
  m.fog = false; m.userData.own = o.uniforms; /* so that Game.drop can free the pictures among them */ const x = MODE.extra;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.uniforms); const rep = (k, a, b) => { if (!s[k].includes(a)) throw new Error('missing ' + a); s[k] = s[k].replace(a, () => b); };
    rep('vertexShader', '#include <common>', `#include <common>\nvarying vec3 vCam; uniform float uTime; uniform vec4 uWind;\n${o.vertPars || ''}`);
    if (o.normal) rep('vertexShader', '#include <beginnormal_vertex>', o.normalBegin || `#include <beginnormal_vertex>\n${o.normal}`);
    rep('vertexShader', '#include <begin_vertex>', `${o.vertBegin || '#include <begin_vertex>'}\n${o.vert || ''}`);
    if (o.low) rep('vertexShader', '#include <worldpos_vertex>', '#include <worldpos_vertex>\n#ifdef USE_SHADOWMAP\nworldPosition.y += .12;\n#endif'); // things a few cm high: the ground casts its shadow from a coarser mesh, which pokes out over them
    rep('vertexShader', '#include <fog_vertex>', 'vCam = mvPosition.xyz * mat3(viewMatrix);');
    rep('fragmentShader', '#include <common>', `#include <common>\n${PARS}\n${o.pars || ''}`);
    rep('fragmentShader', '#include <map_fragment>', o.map || '#include <map_fragment>');
    if (o.rough) rep('fragmentShader', '#include <roughnessmap_fragment>', o.rough);
    if (o.nrm) rep('fragmentShader', '#include <normal_fragment_maps>', o.nrm);
    rep('fragmentShader', '#include <lights_fragment_begin>', `${o.light || ''}\n${LIGHTS}\nif (leafy > 0.) { reflectedLight.directSpecular *= .22; /* a crown has the normals of a ball, but it does not mirror the sun like one */ reflectedLight.directDiffuse += directLight.color * leafy * (.25 + .75 * max(dot(-geometryNormal, directLight.direction), 0.)) * BRDF_Lambert(material.diffuseColor); }`);
    rep('fragmentShader', '#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= ambVis; reflectedLight.indirectSpecular *= ambVis.g;');
    rep('fragmentShader', '#include <fog_fragment>', `gl_FragColor.rgb = min(haze(gl_FragColor.rgb, vCam), 24.); ${o.mask ? 'gl_FragColor.a = 0.;' : ''}`); x?.(s, o);
  };
  m.customProgramCacheKey = () => (o.key || 'std') + (x ? '+' : ''); return m;
}
export const SPOT = { // sun and sky visibility baked from the real relief, read at one point (plants, props, rider)
  vertPars: 'uniform sampler2D tNear, tBack; uniform vec3 uNear; varying vec2 vLit; varying vec3 vBack;', glsl: p => `{ vec2 q = (${p} - uNear.xy) * uNear.z; vLit = q.x > .01 && q.y > .01 && q.x < .99 && q.y < .99 ? textureLod(tNear, q, 0.).ba : vec2(1.); vBack = textureLod(tBack, q, 0.).rgb; vBack *= vBack; }`,
  pars: 'varying vec2 vLit; varying vec3 vBack; uniform float uCanopy; uniform vec3 uBack;', light: 'sunVis = vLit.y; ambVis = vec3(vLit.x) + uBack * vBack;',
};
export function lit(m, o = {}) { // at: where on the ground the light is read; one point for a small thing, every corner for a large one
  return patch(m, { ...o, vertPars: SPOT.vertPars + (o.vertPars || ''), vert: `${o.vert || ''}\n${SPOT.glsl(o.at || '(modelMatrix * vec4(0., 0., 0., 1.)).xz')}`, pars: SPOT.pars + (o.pars || ''), light: SPOT.light + (o.light || ''), key: 'lit' + (o.key || '') }); }

export const SKY = {
  clear: `vec3 skyCol(vec3 d) { float h = max(d.y, 0.), m = max(dot(d, uSun), 0.); vec3 c = mix(vec3(.50, .66, .86), vec3(.055, .165, .47), pow(h, .40)); c = mix(c, vec3(.74, .72, .68), exp(-h * 16.) * .55);
  c += vec3(1., .84, .62) * (.16 * pow(m, 5.) + .55 * pow(m, 48.) + 3. * pow(m, 900.)); vec2 p = d.xz / (h + .16); // thin cirrus drawn out by high wind
  vec2 w = (texture(tNoise, p * .021 + .3).rg - .5) * .20; float a = texture(tNoise, vec2(p.x * .030 + p.y * .012, p.y * .085 - p.x * .02) + w).r, b = texture(tNoise, vec2(p.x * .15, p.y * .42) + w * 3.).g, e = texture(tNoise, p * .014 + .7).r;
  float k = smoothstep(.50, .86, a * .62 + b * .26 + e * .16) * smoothstep(.0, .22, h); c = mix(c, vec3(1.02, 1.0, .98) * (.80 + 1.5 * pow(m, 10.)), k * .72); return c; }`,
  cloud: `vec3 skyCol(vec3 d) { float h = max(d.y, 0.), L = (1. + 2. * h) / 3.; vec2 p = d.xz / (h + .22); vec2 w = (texture(tNoise, p * .02 + uTime * .0004).rg - .5) * .25; float n = texture(tNoise, p * .035 + w + uTime * .0006).r, f = texture(tNoise, p * .11 + w * 2.).g;
  float k = smoothstep(.22, .78, n * .7 + f * .3); vec3 c = mix(vec3(.60, .66, .74), vec3(1.0, 1.0, .985), k) * (.42 + .72 * L); c += vec3(.35, .33, .30) * pow(max(dot(d, uSun), 0.), 4.) * (.4 + .6 * k); return mix(c, vec3(.74, .79, .83), exp(-h * 9.) * .7); }`,
};
// Clouds from tools/clouds.mjs over a summer sky: their edges get finer threads from the noise than the picture can hold
SKY.dome = `uniform sampler2D tSky; vec3 skyCol(vec3 d) { float h = max(d.y, 0.), m = max(dot(d, uSun), 0.); vec3 c = mix(vec3(.47, .63, .84), vec3(.050, .155, .46), pow(h, .42)); c = mix(c, vec3(.78, .76, .72), exp(-h * 13.) * .62); c += vec3(1., .86, .66) * (.22 * pow(m, 5.) + .50 * pow(m, 40.));
  vec2 u = vec2(atan(d.z, d.x) / 6.2831853 + .5, 1. - sqrt(asin(min(h, 1.)) / 1.5707963)), p = d.xz / (h + .10); vec3 n = texture(tNoise, p * .55).rgb - .5; u += n.rg * .0016; vec3 s = textureLod(tSky, u, 0.).rgb; float a = clamp(s.g + (texture(tNoise, p * 1.9).g - .5) * .34 * s.g * (1. - s.g) * 4., 0., 1.);
  c = mix(c, (s.r * 2.2 * vec3(1.30, 1.16, .98) + s.b * vec3(.34, .41, .52)) / max(s.g, .03), a * step(.004, s.g)); return c + vec3(1., .88, .70) * (1. - a) * 4. * pow(m, 1100.); }`;
export function sky(kind, ground, pale = 0) { // pale: how far the light from the sky is mixed to white before it falls on things
  const u = { ...U, uGround: { value: v3(...ground) }, uEnv: { value: 0 }, uPale: { value: pale } };
  const m = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, toneMapped: false,
    vertexShader: `varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position * 100., 1.);\n#ifdef USE_REVERSED_DEPTH_BUFFER\ngl_Position.z = 0.;\n#else\ngl_Position.z = gl_Position.w * .999999;\n#endif\n}`,
    fragmentShader: `uniform sampler2D tNoise; uniform vec3 uSun, uGround; uniform float uTime, uEnv, uPale; varying vec3 vD; ${SKY[kind]} void main() { vec3 d = normalize(vD), c = skyCol(d); if (uEnv > .5) { c = min(c, vec3(1.6)); c = mix(c, vec3(dot(c, vec3(.3, .5, .2))), uPale); c = mix(uGround, c, smoothstep(-.06, .04, d.y)); } gl_FragColor = vec4(c, 1.); }` });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m); mesh.frustumCulled = false; mesh.renderOrder = 900; return mesh;
}
export function environment(R, skyMesh) { const s = new THREE.Scene(), p = new THREE.PMREMGenerator(R); skyMesh.material.uniforms.uEnv.value = 1; s.add(skyMesh); const t = p.fromScene(s, 0, .1, 200); skyMesh.material.uniforms.uEnv.value = 0; p.dispose(); return t.texture; }

// ---- post: ambient occlusion, bloom, shutter blur, film response ----
const VERT = 'varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
export class Post {
  constructor(R) {
    this.R = R; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.tri = new THREE.Mesh(g); this.tri.frustumCulled = false; this.scene.add(this.tri);
    this.rev = R.capabilities.reversedDepthBuffer ? 1 : 0; this.repro = new THREE.Matrix4(); this.prev = null; this.w = this.h = 0; this.exposure = 1; this.blur = 1; this.opts = { ao: true, bloom: true, samples: 4, taps: 10 };
    const M = (f, u, d = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: f, uniforms: u, defines: d, depthTest: false, depthWrite: false, toneMapped: false }), S = () => ({ value: null });
    this.mDown = M(`uniform sampler2D t; uniform vec2 px; uniform float first; varying vec2 vUv; void main() { vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec3 s = texture(t, vUv + px * (vec2(i & 1, i >> 1) * 2. - 1.)).rgb; if (first > .5) { float l = max(max(s.r, s.g), s.b); s = min(s, 12.) * smoothstep(.75, 2.4, l); s /= 1. + max(max(s.r, s.g), s.b) * .25; } c += s; } gl_FragColor = vec4(c * .25, 1.); }`, { t: S(), px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.mUp = M(`uniform sampler2D t; uniform vec2 px; varying vec2 vUv; void main() { vec3 c = texture(t, vUv).rgb * 4.; for (int i = 0; i < 4; i++) c += texture(t, vUv + px * (vec2(i & 1, i >> 1) * 2. - 1.)).rgb * 2.; gl_FragColor = vec4(c / 12., 1.); }`, { t: S(), px: { value: new THREE.Vector2() } }); this.mUp.blending = THREE.AdditiveBlending; this.mUp.transparent = true;
    this.mAO = M(`uniform highp sampler2D d; uniform mat4 ip, p; uniform vec2 px; uniform float rev; varying vec2 vUv; vec3 pos(vec2 u) { float z = texture(d, u).r; vec4 q = ip * vec4(u * 2. - 1., rev > .5 ? z : z * 2. - 1., 1.); return q.xyz / q.w; }
      void main() { vec3 P = pos(vUv); if (P.z < -140.) { gl_FragColor = vec4(1., 0., 0., 1.); return; } vec3 a = pos(vUv + vec2(px.x, 0.)) - P, b = P - pos(vUv - vec2(px.x, 0.)), c = pos(vUv + vec2(0., px.y)) - P, e = P - pos(vUv - vec2(0., px.y)); vec3 N = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(e.z) ? c : e));
      float r0 = clamp(-P.z * .10, .28, 1.6), sc = r0 * p[1][1] / -P.z * .5, ph = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2831853, o = 0.;
      for (int i = 0; i < NS; i++) { float t = (float(i) + .6) / float(NS), an = ph + float(i) * 2.3999632; vec2 u = vUv + vec2(cos(an) * p[0][0] / p[1][1], sin(an)) * sc * t; vec3 v = pos(u) - P; float l = length(v); o += max(dot(N, v) / (l + .001) - .12, 0.) * (1. - smoothstep(r0 * .5, r0 * 1.6, l)); }
      gl_FragColor = vec4(clamp(1. - 1.9 * o / float(NS), 0., 1.), clamp(-P.z / 200., 0., 1.), 0., 1.); }`, { d: S(), ip: { value: new THREE.Matrix4() }, p: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, rev: { value: this.rev } }, { NS: 11 });
    this.mOut = M(`#define toneMappingExposure expo\nuniform float expo, rev, shut, seed, uAO, uBl, fade; uniform vec3 lift, gain; uniform float pw, sat; uniform highp sampler2D d; uniform sampler2D t, ao, bl; uniform mat4 rp; uniform vec2 px, apx; varying vec2 vUv;\n#ifdef ULTRA\nuniform sampler2D eye;\n#endif\nconst mat3 toR = mat3(.6274, .0691, .0164, .3293, .9195, .0880, .0433, .0113, .8956), toS = mat3(1.6605, -.1246, -.0182, -.5876, 1.1329, -.1006, -.0728, -.0083, 1.1187);
      vec3 film(vec3 c) { const mat3 A = mat3(.856627153, .137318973, .111898213, .0951212405, .761241991, .0767994186, .0482516061, .101439036, .811302368), B = mat3(1.12710058, -.14132976, -.14132976, -.11060664, 1.15782370, -.11060664, -.01649394, -.01649394, 1.25193641); c = clamp((log2(max(A * (toR * c), 1e-10)) + 12.47393) / 16.5, 0., 1.);
        vec3 x2 = c * c, x4 = x2 * x2; c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + .4298 * x2 + .1191 * c - .00232; float l = dot(c, vec3(.2126, .7152, .0722)); c = l + (pow(max(c, 0.), vec3(pw)) * 1.04 - l) * sat; return max(toS * pow(max(B * c, 0.), vec3(2.2)), 0.); }
      void main() { float z = texture(d, vUv).r; vec4 q = rp * vec4(vUv * 2. - 1., rev > .5 ? z : z * 2. - 1., 1.); vec2 v = (vUv - (q.xy / q.w * .5 + .5)) * shut; float l = length(v * vec2(px.y / px.x, 1.)); v *= min(1., .06 / max(l, 1e-5)); vec4 c0 = texture(t, vUv); float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy + seed * 61., vec2(.06711056, .00583715)))) - .5;
        vec3 c = c0.rgb; float w = 1.;\n#ifdef ULTRA\nvec3 n0 = texture(t, vUv - vec2(px.x, 0.)).rgb, n1 = texture(t, vUv + vec2(px.x, 0.)).rgb, n2 = texture(t, vUv - vec2(0., px.y)).rgb, n3 = texture(t, vUv + vec2(0., px.y)).rgb; c = clamp(c + (c - (n0 + n1 + n2 + n3) * .25) * .55, min(min(n0, n1), min(min(n2, n3), c)), max(max(n0, n1), max(max(n2, n3), c))); c0.rgb = c; // gives back the crispness that adding frames up costs\n#endif\n if (c0.a > .02 && l > px.y * .7) { int n = clamp(int(min(l, .06) / (px.y * 2.2)) + 1, 3, NT); /* a sample about every second point: fewer leave a grid, more cost time */ for (int i = 0; i < n; i++) { vec2 u = vUv + v * ((float(i) + .5 + j) / float(n) - .5); vec4 s = texture(t, clamp(u, px, 1. - px)); float k = s.a; c += s.rgb * k; w += k; } c = mix(c0.rgb, c / w, smoothstep(0., .5, c0.a)); }
        if (uAO > 0.) { float zz = clamp(texture(ao, vUv).g, 0., 1.), a = 0., aw = 1e-4; for (int i = 0; i < 9; i++) { vec2 s = texture(ao, vUv + apx * vec2(i % 3 - 1, i / 3 - 1) * 1.4).rg; float k = 1. / (.004 + abs(s.g - zz) * 6.); a += s.r * k; aw += k; } c *= mix(1., a / aw, uAO); }
        c += texture(bl, vUv).rgb * uBl; vec2 e = vUv - .5; c *= 1. - dot(e, e) * .55; \n#ifdef ULTRA\nc *= texelFetch(eye, ivec2(0), 0).r;\n#endif\nc = film(c * expo) * gain + lift * (1. - c); c = pow(clamp(c, 0., 1.), vec3(1. / 2.2)); float g = fract(sin(dot(gl_FragCoord.xy + seed * 17., vec2(12.9898, 78.233))) * 43758.5453) - .5; c += g * .022 * (1. - c.g * .6); gl_FragColor = vec4(c * fade, 1.); }`,
      { t: S(), d: S(), ao: S(), bl: S(), rp: { value: this.repro }, px: { value: new THREE.Vector2() }, apx: { value: new THREE.Vector2() }, expo: { value: 1 }, rev: { value: this.rev }, shut: { value: 0 }, seed: { value: 0 }, uAO: { value: 1 }, uBl: { value: .05 }, fade: { value: 1 }, pw: { value: 1.32 }, sat: { value: 1.32 }, lift: { value: v3(0, 0, 0) }, gain: { value: v3(1, 1, 1) } }, { NT: 10 });
  }
  size(w, h) {
    w = Math.max(2, w | 0); h = Math.max(2, h | 0); const o = this.opts; if (w === this.w && h === this.h && this.k === o.samples) return; this.w = w; this.h = h; this.k = o.samples; for (const t of [this.rt, this.ao, ...(this.mips || [])]) t?.dispose(); this.rt?.depthTexture?.dispose();
    const D = new THREE.DepthTexture(w, h, this.rev ? THREE.FloatType : THREE.UnsignedIntType); this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: o.samples, depthTexture: D, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const f = (a, b, type = THREE.HalfFloatType) => new THREE.WebGLRenderTarget(Math.max(1, a), Math.max(1, b), { type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.ao = f(w >> 1, h >> 1, THREE.UnsignedByteType); this.mips = [1, 2, 3, 4, 5, 6].map(i => f(w >> i, h >> i));
  }
  pass(m, to) { this.tri.material = m; this.R.setRenderTarget(to); this.R.render(this.scene, this.cam); }
  render(scene, camera, dt, cut) {
    const R = this.R, o = this.opts, P = camera.projectionMatrix; R.setRenderTarget(this.rt); R.clear(); R.render(scene, camera); this.track(camera, cut);
    const u = this.mOut.uniforms; if (o.ao) { const a = this.mAO.uniforms; a.d.value = this.rt.depthTexture; a.ip.value.copy(P).invert(); a.p.value.copy(P); a.px.value.set(1 / this.w, 1 / this.h); this.pass(this.mAO, this.ao); } u.ao.value = this.ao.texture; u.uAO.value = o.ao ? 1 : 0; u.apx.value.set(2 / this.w, 2 / this.h);
    if (o.bloom) this.glow(this.rt.texture); this.show(this.rt.texture, dt);
  }
  track(camera, cut) { // where every still thing was in the last picture
    const V = new THREE.Matrix4().extractRotation(camera.matrixWorldInverse), pv = camera.projectionMatrix.clone().multiply(V), p = this.prev; this.moved = p && !cut;
    if (this.moved) { const t = camera.position.clone().sub(p.eye); this.repro.copy(p.pv).multiply(new THREE.Matrix4().makeTranslation(t.x, t.y, t.z)).multiply(pv.clone().invert()); } else this.repro.identity(); this.prev = { pv, eye: camera.position.clone() };
  }
  glow(t) { const R = this.R; for (const [i, m] of this.mips.entries()) { const d = this.mDown.uniforms; d.t.value = t; d.px.value.set(.5 / m.width * .5, .5 / m.height * .5); d.first.value = i ? 0 : 1; this.pass(this.mDown, m); t = m.texture; } const ac = R.autoClear; R.autoClear = false; for (let i = this.mips.length - 2; i >= 0; i--) { const q = this.mUp.uniforms, a = this.mips[i + 1]; q.t.value = a.texture; q.px.value.set(1 / a.width, 1 / a.height); this.pass(this.mUp, this.mips[i]); } R.autoClear = ac; }
  show(t, dt) { const u = this.mOut.uniforms; u.bl.value = this.mips[0].texture; u.uBl.value = this.opts.bloom ? .055 : 0; u.t.value = t; u.d.value = this.rt.depthTexture; u.px.value.set(1 / this.w, 1 / this.h); u.expo.value = this.exposure; u.shut.value = this.moved ? this.blur * Math.min(.46, .02 / dt) : 0; /* open for a little less than half of every picture, like a film camera: 1/130 s at 60 pictures a second, longer on a slow phone so that it stays smooth */ u.seed.value = (u.seed.value + .618) % 1; this.pass(this.mOut, null); }
}
