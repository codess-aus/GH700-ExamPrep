"use strict";

const $ = (selector) => document.querySelector(selector);
const notice = $("#notice");
// Scope preferences to this course even when several Pages sites share an origin.
const prefix = "michelle-coda.gh700.";
const memory = new Map();
let storageAvailable = true;
function setting(key, value) {
  try {
    if (value === undefined) {
      return storageAvailable ? localStorage.getItem(prefix + key) : memory.get(key);
    }
    memory.set(key, value);
    if (storageAvailable) localStorage.setItem(prefix + key, value);
  } catch (error) {
    if (!["SecurityError", "QuotaExceededError"].includes(error.name)) throw error;
    storageAvailable = false;
    notice.textContent = "Browser storage is unavailable. Changes last only on this page.";
    return memory.get(key);
  }
}

const theme = $("#theme");
const systemTheme = matchMedia("(prefers-color-scheme: dark)");
function renderTheme() {
  const saved = setting("theme");
  const dark = saved ? saved === "dark" : systemTheme.matches;
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  theme.setAttribute("aria-pressed", String(dark));
  theme.querySelector("use").setAttribute("href", dark ? "#i-moon" : "#i-sun");
  theme.title = dark ? "Switch to light mode" : "Switch to dark mode";
}
theme.addEventListener("click", () => {
  setting("theme", document.documentElement.dataset.theme === "dark" ? "light" : "dark");
  renderTheme();
});
systemTheme.addEventListener("change", renderTheme);
renderTheme();
$(".preferences").hidden = false;

const sound = $("#audio");
const AudioEngine = window.AudioContext || window.webkitAudioContext;
let audio;
let soundOn = Boolean(AudioEngine) && setting("sound") === "on";
function renderSound() {
  sound.setAttribute("aria-pressed", String(soundOn));
  sound.querySelector("use").setAttribute("href", soundOn ? "#i-audio" : "#i-muted");
  sound.title = soundOn ? "Mute sound cues" : "Enable sound cues";
}
async function chime(high = false) {
  if (!soundOn) return;
  try {
    // Audio is created only inside a user gesture, never on page load.
    audio ??= new AudioEngine();
    if (audio.state !== "running") await audio.resume();
    if (!soundOn) return;
    const now = audio.currentTime;
    const oscillator = audio.createOscillator();
    const envelope = audio.createGain();
    oscillator.frequency.setValueAtTime(high ? 659 : 440, now);
    oscillator.frequency.exponentialRampToValueAtTime(high ? 880 : 554, now + 0.13);
    envelope.gain.setValueAtTime(0.001, now);
    envelope.gain.exponentialRampToValueAtTime(0.045, now + 0.02);
    envelope.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    oscillator.connect(envelope).connect(audio.destination);
    oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
    oscillator.start(now);
    oscillator.stop(now + 0.2);
  } catch (error) {
    soundOn = false;
    setting("sound", "off");
    renderSound();
    notice.textContent = `Audio unavailable (${error.name}). You can continue without sound.`;
  }
}
sound.addEventListener("click", () => {
  if (!AudioEngine) {
    notice.textContent = "This browser does not support sound cues. All course content is available without audio.";
    return;
  }
  soundOn = !soundOn;
  setting("sound", soundOn ? "on" : "off");
  renderSound();
  chime();
});
renderSound();
document.querySelectorAll("details > summary").forEach((summary) => {
  summary.addEventListener("click", () => chime());
});

const reader = $(".reader-layout");
if (reader) setting("lesson", reader.dataset.slide);
const start = $("#start");
const lastLesson = Number(setting("lesson"));
if (start && Number.isInteger(lastLesson) && lastLesson >= 1 && lastLesson <= 36) {
  start.href = new URL(`../${String(lastLesson).padStart(2, "0")}/`, start.href).href;
  start.querySelector("span").textContent = `Resume lesson ${lastLesson}`;
}

const quiz = $("#quiz");
if (quiz) {
  const questions = [...quiz.querySelectorAll("fieldset")];
  const score = $("#score");
  const updateCount = () => {
    $("#answered").textContent = `${quiz.querySelectorAll("input:checked").length} / ${questions.length} answered`;
  };
  function clearFeedback() {
    score.textContent = "";
    questions.forEach((q) => { q.querySelector(".feedback").hidden = true; });
  }
  quiz.addEventListener("input", () => { clearFeedback(); updateCount(); });
  quiz.addEventListener("submit", (event) => {
    event.preventDefault();
    let correct = 0;
    for (const q of questions) {
      const right = q.querySelector("input:checked").value === q.dataset.answer;
      if (right) correct++;
      const feedback = q.querySelector(".feedback");
      const answer = q.querySelector(`input[value="${q.dataset.answer}"]`).parentElement.textContent.trim();
      feedback.querySelector("strong").textContent = right ? "Correct." : `Not quite. Best answer: ${answer}.`;
      feedback.hidden = false;
    }
    score.textContent = `${correct} of ${questions.length} correct. Review the feedback beneath each scenario.`;
    score.focus();
    chime(true);
  });
  quiz.addEventListener("reset", () => {
    clearFeedback();
    // The browser restores default values after dispatching the reset event.
    requestAnimationFrame(() => { updateCount(); quiz.querySelector("input").focus(); });
  });
  $("#quiz-actions").hidden = false;
  updateCount();
}

const calculator = $("#calculator");
if (calculator) {
  const money = new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: 2, minimumFractionDigits: 0 });
  function calculate() {
    const result = $("#calc-result");
    if (!calculator.checkValidity()) {
      result.textContent = "Enter a valid, non-negative value in every field. Use whole numbers for reports and minutes.";
      return;
    }
    const value = (name) => calculator.elements.namedItem(name).valueAsNumber;
    const runs = value("runs"), rate = value("rate");
    const hours = runs * (value("manual") - value("review")) / 60;
    const before = runs * value("manual") * rate / 60;
    const after = runs * (value("review") * rate / 60 + value("cost"));
    result.textContent = `Monthly hours saved: ${hours.toFixed(1)}. Net capacity value: ${money.format(before - after)} AUD. Before: ${money.format(before)}. After: ${money.format(after)}.`;
  }
  calculator.hidden = false;
  calculator.addEventListener("input", calculate);
  calculator.addEventListener("submit", (event) => event.preventDefault());
  calculate();
}

const checklist = $("#checklist");
if (checklist) {
  const boxes = [...checklist.querySelectorAll("input")];
  const saved = setting("checklist") || "";
  boxes.forEach((box, i) => { box.checked = saved[i] === "1"; });
  function count() {
    $("#check-count").textContent = `${boxes.filter((box) => box.checked).length} of ${boxes.length} ready`;
  }
  function save() {
    setting("checklist", boxes.map((box) => box.checked ? "1" : "0").join(""));
    count();
  }
  checklist.addEventListener("change", save);
  $("#check-reset").hidden = false;
  $("#check-reset").addEventListener("click", () => {
    boxes.forEach((box) => { box.checked = false; });
    save();
  });
  count();
}
