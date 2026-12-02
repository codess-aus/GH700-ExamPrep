"use strict";

const pitch = $("#pitch");
const pitchStage = $(".pitch-stage");
const pitchTitle = $("#pitch-title");
const pitchKicker = $("#pitch-kicker");
const transcript = $("#pitch-transcript");
const transcriptToggle = $("#pitch-transcript-toggle");
const pitchLink = $("#pitch-act-link");
const position = $("#pitch-position");
const progress = $("#pitch-progress");
const previous = $("#pitch-prev");
const next = $("#pitch-next");
const play = $("#pitch-play");
const pitchSound = $("#pitch-sound");
const pitchMotion = $("#pitch-motion");
const narration = $("#pitch-narration");
const voiceSelect = $("#pitch-voice");
const voicePreview = $("#voice-preview");
const voiceSupport = $("#voice-support");
const announcement = $("#pitch-announcement");
const pitchStatus = $("#pitch-status");
const hero = $(".hero");
const acts = [...document.querySelectorAll(".act")];
const scenes = acts.map((act) => ({
  act,
  number: Number(act.dataset.act),
  label: act.dataset.sceneLabel,
  heading: act.dataset.sceneHeading,
  duration: Number(act.dataset.sceneSeconds) * 1000,
  script: act.querySelector(".scene-script").textContent.trim(),
}));
const synthesis = "speechSynthesis" in window ? window.speechSynthesis : null;
const speechAvailable = Boolean(synthesis && "SpeechSynthesisUtterance" in window);
let voices = [];
let current = 0;
let playing = false;
let complete = false;
let narrationOn = false;
let speechDone = true;
let speechStarted = false;
let speechHasBegun = false;
let previewing = false;
let utterance;
let speechVersion = 0;
let speechStartTimer;
let remaining = 0;
let clockStarted = 0;
let clock;
let animations = [];
let opener;
let targetAfterClose;

function updateWorld(index) {
  const scene = scenes[index];
  hero.dataset.scene = String(scene.number);
  hero.querySelector(".hero-caption span").textContent = `${String(scene.number).padStart(2, "0")} / ${scene.label.toUpperCase()}`;
}

function renderPlay() {
  pitchStage.dataset.playing = String(playing);
  play.textContent = playing ? "Pause" : complete ? "Replay" : "Play";
  play.setAttribute("aria-label", playing ? "Pause the story" : complete ? "Replay the story" : "Play the story");
}

function renderNarration() {
  narration.setAttribute("aria-pressed", String(narrationOn));
  narration.textContent = narrationOn ? "Narration on" : "Narration off";
}

function renderPitchSound() {
  pitchSound.setAttribute("aria-pressed", String(soundscape.enabled));
  pitchSound.textContent = soundscape.enabled ? "Sound on" : "Sound off";
}

function renderPitchMotion() {
  const enabled = document.documentElement.dataset.motion === "on";
  pitchMotion.setAttribute("aria-pressed", String(enabled));
  pitchMotion.textContent = enabled ? "Motion on" : "Motion off";
  pitchMotion.disabled = motion.disabled;
  pitchMotion.title = motion.title;
}

function cancelAnimations() {
  animations.forEach((animation) => animation.cancel());
  animations = [];
}

function revealScene() {
  cancelAnimations();
  if (document.documentElement.dataset.motion === "off" || !pitchTitle.animate) return;
  [pitchKicker, pitchTitle, transcript, pitchLink].filter((element) => !element.hidden).forEach((element, index) => {
    animations.push(element.animate(
      [{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "translateY(0)" }],
      { duration: 700, delay: index * 110, easing: "cubic-bezier(.2,.7,.2,1)", fill: "both" }
    ));
  });
}

function cancelSpeech() {
  speechVersion++;
  clearTimeout(speechStartTimer);
  if (synthesis) synthesis.cancel();
  utterance = null;
  speechStarted = false;
  speechHasBegun = false;
  previewing = false;
  soundscape.duck(false);
}

function finishStory() {
  playing = false;
  complete = true;
  soundscape.stop();
  renderPlay();
  pitchStatus.textContent = "The story is complete. Explore an act, replay it, or close the story.";
}

