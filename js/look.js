// Ground appearance: real satellite colour and baked light for the big picture, stamped materials up close.
import * as THREE from 'three'; import { patch, U } from './gfx.js'; import { GROUND_VERT, Window2D } from './ground.js';
let small = false; const HALF = /(tex\/(?:\w+_leaf|r?bark_[cn]|facade_[cnx]))\.webp$/; // Low shows the large pictures at half their size and loads them like that, tools/small.py
export async function pixels(url) { const b = await createImageBitmap(await (await fetch(small ? url.replace(HALF, '$1_s.webp') : url)).blob(), { colorSpaceConversion: 'none' }), c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); const d = x.getImageData(0, 0, c.width, c.height); b.close(); c.width = 0; return { w: d.width, h: d.height, d: new Uint8Array(d.data.buffer) }; }
const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
export const once = t => { t.onUpdate = () => { t.onUpdate = null; t.image.data = null; }; return t; }; // the graphics chip has it now, and a second copy in memory would only be in the way on a phone
export function tex2(p, { srgb = false, repeat = false, aniso = 4 } = {}) { const t = new THREE.DataTexture(p.d, p.w, p.h); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = aniso; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; }
const LAYERS = { rampage: ['r0', 'r1', 'r2', 'r3', 'r4', 'r5', 'trk'], hardline: ['h0', 'h1', 'h2', 'h3', 'h4', 'h5', 'trk'], genoa: ['g0', 'g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7'], leogang: ['a0', 'a1', 'a2', 'a3', 'a4', 'h4', 'trk', 'g4'], redwood: ['w0', 'w1', 'w2', 'w3', 'w5', 'w4', 'trk', 'w6'], timber: ['w1', 'h1', 'm1', 'm0', 'w5', 'w4', 'trk', 'w6'] };      // the last one is what tyres leave behind, laid along the riding line
const TILE = { rampage: [1.8, 1.8, 2.0, 2.6, 4.4, 3.4], hardline: [1.8, 1.8, 1.8, 1.6, 3.0, 1.8], genoa: [2.4, 1.6, 1.6, 1.8, 2.6, 3.2], leogang: [1.8, 1.8, 1.8, 1.8, 1.8, 3.0], redwood: [2.0, 2.0, 2.3, 2.2, 3.0, 2.0], timber: [2.0, 1.8, 1.8, 1.8, 3.0, 2.0] }, DEEP = { rampage: [.031, .049, .048, .115, .251, .109], hardline: [.036, .037, .030, .040, .126, .026], genoa: [.012, .018, .022, .060, .045, .015], leogang: [.037, .043, .050, .025, .055, .126], redwood: [.028, .042, .048, .060, .110, .075], timber: [.024, .030, .062, .075, .110, .075] };      // metres, as painted in tools/materials.py, and for the redwoods made from photos in tools/photo.py. DEEP: from the lowest to the highest spot, for Ultra

function gridTex(g, L) { // normal and baked light in one texture
  const n = g.n, a = g.a, d = new Uint8Array(n * n * 4), s = .5 / g.step, W = L.w; if (W !== n) throw new Error('light map size');
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * n + i, x0 = i ? o - 1 : o, x1 = i < n - 1 ? o + 1 : o, y0 = j ? o - n : o, y1 = j < n - 1 ? o + n : o, gx = (a[x1] - a[x0]) * s, gz = (a[y1] - a[y0]) * s, l = 1 / Math.sqrt(gx * gx + gz * gz + 1), k = o * 4; d[k] = 127.5 - gx * l * 127 + .5; d[k + 1] = 127.5 - gz * l * 127 + .5; d[k + 2] = L.d[k]; d[k + 3] = L.d[k + 1]; }
  return once(tex2({ w: n, h: n, d }));
}
const org = g => new THREE.Vector3(g.x0 - g.step / 2, g.z0 - g.step / 2, 1 / (g.n * g.step));

