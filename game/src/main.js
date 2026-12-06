// Boot and the one loop: input is read every frame and the renderer paints what is there.
// The game is turn-based, so there is no simulation step: a pick or a fuse changes the world
// at once and the frame after shows it. The game moves between four screens: title, play,
// paused and game over.
//
// ?seed=N fixes the dealt rack. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { ACTION_CLEAR, ACTION_CONFIRM, ACTION_FUSE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const app = document.getElementById('app');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(app);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  document.documentElement.classList.add('shot');
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(renderer.tiles);
  let screen = SCREEN_TITLE;
  let best = readBest();
  /** Rack index to start the next letter-cycle search from, per letter. */
  let letterCursor = 0;
  /** The last feedback title announced, so the same fusion is not read out every frame. */
  let lastAnnounced = '';

  // Screen readers (and anyone watching the page's text) hear the screen changes and each fusion.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    letterCursor = 0;
    lastAnnounced = '';
    screen = SCREEN_PLAY;
    announce('Playing. Three sparks. Fuse two tiles into a real word.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Round over. Score ${world.state.score}. Best ${best}.`);
  }

  /** Pick the next rack tile whose word starts with `letter`, cycling through matches. */
  function pickByLetter(letter) {
    const rack = world.state.rack;
    for (let step = 0; step < rack.length; step += 1) {
      const index = (letterCursor + step) % rack.length;
      if (rack[index].word.startsWith(letter.toUpperCase())) {
        letterCursor = (index + 1) % rack.length;
        world.select(rack[index]);
        return;
      }
    }
  }

  function handleInput() {
    const actions = input.takeActions();
    for (const index of input.takePicks()) {
      if (screen === SCREEN_PLAY && world.state.rack[index]) world.select(world.state.rack[index]);
    }
    for (const letter of input.takeLetters()) {
      if (screen === SCREEN_PLAY) pickByLetter(letter);
    }
    if (actions & ACTION_CLEAR && screen === SCREEN_PLAY) world.clearSelection();
    if (actions & ACTION_FUSE && screen === SCREEN_PLAY && world.state.selected.length === 2) {
      const [first, second] = world.state.selected;
      world.fuse(first, second);
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (world.state.phase === 'over' && screen === SCREEN_PLAY) endGame();
    if (world.state.feedback.kind !== 'none' && world.state.feedback.title !== lastAnnounced) {
      lastAnnounced = world.state.feedback.title;
      announce(world.state.feedback.title);
    }
  }

  function frame() {
    requestAnimationFrame(frame);
    handleInput();
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the rack sit unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Wordforge. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
