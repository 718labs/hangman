import "./pwa.js?v=20261223-hang001";
import { CATEGORIES, createGame, guess, hintLetter, pickWord, dailyWord, isValidSecret, normalizeSecret } from "./engine.js";

const $ = (id) => document.getElementById(id);
const SAVE_KEY = "hangman-save-v1";
const STATS_KEY = "hangman-stats-v1";
const PREF_KEY = "hangman-prefs-v1";

let prefs = { theme: "dark", sound: true, mode: "solo", category: "Mixed", difficulty: "easy", maxWrong: 8 };
try { Object.assign(prefs, JSON.parse(localStorage.getItem(PREF_KEY) || "{}")); } catch {}
let stats = { played: 0, won: 0, streak: 0, bestStreak: 0, dailyDate: "", dailyStreak: 0, lastDailyWin: "" };
try { Object.assign(stats, JSON.parse(localStorage.getItem(STATS_KEY) || "{}")); } catch {}

let game = null;
let counted = false;

function savePrefs() { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch {} }
function saveStats() { try { localStorage.setItem(STATS_KEY, JSON.stringify(stats)); } catch {} }
function saveGame() {
  try {
    if (game && game.mode !== "pass") localStorage.setItem(SAVE_KEY, JSON.stringify({ game, counted }));
    else localStorage.removeItem(SAVE_KEY);
  } catch {}
}

let audio = null;
function beep(freq, dur = 0.09, type = "sine") {
  if (!prefs.sound) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.12, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + dur);
  } catch {}
}
const sndHit = () => { beep(660); setTimeout(() => beep(880), 70); };
const sndMiss = () => beep(180, 0.14, "triangle");
const sndWin = () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.14), i * 110));
const sndLose = () => [392, 330, 262].forEach((f, i) => setTimeout(() => beep(f, 0.16, "triangle"), i * 130));