const COMMON = `varying vec3 vWp; uniform vec3 uBack, uNear, uMid, uFar; uniform vec4 uDet; uniform vec3 uEnd, uRoad; uniform vec3 uMean[6]; uniform float uTile[6]; uniform sampler2D tNear, tBack, tNearC, tMid, tMidC, tFar, tFarC, tDA, tDB, tNoise; uniform mediump sampler2DArray tAlb, tNrm;
vec3 lc[5], ln[5]; float lb[5]; float gNoise; vec3 gC, gN; float gRough = .95;
#ifdef ULTRA
uniform float uDeep[6]; vec3 gR, gQ, gL = vec3(1., 1., 0.); float gP = 0.; // gR, gQ: how far the line of sight and the sun's ray travel along the surface per metre into it. gL: height of the spot that is seen (1 at the top), sun on it, metres below the surface
float relief(vec2 p, int id, vec2 a, vec2 b, float f, float lo) { float h = 0., g = 0.; if (f < .99) h = textureLod(tNrm, vec3(p + a, id), lo).b; if (f > .01) g = textureLod(tNrm, vec3(p + b, id), lo).b; return f < .01 ? h : f > .99 ? g : mix(h, g, f); }
void dig(int id, float keep, float tile, vec2 p, vec2 v, vec2 s) { // follow the line of sight down into the strongest material, then ask from there whether the sun gets in. v, s: gR and gQ in the plane being painted
  keep *= gP; if (keep < .02) return; float T = uTile[id], D = uDeep[id] * keep, q = tile * 9., i = floor(q), f = smoothstep(.2, .8, q - i), lo = max(0., log2(max(length(dFdx(p)), length(dFdy(p))) * 560. / T)), j = ign(gl_FragCoord.xy), z0 = 1., e0 = 0., z = 0., sun = 1.; vec2 a = sin(vec2(3., 7.) * i), b = sin(vec2(3., 7.) * (i + 1.)); p /= T; v *= D / T; s *= D / T;
  for (int m = 0; m < 11; m++) { float z1 = max(1. - (float(m) + j) * .1, 0.), e1 = z1 - relief(p + v * (1. - z1), id, a, b, f, lo); if (e1 <= 0.) { z = mix(z0, z1, e0 / max(e0 - e1, 1e-4)); break; } z0 = z1; e0 = e1; } p += v * (1. - z);
  for (int m = 0; m < 5; m++) { float up = (1. - z) * (float(m) + .3 + .7 * j) * .2; sun = min(sun, 1. - clamp((relief(p + s * up, id, a, b, f, lo) - z - up) * 9. - .15, 0., 1.)); } gL = vec3(mix(vec2(1.), vec2(z, sun), keep), (1. - z) * D); }
#endif
void lay(int k, int id, vec2 p, vec2 dx, vec2 dy, float w) { lb[k] = 0.; if (w < .004) return; float T = uTile[id]; p /= T; dx /= T; dy /= T; vec3 c, n;
#ifdef HQ
  float q = gNoise * 9., i = floor(q), f = q - i; vec2 a = sin(vec2(3., 7.) * i), b = sin(vec2(3., 7.) * (i + 1.)); c = textureGrad(tAlb, vec3(p + a, id), dx, dy).rgb; vec3 c2 = textureGrad(tAlb, vec3(p + b, id), dx, dy).rgb; f = smoothstep(.2, .8, f - .4 * dot(c - c2, vec3(1.))); c = mix(c, c2, f); n = mix(textureGrad(tNrm, vec3(p + a, id), dx, dy).rgb, textureGrad(tNrm, vec3(p + b, id), dx, dy).rgb, f);
#else
  c = textureGrad(tAlb, vec3(p, id), dx, dy).rgb; n = textureGrad(tNrm, vec3(p, id), dx, dy).rgb;
#endif
  lc[k] = c; ln[k] = vec3(n.xy * 2. - 1., n.z); lb[k] = w * (.35 + n.z); }
vec2 gridUv(vec3 g) { return (vWp.xz - g.xy) * g.z; } float inBox(vec2 u, float e) { vec2 d = min(u, 1. - u); return smoothstep(0., e, min(d.x, d.y)); }`;
const HEAD = `vec2 pX = dFdx(vWp.xz), pY = dFdy(vWp.xz);
#ifdef ULTRA
pX *= .55; pY *= .55; // adding frames up allows sharper pictures
#endif
 float dist = length(vCam); vec2 uN = gridUv(uNear), uM = gridUv(uMid), uF = gridUv(uFar); float bN = inBox(uN, .04), bM = inBox(uM, .05);
vec4 gn = vec4(0.); vec3 sat = vec3(0.); if (bN < 1.) { /* a coarse map is only looked at where the finer one ends */ if (bM < 1.) { gn = texture(tFar, uF); sat = texture(tFarC, uF).rgb; } if (bM > 0.) { gn = mix(gn, texture(tMid, uM), bM); sat = mix(sat, texture(tMidC, uM).rgb, bM); } } if (bN > 0.) { gn = mix(gn, texture(tNear, uN), bN); sat = mix(sat, texture(tNearC, uN).rgb, bN); }
vec2 md = abs(vWp.xz - uDet.xy); float bD = 1. - smoothstep(uDet.z * .84, uDet.z * .95, max(md.x, md.y)); vec4 dA = vec4(gn.rg, 0., 0.), dB = vec4(0., .5, 0., 0.); if (bD > 0.) { vec2 q = vWp.xz * uDet.w; dA = mix(dA, texture(tDA, q), bD); dB = mix(dB, texture(tDB, q), bD); }
vec3 N; N.xz = dA.rg * 2. - 1.; N.y = sqrt(max(.02, 1. - dot(N.xz, N.xz))); N = normalize(N); vec3 nz = texture(tNoise, vWp.xz / 97.).rgb, nf = texture(tNoise, vWp.xz / 13.).rgb; gNoise = nz.r; float slope = 1. - N.y, trail = dA.b, rockM = dA.a, soil = dB.r, off = (dB.g - .5) * 8.; sunVis = gn.a; ambVis = vec3(gn.b); if (uBack.x > 0.) { vec3 b = texture(tBack, uN).rgb; ambVis += uBack * mix(vec3(.10 * (1. - gn.b)), b * b, bN); }
#ifdef ULTRA
gP = bD * (1. - smoothstep(11., 21., dist)); { vec3 r = normalize(vWp - cameraPosition); float a = dot(r, N), b = dot(uSun, N); gR = (r - N * a) / max(-a, .24); gQ = (uSun - N * b) / max(b, .16); }
#endif
`;
const MIX = `float top = max(max(max(lb[0], lb[1]), max(lb[2], lb[3])), lb[4]) - .16; vec3 wc = vec3(0.), wn = vec3(0.); float ws = 1e-4; for (int i = 0; i < 5; i++) { float b = max(lb[i] - top, 0.); if (b > 0.) { wc += lc[i] * b; wn += ln[i] * b; ws += b; } } gC = wc / ws; wn /= ws;`;
// Ultra: fine crumbs close to the camera, the coarse gravel picture laid nearly five times as small
const CRUMBS = (where, id) => `
#ifdef ULTRA
{ float k = (1. - smoothstep(3.5, 10., dist)) * (${where}); if (k > .01) { vec2 q = wp.xz * 2.63; vec3 e = textureGrad(tAlb, vec3(q, ${id}.), pX * 2.63, pY * 2.63).rgb, f = textureGrad(tNrm, vec3(q, ${id}.), pX * 2.63, pY * 2.63).rgb; gC *= mix(vec3(1.), clamp(vec3(dot(e, vec3(.3, .5, .2)) / dot(uMean[${id}], vec3(.3, .5, .2))), .35, 2.2), .55 * k); wn.xy += (f.xy * 2. - 1.) * .75 * k; } }
#endif`;
// Genoa: streets and yards, terraced gardens, and the sea. The lanes of the course have their own surface, see js/city.js
// Tyre marks near the camera. The window stores the sideways distance to the line and the distance along it (4 m, wrapping), so four texels are read by hand to cross the wrap cleanly.
const TRACKS = `float tk = bD * (1. - smoothstep(12., 28., dist)) * (1. - smoothstep(.80, .98, abs(off))) * smoothstep(.22, .55, nf.g + .12); tk *= TRAIL; if (tk > .02) { ivec2 n = textureSize(tDB, 0), m = n - 1; vec2 p = vWp.xz * uDet.w * vec2(n) - .5, f = fract(p); ivec2 i = ivec2(floor(p)); vec4 a = texelFetch(tDB, i & m, 0), b = texelFetch(tDB, (i + ivec2(1, 0)) & m, 0), c = texelFetch(tDB, (i + ivec2(0, 1)) & m, 0), d = texelFetch(tDB, (i + 1) & m, 0);
  vec3 s = fract(vec3(b.a, c.a, d.a) - a.a + .5) - .5; vec2 r = vec2(b.g - a.g + d.g - c.g, c.g - a.g + d.g - b.g); r /= max(length(r), 1e-4); float lo = log2(max(length(pX), length(pY)) * 420.); vec3 h = vec3(off * .5 + .5, a.a + mix(mix(0., s.x, f.x), mix(s.y, s.z, f.x), f.y), 6.), tc = textureLod(tAlb, h, lo).rgb, tn = textureLod(tNrm, h, lo).rgb * 2. - 1.;
  gC *= mix(1., tc.g / .182, tk); gN = normalize(gN + vec3(r.x * tn.x + r.y * tn.y, 0., r.y * tn.x - r.x * tn.y) * 1.2 * tk); }`;
