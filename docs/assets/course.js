"use strict";

const $ = (selector) => document.querySelector(selector);
const notice = $("#notice");
// Scope preferences to this course even when several Pages sites share an origin.
const prefix = "northstar.gh700.";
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

const motion = $("#motion");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
function renderMotion() {
  const enabled = !reducedMotion.matches && setting("motion") !== "off";
  document.documentElement.dataset.motion = enabled ? "on" : "off";
  motion.disabled = reducedMotion.matches;
  motion.setAttribute("aria-pressed", String(enabled));
  motion.setAttribute("aria-label", reducedMotion.matches ? "Ambient motion reduced by device settings" : enabled ? "Pause ambient motion" : "Resume ambient motion");
  motion.title = motion.getAttribute("aria-label");
  document.dispatchEvent(new CustomEvent("northstar:motion", { detail: { enabled } }));
}
motion.addEventListener("click", () => {
  setting("motion", document.documentElement.dataset.motion === "off" ? "on" : "off");
  renderMotion();
});
reducedMotion.addEventListener("change", renderMotion);
renderMotion();

const sound = $("#audio");
const AudioEngine = window.AudioContext || window.webkitAudioContext;
let audio;
let bed;
let soundGeneration = 0;
let cueGeneration = 0;
let suspendTimer;
let suspension;
const cues = new Set();
let soundOn = Boolean(AudioEngine) && setting("sound") === "on";
function renderSound() {
  sound.setAttribute("aria-pressed", String(soundOn));
  sound.querySelector("use").setAttribute("href", soundOn ? "#i-audio" : "#i-muted");
  sound.setAttribute("aria-label", soundOn ? "Mute soundscape" : "Enable soundscape");
  sound.title = sound.getAttribute("aria-label");
  document.dispatchEvent(new CustomEvent("northstar:sound", { detail: { enabled: soundOn } }));
}
function audioError(error) {
  soundOn = false;
  setting("sound", "off");
  stopSound();
  const failed = audio;
  audio = null;
  cues.clear();
  if (failed && failed.state !== "closed") failed.close().catch((closeError) => console.error("Could not close the soundscape:", closeError));
  renderSound();
  notice.textContent = `Audio unavailable (${error.name || "playback error"}). Check your device settings or continue without sound.`;
}
async function audioContext() {
  if (!soundOn || !AudioEngine) return null;
  try {
    if (suspension) await suspension;
    if (!soundOn) return null;
    if (!audio || audio.state === "closed") audio = new AudioEngine();
    if (audio.state !== "running") await audio.resume();
    if (audio.state !== "running") throw new Error("Audio context did not start");
    return soundOn ? audio : null;
  } catch (error) {
    audioError(error);
    return null;
  }
}
function suspendWhenIdle() {
  const generation = soundGeneration;
  clearTimeout(suspendTimer);
  suspendTimer = setTimeout(() => {
    if (generation === soundGeneration && !bed && cues.size === 0 && audio && audio.state === "running") {
      const operation = audio.suspend().catch(audioError);
      suspension = operation;
      operation.finally(() => { if (suspension === operation) suspension = null; });
    }
  }, 500);
}
function clearCues() {
  cueGeneration++;
  if (!audio) return;
  const now = audio.currentTime;
  cues.forEach(({ oscillator, envelope }) => {
    envelope.gain.cancelScheduledValues(now);
    envelope.gain.setTargetAtTime(0.0001, now, .025);
    oscillator.stop(now + .15);
  });
}
function stopSound() {
  soundGeneration++;
  clearCues();
  if (!audio) return;
  const now = audio.currentTime;
  if (bed) {
    const fading = bed;
    bed = null;
    fading.master.gain.cancelScheduledValues(now);
    fading.master.gain.setTargetAtTime(0.0001, now, .08);
    fading.sources.forEach((source) => source.stop(now + .4));
  }
  suspendWhenIdle();
}
async function startBed() {
  const generation = soundGeneration;
  clearTimeout(suspendTimer);
  const context = await audioContext();
  if (!context || generation !== soundGeneration || bed) return;
  try {
    const now = context.currentTime;
    const master = context.createGain();
    master.gain.setValueAtTime(.0001, now);
    master.gain.exponentialRampToValueAtTime(.1, now + 1.2);
    master.connect(context.destination);

    const low = context.createOscillator();
    const high = context.createOscillator();
    const lowLevel = context.createGain();
    const highLevel = context.createGain();
    low.type = "sine"; low.frequency.value = 110; lowLevel.gain.value = .13;
    high.type = "sine"; high.frequency.value = 164.81; highLevel.gain.value = .055;
    low.connect(lowLevel).connect(master);
    high.connect(highLevel).connect(master);

    const buffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const wind = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const windLevel = context.createGain();
    wind.buffer = buffer; wind.loop = true;
    filter.type = "lowpass"; filter.frequency.value = 700;
    windLevel.gain.value = .22;
    wind.connect(filter).connect(windLevel).connect(master);

    const sources = [low, high, wind];
    const nodes = [lowLevel, highLevel, filter, windLevel, master];
    let remaining = sources.length;
    sources.forEach((source) => {
      source.onended = () => {
        source.disconnect();
        if (--remaining === 0) nodes.forEach((node) => node.disconnect());
      };
      source.start(now);
    });
    bed = { master, sources };
  } catch (error) {
    audioError(error);
  }
}
function duckBed(ducked) {
  if (!bed || !audio) return;
  bed.master.gain.cancelScheduledValues(audio.currentTime);
  bed.master.gain.setTargetAtTime(ducked ? .025 : .1, audio.currentTime, .2);
}
async function forestCue(scene = 0, finale = false) {
  const generation = soundGeneration;
  const cueVersion = cueGeneration;
  clearTimeout(suspendTimer);
  const context = await audioContext();
  if (!context || generation !== soundGeneration || cueVersion !== cueGeneration) return;
  try {
    const notes = finale ? [261.63, 329.63, 392] : [[261.63, 293.66, 329.63, 392, 349.23, 392][scene % 6]];
    notes.forEach((frequency, index) => {
      const start = context.currentTime + index * .14;
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(frequency, start);
      envelope.gain.setValueAtTime(.0001, start);
      envelope.gain.exponentialRampToValueAtTime(.025, start + .035);
      envelope.gain.exponentialRampToValueAtTime(.0001, start + 1);
      oscillator.connect(envelope).connect(context.destination);
      const cue = { oscillator, envelope };
      oscillator.onended = () => {
        cues.delete(cue);
        oscillator.disconnect();
        envelope.disconnect();
        if (!bed && cues.size === 0) suspendWhenIdle();
      };
      oscillator.start(start);
      cues.add(cue);
      oscillator.stop(start + 1.05);
    });
  } catch (error) {
    audioError(error);
  }
}
const soundscape = {
  get enabled() { return soundOn; },
  start: startBed,
  stop: stopSound,
  clearCues,
  cue: forestCue,
  duck: duckBed,
};
function chime(high = false) {
  return forestCue(high ? 5 : 0);
}
sound.addEventListener("click", () => {
  if (!AudioEngine) {
    notice.textContent = "This browser does not support the soundscape. All course content is available without audio.";
    return;
  }
  soundOn = !soundOn;
  setting("sound", soundOn ? "on" : "off");
  if (soundOn && notice.textContent.startsWith("Audio unavailable")) notice.textContent = "";
  clearTimeout(suspendTimer);
  if (!soundOn) stopSound();
  renderSound();
  if (soundOn) chime();
});
renderSound();
document.querySelectorAll("details > summary").forEach((summary) => {
  summary.addEventListener("click", () => chime());
});
window.addEventListener("pagehide", () => {
  stopSound();
  clearTimeout(suspendTimer);
  const closing = audio;
  audio = null;
  cues.clear();
  if (closing && closing.state !== "closed") closing.close().catch((error) => console.error("Could not close the soundscape:", error));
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
