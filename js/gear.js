// What the shop sells, and what the rider ends up wearing. Prices are in cogs, the bikes in the order of their real prices. Bikes ride with their real weight and travel.
import { BIKE } from './physics.js'; import { mountBuilt, lookOf, LOOK } from './parts.js';
const rgb = h => [16, 8, 0].map(s => ((h >> s & 255) / 255) ** 2.2);
// patterns, painted by js/actor.js
const VENUE = 0, PLAIN = 1, HOOPS = 2, BAND = 3, FADE = 4, PLAID = 5, CAMO = 6, CHECK = 7, BOLT = 8, HALVES = 9, DOTS = 10, FLAMES = 11, DENIM = 12, STRIPE = 13, BONES = 14, KNEES = 15, TOPO = 16, RAYS = 17, SLASH = 18, GRID = 19, PEAKS = 20, WAVES = 21, CARBON = 21, FLAKE = 22, RAGLAN = 23, DYE = 24, SPLASH = 25, CORD = 26, SLEEVES = 27, wear = (p, a, b = a) => [p, rgb(a), rgb(b)];
export const SHOP = {
  bike: [ // name, weight and travel as published by the maker or measured in a test
    { id: 'own', name: 'Your own build', cost: 0, look: {} }, // put together in the workshop: js/parts.js says what it weighs and looks like
    { id: 'house', name: 'House bike', cost: 0, about: 'The one everyone starts on', kg: 17.5, mm: 200, look: LOOK.house },
    { id: 'sender', name: 'Canyon Sender CFR', cost: 1800, about: 'Carbon frame, high pivot', kg: 18.5, mm: 200, look: LOOK.sender },
    { id: 'tues', name: 'YT Tues Core 4', cost: 2000, about: 'Carbon frame, four-bar rear', kg: 16.7, mm: 200, look: LOOK.tues },
    { id: 'session', name: 'Trek Session', cost: 2200, about: 'Alloy frame, high pivot', kg: 17.9, mm: 200, look: LOOK.session },
    { id: 'supreme', name: 'Commencal Supreme DH V5', cost: 2400, about: 'Alloy frame, high pivot, six-bar rear', kg: 18.5, mm: 220, look: LOOK.supreme },
    { id: 'summum', name: 'Mondraker Summum RR', cost: 2600, about: 'Alloy frame, shock squeezed from both ends', kg: 17.8, mm: 200, look: LOOK.summum },
    { id: 'demo', name: 'Specialized Demo Race', cost: 2900, about: 'Alloy frame, shock low in the middle', kg: 17.5, mm: 200, look: LOOK.demo },
    { id: 'glory', name: 'Giant Glory Advanced', cost: 3000, about: 'Carbon frame, two short links', kg: 17, mm: 200, look: LOOK.glory },
    { id: 'rallon', name: 'Orbea Rallon DH', cost: 3200, about: 'Carbon frame, upright shock', kg: 16.8, mm: 200, look: LOOK.rallon },
    { id: 'gambler', name: 'Scott Gambler RC', cost: 3600, about: 'Carbon frame, shock hidden inside', kg: 16.8, mm: 210, look: LOOK.gambler },
    { id: 'v10', name: 'Santa Cruz V10', cost: 3800, about: 'Carbon frame, twin-link rear', kg: 16.6, mm: 208, look: LOOK.v10 },
    { id: 'a200', name: 'Atherton A.200', cost: 4200, about: 'Carbon tubes in printed titanium lugs', kg: 16.3, mm: 200, look: LOOK.a200 },
  ],
  jersey: [
    { id: 'venue', name: 'Venue colours', cost: 0 }, { id: 'hoops', name: 'Hoops', cost: 150, look: wear(HOOPS, 0x1c3a70, 0xf1eee5) }, { id: 'band', name: 'Chest band', cost: 180, look: wear(BAND, 0x2b2e33, 0xf26a2e) }, { id: 'dusk', name: 'Dusk', cost: 260, look: wear(FADE, 0x27307a, 0xf58a4b) },
    { id: 'plaid', name: 'Red plaid', cost: 320, look: wear(PLAID, 0xb8281f, 0x1a1a1c) }, { id: 'fern', name: 'Fern camo', cost: 380, look: wear(CAMO, 0x71805a, 0x2c3828) }, { id: 'finish', name: 'Finish flag', cost: 450, look: wear(CHECK, 0xf2f0ea, 0x161617) }, { id: 'bolt', name: 'Bolt', cost: 520, look: wear(BOLT, 0x15181f, 0xf6c61e) },
    { id: 'raglan', name: 'Coloured sleeves', cost: 160, look: wear(RAGLAN, 0xe9e7e0, 0x20262e) }, { id: 'slash', name: 'Slash', cost: 280, look: wear(SLASH, 0xd8362a, 0x1b2f52) }, { id: 'waves', name: 'Waves', cost: 300, look: wear(WAVES, 0x0e7c86, 0xe9f0e6) }, { id: 'rays', name: 'Sun rays', cost: 360, look: wear(RAYS, 0xf0a51f, 0xc93a22) },
    { id: 'topo', name: 'Contour lines', cost: 420, look: wear(TOPO, 0x17392f, 0xcfe0a8) }, { id: 'peaks', name: 'Mountain range', cost: 480, look: wear(PEAKS, 0xf07a2e, 0x2a2148) }, { id: 'lilac', name: 'Lilac fade', cost: 260, look: wear(FADE, 0x8a6bc9, 0xf2d7e6) }, { id: 'grid', name: 'Night grid', cost: 560, look: wear(GRID, 0x160a2b, 0xff3d9a) },
    { id: 'sleeves', name: 'Striped sleeves', cost: 240, look: wear(SLEEVES, 0xece7da, 0x1c1c1f) }, { id: 'half', name: 'Half and half', cost: 290, look: wear(HALVES, 0x1f5c4a, 0xe9e3d2) }, { id: 'dye', name: 'Tie-dye', cost: 400, look: wear(DYE, 0x2456c8, 0xf4efe2) }, { id: 'splash', name: 'Paint splash', cost: 460, look: wear(SPLASH, 0x1f2228, 0xf0c33c) },
  ],
  trousers: [
    { id: 'venue', name: 'Venue colours', cost: 0 }, { id: 'black', name: 'Blackout', cost: 120, look: wear(PLAIN, 0x1a1b1e) }, { id: 'sand', name: 'Sand', cost: 160, look: wear(KNEES, 0xb79f77, 0x4b4336) }, { id: 'denim', name: 'Denim', cost: 220, look: wear(DENIM, 0x3b4c66, 0x8d9db3) }, { id: 'race', name: 'Race stripe', cost: 260, look: wear(STRIPE, 0xebe9e2, 0xc8281f) }, { id: 'camo', name: 'Desert camo', cost: 340, look: wear(CAMO, 0xb09b72, 0x5c5038) },
    { id: 'royal', name: 'Royal blue', cost: 180, look: wear(PLAIN, 0x1c3fb0) }, { id: 'ice', name: 'White', cost: 200, look: wear(PLAIN, 0xe8e7e2) }, { id: 'olive', name: 'Olive', cost: 170, look: wear(KNEES, 0x55603a, 0x23281a) }, { id: 'ember', name: 'Ember stripe', cost: 280, look: wear(STRIPE, 0x17181b, 0xff5a14) }, { id: 'ridge', name: 'Contour lines', cost: 380, look: wear(TOPO, 0x1d2126, 0x5fae9c) },
    { id: 'cargo', name: 'Khaki cargo', cost: 190, look: wear(PLAIN, 0x7d6f4d) }, { id: 'cord', name: 'Brown corduroy', cost: 250, look: wear(CORD, 0x6e4a2c, 0x402a18) }, { id: 'painter', name: 'Painter', cost: 320, look: wear(SPLASH, 0xe4ddcb, 0x2a6fb0) },
  ],
  helmet: [
    { id: 'venue', name: 'Venue colours', cost: 0 }, { id: 'pearl', name: 'Pearl', cost: 180, look: wear(PLAIN, 0xf3f1ea, 0xd9d6cc) }, { id: 'dots', name: 'Polka dots', cost: 260, look: wear(DOTS, 0xd2261d, 0xf6f4ee) }, { id: 'halves', name: 'Two halves', cost: 300, look: wear(HALVES, 0x15171b, 0x26bcb0) }, { id: 'flames', name: 'Flames', cost: 480, look: wear(FLAMES, 0x0f1012, 0xff5a0a) },
    { id: 'stripes', name: 'Racing stripes', cost: 240, look: wear(STRIPE, 0x123a7c, 0xf2f0ea) }, { id: 'lines', name: 'Contour lines', cost: 340, look: wear(TOPO, 0xf0eee6, 0x1f6f5e) }, { id: 'check', name: 'Finish flag', cost: 320, look: wear(CHECK, 0xf4f2ec, 0x141416) }, { id: 'range', name: 'Mountain range', cost: 380, look: wear(PEAKS, 0xf2a03a, 0x24345c) }, { id: 'flake', name: 'Metal flake', cost: 520, look: wear(FLAKE, 0x8a1020, 0x8a1020) }, { id: 'carbon', name: 'Bare carbon', cost: 640, look: wear(CARBON, 0x25262a, 0xe0a920) },
  ],
  gloves: [{ id: 'venue', name: 'Venue colours', cost: 0 }, { id: 'red', name: 'Red', cost: 80, look: wear(PLAIN, 0xc0281f, 0x1a1a1c) }, { id: 'lime', name: 'Lime', cost: 90, look: wear(PLAIN, 0xa9d62b, 0x1a1a1c) }, { id: 'bones', name: 'Bones', cost: 200, look: wear(BONES, 0x141517, 0xf0ede3) }, { id: 'white', name: 'White', cost: 90, look: wear(PLAIN, 0xe6e4dd, 0x2a2c30) }, { id: 'blue', name: 'Blue', cost: 90, look: wear(PLAIN, 0x1f4fc4, 0xe9e7e0) }, { id: 'sunset', name: 'Orange and black', cost: 110, look: wear(PLAIN, 0x1b1c1f, 0xff6a13) }],
  goggles: [ // frame and strap, lens
    { id: 'venue', name: 'Venue colours', cost: 0 }, { id: 'ember', name: 'Fire mirror', cost: 140, look: wear(PLAIN, 0xefede6, 0xff5a12) }, { id: 'blue', name: 'Blue mirror', cost: 140, look: wear(PLAIN, 0x17181b, 0x2a7bff) }, { id: 'gold', name: 'Gold mirror', cost: 190, look: wear(PLAIN, 0x17181b, 0xf0b428) }, { id: 'mint', name: 'Mint', cost: 160, look: wear(PLAIN, 0x4fc7ae, 0x9fd8ff) }, { id: 'rose', name: 'Rose mirror', cost: 210, look: wear(PLAIN, 0xf4f1ea, 0xff4f8f) }, { id: 'smoke', name: 'Dark lens', cost: 100, look: wear(PLAIN, 0x1a1b1e, 0x2b2620) },
  ],
  shoes: [ // upper, sole
    { id: 'venue', name: 'Venue colours', cost: 0 }, { id: 'white', name: 'White, gum sole', cost: 130, look: wear(PLAIN, 0xe9e6dd, 0x9a6a3c) }, { id: 'black', name: 'All black', cost: 110, look: wear(PLAIN, 0x1b1b1d, 0x141415) }, { id: 'red', name: 'Red', cost: 130, look: wear(PLAIN, 0xb3261f, 0xe6e3da) }, { id: 'navy', name: 'Navy, orange sole', cost: 160, look: wear(PLAIN, 0x1b2a4a, 0xe8641a) }, { id: 'forest', name: 'Forest green', cost: 140, look: wear(PLAIN, 0x2f4a38, 0x9a6a3c) }, { id: 'sand', name: 'Sand', cost: 120, look: wear(PLAIN, 0xb59c74, 0x2a2622) },
  ],
};
export const KITS = { grove: { jersey: wear(FADE, 0xe6dfcb, 0x2f5a3c), trousers: wear(STRIPE, 0x2b2824, 0xc7a66a), helmet: wear(PLAIN, 0xd9cfb6, 0x2f5a3c), gloves: wear(PLAIN, 0x2c2c2d, 0xc7a66a), goggles: wear(PLAIN, 0x1b1c1f, 0xe8a51e), shoes: wear(PLAIN, 0x3a3128, 0x9a6a3c) }, alp: { jersey: wear(FADE, 0xeceae4, 0x9e2229), trousers: wear(STRIPE, 0x25282c, 0xb3262e), helmet: wear(PLAIN, 0xefeeea, 0x9e2229), gloves: wear(PLAIN, 0x2c2c2d, 0xb3262e), goggles: wear(PLAIN, 0xe9e7e0, 0xd8402a), shoes: wear(PLAIN, 0x2a2c30, 0xe3e0d8) }, sea: { jersey: wear(FADE, 0xe4ddcc, 0x12525c), trousers: wear(STRIPE, 0x24282d, 0x2fa3ad), helmet: wear(PLAIN, 0xf1ece0, 0x17646e), gloves: wear(PLAIN, 0x2c2c2d, 0x2fa3ad), goggles: wear(PLAIN, 0x1b1c1f, 0x2fa7c0), shoes: wear(PLAIN, 0xe2ddd0, 0x9a6a3c) }, clay: { jersey: wear(VENUE, 0xeec638, 0x2c2e31), trousers: wear(STRIPE, 0x2c2e31, 0xeec638), helmet: wear(VENUE, 0x35373a, 0xeec638), gloves: wear(PLAIN, 0x2c2c2d, 0xd4b232), goggles: wear(PLAIN, 0x1b1c1f, 0xe8a51e), shoes: wear(PLAIN, 0x26272a, 0x9a6a3c) }, sky: { jersey: wear(VENUE, 0x3e94ac, 0x34363a), trousers: wear(STRIPE, 0x34363a, 0xd96f34), helmet: wear(VENUE, 0xe6e6e2, 0xd96f34), gloves: wear(PLAIN, 0x2c2c2d, 0xc06330), goggles: wear(PLAIN, 0xe6e6e2, 0xf07a22), shoes: wear(PLAIN, 0xd9d5ca, 0x9a6a3c) } }; // what comes free at each venue
export const item = (slot, id) => SHOP[slot].find(i => i.id === id) || SHOP[slot].find(i => i.id !== 'own');
export const ride = (on = {}) => on.bike === 'own' ? lookOf(on) : item('bike', on.bike).look; // what the bike looks like. 'own': the one built in the workshop
export const outfit = (on, kit, number) => ({ number, ...Object.fromEntries(Object.keys(SHOP).map(s => [s, item(s, on[s]).look || KITS[kit][s]])), bike: ride(on) }); // on: { slot: id }
const PLAIN_BIKE = structuredClone(BIKE); // as js/physics.js has it: what the complete bikes ride on
export function mount(on = {}) { // every bike is set up with the same share of its travel used when sitting still
  Object.assign(BIKE, structuredClone(PLAIN_BIKE)); if (on.bike === 'own') return mountBuilt(on); const b = item('bike', on.bike), w = BIKE.wheels[0]; BIKE.mb = b.kg; w.travel = b.mm / 1000; w.k1 = 8200 * .2 / w.travel;
}