const SHADE = {
  rampage: `sat /= 1.6; trail = smoothstep(.02, .3, trail) * (1. - smoothstep(.45, 1.02, dB.b * 2.55 + (nf.r - .5) * .95 + (nf.b - .5) * .45)); float y = vWp.y + (nz.r - .5) * 7. + (nf.r - .5) * 1.2; float s1 = texture(tNoise, vec2(.37, y * .0085)).r, s2 = texture(tNoise, vec2(.71, y * .043)).g, s3 = texture(tNoise, vec2(.13, y * .19)).b, steep = smoothstep(.035, .22, slope);
float band = smoothstep(.40, .60, s1 * .45 + s2 * .38 + s3 * .17); sat = max(sat, vec3(.03)); float sl = dot(sat, vec3(.3, .5, .2)); vec3 tint = mix(sat, sat * mix(vec3(.80, .60, .48), vec3(1.22, 1.20, 1.16), band) * (.86 + .28 * s3), steep * .85); tint = mix(tint, tint * (.75 + .5 * nf.g), .6);
float wall = smoothstep(.20, .36, slope + (nf.g - .5) * .16) * (1. - trail), scree = smoothstep(.05, .15, slope + (nz.g - .5) * .12) * (1. - wall), slab = smoothstep(.54, .66, nz.g + rockM * .3) * (1. - scree) * (1. - wall); float free = 1. - max(trail, soil * .95);
vec3 wp = vWp;
#ifdef ULTRA
{ float g0 = trail * (1. - soil), g2 = free * (1. - scree) * (1. - wall) * (1. - slab), g3 = free * scree, g5 = free * slab, m = max(max(g0, soil), max(g2, max(g3, g5))); int id = m == g0 ? 0 : m == soil ? 1 : m == g2 ? 2 : m == g3 ? 3 : 5; float keep = smoothstep(.42, .75, m) * (1. - smoothstep(.2, .5, wall)), tile = gNoise; vec2 p = vWp.xz, v = gR.xz, s = gQ.xz;
  if (wall > .5) { vec3 a = abs(N); float k = smoothstep(.35, .65, a.x / (a.x + a.z + 1e-4)); id = 4; keep = smoothstep(.5, .8, wall) * smoothstep(.05, .5, abs(k - .5)); tile = floor(nz.b * 3.) / 9.; p = vec2(k < .5 ? vWp.x : vWp.z, -vWp.y); v = vec2(k < .5 ? gR.x : gR.z, -gR.y); s = vec2(k < .5 ? gQ.x : gQ.z, -gQ.y); } dig(id, keep, tile, p, v, s); wp += gR * gL.z; }
#endif
vec2 e2 = wp.xz; lay(0, 0, e2, pX, pY, trail * (1. - soil)); lay(1, 1, e2, pX, pY, soil); lay(2, 2, e2, pX, pY, free * (1. - scree) * (1. - wall) * (1. - slab)); lay(3, 3, e2, pX, pY, free * scree); lb[4] = 0.; if (slab * free > .01) lay(4, 5, e2, pX, pY, free * slab);
float core = exp(-off * off * 3.) * trail, rut = texture(tNoise, vec2(off * .55 + nf.r * .05, (vWp.x * .7 + vWp.z * .6) * .012)).b; vec3 tp = mix(tint, vec3(.50, .325, .215), .62) * (.88 + .30 * rut) * (1. + .10 * core), td = mix(vec3(.30, .150, .080), tint * .62, .35) * (.86 + .28 * nf.g);
lc[0] *= tp / uMean[0]; lc[1] *= td / uMean[1]; lc[2] *= tint / uMean[2]; lc[3] *= tint * .94 / uMean[3]; lc[4] *= tint * 1.04 / uMean[5]; ${MIX}${CRUMBS('1. - wall', 3)}
gN = normalize(N + vec3(wn.x, 0., wn.y) * 1.15); if (wall > .01) { vec3 a = abs(N); float k = smoothstep(.35, .65, a.x / (a.x + a.z + 1e-4)); vec2 u1 = vec2(wp.x, -wp.y), u2 = vec2(wp.z, -wp.y), y1 = vec2(pX.x, -dFdx(vWp.y)), y2 = vec2(pY.x, -dFdy(vWp.y)), y3 = vec2(pX.y, y1.y), y4 = vec2(pY.y, y2.y); vec3 c = vec3(0.), n = vec3(0.); float g = gNoise; gNoise = floor(nz.b * 3.) / 9.;
  if (k < .99) { lay(0, 4, u1, y1, y2, 1.); c += lc[0] * (1. - k); n += vec3(ln[0].x, -ln[0].y, 0.) * (1. - k); } if (k > .01) { lay(1, 4, u2, y3, y4, 1.); c += lc[1] * k; n += vec3(0., -ln[1].y, ln[1].x) * k; }
  vec3 m2 = texture(tAlb, vec3((k < .5 ? u1 : u2) / 23., 4.)).rgb, mn = texture(tNrm, vec3((k < .5 ? u1 : u2) / 23., 4.)).rgb * 2. - 1.; c = mix(uMean[4], c, .78); c *= (.62 + .38 * m2 / uMean[4]) * tint / uMean[4]; n += (k < .5 ? vec3(mn.x, -mn.y, 0.) : vec3(0., -mn.y, mn.x)) * .9; gC = mix(gC, c, wall); gN = normalize(mix(gN, normalize(N + n * 1.1), wall)); gNoise = g; }
${TRACKS.replace('TRAIL', 'trail * (1. - wall)')} gRough = .97 - .10 * core; diffuseColor.rgb = gC;
#ifdef ULTRA
sunVis *= gL.y; ambVis *= .50 + .62 * gL.x;
#endif
`,
  hardline: `sat /= 4.; float open = texture(tNoise, vWp.xz / 41.).g, fl = 1. - smoothstep(110., 260., dist), rk = smoothstep(.34, .48, slope + (nf.g - .5) * .2 + rockM * .5) * (1. - trail * (1. - rockM)); float er = dB.b * 2.55 + (nf.r - .5) * .9 + (nf.g - .5) * .45 + (nf.b - .5) * .35, fin = 1. - smoothstep(.80, 1.02, distance(vWp.xz, uEnd.xy) / uEnd.z + (nf.r - .5) * .5 + (nf.g - .5) * .2), t = max((1. - smoothstep(.62, 1.22, er)) * smoothstep(.02, .30, trail), fin), road = smoothstep(.93, .99, abs(dB.g - .5) * 2.) * smoothstep(.22, .55, trail + (nf.b - .5) * .25) * (1. - fin) * (1. - smoothstep(uRoad.z - 14., uRoad.z, distance(vWp.xz, uRoad.xy))), green = smoothstep(.50, .64, open * .6 + nf.r * .4) * (1. - t);
vec3 wp = vWp;
#ifdef ULTRA
{ float g0 = t * (1. - soil * (1. - fin)) * (1. - rk), g1 = t * soil * (1. - fin) * (1. - rk), g2 = (1. - t) * (1. - green) * (1. - rk) * (1. - road), g3 = green * (1. - rk), m = max(max(max(g0, g1), max(g2, g3)), max(rk, road)); dig(m == g0 ? 0 : m == g1 ? 1 : m == g2 ? 2 : m == g3 ? 3 : m == rk ? 4 : 5, smoothstep(.42, .75, m), gNoise, vWp.xz, gR.xz, gQ.xz); wp += gR * gL.z; }
#endif
vec2 e2 = wp.xz; if (fl > 0.) { lay(0, 0, e2, pX, pY, t * (1. - soil * (1. - fin)) * (1. - rk)); lay(1, 1, e2, pX, pY, t * soil * (1. - fin) * (1. - rk)); lay(2, 2, e2, pX, pY, (1. - t) * (1. - green) * (1. - rk) * (1. - road)); if (road > .02) lay(3, 5, e2, pX, pY, road * 1.4);
#ifdef ULTRA
else if (t > .5) lay(3, 5, e2, pX, pY, t * (1. - rk) * smoothstep(.40, .72, nf.b * .5 + nf.g * .3 + .35 * smoothstep(.25, 1., er)) * 1.1);
#endif
else lay(3, 3, e2, pX, pY, green * (1. - rk)); lay(4, 4, e2, pX, pY, rk); } else { for (int i = 0; i < 5; i++) { lb[i] = 0.; lc[i] = vec3(0.); ln[i] = vec3(0.); } lb[2] = 1.; }
float core = exp(-off * off * 2.6) * t, rut = texture(tNoise, vec2(off * .62 + nf.r * .06, (vWp.x * .7 + vWp.z * .6) * .014)).b; lc[0] = mix(vec3(dot(lc[0], vec3(.3, .5, .2))), lc[0], .80) * vec3(1.02, 1., 1.02) * (.80 + .42 * rut) * (.92 + .16 * nz.g) * (1. + .12 * core); lc[1] = mix(vec3(dot(lc[1], vec3(.3, .5, .2))), lc[1], .72) * (.95 + .55 * rut) * vec3(1.32, 1.22, 1.12); lc[2] *= .72 + .6 * nf.g; lc[3] *= .8 + .5 * nz.g;
#ifdef ULTRA
lc[0] = mix(vec3(dot(lc[0], vec3(.3, .5, .2))), lc[0], .72) * vec3(.50, .515, .50) * (.70 + .60 * nf.g) * (.84 + .32 * nz.b); lc[1] *= .80; if (t > .5 && road < .02) lc[3] *= vec3(.80, .74, .66);
#endif
${MIX}${CRUMBS('t * (1. - rk)', 5)}
gC = mix(sat, gC, fl); gN = normalize(N + vec3(wn.x, 0., wn.y) * 1.1 * fl); ${TRACKS.replace('TRAIL', 't * (1. - rk) * (1. - fin)')} float damp = t * soil * smoothstep(.50, .70, nf.r); gC *= 1. - .30 * damp; gRough = mix(.94, .62, damp); float gl = mix(1., max(smoothstep(3.4, 1.1, er), road) * .52 + .48, fl * step(.001, bD)); ambVis *= gl * mix(vec3(.90, .97, .80), vec3(1.), gl);
#ifndef ULTRA
sunVis *= gl; // Ultra has the real shadows of the trees instead
#endif
diffuseColor.rgb = gC;
#ifdef ULTRA
sunVis *= gL.y; ambVis *= .50 + .62 * gL.x;
#endif
`,
};
SHADE.genoa = `sat /= 2.; float fl = 1. - smoothstep(90., 230., dist), pv = mix(1. - smoothstep(.0, .025, sat.g - sat.r * .94), smoothstep(.35, .55, trail), step(.001, bD)), st = soil * pv, gd = 1. - pv, wall = max(smoothstep(.24, .40, slope + (nf.g - .5) * .12 + rockM * .22) * gd, smoothstep(.34, .48, slope) * pv); vec3 wp = vWp;
#ifdef ULTRA
dig(gd > .5 ? 3 : st > .5 ? 1 : 0, smoothstep(.5, .8, max(gd, pv)) * (1. - smoothstep(.2, .5, wall)), gNoise, vWp.xz, gR.xz, gQ.xz); wp += gR * gL.z;
#endif
vec2 e2 = wp.xz; for (int i = 0; i < 5; i++) { lb[i] = 0.; lc[i] = vec3(0.); ln[i] = vec3(0.); } lay(0, 0, e2, pX, pY, pv * (1. - st)); lay(1, 1, e2, pX, pY, st); lay(2, 3, e2, pX, pY, gd); lc[0] *= sat / uMean[0]; lc[1] *= mix(vec3(1.), sat / uMean[1], .5); lc[2] *= mix(vec3(1.), sat / uMean[3], .45) * (.80 + .45 * nz.g); ${MIX}
gC = mix(sat, gC, fl); gN = normalize(N + vec3(wn.x, 0., wn.y) * 1.1 * fl);
if (wall * fl > .01) { bool z = abs(N.x) > abs(N.z); float yx = -dFdx(vWp.y), yy = -dFdy(vWp.y); lay(0, 4, z ? vec2(wp.z, -wp.y) : vec2(wp.x, -wp.y), vec2(z ? pX.y : pX.x, yx), vec2(z ? pY.y : pY.x, yy), 1.); gC = mix(gC, lc[0], wall * fl); gN = normalize(mix(gN, normalize(N + (z ? vec3(0., -ln[0].y, ln[0].x) : vec3(ln[0].x, -ln[0].y, 0.))), wall * fl)); }
if (vWp.y < -1.05) { vec2 a = texture(tNoise, vWp.xz / 41. + uTime * vec2(.012, .007)).rg + texture(tNoise, vWp.xz / 13. - uTime * vec2(.02, .011)).gb - 1.; gC = mix(vec3(.007, .024, .035), sat * .5, .35); gN = normalize(vec3(a.x * .16, 1., a.y * .16)); gRough = .16; sunVis = 1.; ambVis = vec3(1.); }
diffuseColor.rgb = gC;
#ifdef ULTRA
sunVis *= gL.y; ambVis *= .50 + .62 * gL.x;
#endif
`;
// Leogang: ochre slope dirt, dark earth in the woods, pasture, light gravel, needle floor. The near map says which is where: its colours are painted from the maps, its alpha is the forest
SHADE.leogang = `sat /= 2.; vec3 nc = texture(tNoise, vWp.xz / 3.3).rgb, nd = texture(tNoise, vWp.xz / .85).rgb; sat = mix(sat, mix(vec3(.050, .070, .027), vec3(.080, .079, .078), smoothstep(.44, .60, nf.r * .55 + nz.b * .45)), .88 * smoothstep(120., 320., dist) * smoothstep(.055, .11, min(sat.r, min(sat.g, sat.b))) * smoothstep(150., 95., vWp.y)); /* gardens and asphalt in the village, which the maps show as one light patch */ float wood = texture(tNearC, uN).a * bN, fl = 1. - smoothstep(90., 230., dist), er = dB.b * 2.55 * mix(1.30, 1., max(soil, rockM)) + (nf.r - .5) * .9 + (nf.g - .5) * .45 + (nf.b - .5) * .35, t = (1. - smoothstep(.44, 1.50, er + (nc.r - .5) * .75 + (nc.g - .5) * .35)) * smoothstep(.02, .30, trail) /* tufts thin out into the dirt, dirt runs out into the turf */, dry = smoothstep(.0, .02, sat.r - sat.g * .985) * smoothstep(.10, .17, sat.r), ochre = smoothstep(.30, .42, (sat.r - sat.b) / max(sat.r, .01)), bank = smoothstep(.31, .50, slope + (nf.g - .5) * .20 + (nc.r - .5) * .20 + (nd.r - .5) * .34) * mix(smoothstep(.42, .55, slope) * .7, .45 + .75 * smoothstep(.35, .62, nf.b), bD * (1. - smoothstep(1.5, 2.7, er))), far = smoothstep(120., 320., dist), tr = (1. - smoothstep(-.007, .007, sat.g - .070 + (nf.r - .5) * .030 + (nz.g - .5) * .022)) * far;
float gv = mix(smoothstep(.32, .60, dry * (1. - ochre) + (nf.g - .5) * .30 + (nc.b - .5) * .34), smoothstep(.30, .70, rockM + (nf.b - .5) * .3), smoothstep(.3, .7, t)), worn = max(dry * ochre * smoothstep(.30, .70, nc.g * .6 + nf.r * .4) * .85, bank * .85) * (1. - t) * (1. - gv), rest = (1. - t) * (1. - gv) * (1. - worn), g0 = t * (1. - soil) * (1. - gv) + worn * (1. - wood), g1 = t * soil * (1. - gv) + worn * wood, g2 = rest * (1. - smoothstep(.30, .60, wood + (nf.r - .5) * .5)), g4 = rest - g2; vec3 wp = vWp;
#ifdef ULTRA
{ float m = max(max(max(g0, g1), max(g2, gv)), g4); dig(m == g0 ? 0 : m == g1 ? 1 : m == g2 ? 2 : m == gv ? 3 : 4, smoothstep(.42, .75, m), gNoise, vWp.xz, gR.xz, gQ.xz); wp += gR * gL.z; }
#endif
vec2 e2 = wp.xz; if (fl > 0.) { lay(0, 0, e2, pX, pY, g0); lay(1, 1, e2, pX, pY, g1); float zo = dist > 58. + 40. * nf.r ? .21 : dist > 20. + 18. * nf.r ? .46 : 1.; /* from afar the same tufts drawn larger and bent a little, or their repetition shows */ lay(2, 2, e2 * zo + (zo < 1. ? nz.rg * 8. + nf.gb * 1.5 : vec2(0.)), pX * zo, pY * zo, g2); lay(3, 3, e2, pX, pY, gv); lay(4, 4, e2, pX, pY, g4); } else for (int i = 0; i < 5; i++) { lb[i] = i == 2 ? 1. : 0.; lc[i] = vec3(0.); ln[i] = vec3(0.); }
if (far > .001) { vec3 a = texture(tNoise, vWp.xz / 53.).rgb, b = texture(tNoise, vWp.xz / 211.).rgb, w = texture(tNoise, vWp.xz / 900.).rgb - .5; float h = vWp.y + .16 * vWp.x + 260. * w.r + 90. * (b.r - .5); vec3 c = texture(tNoise, vec2((vWp.x + vWp.z * .4) / 260. + w.g, h / 210.)).rgb, d = texture(tNoise, vec2((vWp.x - vWp.z * .5) / 74., (vWp.y + 70. * (b.g - .5)) / 92.)).rgb; vec2 k = (a.rg - .5) * .5 + (b.gb - .5) * .35; vec3 an = abs(N); vec3 fir = 3. * mix(texture(tFirs, vec2(vWp.x, .57 * vWp.z * (N.z < -.05 ? -1. : 1.) - .82 * vWp.y) / 80.).rgb, texture(tFirs, vec2(vWp.z + 31., .57 * vWp.x * (N.x < -.05 ? -1. : 1.) - .82 * vWp.y) / 80.).rgb, smoothstep(.35, .65, an.x / (an.x + an.z + 1e-4))); /* seen at 35 degrees from the side a slope faces: neither stretched on gentle ground nor on steep */ float cliff = smoothstep(.10, .20, sat.r) * smoothstep(.10, .30, slope) * far; N = normalize(N + vec3(0., .55, 0.) * far * (1. - cliff) + vec3(k.x, .75, k.y) * tr + (vec3(c.r, c.b * .7, c.g) + vec3(d.g, d.r * .7, d.b) - vec3(1., .7, 1.)) * 1.25 * cliff); sat *= mix(vec3(1.), fir * vec3(.21, .33, .34) * max(.45, .88 + .7 * (a.b - .5) + 1.0 * (b.r - .5)), tr) * mix(1., .90 + .2 * a.g, far) * mix(1., clamp(.97 + .9 * (c.g - .5) + 1.6 * (d.r - .5), .5, 1.3), cliff); } // far away the maps are too coarse: rank upon rank of spruces for the woods (tools/firs.py), ledges and cracks for the limestone
float core = exp(-off * off * 2.6) * t, rut = texture(tNoise, vec2(off * .62 + nf.r * .06, (vWp.x * .7 + vWp.z * .6) * .014)).b; lc[0] = mix(vec3(dot(lc[0], vec3(.3, .55, .15))), lc[0], .84) * vec3(.82, .79, .70) * (.76 + .48 * nc.b) * mix(1., .72, smoothstep(.54, .74, nf.b)) * (.80 + .40 * rut) * (.90 + .20 * nz.g) * (1. + .10 * core); lc[0] *= mix(vec3(.60, .60, .60) * (.70 + .60 * nc.r), vec3(1.), smoothstep(.0, .5, t)); /* bare earth on the banks is darker and patchy, only the ridden line is bleached */ lc[1] = mix(vec3(dot(lc[1], vec3(.3, .55, .15))), lc[1], .78) * (.78 + .36 * rut) * (.84 + .30 * nc.g); { float straw = smoothstep(.47, .66, nf.b * .5 + nz.r * .25 + nc.r * .25), trod = (1. - smoothstep(1.0, 3.0, er)) * step(.001, bD); lc[2] *= mix(vec3(1.), sat / uMean[2], .62) * (.84 + .32 * nf.g) * vec3(1.13, 1.20, 1.13) * mix(vec3(1.12, 1.08, 1.0), vec3(1.72, 1.26, .84), clamp(.62 * straw + trod * (.25 + .7 * nc.g), 0., .85)); } /* sunburnt tips and straw between the green, worn beside the track */ lc[3] *= mix(vec3(.68, .67, .655), sat / uMean[3], .30 * (1. - t)) * (.80 + .40 * nf.g) * (.70 + .60 * nz.b); lc[4] *= .80 + .40 * nz.g; ${MIX}${CRUMBS('max(t, gv)', 3)}
gC = mix(sat, gC, fl); gN = normalize(N + vec3(wn.x, 0., wn.y) * 1.1 * fl); ${TRACKS.replace('TRAIL', 't * (1. - .55 * gv)')} float damp = t * soil * smoothstep(.55, .75, nf.r); gC *= 1. - .22 * damp; gRough = mix(.95, .74, damp);
#ifdef ULTRA
sunVis = mix(1., sunVis, smoothstep(45., 75., dist)) * gL.y; ambVis *= .50 + .62 * gL.x; // close by, the trees throw real shadows
#endif
sunVis *= mix(1., mix(.22, 1., smoothstep(.40, .58, texture(tNoise, vWp.xz / 6400. + uTime * vec2(.0013, .0009)).r)), smoothstep(400., 1100., dist)); // cloud shadows drift over the mountains, never over the track
diffuseColor.rgb = gC;
`;
// Redwoods: a line ridden hard and pale, dark loam on everything a shovel has touched, needle floor with carpets of sorrel, raw earth where the slope was cut
SHADE.redwood = `sat /= 3.; vec3 nc = texture(tNoise, vWp.xz / 3.3).rgb; float fl = 1. - smoothstep(100., 240., dist), er = dB.b * 2.55 + (nf.r - .5) * .9 + (nf.g - .5) * .45 + (nc.b - .5) * .50, t = (1. - smoothstep(.55, 1.30, er)) * smoothstep(.02, .30, trail) * (1. - smoothstep(.40, .56, slope)) /* upright faces are cut earth, ridden or not */, road = smoothstep(.93, .99, abs(dB.g - .5) * 2.) * smoothstep(.22, .55, trail + (nf.b - .5) * .25) * (1. - t), core = exp(-off * off * 1.1), rk = smoothstep(.45, .75, rockM + (nf.g - .5) * .5) * (1. - t), bank = max(road, smoothstep(.15, .30, slope + (nf.g - .5) * .10 + (nc.r - .5) * .10) * (1. - t) * (1. - rk) * step(.001, bD)), loam = smoothstep(.30, .62, soil + (nf.b - .5) * .45 + (nc.g - .5) * .30 - .34 * core * (1. - smoothstep(.62, .95, soil))), rest = (1. - t) * (1. - bank) * (1. - rk), green = smoothstep(.50, .60, nz.g * .45 + nf.r * .55) * rest;
vec3 wp = vWp;
#ifdef ULTRA
{ float g0 = t * (1. - loam), g1 = t * loam, g2 = rest - green, m = max(max(max(g0, g1), max(g2, green)), max(rk, bank)); dig(m == g0 ? 0 : m == g1 ? 1 : m == g2 ? 2 : m == green ? 3 : m == rk ? 4 : 5, smoothstep(.42, .75, m), gNoise, vWp.xz, gR.xz, gQ.xz); wp += gR * gL.z; }
#endif
vec2 e2 = wp.xz; if (fl > 0.) { lay(0, 0, e2, pX, pY, t * (1. - loam)); lay(1, 1, e2, pX, pY, t * loam); lay(2, 2, e2, pX, pY, rest - green); lay(3, 3, e2, pX, pY, green); if (rk > bank) lay(4, 4, e2, pX, pY, rk); else lay(4, 5, e2, pX, pY, bank); } else for (int i = 0; i < 5; i++) { lb[i] = i == 2 ? 1. : 0.; lc[i] = vec3(0.); ln[i] = vec3(0.); }
float rut = texture(tNoise, vec2(off * .62 + nf.r * .06, (vWp.x * .7 + vWp.z * .6) * .014)).b; lc[0] *= (.74 + .44 * rut) * (.90 + .20 * nz.g) * (1. + .14 * core * t); lc[1] *= (.80 + .40 * rut) * (.84 + .32 * nc.g); lc[2] *= (.66 + .62 * nf.g) * (.86 + .28 * nz.b); lc[3] *= .78 + .46 * nz.b; lc[4] *= .80 + .40 * nf.b; ${MIX}${CRUMBS('t * (1. - .4 * loam)', 5)}
gC = mix(sat, gC, fl); gN = normalize(N + vec3(wn.x, 0., wn.y) * 1.1 * fl); ${TRACKS.replace('TRAIL', 't')} float damp = t * loam * smoothstep(.52, .72, nf.r); gC *= 1. - .22 * damp; gRough = mix(.94, .66, damp);
diffuseColor.rgb = gC;
#ifdef ULTRA
sunVis *= gL.y; ambVis *= .50 + .62 * gL.x;
#endif
`;
// High Timber: the same ground in a wetter place. Moss closes over most of what nobody rides on, and creeps up the cut banks
SHADE.timber = SHADE.redwood.replace('green = smoothstep(.50, .60, nz.g * .45 + nf.r * .55) * rest;', 'green = smoothstep(.41, .53, nz.g * .45 + nf.r * .55 + .10 * smoothstep(.9, 2.2, er)) * rest;').replace('bank = max(road,', 'bank = (1. - .85 * smoothstep(.44, .60, nz.b * .5 + nf.g * .5)) * max(road,')
  .replace('lc[0] *= (.74 + .44 * rut) * (.90 + .20 * nz.g) * (1. + .14 * core * t);', 'lc[0] *= (1.04 + .60 * rut) * (.90 + .20 * nz.g) * (1. + .30 * core * t);').replace('lc[3] *= .78 + .46 * nz.b;', 'lc[3] *= (.70 + .60 * nz.b) * mix(vec3(1.), vec3(1.22, 1.08, .80), smoothstep(.45, .65, nf.b));').replace('lc[1] *= (.80 + .40 * rut) * (.84 + .32 * nc.g);', 'lc[1] = mix(vec3(dot(lc[1], vec3(.3, .5, .2))), lc[1], .62) * (.72 + .36 * rut) * (.84 + .32 * nc.g);');
