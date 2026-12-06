// The game's rules and state, with no drawing and no browser in it: the rack of word tiles,
// fusing two tiles into a real compound word, score from rarity and combo, three sparks, and
// the round ending when the sparks run out. The dealer always leaves a fusion on the rack,
// so a round never dies on a bad deal (the dead-rack end stays only as a safety net for an
// exhausted tile pool). Every choice comes from the injected seeded random, so the same seed
// plays the same game.
import { LEVEL, RACK_SIZE, SCORE, SPARKS } from './config.js';
import { COMPOUNDS, COMPOUND_BY_PAIR as BY_PAIR, COMPONENTS as ALL_COMPONENTS } from './words.js';

export const EVENT_FUSE = 1;
export const EVENT_BAD = 2;
export const EVENT_HINT = 4;
export const EVENT_OVER = 8;
export const EVENT_LEVEL = 16;

let nextTileId = 1;

/** Pick an index with `random`, weighted by the given weights. */
function weightedIndex(random, weights) {
  let total = 0;
  for (const w of weights) total += w;
  let roll = random() * total;
  for (let index = 0; index < weights.length; index += 1) {
    roll -= weights[index];
    if (roll <= 0) return index;
  }
  return weights.length - 1;
}

export function createWorld(random) {
  const state = {
    rack: [],
    selected: [],
    score: 0,
    sparks: SPARKS,
    combo: 0,
    fusions: 0,
    level: 1,
    best: null,
    fused: [],
    feedback: { kind: 'none', title: '', detail: '' },
    phase: 'title',
    overReason: null,
  };

  /** The compounds a tile's word can start, so the dealer can find partners. */
  function partnersOf(word) {
    const out = [];
    for (const entry of COMPOUNDS) {
      if (entry[0] === word) out.push(entry[1]);
      else if (entry[1] === word) out.push(entry[0]);
    }
    return out;
  }

  /** A random component word not already on the rack (null when the pool is exhausted). */
  function randomComponent(exclude) {
    const pool = ALL_COMPONENTS.filter((word) => !exclude.has(word));
    if (pool.length === 0) return null;
    return pool[Math.floor(random() * pool.length)];
  }

  /** A random component that pairs with some tile already on the rack, or null. */
  function randomPartner(exclude) {
    const rackWords = new Set(state.rack.map((tile) => tile.word));
    const candidates = [];
    for (const word of rackWords) {
      for (const partner of partnersOf(word)) {
        if (!exclude.has(partner) && !rackWords.has(partner)) candidates.push(partner);
      }
    }
    if (candidates.length === 0) return null;
    return candidates[Math.floor(random() * candidates.length)];
  }

  function makeTile(word) {
    return { id: nextTileId, word };
  }

  /** Deal a fresh rack that always holds at least one real fusion. */
  function deal() {
    nextTileId = 1;
    state.rack = [];
    // The seed pair: a compound weighted toward rarer words as the level rises.
    const weights = COMPOUNDS.map((entry) => (entry[4] >= 3 ? state.level : entry[4] >= 2 ? 2 : 1));
    const seed = COMPOUNDS[weightedIndex(random, weights)];
    const onRack = new Set([seed[0], seed[1]]);
    state.rack.push(makeTile(seed[0]));
    nextTileId += 1;
    state.rack.push(makeTile(seed[1]));
    nextTileId += 1;
    while (state.rack.length < RACK_SIZE) {
      const word = randomComponent(onRack);
      if (word === null) break;
      onRack.add(word);
      state.rack.push(makeTile(word));
      nextTileId += 1;
    }
    // Shuffle the rack so the seed pair is not always first.
    for (let i = state.rack.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [state.rack[i], state.rack[j]] = [state.rack[j], state.rack[i]];
    }
  }

  /** The first valid fusion on the rack, as [firstTile, secondTile], or null. */
  function findPair() {
    const rack = state.rack;
    for (let a = 0; a < rack.length; a += 1) {
      for (let b = 0; b < rack.length; b += 1) {
        if (a === b) continue;
        if (BY_PAIR.has(`${rack[a].word}+${rack[b].word}`)) return [rack[a], rack[b]];
      }
    }
    return null;
  }

  /**
   * Refill the rack to full after a fusion. The first new tile is always a partner of
   * something already on the rack, so the round never dies on a bad deal — it ends only
   * when the player's sparks run out. Later tiles mix partners with wild tiles, so the
   * player still has to hunt for the next fusion.
   */
  function refill() {
    const onRack = new Set(state.rack.map((tile) => tile.word));
    let first = true;
    while (state.rack.length < RACK_SIZE) {
      let word;
      if (first || random() < 0.7) word = randomPartner(onRack) ?? randomComponent(onRack);
      else word = randomComponent(onRack);
      first = false;
      if (word === null) break;
      onRack.add(word);
      state.rack.push(makeTile(word));
      nextTileId += 1;
    }
  }

  function reset() {
    state.selected = [];
    state.score = 0;
    state.sparks = SPARKS;
    state.combo = 0;
    state.fusions = 0;
    state.level = 1;
    state.best = null;
    state.fused = [];
    state.feedback = { kind: 'none', title: '', detail: '' };
    state.phase = 'play';
    state.overReason = null;
    deal();
  }

  function endRound(reason) {
    state.phase = 'over';
    state.overReason = reason;
    state.selected = [];
    return EVENT_OVER;
  }

  /**
   * Fuse the two selected tiles. Returns event flags. A real compound scores and the two
   * tiles are replaced; the reverse order is a free hint, not a mistake; anything else
   * costs a spark and breaks the combo.
   */
  function fuse(first, second) {
    if (state.phase !== 'play' || first === second) return 0;
    const entry = BY_PAIR.get(`${first.word}+${second.word}`);
    state.selected = [];
    if (entry) {
      const comboBonus = Math.min(SCORE.comboCap, SCORE.comboPerStep * state.combo);
      const points = SCORE.base + SCORE.rarityBonus[entry[4]] + comboBonus;
      state.score += points;
      state.combo += 1;
      state.fusions += 1;
      state.fused.push(entry[2]);
      if (state.best === null || points > state.best.points) state.best = { word: entry[2], points };
      const rarityWord = entry[4] === 3 ? 'RARE' : entry[4] === 2 ? 'UNCOMMON' : 'COMMON';
      state.feedback = {
        kind: 'good',
        title: `${entry[0]} + ${entry[1]} = ${entry[2]}`,
        detail: `${entry[3]} — ${rarityWord} · +${points} points${state.combo > 1 ? ` · combo ×${state.combo}` : ''}`,
      };
      state.rack = state.rack.filter((tile) => tile !== first && tile !== second);
      refill();
      let events = EVENT_FUSE;
      const newLevel = Math.min(LEVEL.max, 1 + Math.floor(state.fusions / LEVEL.fusionsPerLevel));
      if (newLevel !== state.level) {
        state.level = newLevel;
        events |= EVENT_LEVEL;
      }
      if (findPair() === null) events |= endRound('rack');
      return events;
    }
    if (BY_PAIR.has(`${second.word}+${first.word}`)) {
      state.feedback = {
        kind: 'hint',
        title: 'So close — try them the other way round!',
        detail: `${second.word} + ${first.word} is a real word. Order matters. No spark lost.`,
      };
      return EVENT_HINT;
    }
    state.sparks -= 1;
    state.combo = 0;
    state.feedback = {
      kind: 'bad',
      title: `${first.word} + ${second.word} is not a word`,
      detail: state.sparks > 0 ? `One spark fizzles out — ${state.sparks} left. Look for two words that truly join.` : 'That was the last spark.',
    };
    if (state.sparks <= 0) return EVENT_BAD | endRound('sparks');
    return EVENT_BAD;
  }

  /** Toggle a tile's selection; two selected tiles fuse at once. */
  function select(tile) {
    if (state.phase !== 'play') return 0;
    const at = state.selected.indexOf(tile);
    if (at !== -1) {
      state.selected.splice(at, 1);
      return 0;
    }
    state.selected.push(tile);
    if (state.selected.length === 2) return fuse(state.selected[0], state.selected[1]);
    return 0;
  }

  function clearSelection() {
    state.selected = [];
  }

  function start() {
    reset();
  }

  reset();
  state.phase = 'title';
  return { state, reset, start, select, fuse, clearSelection, findPair, deal };
}
