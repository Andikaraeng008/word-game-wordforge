// Drawing only: the world's state and the current screen in, DOM out. The stage is a fixed
// 1280x720 area scaled to fit the window, so the game looks the same at any size and the
// screenshots are exactly 1280x720. Elements are built once and only their text and classes
// change, so a frame touches the DOM only when something actually changed.
import { FIELD, PALETTE, RACK_SIZE, SPARKS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function el(tag, cls, parent) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (parent) parent.appendChild(node);
  return node;
}

function setText(node, value) {
  if (node.textContent !== value) node.textContent = value;
}

export function createRenderer(root) {
  const stage = el('div', 'stage', root);

  // ---- HUD ----
  const hud = el('div', 'hud', stage);
  const brand = el('div', 'brand', hud);
  el('span', 'brand-mark', brand).textContent = '◆';
  const brandName = el('span', 'brand-name', brand);
  brandName.textContent = 'WORDFORGE';
  const brandTag = el('span', 'brand-tag', brand);
  brandTag.textContent = 'fuse two words into one';
  const hudStats = el('div', 'hud-stats', hud);
  const scoreBox = el('div', 'stat', hudStats);
  el('div', 'stat-label', scoreBox).textContent = 'SCORE';
  const scoreValue = el('div', 'stat-value', scoreBox);
  const bestBox = el('div', 'stat', hudStats);
  el('div', 'stat-label', bestBox).textContent = 'BEST';
  const bestValue = el('div', 'stat-value', bestBox);
  const levelBox = el('div', 'stat', hudStats);
  el('div', 'stat-label', levelBox).textContent = 'LEVEL';
  const levelValue = el('div', 'stat-value', levelBox);
  const sparkBox = el('div', 'stat', hudStats);
  el('div', 'stat-label', sparkBox).textContent = 'SPARKS';
  const sparkValue = el('div', 'sparks', sparkBox);
  const sparkDots = [];
  for (let i = 0; i < SPARKS; i += 1) sparkDots.push(el('span', 'spark', sparkValue));

  // ---- Fusion bar: what is being fused, and what it became ----
  const fusion = el('div', 'fusion', stage);
  const fusionFirst = el('div', 'fusion-tile', fusion);
  el('div', 'fusion-plus', fusion).textContent = '+';
  const fusionSecond = el('div', 'fusion-tile', fusion);
  el('div', 'fusion-equals', fusion).textContent = '=';
  const fusionResult = el('div', 'fusion-result', fusion);

  // ---- Feedback banner ----
  const feedback = el('div', 'feedback', stage);
  const feedbackTitle = el('div', 'feedback-title', feedback);
  const feedbackDetail = el('div', 'feedback-detail', feedback);

  // ---- The rack ----
  const rack = el('div', 'rack', stage);
  const tiles = [];
  for (let i = 0; i < RACK_SIZE; i += 1) {
    const tile = el('button', 'tile', rack);
    tile.type = 'button';
    const key = el('span', 'tile-key', tile);
    key.textContent = String(i + 1);
    const word = el('span', 'tile-word', tile);
    tiles.push({ node: tile, word });
  }

  // ---- Footer: controls, combo, progress ----
  const foot = el('div', 'foot', stage);
  const controls = el('div', 'controls', foot);
  controls.textContent = 'Click two tiles to fuse them · keys 1–8 pick a tile · Enter fuses · Esc clears · P pauses';
  const comboBox = el('div', 'combo', foot);
  const comboValue = el('span', 'combo-value', comboBox);
  const fusionsValue = el('span', 'fusions-value', foot);

  // ---- Overlays ----
  const titleOverlay = el('div', 'overlay title-overlay', stage);
  const titleInner = el('div', 'panel', titleOverlay);
  el('div', 'panel-kicker', titleInner).textContent = 'A WORD GAME ABOUT MAKING WORDS';
  const titleName = el('div', 'panel-title', titleInner);
  titleName.textContent = 'WORDFORGE';
  const titleTag = el('div', 'panel-tag', titleInner);
  titleTag.textContent = 'Two little words walk into a forge. One real word walks out.';
  const rules = el('ol', 'rules', titleInner);
  const ruleTexts = [
    'Click two tiles — or press their number keys — to fuse them.',
    'If they form a real compound word (FIRE + FLY = FIREFLY) you score: rare words pay more, and fusions in a row build a combo.',
    'If they do not join, a spark fizzles out. Three sparks, then the round is over — so fuse boldly, but not blindly.',
  ];
  for (const text of ruleTexts) {
    const li = el('li', '', rules);
    li.textContent = text;
  }
  const titleBest = el('div', 'panel-best', titleInner);
  const titlePrompt = el('div', 'panel-prompt', titleInner);
  titlePrompt.textContent = 'Press Space or click to start forging';

  const overOverlay = el('div', 'overlay over-overlay', stage);
  const overInner = el('div', 'panel', overOverlay);
  el('div', 'panel-kicker', overInner).textContent = 'THE FORGE GOES QUIET';
  const overTitle = el('div', 'panel-title small', overInner);
  overTitle.textContent = 'Round over';
  const overReason = el('div', 'panel-tag', overInner);
  const overScore = el('div', 'over-score', overInner);
  const overStats = el('div', 'over-stats', overInner);
  const overBestWord = el('div', 'over-stat', overStats);
  const overFusions = el('div', 'over-stat', overStats);
  const overBest = el('div', 'panel-best', overInner);
  const overPrompt = el('div', 'panel-prompt', overInner);
  overPrompt.textContent = 'Press Space or click to forge again';

  const pausedOverlay = el('div', 'overlay paused-overlay', stage);
  const pausedInner = el('div', 'panel', pausedOverlay);
  el('div', 'panel-title small', pausedInner).textContent = 'Paused';
  const pausedTag = el('div', 'panel-tag', pausedInner);
  pausedTag.textContent = 'The tiles will wait for you.';
  const pausedPrompt = el('div', 'panel-prompt', pausedInner);
  pausedPrompt.textContent = 'Press P to keep forging';

  function resize() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
  }
  window.addEventListener('resize', resize);
  resize();

  let lastKey = '';

  /** Paint one frame: the HUD, the fusion bar, the feedback, the rack, and the overlay. */
  function draw(state, screen, best) {
    const selected = state.selected;
    const key = [
      screen, state.score, best, state.level, state.sparks, state.combo, state.fusions,
      state.phase, state.overReason, state.feedback.kind, state.feedback.title,
      state.rack.map((t) => t.word).join(','),
      selected.map((t) => t.id).join(','),
      state.best ? state.best.word : '',
    ].join('|');
    if (key === lastKey) return;
    lastKey = key;

    setText(scoreValue, String(state.score));
    setText(bestValue, String(best));
    setText(levelValue, String(state.level));
    for (let i = 0; i < SPARKS; i += 1) {
      sparkDots[i].textContent = i < state.sparks ? '◆' : '◇';
      sparkDots[i].className = `spark${i < state.sparks ? '' : ' lost'}`;
    }

    const first = selected[0];
    const second = selected[1];
    setText(fusionFirst, first ? first.word : '—');
    setText(fusionSecond, second ? second.word : '—');
    fusionFirst.className = `fusion-tile${first ? ' picked' : ''}`;
    fusionSecond.className = `fusion-tile${second ? ' picked' : ''}`;
    if (state.feedback.kind === 'good' && state.fused.length > 0 && selected.length < 2) {
      setText(fusionResult, state.fused[state.fused.length - 1]);
      fusionResult.className = 'fusion-result good';
    } else {
      setText(fusionResult, '?');
      fusionResult.className = 'fusion-result';
    }

    feedback.className = `feedback ${state.feedback.kind}`;
    if (state.feedback.kind === 'none') {
      setText(feedbackTitle, 'Pick two tiles and fuse them into a real word.');
      setText(feedbackDetail, 'FIRE + FLY = FIREFLY. Rare words pay more.');
    } else {
      setText(feedbackTitle, state.feedback.title);
      setText(feedbackDetail, state.feedback.detail);
    }

    for (let i = 0; i < RACK_SIZE; i += 1) {
      const tile = state.rack[i];
      const node = tiles[i].node;
      if (!tile) {
        node.classList.add('empty');
        setText(tiles[i].word, '');
        continue;
      }
      node.classList.remove('empty');
      setText(tiles[i].word, tile.word);
      node.classList.toggle('selected', selected.includes(tile));
      node.classList.toggle('dim', screen !== SCREEN_PLAY);
      node.dataset.tileId = String(tile.id);
    }

    setText(comboValue, state.combo > 1 ? `COMBO ×${state.combo}` : '');
    comboBox.className = `combo${state.combo > 1 ? ' hot' : ''}`;
    setText(fusionsValue, state.fusions === 1 ? '1 word forged' : `${state.fusions} words forged`);

    titleOverlay.classList.toggle('show', screen === SCREEN_TITLE);
    overOverlay.classList.toggle('show', screen === SCREEN_OVER);
    pausedOverlay.classList.toggle('show', screen === SCREEN_PAUSED);
    if (screen === SCREEN_TITLE) {
      setText(titleBest, best > 0 ? `Best score so far: ${best}` : 'No score yet — be the first to forge one.');
    }
    if (screen === SCREEN_OVER) {
      setText(overReason, state.overReason === 'sparks'
        ? 'All three sparks fizzled out.'
        : 'No fusion is left on the rack.');
      setText(overScore, `${state.score} points`);
      setText(overBestWord, state.best ? `Best word: ${state.best.word} (+${state.best.points})` : 'No word forged this round.');
      setText(overFusions, state.fusions === 1 ? '1 word forged' : `${state.fusions} words forged`);
      setText(overBest, best > 0 ? `Best score so far: ${best}` : '');
    }
  }

  return { draw, tiles: tiles.map((t) => t.node) };
}