const cut = (p, n) => Array.from({ length: p.w / n * p.h / n }, (_, i) => { const d = new Uint8Array(n * n * 4), x = i % (p.w / n) * n, y = (i / (p.w / n) | 0) * n; for (let j = 0; j < n; j++) d.set(p.d.subarray(((y + j) * p.w + x) * 4, ((y + j) * p.w + x + n) * 4), j * n * 4); return { w: n, h: n, d }; }); // a sheet into its pictures
export async function groundLook(R, J, ground, base, quality, onProgress) {
  const T = J.terrain, name = J.name, ids = LAYERS[name], P = u => pixels(base + 'assets/' + u); small = !!quality.small; let n = 0; const tick = p => p.then(v => (onProgress(++n / 21), v));
  const [L, C, A, B, noise] = await Promise.all([Promise.all(['near', 'mid', 'far'].map(k => tick(P(`map/${name}_${k}_l.webp`)))), Promise.all(['near', 'mid', 'far'].map(k => tick(P(`map/${name}_${k}_c.webp`)))), ...['c', 'n'].map(c => small ? tick(P(`tex/${name}_${c}_s.webp`)).then(p => cut(p, 512)) : Promise.all(ids.map(k => tick(P(`tex/${k}_${c}.webp`))))), tick(P('tex/noise.webp'))]);
  const arr = (list, srgb) => { const w = list[0].w, d = new Uint8Array(w * w * 4 * list.length); list.forEach((p, i) => d.set(p.d, i * w * w * 4)); const t = new THREE.DataArrayTexture(d, w, w, list.length); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = quality.aniso; t.needsUpdate = true; return once(t); };
  const mean = A.map(p => { const s = [0, 0, 0]; let k = 0; for (let i = 0; i < p.d.length; i += 4 * 61, k++) for (let c = 0; c < 3; c++) s[c] += lin(p.d[i + c] / 255); return new THREE.Vector3(...s.map(v => v / k)); });
  if (name === 'leogang') for (let i = 0; i < C[0].d.length; i += 4) C[0].d[i + 3] = L[0].d[i + 2]; // the forest travels in the alpha of the colours
  if (name === 'genoa' || name === 'leogang') { const t = U.tSky.value = tex2(await P(`map/${name}_sky.webp`), { aniso: 1 }); t.wrapS = THREE.RepeatWrapping; }
  U.tNear.value = gridTex(T.near, L[0]); U.uNear.value.copy(org(T.near)); U.tNoise.value = tex2(noise, { repeat: true, aniso: 1 });
  // 25 cm detail that follows the rider: normals, trail masks and the sideways distance to the racing line
  const N = quality.detail, q = .25, nn = [0, 0, 0], at = lineIndex(J.lines), by = v => v * 255 + .5 | 0;
  const wA = new Window2D(R, N, 1, 4, false, (l, x, z, w, h, o) => { for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k += 4) { const X = (x + i + .5) * q, Z = (z + j + .5) * q; T.hn(X, Z, nn); o[k] = by(nn[0] * .498 + .5); o[k + 1] = by(nn[2] * .498 + .5); o[k + 2] = by(T.mask(X, Z, 0)); o[k + 3] = by(T.mask(X, Z, 1)); } });
  const wB = new Window2D(R, N, 1, 4, false, (l, x, z, w, h, o) => { for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k += 4) { const X = (x + i + .5) * q, Z = (z + j + .5) * q, m = T.mask(X, Z, 0); o[k] = by(T.mask(X, Z, 2)); const d = at(X, Z); o[k + 1] = Math.max(0, Math.min(255, d * 31.875 + 127.5)); o[k + 2] = J.alps && J.plan.top(X, Z) ? 0 /* no grass creeps in from the edge where it is dark */ : Math.min(255, Math.abs(d) / at.w * 100); o[k + 3] = at.s / 4 % 1 * 255; } });
  const u = { ...ground.u, tNearC: { value: once(tex2(C[0], { srgb: true })) }, tMid: { value: gridTex(T.mid, L[1]) }, tMidC: { value: once(tex2(C[1], { srgb: true })) }, tFar: { value: gridTex(T.far, L[2]) }, tFarC: { value: once(tex2(C[2], { srgb: true })) }, uMid: { value: org(T.mid) }, uFar: { value: org(T.far) }, tDA: { value: wA.tex }, tDB: { value: wB.tex }, uDet: { value: new THREE.Vector4(0, 0, N * q / 2, 1 / (N * q)) }, tAlb: { value: arr(A, true) }, uRoad: { value: (() => { for (const L of J.lines) for (const f of L.feats) if (f.site === 'road') return new THREE.Vector3(L.x[f.i0 + 18], L.z[f.i0 + 18], 78); return new THREE.Vector3(1e6, 1e6, 1); })() }, uEnd: { value: (L => new THREE.Vector3(L.x[L.n - 18], L.z[L.n - 18], 17))(J.lines[0]) }, tNrm: { value: arr(B, false) }, uMean: { value: mean.slice(0, 6) }, uTile: { value: TILE[name] }, uDeep: { value: DEEP[name] }, ...(name === 'leogang' && { tFirs: { value: tex2(await P('tex/firs.webp'), { srgb: true, repeat: true, aniso: 4 }) } }) };
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); if (quality.hq) m.defines = { ...m.defines, HQ: 1 };
  patch(m, { key: 'ground-' + name + (quality.hq ? 'h' : ''), uniforms: u, vertPars: GROUND_VERT.pars, vertBegin: GROUND_VERT.begin, normalBegin: 'vec3 objectNormal = vec3(0., 1., 0.);', normal: 1, pars: COMMON + (name === 'leogang' ? '\nuniform sampler2D tFirs;' : ''), map: HEAD + SHADE[name], rough: 'float roughnessFactor = gRough;', nrm: 'normal = normalize((viewMatrix * vec4(gN, 0.)).xyz);' });
  const d = new THREE.MeshDepthMaterial(); d.side = THREE.DoubleSide; d.onBeforeCompile = s => { Object.assign(s.uniforms, ground.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + GROUND_VERT.pars).replace('#include <begin_vertex>', GROUND_VERT.begin); };
  const mesh = new THREE.Mesh(ground.geo, m), cast = new THREE.Mesh(ground.castGeo, m); mesh.receiveShadow = cast.castShadow = true; mesh.frustumCulled = cast.frustumCulled = false; mesh.renderOrder = 5; /* last of all solid things: what they hide needs no painting, and nothing is as expensive to paint as the ground */ cast.customDepthMaterial = d; cast.layers.set(1); mesh.add(cast);
  return { mesh, land: { l: L[0], c: C[0] }, arrays: { alb: u.tAlb, nrm: u.tNrm, near: u.tNearC, mean: mean[5], dust: mean[0], all: mean }, u, follow(p) { const s = 4 /* a metre at a time: in larger steps one picture in ten took twice as long */, x = Math.round(p.x / q / s) * s, z = Math.round(p.z / q / s) * s; if (wA.move(0, x - N / 2, z - N / 2)) { wB.move(0, x - N / 2, z - N / 2); u.uDet.value.x = x * q; u.uDet.value.y = z * q; } } };
}
export function lineIndex(lines) { // signed distance to the nearest ridden line, 4 m either side (gaps are skipped, tabletops are not); samples hashed into 4 m cells
  const H = new Map(), K = (a, b) => (a + 4096) * 8192 + b + 4096; for (const L of lines) for (let i = 0; i < L.n - 1; i++) if (L.on[i] || L.feats.some(f => f.tab && !f.site && i > f.i0 && i < f.iL)) { const k = K(Math.floor(L.x[i] / 4), Math.floor(L.z[i] / 4)); if (!H.has(k)) H.set(k, []); H.get(k).push(L, i); }
  const f = (x, z) => { f.w = 1.5; f.s = 0; const a = Math.floor(x / 4), b = Math.floor(z / 4); let best = 1e9, o = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const c = H.get(K(a + i, b + j)); if (c) for (let k = 0; k < c.length; k += 2) { const L = c[k], n = c[k + 1], dx = x - L.x[n], dz = z - L.z[n], d = dx * dx + dz * dz; if (d < best) { best = d; f.w = L.w[n]; const tx = L.x[n + 1] - L.x[n], tz = L.z[n + 1] - L.z[n]; f.s = (n + (dx * tx + dz * tz) / (tx * tx + tz * tz || 1)) * L.ds; const c = (dx * -tz + dz * tx) / (Math.hypot(tx, tz) || 1), e = Math.sqrt(d) - .3; o = Math.abs(c) > e ? c : c < 0 ? -e : e; } } } return o; }; return f;
}
