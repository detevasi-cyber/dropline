// The streets of Genoa, metre by metre: what the ride is paved with and what stands on either side. Shared by the course builder and the game.
// A section: [from metre, paving, metres from one stone edge to the next, their height, left side, right side]. A side: [what, height above the paving, distance from the ridden width].
export const at = (S, s) => { let i = S.length - 1; while (i && S[i][0] > s) i--; return i; };
export function step(S, s) { // stepped lanes: how far the paving stands above (below 0) an even slope at metre s. Each tread lies flatter than the lane and ends in a small drop
  const i = at(S, s), [a, , t, r] = S[i]; if (!t) return 0; const b = S[i + 1]?.[0] ?? 1e9, k = Math.max(0, Math.min(1, (s - a) / 2, (b - s) / 2)); return r * k * (((s - a) / t) % 1 - .5);
}
