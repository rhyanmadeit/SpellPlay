// Local storage helpers
const LS_WORDS_KEY = "spellplay_words";
const LS_STATS_KEY = "spellplay_stats";

function getWords() {
  const raw = localStorage.getItem(LS_WORDS_KEY);
  if (!raw) return [];
  try { 
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}

function setWords(list) {
  const clean = list
    .map(w => (w || "").toString().trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 25);
  localStorage.setItem(LS_WORDS_KEY, JSON.stringify(clean));
  return clean;
}

function getStats() {
  const raw = localStorage.getItem(LS_STATS_KEY);
  try { return raw ? JSON.parse(raw) : {}; } catch { return {}; }
}

function setStats(stats) {
  localStorage.setItem(LS_STATS_KEY, JSON.stringify(stats));
}

function bumpStat(word, field) {
  const stats = getStats();
  const w = word.toLowerCase();
  stats[w] = stats[w] || { correct: 0, missed: 0 };
  stats[w][field] += 1;
  setStats(stats);
}

// UI helpers
function $(sel) { return document.querySelector(sel); }
function $all(sel) { return Array.from(document.querySelectorAll(sel)); }

function renderCurrentList() {
  const list = getWords();
  const ol = $("#currentList");
  ol.innerHTML = list.map(w => `<li>${w}</li>`).join("") || "<li class='muted'>No words saved yet.</li>";
}

function updateStatsTable() {
  const stats = getStats();
  const words = getWords();
  const tbody = $("#statsBody");
  const summary = $("#statsSummary");

  if (words.length === 0) {
    tbody.innerHTML = `<tr><td colspan="3" class="muted">No words yet.</td></tr>`;
    summary.textContent = "Add some words to begin.";
    return;
  }

  let totalCorrect = 0, totalMissed = 0;
  const rows = words.map(w => {
    const s = stats[w] || { correct: 0, missed: 0 };
    totalCorrect += s.correct; totalMissed += s.missed;
    return `<tr><td>${w}</td><td>${s.correct}</td><td>${s.missed}</td></tr>`;
  });
  tbody.innerHTML = rows.join("");
  summary.textContent = `Total correct: ${totalCorrect} • Total missed: ${totalMissed}`;
}

// Tabs
$all(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    $all(".tab-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    const tab = btn.dataset.tab;
    $all(".tab").forEach(section => section.classList.remove("active"));
    $("#tab-" + tab).classList.add("active");
    if (tab === "stats") updateStatsTable();
  });
});

// Word list setup
$("#saveWords").addEventListener("click", () => {
  const lines = $("#wordsInput").value.split(/\n|,|;/g);
  const saved = setWords(lines);
  $("#saveMsg").textContent = `Saved ${saved.length} words.`;
  renderCurrentList();
});

$("#sampleWords").addEventListener("click", () => {
  const sample = ["because","friend","beautiful","school","animal","family","laugh","elephant","purple","piece"];
  setWords(sample);
  $("#wordsInput").value = sample.join("\n");
  $("#saveMsg").textContent = `Loaded sample list (${sample.length}).`;
  renderCurrentList();
});

// Initialize
renderCurrentList();
updateStatsTable();

// SCRAMBLE GAME
let scrambleIndex = 0;
let scrambleCurrent = "";
function scrambleWord(w) {
  const arr = w.split("");
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  const s = arr.join("");
  return s === w ? scrambleWord(w) : s; // ensure it's actually scrambled
}
function newScrambleRound() {
  const words = getWords();
  if (words.length === 0) return;
  scrambleIndex = (scrambleIndex + 1) % words.length;
  scrambleCurrent = words[scrambleIndex];
  $("#scrambleNum").textContent = `Word ${scrambleIndex + 1} of ${words.length}`;
  $("#scramblePrompt").textContent = scrambleWord(scrambleCurrent);
  $("#scrambleAnswer").value = "";
  $("#scrambleFeedback").textContent = "";
}
$("#scrambleNew").addEventListener("click", newScrambleRound);
$("#scrambleSkip").addEventListener("click", newScrambleRound);
$("#scrambleCheck").addEventListener("click", () => {
  const val = $("#scrambleAnswer").value.trim().toLowerCase();
  if (!scrambleCurrent) return;
  if (val === scrambleCurrent) {
    $("#scrambleFeedback").textContent = "✅ Correct!";
    bumpStat(scrambleCurrent, "correct");
  } else {
    $("#scrambleFeedback").textContent = `❌ Oops. It was "${scrambleCurrent}".`;
    bumpStat(scrambleCurrent, "missed");
  }
  updateStatsTable();
});
newScrambleRound();

