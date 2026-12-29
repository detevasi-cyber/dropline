// The cameras, in the order the camera button steps through them; the menu and the game both read this list.
// Following cameras: metres behind (back), beside (side) and above (up) the bike, where they aim (look: above the bike, lead: ahead of it), how tightly they follow (grip) and how high they stay off the ground (clear).
// Cameras fixed to the bike have at: [forward, up] from the cranks instead. lens: leaves closer than this fade away, so that a bush never blocks the picture.
export const VIEWS = {
  chase: { name: 'Chase', back: 3.3, side: 0, up: 1.28, look: .82, lead: 1.1, fov: 58, grip: 11, clear: .62, lens: 1.4 },
  drone: { name: 'Drone', back: 5.4, side: 0, up: 3.3, look: .3, lead: 2.4, fov: 54, grip: 6, clear: 2, lens: 3 },
  low: { name: 'Low', back: 2, side: .7, up: .35, look: .9, lead: 1.8, fov: 72, grip: 17, clear: .3, lens: 1.4 },
  side: { name: 'Side', back: -.5, side: 4.4, up: 1.1, look: .75, lead: .8, fov: 50, grip: 15, clear: .9, lens: 3.4 },
  track: { name: 'Trackside', lens: 6 },
  helmet: { name: 'Helmet', fov: 88 },
  bars: { name: 'Handlebar', at: [.62, .86], fov: 96 },
};