function advanceWhenReady() {
  if (!playing || remaining > 0 || !speechDone) return;
  if (current === scenes.length - 1) finishStory();
  else loadScene(current + 1);
}

function narrationFailed(reason) {
  speechVersion++;
  clearTimeout(speechStartTimer);
  if (synthesis) synthesis.cancel();
  narrationOn = false;
  speechDone = true;
  speechStarted = false;
  utterance = null;
  soundscape.duck(false);
  renderNarration();
  pitchStatus.textContent = `Narration could not play${reason ? ` (${reason})` : ""}. Check your device voices and try again; the transcript is available.`;
  advanceWhenReady();
}

function watchSpeechStart(version, isPreview = false) {
  clearTimeout(speechStartTimer);
  speechStartTimer = setTimeout(() => {
    if (version !== speechVersion || speechHasBegun || (!playing && !previewing)) return;
    if (isPreview) {
      cancelSpeech();
      pitchStatus.textContent = "The voice preview did not start. Check your device voices and try again.";
    } else {
      narrationFailed("voice did not start");
    }
  }, 5000);
}

function selectedVoice() {
  return voices.find((voice) => voice.voiceURI === voiceSelect.value) || voices[0];
}

function speakScene() {
  if (!narrationOn) {
    speechDone = true;
    return;
  }
  if (!speechAvailable || !voices.length) {
    narrationFailed("no device voice");
    return;
  }
  const version = ++speechVersion;
  utterance = new SpeechSynthesisUtterance(scenes[current].script);
  utterance.voice = selectedVoice();
  utterance.rate = .95;
  speechStarted = true;
  speechHasBegun = false;
  utterance.onstart = () => {
    if (version !== speechVersion) return;
    speechHasBegun = true;
    clearTimeout(speechStartTimer);
    if (playing) soundscape.duck(true);
  };
  utterance.onend = () => {
    if (version !== speechVersion) return;
    clearTimeout(speechStartTimer);
    utterance = null;
    speechStarted = false;
    speechDone = true;
    soundscape.duck(false);
    advanceWhenReady();
  };
  utterance.onerror = (event) => {
    if (version === speechVersion) narrationFailed(event.error);
  };
  try {
    synthesis.speak(utterance);
    if (!speechHasBegun) watchSpeechStart(version);
  } catch (error) {
    narrationFailed(error.name);
  }
}

function startClock() {
  if (remaining <= 0) {
    advanceWhenReady();
    return;
  }
  clockStarted = performance.now();
  clock = setTimeout(() => {
    clock = null;
    remaining = 0;
    advanceWhenReady();
  }, remaining);
}

function startScene(isNew) {
  if (!playing) return;
  if (soundscape.enabled) {
    soundscape.start().then(() => {
      if (pitch.open && playing && speechStarted && !speechDone) soundscape.duck(true);
    });
    if (isNew) soundscape.cue(current, current === scenes.length - 1);
  }
  if (narrationOn && !speechDone) {
    if (speechStarted) {
      synthesis.resume();
      if (!speechHasBegun) watchSpeechStart(speechVersion);
      soundscape.duck(true);
    } else {
      speakScene();
    }
  }
  startClock();
}

function loadScene(index) {
  clearTimeout(clock);
  clock = null;
  cancelSpeech();
  soundscape.clearCues();
  current = Math.max(0, Math.min(index, scenes.length - 1));
  complete = false;
  const scene = scenes[current];
  remaining = scene.duration;
  speechDone = !narrationOn;
  pitchStage.dataset.scene = String(scene.number);
  pitchKicker.textContent = `${String(scene.number).padStart(2, "0")} / ${scene.label}`;
  pitchTitle.textContent = scene.heading;
  transcript.textContent = scene.script;
  announcement.textContent = `Act ${scene.number} of ${scenes.length}: ${scene.heading}`;
  pitchLink.href = `#${scene.act.id}`;
  position.textContent = `Act ${String(scene.number).padStart(2, "0")} / ${String(scenes.length).padStart(2, "0")}`;
  progress.value = scene.number;
  progress.textContent = `${scene.number} / ${scenes.length}`;
  previous.disabled = current === 0;
  next.disabled = current === scenes.length - 1;
  updateWorld(current);
  renderPlay();
  revealScene();
  startScene(true);
}

