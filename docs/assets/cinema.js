/* The woodland, chapter rail and trailer all follow the same ordered scenes. */
(() => {
  "use strict";
  const find = (selector) => document.querySelector(selector);
  const all = (selector) => [...document.querySelectorAll(selector)];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const player = find("#story-player");
  const scenes = all(".story-scene").map((element) => ({
    element,
    title: element.querySelector("h2"),
    label: element.querySelector(".cinema-kicker").textContent,
    line: element.querySelector(".scene-line").textContent,
    script: element.querySelector(".scene-script").textContent,
    art: element.querySelector(".vignette"),
    href: element.querySelector(".scene-links a").href,
    motif: element.dataset.motif,
  }));
  const status = find("#pitch-status");
  const announce = (message) => { find("#notice").textContent = message; };
  let motionPaused = reduced.matches;
  let chapter = 0;
  let pageVisible = !document.hidden;
  let frame = 0;
  let lastFrame = 0;
  let worldTime = 0;
  let sceneDirty = true;
  let width = 0;
  let height = 0;
  let soundEnabled = false;
  let audio = null;
  let bed = null;
  let output = null;
  let sources = [];
  const cues = new Set();
  let suspendTimer;
  let pitchIndex = 0;
  let playing = false;
  let elapsed = 0;
  let speechFinished = false;
  let speechOffset = 0;
  let speechGeneration = 0;
  let speech = null;
  let returnFocus = null;
  let voices = [];
  const synth = window.speechSynthesis;
  const narrate = find("#pitch-narrate");
  const voiceSelect = find("#pitch-voice");
  const canvas = find("#leaves");
  const ctx = canvas.getContext("2d");
  const leaves = Array.from({ length: 22 }, (_, i) => ({
    x: (i * .6180339) % 1, y: (i * .38197) % 1,
    depth: .35 + (i % 5) * .17, phase: i * 1.71,
  }));

  function updateMotion() {
    document.body.classList.toggle("motion-paused", motionPaused);
    find("#motion").textContent = motionPaused ? "Resume motion" : "Pause motion";
    find("#motion").setAttribute("aria-pressed", String(motionPaused));
    if (motionPaused && ctx) ctx.clearRect(0, 0, width, height);
    scheduleFrame();
  }
  find("#motion").addEventListener("click", () => {
    motionPaused = !motionPaused;
    updateMotion();
  });
  reduced.addEventListener("change", () => {
    motionPaused = reduced.matches;
    updateMotion();
  });

  function resize() {
    width = innerWidth;
    height = innerHeight;
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    if (ctx) ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    sceneDirty = true;
    scheduleFrame();
  }
  addEventListener("resize", resize, { passive: true });

  function drawLeaves(dt) {
    if (!ctx || motionPaused || player.open) return;
    worldTime += dt;
    ctx.clearRect(0, 0, width, height);
    const count = width < 650 ? 9 : leaves.length;
    for (const leaf of leaves.slice(0, count)) {
      const fall = (leaf.y + worldTime * .009 * leaf.depth) % 1;
      const wind = Math.sin(worldTime * .24 + leaf.phase);
      const x = ((leaf.x + worldTime * .004 + wind * .025) % 1) * width;
      const y = fall * (height + 50) - 25;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(wind * .8 + leaf.phase);
      ctx.scale(leaf.depth, leaf.depth);
      ctx.fillStyle = `rgba(218, 187, 116, ${.14 + leaf.depth * .24})`;
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.quadraticCurveTo(0, -6, 9, 0);
      ctx.quadraticCurveTo(0, 6, -8, 0);
      ctx.fill();
      ctx.restore();
    }
  }

  function updateChapter() {
    const focal = innerHeight * .5;
    let nearest = 0;
    let distance = Infinity;
    scenes.forEach((scene, i) => {
      const rect = scene.element.getBoundingClientRect();
      const gap = Math.abs(rect.top + rect.height / 2 - focal);
      if (gap < distance) { distance = gap; nearest = i; }
      if (rect.top < innerHeight * .88 && rect.bottom > 0) scene.element.classList.add("has-arrived");
      scene.element.classList.toggle("is-current", rect.top < innerHeight && rect.bottom > 0);
    });
    const changed = chapter !== nearest;
    chapter = nearest;
    all(".trail-nav a").forEach((link, i) => {
      if (i === chapter) link.setAttribute("aria-current", "step");
      else link.removeAttribute("aria-current");
    });
    document.body.dataset.chapter = String(chapter);
    // The light slowly warms as the story moves from tangled work to a canopy.
    find(".world-haze").style.opacity = String(1 - chapter * .055);
    if (changed && !player.open) accent(chapter);
  }
  addEventListener("scroll", () => { sceneDirty = true; scheduleFrame(); }, { passive: true });

  function setSoundLabel() {
    for (const button of [find("#forest-sound"), find("#pitch-sound")]) {
      button.textContent = `Forest sound: ${soundEnabled ? "on" : "off"}`;
      button.setAttribute("aria-pressed", String(soundEnabled));
    }
  }
  function mixBed() {
    if (!audio || !bed) return;
    const voiceActive = player.open && playing && narrate.checked;
    output.gain.setTargetAtTime(soundEnabled ? 1 : 0, audio.currentTime, .12);
    bed.gain.setTargetAtTime(voiceActive ? .012 : .035, audio.currentTime, .35);
  }
  function clearCues() {
    if (!audio) return;
    for (const { note, gain } of cues) {
      gain.gain.cancelScheduledValues(audio.currentTime);
      gain.gain.setTargetAtTime(0, audio.currentTime, .025);
      note.stop(audio.currentTime + .12);
    }
  }
  function audioFailure(error) {
    soundEnabled = false;
    setSoundLabel();
    announce(`Forest audio unavailable (${error.name}). The complete story is available silently.`);
  }
  async function enableSound() {
    clearTimeout(suspendTimer);
    const AudioEngine = window.AudioContext || window.webkitAudioContext;
    if (!AudioEngine) {
      announce("This browser does not support the forest soundscape. You can explore the full story silently.");
      return;
    }
    try {
      if (!audio) {
        audio = new AudioEngine();
        output = audio.createGain();
        output.gain.value = 0;
        output.connect(audio.destination);
        bed = audio.createGain();
        bed.gain.value = 0;
        const filter = audio.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 700;
        bed.connect(filter).connect(output);
        // A warm open fifth and filtered leaf texture, not a looping media download.
        [130.81, 196, 261.63].forEach((frequency, i) => {
          const oscillator = audio.createOscillator();
          const level = audio.createGain();
          oscillator.frequency.value = frequency;
          oscillator.detune.value = i * 3 - 3;
          level.gain.value = .25;
          oscillator.connect(level).connect(bed);
          oscillator.start();
          sources.push(oscillator);
        });
        const buffer = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate);
        const samples = buffer.getChannelData(0);
        let previous = 0;
        for (let i = 0; i < samples.length; i++) {
          previous = (previous + (Math.random() * 2 - 1) * .025) / 1.025;
          samples[i] = previous;
        }
        const rustle = audio.createBufferSource();
        rustle.buffer = buffer;
        rustle.loop = true;
        rustle.connect(bed);
        rustle.start();
        sources.push(rustle);
      }
      await audio.resume();
      soundEnabled = true;
      setSoundLabel();
      mixBed();
      accent(player.open ? pitchIndex : chapter);
    } catch (error) { audioFailure(error); }
  }
  function accent(index) {
    if (!soundEnabled || !audio || audio.state !== "running") return;
    clearCues();
    const now = audio.currentTime;
    const notes = index === 5 ? [261.63, 329.63, 392] : [[196], [220], [261.63], [293.66], [196]][index];
    notes.forEach((frequency, i) => {
      const note = audio.createOscillator();
      const gain = audio.createGain();
      note.type = "sine";
      note.frequency.setValueAtTime(frequency, now);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(.035, now + .025 + i * .12);
      gain.gain.exponentialRampToValueAtTime(.001, now + 1.8);
      note.connect(gain).connect(output);
      const cue = { note, gain };
      cues.add(cue);
      note.onended = () => { cues.delete(cue); note.disconnect(); gain.disconnect(); };
      note.start(now + i * .12);
      note.stop(now + 2);
    });
  }
  function toggleSound() {
    if (soundEnabled) {
      soundEnabled = false;
      clearCues();
      setSoundLabel();
      mixBed();
      suspendTimer = setTimeout(() => {
        if (!soundEnabled && audio) audio.suspend().catch(audioFailure);
      }, 350);
    } else enableSound();
  }
  find("#forest-sound").addEventListener("click", toggleSound);
  find("#pitch-sound").addEventListener("click", toggleSound);

  function stopSpeech(reset = true) {
    speechGeneration++;
    if (synth) synth.cancel();
    speech = null;
    if (reset) speechOffset = 0;
  }
  function loadVoices() {
    if (!synth) return;
    const selected = voiceSelect.value;
    voices = synth.getVoices().filter((voice) => /^en(?:-|_)/i.test(voice.lang));
    voiceSelect.replaceChildren(new Option("Default English voice", ""));
    voices.forEach((voice) => voiceSelect.add(new Option(`${voice.name} (${voice.lang})`, voice.voiceURI)));
    if (voices.some((voice) => voice.voiceURI === selected)) voiceSelect.value = selected;
  }
  function selectedVoice() { return voices.find((voice) => voice.voiceURI === voiceSelect.value); }
  function startSpeech() {
    if (!synth || !narrate.checked || !playing || !player.open) return;
    stopSpeech(false);
    const generation = speechGeneration;
    const offset = speechOffset;
    speechFinished = false;
    const utterance = new SpeechSynthesisUtterance(scenes[pitchIndex].script.slice(offset));
    speech = utterance;
    utterance.lang = "en-AU";
    utterance.rate = .94;
    const voice = selectedVoice();
    if (voice) utterance.voice = voice;
    utterance.onboundary = (event) => {
      if (generation === speechGeneration && event.name === "word") speechOffset = offset + event.charIndex;
    };
    utterance.onend = () => {
      if (generation !== speechGeneration || !playing) return;
      speech = null;
      speechFinished = true;
      elapsed = 0;
      scheduleFrame();
    };
    utterance.onerror = (event) => {
      if (generation !== speechGeneration || ["canceled", "interrupted"].includes(event.error)) return;
      setPlaying(false);
      narrate.checked = false;
      status.textContent = `Narration unavailable (${event.error}). Press Play to continue silently, or select another device voice.`;
      mixBed();
    };
    synth.speak(utterance);
  }

  function setPlaying(value) {
    playing = value;
    player.dataset.playing = String(playing);
    find("#pitch-play").textContent = playing ? "Pause" : "Play";
    if (playing) {
      if (speechFinished) { speechOffset = 0; speechFinished = false; elapsed = 0; }
      startSpeech();
    } else stopSpeech(false);
    mixBed();
    scheduleFrame();
  }
  function renderPitch(index) {
    pitchIndex = Math.max(0, Math.min(scenes.length - 1, index));
    stopSpeech();
    elapsed = 0;
    speechFinished = false;
    const scene = scenes[pitchIndex];
    find("#pitch-title").replaceChildren(...[...scene.title.childNodes].map((node) => node.cloneNode(true)));
    find("#pitch-label").textContent = scene.label;
    find("#pitch-line").textContent = scene.line;
    find("#pitch-transcript").textContent = scene.script;
    find("#pitch-art").replaceChildren(scene.art.cloneNode(true));
    find("#pitch-lesson").href = scene.href;
    find("#pitch-lesson").textContent = pitchIndex === 5 ? "Start the course →" : "Explore this act →";
    if (pitchIndex === 5) find("#pitch-lesson").href = find("#start").href;
    find("#pitch-position").textContent = `${pitchIndex + 1} / ${scenes.length}`;
    find("#pitch-prev").disabled = pitchIndex === 0;
    find("#pitch-next").disabled = pitchIndex === scenes.length - 1;
    find("#pitch-progress").value = pitchIndex;
    player.dataset.motif = scene.motif;
    status.textContent = "";
    accent(pitchIndex);
    if (playing) startSpeech();
    scheduleFrame();
  }
  function finishScene() {
    if (pitchIndex < scenes.length - 1) renderPitch(pitchIndex + 1);
    else {
      setPlaying(false);
      find("#pitch-progress").value = scenes.length;
      find("#pitch-play").textContent = "Replay";
      status.textContent = "The next Monday starts with you. Start the course, or replay the trailer.";
    }
  }
  function openPitch(index, trigger) {
    returnFocus = trigger;
    player.showModal();
    document.body.style.overflow = "hidden";
    document.body.classList.add("pitch-open");
    renderPitch(index);
    setPlaying(true);
    find("#pitch-close").focus();
  }
  function closePitch() {
    setPlaying(false);
    stopSpeech();
    clearCues();
    document.body.style.overflow = "";
    document.body.classList.remove("pitch-open");
    sceneDirty = true;
    mixBed();
    returnFocus?.focus();
    scheduleFrame();
  }
  if (typeof player.showModal === "function") {
    all("[data-pitch-start]").forEach((button) => {
      button.hidden = false;
      button.addEventListener("click", () => openPitch(Number(button.dataset.pitchStart), button));
    });
  }
  find("#pitch-close").addEventListener("click", () => player.close());
  player.addEventListener("close", closePitch);
  find("#pitch-prev").addEventListener("click", () => renderPitch(pitchIndex - 1));
  find("#pitch-next").addEventListener("click", () => renderPitch(pitchIndex + 1));
  function togglePlay() {
    if (find("#pitch-play").textContent === "Replay") renderPitch(0);
    setPlaying(!playing);
  }
  find("#pitch-play").addEventListener("click", togglePlay);
  player.addEventListener("keydown", (event) => {
    if (["INPUT", "SELECT", "TEXTAREA", "A", "SUMMARY"].includes(event.target.tagName)) return;
    if (event.key.toLowerCase() === "k") { event.preventDefault(); togglePlay(); }
    if (event.key === "ArrowRight") { event.preventDefault(); renderPitch(pitchIndex + 1); }
    if (event.key === "ArrowLeft") { event.preventDefault(); renderPitch(pitchIndex - 1); }
    if (event.code === "Space" && event.target.tagName !== "BUTTON") { event.preventDefault(); togglePlay(); }
  });
  find("#pitch-transcript-toggle").addEventListener("click", (event) => {
    const transcript = find("#pitch-transcript");
    transcript.hidden = !transcript.hidden;
    event.currentTarget.setAttribute("aria-expanded", String(!transcript.hidden));
    event.currentTarget.textContent = transcript.hidden ? "Show transcript" : "Hide transcript";
  });
  narrate.addEventListener("change", () => {
    stopSpeech();
    elapsed = 0;
    speechFinished = false;
    status.textContent = narrate.checked ? "Device narration enabled. Pausing resumes from the last reported word; some devices restart the passage." : "Silent trailer. Each act stays on screen long enough to read its transcript.";
    if (playing) startSpeech();
    mixBed();
  });
  voiceSelect.addEventListener("change", () => {
    speechOffset = 0;
    elapsed = 0;
    if (playing) startSpeech();
  });
  find("#voice-preview").addEventListener("click", () => {
    if (!synth) return;
    setPlaying(false);
    stopSpeech();
    const generation = speechGeneration;
    const preview = new SpeechSynthesisUtterance("Less work about work. More room for what matters. Let's grow something useful.");
    preview.lang = "en-AU";
    preview.rate = .94;
    const voice = selectedVoice();
    if (voice) preview.voice = voice;
    preview.onend = () => { if (generation === speechGeneration) status.textContent = "Voice preview finished. Press Play when you're ready."; };
    preview.onerror = (event) => {
      if (generation === speechGeneration && !["canceled", "interrupted"].includes(event.error)) status.textContent = `Voice preview failed (${event.error}). Try another voice or continue silently.`;
    };
    synth.speak(preview);
    status.textContent = "Previewing the selected device voice. The trailer is paused.";
  });
  if (synth) {
    loadVoices();
    synth.addEventListener("voiceschanged", loadVoices);
  } else {
    narrate.disabled = true;
    voiceSelect.disabled = true;
    find("#voice-preview").disabled = true;
    find("#voice-help").textContent = "Device speech is unavailable in this browser. The full transcript and silent trailer remain available.";
  }

  // One animation clock owns silent timing; narrated scenes wait for speech end.
  function tick(now) {
    frame = 0;
    const dt = lastFrame ? Math.min((now - lastFrame) / 1000, .1) : 0;
    lastFrame = now;
    if (sceneDirty) { updateChapter(); sceneDirty = false; }
    drawLeaves(dt);
    if (player.open && playing) {
      elapsed += dt;
      const seconds = scenes[pitchIndex].script.split(/\s+/).length / 2.25 + 3;
      const fraction = narrate.checked ? (speechFinished ? 1 : Math.min(.95, elapsed / seconds)) : Math.min(1, elapsed / seconds);
      find("#pitch-progress").value = pitchIndex + fraction;
      if ((narrate.checked && speechFinished && elapsed >= 1.3) || (!narrate.checked && elapsed >= seconds)) finishScene();
    }
    scheduleFrame();
  }
  function scheduleFrame() {
    if (!pageVisible || frame) return;
    const visibleArt = !player.open && !motionPaused && window.scrollY < scenes.at(-1).element.offsetTop + innerHeight * 2;
    if (sceneDirty || visibleArt || (player.open && playing)) frame = requestAnimationFrame(tick);
    else lastFrame = 0;
  }
  document.addEventListener("visibilitychange", () => {
    pageVisible = !document.hidden;
    if (!pageVisible) {
      cancelAnimationFrame(frame);
      frame = 0;
      lastFrame = 0;
      if (player.open && playing) {
        setPlaying(false);
        status.textContent = "Paused while this tab was hidden. Press Play to continue.";
      }
      if (audio) audio.suspend().catch(audioFailure);
    } else {
      if (soundEnabled && audio) audio.resume().catch(audioFailure);
      sceneDirty = true;
      scheduleFrame();
    }
  });
  addEventListener("pagehide", () => {
    clearTimeout(suspendTimer);
    stopSpeech();
    if (audio) {
      sources.forEach((source) => { source.stop(); source.disconnect(); });
      sources = [];
      audio.close().catch(audioFailure);
      audio = null;
      bed = null;
      output = null;
      cues.clear();
      soundEnabled = false;
      setSoundLabel();
    }
  });
  const skipOpening = find("#skip-opening");
  if (!reduced.matches) {
    skipOpening.hidden = false;
    skipOpening.addEventListener("click", () => {
      document.body.classList.add("opening-finished");
      skipOpening.hidden = true;
      find("#start").focus();
    });
    find(".seed-line").addEventListener("animationend", () => { skipOpening.hidden = true; });
  }
  document.body.classList.add("cinema-ready");
  find(".trail-tools").hidden = false;
  resize();
  updateMotion();
})();
