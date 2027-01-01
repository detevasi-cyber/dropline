// Small PNG reader for data images (8 bits, not interlaced). Canvas is no use here: some browsers add noise to what it gives back.
export const inflate = async u => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
async function open(b, colour) { // 2: red, green and blue, 0: grey. r: the rows as they are in the file, each behind one byte that says how it was filtered
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), parts = []; let o = 8, w = 0, h = 0;
  while (o < b.length) { const n = v.getUint32(o), t = String.fromCharCode(...b.subarray(o + 4, o + 8)); if (t === 'IHDR') { w = v.getUint32(o + 8); h = v.getUint32(o + 12); if (b[o + 16] !== 8 || b[o + 17] !== colour) throw new Error('unexpected PNG type'); } else if (t === 'IDAT') parts.push(b.subarray(o + 8, o + 8 + n)); o += 12 + n; }
  const z = new Uint8Array(parts.reduce((s, p) => s + p.length, 0)); let k = 0; for (const p of parts) { z.set(p, k); k += p.length; } return { w, h, r: await inflate(z) };
}
export async function png(b) {
  const { w, h, r } = await open(b, 2), S = w * 3, d = new Uint8Array(S * h);
  for (let y = 0; y < h; y++) { const f = r[y * (S + 1)], i = y * (S + 1) + 1, p = y * S;
    for (let x = 0; x < S; x++) { const a = x > 2 ? d[p + x - 3] : 0, u = y ? d[p + x - S] : 0; let q = 0; if (f === 1) q = a; else if (f === 2) q = u; else if (f === 3) q = a + u >> 1; else if (f === 4) { const c = x > 2 && y ? d[p + x - S - 3] : 0, e = a + u - c, A = Math.abs(e - a), B = Math.abs(e - u), C = Math.abs(e - c); q = A <= B && A <= C ? a : B <= C ? u : c; } d[p + x] = r[i + x] + q; } }
  return { w, h, d };
}
// Heights, as whole numbers. tools/heights.py stores only how far each one is off from what its left, upper and upper left neighbour in the same square of q by q suggest: 40 % less to download than the heights themselves, and the same to the last digit
export async function heights(b, q = 65536) {
  const { w, h: H, r } = await open(b, 0), h = H / 3, n = (w + 1) * h, A = r.subarray(0, n), B = r.subarray(n, 2 * n), C = r.subarray(2 * n), v = new Int32Array(w * h);
  for (let y = 0, i = 0; y < h; y++) { const up = y % q ? w : 0, o = y + 1; /* every row begins with a 0 */ for (let x = 0; x < w; x += q) for (let left = 0, corner = 0, e = i + Math.min(q, w - x); i < e; i++) { const u = A[i + o] | B[i + o] << 8 | C[i + o] << 16, top = up ? v[i - up] : 0; v[i] = left += (u & 1 ? ~(u >> 1) : u >> 1) + top - corner; corner = top; } } return { w, h, v };
}