function pauseStory() {
  if (!playing) return;
  playing = false;
  if (clock) {
    clearTimeout(clock);
    clock = null;
    remaining = Math.max(0, remaining - (performance.now() - clockStarted));
  }
  if (speechStarted && !speechDone && synthesis) synthesis.pause();
  clearTimeout(speechStartTimer);
  soundscape.stop();
  animations.forEach((animation) => animation.pause());
  renderPlay();
}

function playStory() {
  if (playing) return;
  if (previewing) {
    cancelSpeech();
    speechDone = !narrationOn;
  }
  playing = true;
  if (complete) {
    loadScene(0);
    return;
  }
  animations.forEach((animation) => animation.play());
  renderPlay();
  startScene(false);
}

function refreshVoices() {
  voices = speechAvailable ? synthesis.getVoices() : [];
  const selected = voices.some((voice) => voice.voiceURI === voiceSelect.value) ? voiceSelect.value : setting("voice");
  voiceSelect.replaceChildren();
  if (!voices.length) {
    const option = document.createElement("option");
    option.textContent = speechAvailable ? "No device voices found" : "Narration is not supported";
    voiceSelect.append(option);
    voiceSelect.disabled = true;
    voicePreview.disabled = true;
    narration.disabled = true;
    narration.title = "Install or enable a device voice to use narration.";
    voiceSupport.textContent = speechAvailable
      ? "No device voices are available yet. Enable a system voice and reopen the story; the transcript is always available."
      : "This browser does not support narration. The transcript is always available.";
    if (narrationOn) {
      cancelSpeech();
      narrationOn = false;
      speechDone = true;
      renderNarration();
      pitchStatus.textContent = voiceSupport.textContent;
      advanceWhenReady();
    }
    return;
  }
  voices.forEach((voice) => {
    const option = document.createElement("option");
    option.value = voice.voiceURI;
    option.textContent = `${voice.name} (${voice.lang})${voice.default ? " — device default" : ""}`;
    voiceSelect.append(option);
  });
  if (voices.some((voice) => voice.voiceURI === selected)) voiceSelect.value = selected;
  else {
    const defaultVoice = voices.find((voice) => voice.default);
    if (defaultVoice) voiceSelect.value = defaultVoice.voiceURI;
  }
  voiceSelect.disabled = false;
  voicePreview.disabled = false;
  narration.disabled = false;
  narration.title = "Turn optional narration on or off.";
  voiceSupport.textContent = "Voices are provided by your device and may sound different across browsers.";
}

if (speechAvailable) {
  synthesis.addEventListener("voiceschanged", refreshVoices);
}
refreshVoices();
renderNarration();
renderPitchSound();
renderPitchMotion();

document.querySelectorAll("[data-pitch-start]").forEach((button) => {
  if (typeof pitch.showModal !== "function") return;
  button.hidden = false;
  button.addEventListener("click", () => {
    refreshVoices();
    opener = button;
    targetAfterClose = null;
    playing = true;
    pitchStatus.textContent = voices.length ? "Sound and narration are optional." : voiceSupport.textContent;
    document.documentElement.dataset.pitchOpen = "true";
    loadScene(Number(button.dataset.pitchStart) - 1);
    pitch.showModal();
    $("#pitch-close").focus();
  });
});

$("#pitch-close").addEventListener("click", () => pitch.close());
pitch.addEventListener("cancel", (event) => {
  event.preventDefault();
  pitch.close();
});
pitch.addEventListener("close", () => {
  playing = false;
  clearTimeout(clock);
  clock = null;
  cancelSpeech();
  cancelAnimations();
  soundscape.stop();
  document.documentElement.dataset.pitchOpen = "false";
  if (targetAfterClose) {
    targetAfterClose.open = true;
    history.replaceState(null, "", `#${targetAfterClose.id}`);
    targetAfterClose.scrollIntoView({ block: "start" });
    targetAfterClose.querySelector("summary").focus({ preventScroll: true });
    targetAfterClose = null;
  } else if (opener && opener.isConnected) {
    opener.focus();
  }
});

