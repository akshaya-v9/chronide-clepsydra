"use strict";

(() => {
  const AudioContextConstructor =
    window.AudioContext || window.webkitAudioContext;
  const muteButton = document.getElementById("audio-mute");
  const musicEnabledInput = document.getElementById("music-enabled");
  const masterVolumeInput = document.getElementById("master-volume");
  const musicVolumeInput = document.getElementById("music-volume");
  const effectsVolumeInput = document.getElementById("effects-volume");
  const autosaveInput = document.getElementById("progress-autosave");
  const status = document.getElementById("settings-status");
  const fullscreenButton = document.getElementById("fullscreen-toggle");
  const restoreButton = document.getElementById("restore-audio-settings");
  const stage = document.getElementById("game-stage");
  const controls = document.querySelector(".game-controls");
  const settingsKey = "chronide-clepsydra-settings";
  const defaultSettings = {
    muted: false,
    musicEnabled: true,
    masterVolume: 0.8,
    musicVolume: 0.24,
    effectsVolume: 0.7,
    autoSaveProgress: true,
  };
  const melody = [
    293.66, 0, 349.23, 440, 0, 523.25, 440, 349.23,
    293.66, 0, 349.23, 440, 0, 392, 349.23, 261.63,
    293.66, 0, 349.23, 440, 0, 523.25, 587.33, 523.25,
    440, 0, 392, 349.23, 0, 329.63, 293.66, 261.63,
  ];

  let audioContext = null;
  let masterGain = null;
  let musicGain = null;
  let effectsGain = null;
  let musicScheduler = null;
  let nextNoteTime = 0;
  let noteIndex = 0;
  let muted = false;
  let musicEnabled = musicEnabledInput.checked;
  let musicVolume = Number(musicVolumeInput.value);
  let effectsVolume = Number(effectsVolumeInput.value);
  let audioTransition = Promise.resolve();
  let pauseRequested = false;
  let settingsStorageError = "";

  function readSavedSettings() {
    try {
      const saved = window.localStorage.getItem(settingsKey);
      if (saved === null) return { ...defaultSettings };

      const parsed = JSON.parse(saved);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("Saved settings have an invalid format.");
      }
      const volume = (value, fallback) =>
        Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback;
      return {
        muted:
          typeof parsed.muted === "boolean"
            ? parsed.muted
            : defaultSettings.muted,
        musicEnabled:
          typeof parsed.musicEnabled === "boolean"
            ? parsed.musicEnabled
            : defaultSettings.musicEnabled,
        autoSaveProgress:
          typeof parsed.autoSaveProgress === "boolean"
            ? parsed.autoSaveProgress
            : defaultSettings.autoSaveProgress,
        masterVolume: volume(
          parsed.masterVolume,
          defaultSettings.masterVolume,
        ),
        musicVolume: volume(parsed.musicVolume, defaultSettings.musicVolume),
        effectsVolume: volume(
          parsed.effectsVolume,
          defaultSettings.effectsVolume,
        ),
      };
    } catch (error) {
      settingsStorageError = `Could not load saved settings: ${error.message}`;
      return { ...defaultSettings };
    }
  }

  const savedSettings = readSavedSettings();
  muted = savedSettings.muted;
  musicEnabled = savedSettings.musicEnabled;
  musicVolume = savedSettings.musicVolume;
  effectsVolume = savedSettings.effectsVolume;
  masterVolumeInput.value = String(savedSettings.masterVolume);
  musicEnabledInput.checked = musicEnabled;
  musicVolumeInput.value = String(musicVolume);
  effectsVolumeInput.value = String(effectsVolume);
  autosaveInput.checked = savedSettings.autoSaveProgress;
  let masterVolume = savedSettings.masterVolume;

  function saveSettings() {
    try {
      window.localStorage.setItem(
        settingsKey,
        JSON.stringify({
          muted,
          musicEnabled,
          autoSaveProgress: autosaveInput.checked,
          masterVolume,
          musicVolume,
          effectsVolume,
        }),
      );
      settingsStorageError = "";
      status.textContent = "Settings saved.";
    } catch (error) {
      settingsStorageError = `Could not save settings: ${error.message}`;
      status.textContent = settingsStorageError;
    }
  }

  function updateMuteControl() {
    muteButton.setAttribute("aria-pressed", String(muted));
    muteButton.setAttribute(
      "aria-label",
      muted ? "Unmute all audio" : "Mute all audio",
    );
    muteButton.textContent = muted ? "SOUND OFF" : "SOUND ON";
  }

  function updateGains() {
    if (!audioContext) return;
    const now = audioContext.currentTime;
    masterGain.gain.setTargetAtTime(muted ? 0 : masterVolume, now, 0.025);
    musicGain.gain.setTargetAtTime(
      musicEnabled ? musicVolume : 0,
      now,
      0.04,
    );
    effectsGain.gain.setTargetAtTime(effectsVolume, now, 0.025);
  }

  function scheduleTone(frequency, options = {}) {
    const {
      delay = 0,
      duration = 0.2,
      endFrequency = frequency,
      type = "sine",
      volume = 0.12,
      destination = effectsGain,
    } = options;
    const start = audioContext.currentTime + delay;
    const end = start + duration;
    const oscillator = audioContext.createOscillator();
    const envelope = audioContext.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(1, endFrequency),
      end,
    );
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.linearRampToValueAtTime(volume, start + 0.015);
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    oscillator.connect(envelope);
    envelope.connect(destination);
    oscillator.start(start);
    oscillator.stop(end + 0.02);
  }

  function scheduleMelodyNote(time, frequency) {
    if (!frequency) return;
    const oscillator = audioContext.createOscillator();
    const envelope = audioContext.createGain();
    const end = time + 0.42;
    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(frequency, time);
    envelope.gain.setValueAtTime(0.0001, time);
    envelope.gain.linearRampToValueAtTime(0.055, time + 0.025);
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    oscillator.connect(envelope);
    envelope.connect(musicGain);
    oscillator.start(time);
    oscillator.stop(end + 0.02);
  }

  function scheduleMusic() {
    const horizon = audioContext.currentTime + 0.15;
    while (nextNoteTime < horizon) {
      scheduleMelodyNote(nextNoteTime, melody[noteIndex]);
      noteIndex = (noteIndex + 1) % melody.length;
      nextNoteTime += 60 / 76 / 2;
    }
  }

  function startMusic() {
    if (musicScheduler !== null || !musicEnabled) return;
    nextNoteTime = audioContext.currentTime + 0.04;
    musicScheduler = window.setInterval(scheduleMusic, 80);
    scheduleMusic();
  }

  function initialize() {
    if (audioContext) {
      if (audioContext.state !== "running" || pauseRequested) resume();
      return true;
    }
    if (!AudioContextConstructor) {
      status.textContent = "Web Audio is not supported in this browser.";
      return false;
    }

    audioContext = new AudioContextConstructor();
    masterGain = audioContext.createGain();
    musicGain = audioContext.createGain();
    effectsGain = audioContext.createGain();
    musicGain.connect(masterGain);
    effectsGain.connect(masterGain);
    masterGain.connect(audioContext.destination);
    updateGains();

    for (const frequency of [73.42, 110, 146.83]) {
      const drone = audioContext.createOscillator();
      const droneGain = audioContext.createGain();
      drone.type = "sine";
      drone.frequency.value = frequency;
      droneGain.gain.value = 0.035;
      drone.connect(droneGain);
      droneGain.connect(musicGain);
      drone.start();
    }

    audioTransition = audioContext.resume().catch(() => {
      status.textContent = "Audio is paused by your browser.";
    });
    status.textContent =
      settingsStorageError || "Ambient music and effects are ready.";
    startMusic();
    return true;
  }

  function play(name) {
    if (!initialize()) return;

    const tone = (frequency, options) =>
      scheduleTone(frequency, options);
    switch (name) {
      case "start":
        tone(392, { type: "triangle", volume: 0.1 });
        tone(587.33, { type: "triangle", delay: 0.11, volume: 0.08 });
        break;
      case "jump":
        tone(240, {
          endFrequency: 520,
          duration: 0.16,
          type: "triangle",
          volume: 0.13,
        });
        break;
      case "land":
        tone(150, {
          endFrequency: 85,
          duration: 0.12,
          type: "triangle",
          volume: 0.12,
        });
        break;
      case "step":
        tone(115, { duration: 0.055, type: "triangle", volume: 0.045 });
        break;
      case "water":
        tone(420, {
          endFrequency: 260,
          duration: 0.12,
          type: "sine",
          volume: 0.075,
        });
        break;
      case "gear":
        tone(620, { duration: 0.08, type: "triangle", volume: 0.07 });
        tone(830, {
          delay: 0.035,
          duration: 0.09,
          type: "sine",
          volume: 0.045,
        });
        break;
      case "balance":
        tone(440, { type: "sine", volume: 0.09 });
        tone(554.37, { delay: 0.09, type: "sine", volume: 0.08 });
        tone(659.25, { delay: 0.18, type: "sine", volume: 0.07 });
        break;
      case "gate":
        tone(293.66, { type: "triangle", duration: 0.45, volume: 0.11 });
        tone(440, {
          delay: 0.08,
          type: "sine",
          duration: 0.55,
          volume: 0.08,
        });
        tone(587.33, {
          delay: 0.16,
          type: "sine",
          duration: 0.65,
          volume: 0.07,
        });
        break;
      case "hit":
        tone(180, {
          endFrequency: 55,
          duration: 0.26,
          type: "sawtooth",
          volume: 0.15,
        });
        break;
      case "fall":
        tone(330, {
          endFrequency: 100,
          duration: 0.25,
          type: "sine",
          volume: 0.1,
        });
        break;
      case "win":
        [392, 493.88, 587.33, 783.99].forEach((frequency, index) =>
          tone(frequency, {
            delay: index * 0.12,
            duration: 0.48,
            type: "triangle",
            volume: 0.1,
          }),
        );
        break;
      case "lose":
        tone(392, {
          endFrequency: 220,
          duration: 0.35,
          type: "triangle",
          volume: 0.12,
        });
        tone(220, {
          endFrequency: 110,
          delay: 0.22,
          duration: 0.45,
          type: "sine",
          volume: 0.1,
        });
        break;
      case "restart":
        tone(320, {
          endFrequency: 480,
          duration: 0.14,
          type: "triangle",
          volume: 0.08,
        });
        break;
      case "level":
        tone(349.23, { type: "sine", volume: 0.08 });
        tone(440, { delay: 0.1, type: "sine", volume: 0.08 });
        tone(587.33, { delay: 0.2, type: "sine", volume: 0.08 });
        break;
    }
  }

  function pause() {
    if (!audioContext) return;
    pauseRequested = true;
    audioTransition = audioTransition.then(() => {
      if (audioContext.state === "running") return audioContext.suspend();
    }).catch(() => {
      status.textContent = "Audio could not be paused by your browser.";
    });
  }

  function resume() {
    if (!audioContext) return initialize();
    pauseRequested = false;
    audioTransition = audioTransition.then(() => {
      if (audioContext.state !== "running") return audioContext.resume();
    }).catch(() => {
      status.textContent = "Audio is paused by your browser.";
    });
    return true;
  }

  function updateControlGains() {
    if (audioContext) updateGains();
    else initialize();
  }

  function updateFullscreenControl() {
    const fullscreenAvailable =
      typeof stage.requestFullscreen === "function" &&
      typeof document.exitFullscreen === "function" &&
      document.fullscreenEnabled !== false;
    const isFullscreen = document.fullscreenElement === stage;
    fullscreenButton.disabled = !fullscreenAvailable;
    fullscreenButton.setAttribute("aria-pressed", String(isFullscreen));
    fullscreenButton.textContent = isFullscreen
      ? "EXIT FULLSCREEN"
      : "ENTER FULLSCREEN";
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement === stage) {
        await document.exitFullscreen();
      } else {
        await stage.requestFullscreen();
      }
    } catch (error) {
      status.textContent = `Fullscreen could not be changed: ${error.message}`;
    }
  }

  muteButton.addEventListener("click", () => {
    muted = !muted;
    updateMuteControl();
    updateControlGains();
    saveSettings();
  });
  musicEnabledInput.addEventListener("change", () => {
    musicEnabled = musicEnabledInput.checked;
    updateControlGains();
    if (audioContext) {
      if (musicEnabled) startMusic();
      else {
        window.clearInterval(musicScheduler);
        musicScheduler = null;
      }
    }
    saveSettings();
  });
  masterVolumeInput.addEventListener("input", () => {
    masterVolume = Number(masterVolumeInput.value);
    updateControlGains();
  });
  masterVolumeInput.addEventListener("change", saveSettings);
  musicVolumeInput.addEventListener("change", saveSettings);
  effectsVolumeInput.addEventListener("change", saveSettings);
  musicVolumeInput.addEventListener("input", () => {
    musicVolume = Number(musicVolumeInput.value);
    updateControlGains();
  });
  effectsVolumeInput.addEventListener("input", () => {
    effectsVolume = Number(effectsVolumeInput.value);
    updateControlGains();
  });
  restoreButton.addEventListener("click", () => {
    muted = defaultSettings.muted;
    musicEnabled = defaultSettings.musicEnabled;
    masterVolume = defaultSettings.masterVolume;
    musicVolume = defaultSettings.musicVolume;
    effectsVolume = defaultSettings.effectsVolume;
    musicEnabledInput.checked = musicEnabled;
    autosaveInput.checked = defaultSettings.autoSaveProgress;
    masterVolumeInput.value = String(masterVolume);
    musicVolumeInput.value = String(musicVolume);
    effectsVolumeInput.value = String(effectsVolume);
    updateMuteControl();
    if (audioContext) {
      updateGains();
      startMusic();
    }
    saveSettings();
  });
  autosaveInput.addEventListener("change", saveSettings);
  fullscreenButton.addEventListener("click", toggleFullscreen);
  document.addEventListener("fullscreenchange", () => {
    updateFullscreenControl();
    status.textContent =
      document.fullscreenElement === stage
        ? "Fullscreen enabled."
        : "Fullscreen exited.";
  });
  controls.addEventListener("keydown", (event) => {
    if (event.code !== "KeyP" && event.code !== "Escape") {
      event.stopPropagation();
    }
  });

  window.addEventListener("pointerdown", initialize, { once: true });
  window.addEventListener("keydown", initialize, { once: true });
  updateMuteControl();
  updateFullscreenControl();
  if (settingsStorageError) status.textContent = settingsStorageError;

  window.gameAudio = { pause, play, resume };
})();
