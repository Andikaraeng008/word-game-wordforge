// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world, so the frame is what a short game really looks like and the same seed
// always gives the same frame. No clock, no Math.random: every choice comes from the world's
// seeded random.
import { COMPOUND_BY_PAIR } from './words.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** The first pair on the rack that does NOT fuse in either order. */
function wrongPair(world) {
  const rack = world.state.rack;
  for (const a of rack) {
    for (const b of rack) {
      if (a === b) continue;
      if (!COMPOUND_BY_PAIR.has(`${a.word}+${b.word}`) && !COMPOUND_BY_PAIR.has(`${b.word}+${a.word}`)) return [a, b];
    }
  }
  return null;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    // Title: a fresh rack behind the how-to-play panel.
    world.state.phase = 'title';
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    // Play three real fusions, then pick the next valid pair and hold it, unfused, so the
    // frame shows a live rack, a picked pair, the last fusion and its meaning, the score
    // and a combo.
    for (let index = 0; index < 3; index += 1) {
      const pair = world.findPair();
      if (pair === null) break;
      world.fuse(pair[0], pair[1]);
      if (world.state.phase !== 'play') break;
    }
    if (world.state.phase === 'play') {
      const pair = world.findPair();
      if (pair !== null) world.state.selected = [pair[0], pair[1]];
    }
    return { screen: world.state.phase === 'play' ? SCREEN_PLAY : SCREEN_OVER, best: world.state.score };
  }
  // End: forge two real words first, so the final screen has a score and a best word, then
  // spend all three sparks on wrong fusions.
  for (let index = 0; index < 2; index += 1) {
    const pair = world.findPair();
    if (pair === null) break;
    world.fuse(pair[0], pair[1]);
    if (world.state.phase !== 'play') break;
  }
  for (let index = 0; index < 3 && world.state.phase === 'play'; index += 1) {
    const pair = wrongPair(world);
    if (pair === null) break;
    world.fuse(pair[0], pair[1]);
  }
  return { screen: SCREEN_OVER, best: world.state.score };
}