// MCQ GAME
let mcqIndex = 0;
let mcqAnswer = "";
function makeMisspellings(word) {
  // Simple misspelling generator: swap, drop vowel, duplicate consonant
  const variants = new Set();
  variants.add(word);
  if (word.length > 3) {
    // swap two letters
    const i = Math.floor(Math.random() * (word.length - 1));
    const arr = word.split("");
    [arr[i], arr[i+1]] = [arr[i+1], arr[i]];
    variants.add(arr.join(""));
  }
  const vowels = "aeiou";
  const drop = word.replace(/[aeiou]/, ""); variants.add(drop);
  const dup = word.replace(/([bcdfghjklmnpqrstvwxyz])(?!\\1)/, "$1$1"); variants.add(dup);
  return Array.from(variants).filter(v => v !== word).slice(0, 3);
}
function renderMcq() {
  const words = getWords();
  if (words.length === 0) return;
  mcqIndex = (mcqIndex + 1) % words.length;
  const w = words[mcqIndex];
  $("#mcqNum").textContent = `Word ${mcqIndex + 1} of ${words.length}`;
  $("#mcqPrompt").textContent = "Which is spelled correctly?";
  mcqAnswer = w;
  const wrongs = makeMisspellings(w);
  const opts = [w, ...wrongs].slice(0,4);
  // shuffle
  for (let i = opts.length -1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i+1));
    [opts[i], opts[j]] = [opts[j], opts[i]];
  }
  const container = $("#mcqOptions");
  container.innerHTML = "";
  opts.forEach(opt => {
    const btn = document.createElement("button");
    btn.textContent = opt;
    btn.addEventListener("click", () => {
      if (opt === mcqAnswer) {
        $("#mcqFeedback").textContent = "✅ Correct!";
        bumpStat(mcqAnswer, "correct");
      } else {
        $("#mcqFeedback").textContent = `❌ Nope. Correct: "${mcqAnswer}".`;
        bumpStat(mcqAnswer, "missed");
      }
      updateStatsTable();
    });
    container.appendChild(btn);
  });
}
$("#mcqNext").addEventListener("click", renderMcq);
renderMcq();

// SPELLING BEE (TTS)
let beeIndex = 0;
let beeWord = "";
let voices = [];
function populateVoices() {
  voices = speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith("en"));
  const select = $("#voiceSelect");
  select.innerHTML = "";
  voices.forEach((v, i) => {
    const opt = document.createElement("option");
    opt.value = String(i);
    opt.textContent = `${v.name} (${v.lang})`;
    select.appendChild(opt);
  });
}
populateVoices();
if (typeof speechSynthesis !== "undefined") {
  speechSynthesis.onvoiceschanged = populateVoices;
}
function newBeeRound() {
  const words = getWords();
  if (words.length === 0) return;
  beeIndex = (beeIndex + 1) % words.length;
  beeWord = words[beeIndex];
  $("#beeNum").textContent = `Word ${beeIndex + 1} of ${words.length}`;
  $("#beeAnswer").value = "";
  $("#beeFeedback").textContent = "";
}
function speak(text) {
  if (typeof speechSynthesis === "undefined") {
    alert("Text-to-speech not supported in this browser.");
    return;
  }
  const utter = new SpeechSynthesisUtterance(text);
  const i = parseInt($("#voiceSelect").value || "0", 10);
  if (voices[i]) utter.voice = voices[i];
  utter.rate = 0.95;
  utter.pitch = 1.0;
  speechSynthesis.speak(utter);
}
$("#beeSpeak").addEventListener("click", () => {
  if (!beeWord) return;
  speak(beeWord);
});
$("#beeCheck").addEventListener("click", () => {
  const val = $("#beeAnswer").value.trim().toLowerCase();
  if (!beeWord) return;
  if (val === beeWord) {
    $("#beeFeedback").textContent = "✅ Correct!";
    bumpStat(beeWord, "correct");
  } else {
    $("#beeFeedback").textContent = `❌ Try again. The word was "${beeWord}".`;
    bumpStat(beeWord, "missed");
  }
  updateStatsTable();
});
$("#beeNext").addEventListener("click", newBeeRound);
newBeeRound();

// Reset stats
$("#resetStats").addEventListener("click", () => {
  if (confirm("Reset all progress?")) {
    localStorage.removeItem(LS_STATS_KEY);
    updateStatsTable();
  }
});