play.addEventListener("click", () => playing ? pauseStory() : playStory());
previous.addEventListener("click", () => loadScene(current - 1));
next.addEventListener("click", () => loadScene(current + 1));
pitchLink.addEventListener("click", (event) => {
  event.preventDefault();
  targetAfterClose = scenes[current].act;
  pitch.close();
});
transcriptToggle.addEventListener("click", () => {
  transcript.hidden = !transcript.hidden;
  transcriptToggle.setAttribute("aria-expanded", String(!transcript.hidden));
  transcriptToggle.textContent = transcript.hidden ? "Show transcript" : "Hide transcript";
});
pitchSound.addEventListener("click", () => sound.click());
pitchMotion.addEventListener("click", () => motion.click());
document.addEventListener("northstar:sound", () => {
  renderPitchSound();
  if (pitch.open && playing && soundscape.enabled) {
    soundscape.start().then(() => {
      if (speechStarted && !speechDone) soundscape.duck(true);
    });
  }
});
document.addEventListener("northstar:motion", (event) => {
  renderPitchMotion();
  if (!event.detail.enabled) cancelAnimations();
});
narration.addEventListener("click", () => {
  narrationOn = !narrationOn;
  renderNarration();
  loadScene(current);
  pitchStatus.textContent = narrationOn ? "Narration is on. This act starts again with the selected voice." : "Narration is off. This act starts again silently.";
});
voiceSelect.addEventListener("change", () => {
  setting("voice", voiceSelect.value);
  if (narrationOn) {
    loadScene(current);
    pitchStatus.textContent = "Voice changed. This act starts again with the selected voice.";
  }
});
voicePreview.addEventListener("click", () => {
  if (!voices.length) return;
  pauseStory();
  cancelSpeech();
  remaining = scenes[current].duration;
  speechDone = !narrationOn;
  const version = ++speechVersion;
  previewing = true;
  utterance = new SpeechSynthesisUtterance("Every good idea needs room to grow. Let's find a better way to work.");
  utterance.voice = selectedVoice();
  utterance.rate = .95;
  speechHasBegun = false;
  utterance.onstart = () => {
    if (version !== speechVersion) return;
    speechHasBegun = true;
    clearTimeout(speechStartTimer);
  };
  utterance.onend = () => {
    if (version !== speechVersion) return;
    clearTimeout(speechStartTimer);
    utterance = null;
    previewing = false;
    pitchStatus.textContent = "Voice preview finished. Press play to continue the story.";
  };
  utterance.onerror = (event) => {
    if (version !== speechVersion) return;
    clearTimeout(speechStartTimer);
    utterance = null;
    previewing = false;
    pitchStatus.textContent = `Voice preview could not play (${event.error}). Check your device voices and try again.`;
  };
  try {
    synthesis.speak(utterance);
    if (!speechHasBegun) watchSpeechStart(version, true);
    pitchStatus.textContent = "Previewing the selected voice. The story is paused.";
  } catch (error) {
    utterance = null;
    previewing = false;
    pitchStatus.textContent = `Voice preview could not play (${error.name}). Check your device voices and try again.`;
  }
});

document.addEventListener("keydown", (event) => {
  if (!pitch.open || event.altKey || event.ctrlKey || event.metaKey || event.target.closest("input, select, textarea")) return;
  if (event.key === "ArrowLeft" && current > 0) {
    event.preventDefault();
    loadScene(current - 1);
  } else if (event.key === "ArrowRight" && current < scenes.length - 1) {
    event.preventDefault();
    loadScene(current + 1);
  } else if (event.key === " " && !event.target.closest("button, summary, a")) {
    event.preventDefault();
    if (playing) pauseStory(); else playStory();
  }
});
document.addEventListener("visibilitychange", () => {
  document.documentElement.dataset.pageHidden = String(document.hidden);
  if (document.hidden && pitch.open && playing) {
    pauseStory();
    pitchStatus.textContent = "The story is paused while this tab is in the background.";
  }
});
acts.forEach((act, index) => {
  act.addEventListener("toggle", () => {
    if (act.open && !pitch.open) updateWorld(index);
  });
});
function openLinkedAct() {
  const act = acts.find((item) => `#${item.id}` === location.hash);
  if (act) act.open = true;
}
window.addEventListener("hashchange", openLinkedAct);
openLinkedAct();
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(([entry]) => {
    entry.target.dataset.offscreen = String(!entry.isIntersecting);
  });
  observer.observe($(".hero-art"));
}
