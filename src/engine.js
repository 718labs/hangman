// Hangman engine — pure, DOM-free. Word lists are curated family-safe.

export const CATEGORIES = {
  Animals: ["CAT","DOG","FOX","BEAR","LION","FROG","DUCK","WOLF","HORSE","PANDA","TIGER","ZEBRA","MONKEY","RABBIT","TURTLE","PENGUIN","DOLPHIN","ELEPHANT","GIRAFFE","KANGAROO","OCTOPUS","BUTTERFLY","HEDGEHOG","FLAMINGO","CROCODILE","RHINOCEROS","HIPPOPOTAMUS","CHAMELEON","PORCUPINE","ARMADILLO"],
  Food: ["EGG","PIE","RICE","SOUP","CAKE","APPLE","BREAD","PIZZA","PASTA","MANGO","LEMON","BANANA","CARROT","CHEESE","COOKIE","PANCAKE","AVOCADO","BROCCOLI","SPAGHETTI","STRAWBERRY","BLUEBERRY","CHOCOLATE","SANDWICH","PINEAPPLE","WATERMELON","CUPCAKE","POPCORN","PRETZEL","NOODLES","OMELETTE"],
  Places: ["PARK","BEACH","SCHOOL","LIBRARY","MUSEUM","AIRPORT","STATION","MARKET","GARDEN","CASTLE","ISLAND","DESERT","FOREST","HARBOR","VILLAGE","MOUNTAIN","LIGHTHOUSE","PLAYGROUND","BOOKSTORE","BAKERY","THEATER","STADIUM","BRIDGE","TUNNEL","COTTAGE","FARMHOUSE","WATERFALL","TREEHOUSE"],
  Sports: ["GOLF","TENNIS","SOCCER","BASEBALL","BASKETBALL","SWIMMING","RUNNING","CYCLING","SKATING","BOXING","KARATE","ARCHERY","FENCING","SURFING","CLIMBING","BADMINTON","VOLLEYBALL","GYMNASTICS","SKATEBOARD","SNOWBOARD","MARATHON","TRIATHLON","WRESTLING","ROWING","SAILING"],
  Nature: ["SUN","MOON","STAR","RAIN","SNOW","TREE","LEAF","RIVER","OCEAN","CLOUD","STORM","MEADOW","VALLEY","CANYON","GLACIER","RAINBOW","THUNDER","LIGHTNING","VOLCANO","SEASHELL","SNOWFLAKE","SUNFLOWER","EVERGREEN","WILDFLOWER","MOONLIGHT"],
  School: ["PEN","BOOK","DESK","RULER","PENCIL","CRAYON","ERASER","NOTEBOOK","BACKPACK","TEACHER","STUDENT","SCIENCE","HISTORY","GEOGRAPHY","MATHEMATICS","LIBRARY","CLASSROOM","HOMEWORK","CALCULATOR","DICTIONARY","EXPERIMENT","VOCABULARY","ALPHABET","PAINTBRUSH"]
};

export const DIFFICULTIES = {
  easy: { label: "Easy", test: (w) => lettersOnly(w).length <= 5 },
  medium: { label: "Medium", test: (w) => { const n = lettersOnly(w).length; return n >= 6 && n <= 8; } },
  hard: { label: "Hard", test: (w) => lettersOnly(w).length >= 9 }
};

export function lettersOnly(s) { return String(s).toUpperCase().replace(/[^A-Z]/g, ""); }

export function normalizeSecret(s) {
  return String(s || "").toUpperCase().replace(/[^A-Z '\-]/g, " ").replace(/\s+/g, " ").trim();
}

export function isValidSecret(s) {
  const n = normalizeSecret(s);
  return lettersOnly(n).length >= 2 && n.length <= 32;
}

export function poolFor(category = "Mixed", difficulty = "easy") {
  const diff = DIFFICULTIES[difficulty] || DIFFICULTIES.easy;
  const cats = category === "Mixed" ? Object.entries(CATEGORIES) : [[category, CATEGORIES[category] || []]];
  const pool = [];
  for (const [cat, words] of cats) for (const w of words) if (diff.test(w)) pool.push({ word: w, category: cat });
  return pool;
}

// Deterministic PRNG (mulberry32) + string hash for daily seed.
export function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function pickWord({ category = "Mixed", difficulty = "easy", rand = Math.random } = {}) {
  const pool = poolFor(category, difficulty);
  if (!pool.length) return { word: "APPLE", category: "Food" };
  return pool[Math.floor(rand() * pool.length)];
}

export function dailyWord(dateStr) {
  // Difficulty rotates by weekday-ish hash; same word for everyone that date.
  const difficulties = ["easy", "medium", "hard"];
  const difficulty = difficulties[hashSeed("diff:" + dateStr) % 3];
  const pool = poolFor("Mixed", difficulty);
  const r = rng(hashSeed("hangman:" + dateStr));
  const pick = pool[Math.floor(r() * pool.length)];
  return { ...pick, difficulty, date: dateStr };
}

export function createGame({ secret, category = "", hint = "", maxWrong = 8, mode = "solo" } = {}) {
  return {
    secret: normalizeSecret(secret),
    category, hint, maxWrong, mode,
    guessed: [], wrong: 0, hintsUsed: 0, status: "playing"
  };
}

export function revealed(game) {
  const g = new Set(game.guessed);
  return [...game.secret].map((ch) => (/[A-Z]/.test(ch) ? g.has(ch) : true));
}

export function isWon(game) { return revealed(game).every(Boolean); }

export function guess(game, letter) {
  const L = String(letter || "").toUpperCase();
  if (game.status !== "playing" || !/^[A-Z]$/.test(L) || game.guessed.includes(L)) {
    return { game, result: "ignored" };
  }
  const hit = game.secret.includes(L);
  const next = { ...game, guessed: [...game.guessed, L], wrong: game.wrong + (hit ? 0 : 1) };
  if (isWon(next)) next.status = "won";
  else if (next.wrong >= next.maxWrong) next.status = "lost";
  return { game: next, result: hit ? "hit" : "miss" };
}

export function hintLetter(game) {
  if (game.status !== "playing") return { game, letter: null };
  const counts = {};
  for (const ch of game.secret) if (/[A-Z]/.test(ch) && !game.guessed.includes(ch)) counts[ch] = (counts[ch] || 0) + 1;
  const letters = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b));
  if (!letters.length) return { game, letter: null };
  const letter = letters[0];
  const { game: next } = guess({ ...game, hintsUsed: game.hintsUsed + 1 }, letter);
  return { game: next, letter };
}

export function displayWord(game, revealAll = false) {
  const g = new Set(game.guessed);
  return [...game.secret].map((ch) => {
    if (!/[A-Z]/.test(ch)) return ch;
    return revealAll || g.has(ch) ? ch : "_";
  }).join("");
}