function toast(msg) {
  const t = $("toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(toast._h); toast._h = setTimeout(() => { t.hidden = true; }, 2200);
}

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Friendly original drawing: a cheerful buddy under a balloon arch.
// Parts appear in order as misses grow; scaled to the miss limit.
const PARTS = [
  '<path d="M20 205 H180" stroke="#F59E0B" stroke-width="7" stroke-linecap="round"/>',
  '<path d="M45 205 V25" stroke="#F59E0B" stroke-width="7" stroke-linecap="round"/>',
  '<path d="M45 25 H140" stroke="#F59E0B" stroke-width="7" stroke-linecap="round"/>',
  '<path d="M45 55 L75 25" stroke="#F59E0B" stroke-width="6" stroke-linecap="round"/>',
  '<path d="M140 25 V52" stroke="#94A3B8" stroke-width="4" stroke-linecap="round"/>',
  '<circle cx="140" cy="72" r="20" fill="#FDE68A" stroke="#0F172A" stroke-width="3"/><circle cx="133" cy="68" r="2.6" fill="#0F172A"/><circle cx="147" cy="68" r="2.6" fill="#0F172A"/><path d="M132 79 Q140 86 148 79" stroke="#0F172A" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="126" cy="76" r="3.4" fill="#FCA5A5" opacity=".8"/><circle cx="154" cy="76" r="3.4" fill="#FCA5A5" opacity=".8"/>',
  '<path d="M140 92 V138" stroke="#10B981" stroke-width="9" stroke-linecap="round"/>',
  '<path d="M140 104 L116 122" stroke="#10B981" stroke-width="8" stroke-linecap="round"/>',
  '<path d="M140 104 L164 122" stroke="#10B981" stroke-width="8" stroke-linecap="round"/>',
  '<path d="M140 138 L120 172" stroke="#38BDF8" stroke-width="9" stroke-linecap="round"/>',
  '<path d="M140 138 L160 172" stroke="#38BDF8" stroke-width="9" stroke-linecap="round"/>',
  '<ellipse cx="116" cy="178" rx="11" ry="5" fill="#EF4444"/><ellipse cx="164" cy="178" rx="11" ry="5" fill="#EF4444"/>'
];

function drawGallows() {
  const frac = game.maxWrong ? game.wrong / game.maxWrong : 0;
  const show = game.status === "lost" ? PARTS.length : Math.round(frac * PARTS.length);
  $("gallows").innerHTML = PARTS.slice(0, show).join("");
}

function render() {
  document.documentElement.dataset.theme = prefs.theme;
  $("sound-btn").textContent = prefs.sound ? "♪" : "∅";
  document.querySelectorAll(".mode-btn").forEach((b) => b.classList.toggle("active", b.dataset.mode === prefs.mode));
  $("solo-options").hidden = prefs.mode !== "solo";
  $("pass-setup").hidden = prefs.mode !== "pass";
  if (!game) return;

  drawGallows();
  const meta = [];
  if (game.mode === "daily") meta.push(`Daily ${game.date || todayStr()}`);
  if (game.category) meta.push(game.category);
  if (game.hint) meta.push(`Hint: ${game.hint}`);
  $("meta-line").textContent = meta.join(" · ");

  const guessed = new Set(game.guessed);
  $("word").innerHTML = [...game.secret].map((ch) => {
    if (ch === " ") return '<span class="tile space"></span>';
    if (!/[A-Z]/.test(ch)) return `<span class="tile">${ch}</span>`;
    const show = guessed.has(ch) || game.status === "lost";
    const missed = game.status === "lost" && !guessed.has(ch);
    return `<span class="tile${missed ? " missed" : ""}">${show ? ch : ""}</span>`;
  }).join("");

  const left = game.maxWrong - game.wrong;
  $("status-line").textContent =
    game.status === "won" ? `🎉 You got it — ${game.secret}!` :
    game.status === "lost" ? `Out of misses. The word was ${game.secret}.` :
    `${left} ${left === 1 ? "miss" : "misses"} left`;
  $("hints-used").textContent = game.hintsUsed ? `×${game.hintsUsed}` : "";
  $("hint-btn").disabled = game.status !== "playing";
  $("again-btn").hidden = game.status === "playing";

  document.querySelectorAll(".key").forEach((k) => {
    const L = k.dataset.letter;
    const used = guessed.has(L);
    k.disabled = used || game.status !== "playing";
    k.classList.toggle("hit", used && game.secret.includes(L));
    k.classList.toggle("miss", used && !game.secret.includes(L));
  });
}

function finishIfOver() {
  if (!game || game.status === "playing" || counted) return;
  counted = true;
  if (game.mode !== "pass") {
    stats.played += 1;
    if (game.status === "won") {
      stats.won += 1; stats.streak += 1;
      stats.bestStreak = Math.max(stats.bestStreak, stats.streak);
      if (game.mode === "daily" && stats.lastDailyWin !== todayStr()) {
        const y = new Date(Date.now() - 86400000);
        const yStr = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, "0")}-${String(y.getDate()).padStart(2, "0")}`;
        stats.dailyStreak = stats.lastDailyWin === yStr ? stats.dailyStreak + 1 : 1;
        stats.lastDailyWin = todayStr();
      }
    } else {
      stats.streak = 0;
      if (game.mode === "daily") stats.dailyStreak = 0;
    }
    saveStats();
  }
  if (game.status === "won") sndWin(); else sndLose();
}

function doGuess(letter) {
  if (!game) return;
  const { game: next, result } = guess(game, letter);
  if (result === "ignored") return;
  game = next;
  if (result === "hit") sndHit(); else sndMiss();
  finishIfOver(); saveGame(); render();
}

function newSolo() {
  const pick = pickWord({ category: prefs.category, difficulty: prefs.difficulty });
  game = createGame({ secret: pick.word, category: pick.category, maxWrong: prefs.maxWrong, mode: "solo" });
  counted = false; saveGame(); render();
}

function newDaily(force = false) {
  const date = todayStr();
  if (!force) {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
      if (saved?.game?.mode === "daily" && saved.game.date === date) {
        game = saved.game; counted = !!saved.counted; render(); return;
      }
    } catch {}
  }
  const pick = dailyWord(date);
  game = { ...createGame({ secret: pick.word, category: pick.category, maxWrong: 8, mode: "daily" }), date };
  counted = false; saveGame(); render();
}

function setMode(mode) {
  prefs.mode = mode; savePrefs();
  if (mode === "solo") {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
      if (saved?.game?.mode === "solo" && saved.game.status === "playing") {
        game = saved.game; counted = !!saved.counted; render(); return;
      }
    } catch {}
    newSolo();
  } else if (mode === "daily") newDaily();
  else render();
}

// Keyboard: Pointer Events unify mouse/trackpad/touch.
const kb = $("keyboard");
for (const L of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
  const b = document.createElement("button");
  b.className = "key"; b.textContent = L; b.dataset.letter = L;
  b.setAttribute("aria-label", `Guess ${L}`);
  b.addEventListener("pointerdown", (e) => { e.preventDefault(); doGuess(L); });
  kb.appendChild(b);
}
window.addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const tag = document.activeElement?.tagName;
  if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
  if (/^[a-zA-Z]$/.test(e.key)) doGuess(e.key.toUpperCase());
});

// Controls (click works for mouse + touch; keys use pointerdown above)
const catSel = $("category");
for (const c of Object.keys(CATEGORIES)) {
  const o = document.createElement("option"); o.textContent = c; catSel.appendChild(o);
}
catSel.value = prefs.category;
$("difficulty").value = prefs.difficulty;
$("max-wrong").value = String(prefs.maxWrong);
catSel.addEventListener("change", () => { prefs.category = catSel.value; savePrefs(); newSolo(); });
$("difficulty").addEventListener("change", (e) => { prefs.difficulty = e.target.value; savePrefs(); newSolo(); });
$("max-wrong").addEventListener("change", (e) => { prefs.maxWrong = Number(e.target.value); savePrefs(); newSolo(); });
$("new-btn").addEventListener("click", newSolo);
document.querySelectorAll(".mode-btn").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));

$("start-pass-btn").addEventListener("click", () => {
  const secret = normalizeSecret($("secret-input").value);
  if (!isValidSecret(secret)) { toast("Enter a word or phrase (2+ letters)"); return; }
  game = createGame({ secret, hint: $("hint-input").value.trim(), maxWrong: Number($("pass-max-wrong").value), mode: "pass" });
  counted = false;
  $("secret-input").value = ""; $("hint-input").value = "";
  $("hide-screen").hidden = false;
  render();
});
$("ready-btn").addEventListener("click", () => { $("hide-screen").hidden = true; });

$("hint-btn").addEventListener("click", () => {
  if (!game) return;
  const { game: next, letter } = hintLetter(game);
  if (!letter) return;
  game = next; sndHit(); toast(`Hint: ${letter}`);
  finishIfOver(); saveGame(); render();
});
$("again-btn").addEventListener("click", () => {
  if (prefs.mode === "daily") { toast("New daily word tomorrow"); return; }
  if (prefs.mode === "pass") { $("secret-input").focus(); render(); return; }
  newSolo();
});

$("theme-btn").addEventListener("click", () => {
  prefs.theme = prefs.theme === "dark" ? "felt" : prefs.theme === "felt" ? "light" : "dark";
  savePrefs(); render();
});
$("sound-btn").addEventListener("click", () => { prefs.sound = !prefs.sound; savePrefs(); render(); });
$("rules-btn").addEventListener("click", () => $("rules-dialog").showModal());
$("stats-btn").addEventListener("click", () => {
  const pct = stats.played ? Math.round((stats.won / stats.played) * 100) : 0;
  $("stats-body").innerHTML = `<div class="stat-grid">
    <div class="stat-box"><b>${stats.played}</b>Played</div>
    <div class="stat-box"><b>${stats.won}</b>Won (${pct}%)</div>
    <div class="stat-box"><b>${stats.streak}</b>Win streak</div>
    <div class="stat-box"><b>${stats.bestStreak}</b>Best streak</div>
    <div class="stat-box"><b>${stats.dailyStreak}</b>Daily streak</div>
    <div class="stat-box"><b>${stats.lastDailyWin || "—"}</b>Last daily win</div>
  </div>`;
  $("stats-dialog").showModal();
});
document.querySelectorAll("[data-close]").forEach((b) =>
  b.addEventListener("click", () => b.closest("dialog").close()));

// Resume solo/daily save, else start in preferred mode.
(function init() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
    if (saved?.game && saved.game.mode === prefs.mode &&
        (saved.game.mode !== "daily" || saved.game.date === todayStr())) {
      game = saved.game; counted = !!saved.counted; render(); return;
    }
  } catch {}
  setMode(prefs.mode === "pass" ? "solo" : prefs.mode);
})();
