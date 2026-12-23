import { test } from "node:test";
import assert from "node:assert/strict";
import { CATEGORIES, createGame, guess, hintLetter, dailyWord, poolFor, normalizeSecret, isValidSecret, displayWord } from "../src/engine.js";

test("word lists family-safe shape: uppercase A-Z, no dupes per category", () => {
  for (const [cat, words] of Object.entries(CATEGORIES)) {
    assert.ok(words.length >= 20, cat);
    assert.equal(new Set(words).size, words.length, cat);
    for (const w of words) assert.match(w, /^[A-Z]+$/, w);
  }
});

test("difficulty pools by length", () => {
  for (const p of poolFor("Mixed", "easy")) assert.ok(p.word.length <= 5);
  for (const p of poolFor("Animals", "medium")) assert.ok(p.word.length >= 6 && p.word.length <= 8);
  for (const p of poolFor("Mixed", "hard")) assert.ok(p.word.length >= 9);
  assert.ok(poolFor("Mixed", "easy").length > 30);
});

test("guess hit/miss, repeats ignored", () => {
  let g = createGame({ secret: "APPLE", maxWrong: 8 });
  let r = guess(g, "P"); assert.equal(r.result, "hit"); g = r.game;
  assert.equal(displayWord(g), "_PP__");
  r = guess(g, "P"); assert.equal(r.result, "ignored");
  r = guess(g, "Z"); assert.equal(r.result, "miss"); assert.equal(r.game.wrong, 1);
  r = guess(r.game, "1"); assert.equal(r.result, "ignored");
});

test("win and lose", () => {
  let g = createGame({ secret: "CAT", maxWrong: 2 });
  for (const L of "CAT") g = guess(g, L).game;
  assert.equal(g.status, "won");
  let h = createGame({ secret: "CAT", maxWrong: 2 });
  h = guess(h, "Z").game; assert.equal(h.status, "playing");
  h = guess(h, "Q").game; assert.equal(h.status, "lost");
  assert.equal(guess(h, "C").result, "ignored");
});

test("phrase handling: spaces/apostrophes pre-revealed", () => {
  let g = createGame({ secret: "ice cream", maxWrong: 8 });
  assert.equal(g.secret, "ICE CREAM");
  assert.equal(displayWord(g), "___ _____");
  for (const L of "ICERAM") g = guess(g, L).game;
  assert.equal(g.status, "won");
  assert.equal(normalizeSecret("  don't  stop! "), "DON'T STOP");
  assert.ok(isValidSecret("hi there"));
  assert.ok(!isValidSecret("a"));
  assert.ok(!isValidSecret("123"));
});

test("hint reveals most frequent hidden letter, counted, no miss", () => {
  const g = createGame({ secret: "BANANA", maxWrong: 8 });
  const { game, letter } = hintLetter(g);
  assert.equal(letter, "A");
  assert.equal(game.hintsUsed, 1);
  assert.equal(game.wrong, 0);
  assert.equal(displayWord(game), "_A_A_A");
});

test("daily determinism", () => {
  const a = dailyWord("2026-12-23"), b = dailyWord("2026-12-23");
  assert.deepEqual(a, b);
  assert.ok(a.word.length >= 3);
  const days = new Set(Array.from({ length: 30 }, (_, i) => dailyWord(`2026-12-${String(i + 1).padStart(2, "0")}`).word));
  assert.ok(days.size > 10);
});
