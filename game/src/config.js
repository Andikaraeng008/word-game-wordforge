// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** Tiles on the rack. */
export const RACK_SIZE = 8;

/** Sparks (lives): a wrong fusion costs one. */
export const SPARKS = 3;

/** Score: base points for any real compound, plus a rarity bonus and a combo bonus. */
export const SCORE = {
  base: 10,
  /** Bonus by rarity: 1 common, 2 uncommon, 3 rare. */
  rarityBonus: { 1: 0, 2: 15, 3: 30 },
  /** Extra per combo step past the first, up to this cap. */
  comboPerStep: 5,
  comboCap: 30,
};

/** Every 5 fusions the level rises; higher levels deal rarer components more often. */
export const LEVEL = { fusionsPerLevel: 5, max: 9 };

export const PALETTE = {
  backdrop: '#17130a',
  board: '#221c10',
  boardEdge: '#3a2f16',
  panel: '#2b2413',
  panelEdge: '#57451f',
  tile: '#f7e8c3',
  tileEdge: '#c9a86a',
  tileSelected: '#ffd34d',
  tileSelectedEdge: '#ff9f1c',
  tileUsed: '#6b5a34',
  text: '#f5edd6',
  muted: '#b8a67c',
  dark: '#241d0e',
  good: '#7dd069',
  goodDark: '#2e6b22',
  bad: '#e5534b',
  badDark: '#7a231d',
  gold: '#ffd34d',
  spark: '#ff9f1c',
  sparkLost: '#4a3d22',
  accent: '#ff9f1c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'wordforge.best';
