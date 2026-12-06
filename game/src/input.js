// Keyboard and pointer input. Number keys 1-8 pick a rack tile, letter keys pick the next
// tile starting with that letter, Enter fuses the two picked tiles, Esc clears the pick,
// Space or Enter starts (or restarts) the game, P pauses. Pointer clicks on tiles do the
// same as their number keys. One-shot presses are queued as bit flags and taken once by the
// loop, so a press between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_CLEAR = 4;
export const ACTION_FUSE = 8;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const DIGITS = new Set(['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8']);

export function createInput(tileNodes, hooks = {}) {
  let actions = 0;
  /** Rack indices the player asked to pick, in order. */
  const picks = [];
  /** Letters the player typed, in order. */
  const letters = [];

  function pickIndex(index) {
    picks.push(index);
  }

  window.addEventListener('keydown', (event) => {
    if (DIGITS.has(event.code)) {
      if (!event.repeat) pickIndex(Number(event.code.slice(5)) - 1);
    } else if (event.code === 'Enter' && !event.repeat) {
      actions |= ACTION_FUSE | ACTION_CONFIRM;
    } else if (event.code === 'Space' && !event.repeat) {
      actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (event.code === 'KeyP' && !event.repeat) actions |= ACTION_PAUSE;
      else if (event.code === 'Escape' && !event.repeat) actions |= ACTION_CLEAR;
    } else if (event.code.startsWith('Key') && !event.repeat && !event.metaKey && !event.ctrlKey) {
      letters.push(event.code.slice(3).toLowerCase());
    } else {
      return;
    }
    event.preventDefault();
  });
  // A key released while the tab is hidden never sends keyup: nothing held is tracked here,
  // so there is nothing to let go of on blur.

  for (let index = 0; index < tileNodes.length; index += 1) {
    tileNodes[index].addEventListener('pointerdown', (event) => {
      event.preventDefault();
      pickIndex(index);
      if (hooks.onTilePointer) hooks.onTilePointer(index);
    });
  }

  return {
    /** One-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Rack indices picked since the last call, in order. */
    takePicks() {
      return picks.splice(0, picks.length);
    },
    /** Letters typed since the last call, in order. */
    takeLetters() {
      return letters.splice(0, letters.length);
    },
  };
}
