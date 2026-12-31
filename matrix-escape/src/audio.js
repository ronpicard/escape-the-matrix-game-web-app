/**
 * Tiny WebAudio synth for game SFX — no assets, a few oscillator/noise
 * envelopes. Everything is defensive: without an AudioContext (old browser,
 * tests, or before the first user gesture) every call is a silent no-op.
 */

var ctx = null;
var master = null;
var noiseBuf = null;
var enabled = true;
var slowMoMusic = null;
var volume = 0.8;
var ambience = null;
var BASE_GAIN = 0.34;

/** Create/resume the context. Must be called from a user gesture. */
function initAudio() {
  try {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = enabled ? BASE_GAIN * volume : 0;
      var comp = ctx.createDynamicsCompressor();
      master.connect(comp);
      comp.connect(ctx.destination);
      var len = ctx.sampleRate * 0.5;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended") ctx.resume();
  } catch {
    ctx = null;
  }
}

function setAudioEnabled(on) {
  enabled = !!on;
  if (!on) stopSlowMoMusic();
  applyVolume();
}

function setVolume(v) {
  volume = Math.max(0, Math.min(1, v));
  applyVolume();
}

function applyVolume() {
  if (master) master.gain.setTargetAtTime(enabled ? BASE_GAIN * volume : 0, ctx.currentTime, 0.05);
}

/** Freeze/unfreeze all sound with the game's pause state. Suspending the
 * context silences in-flight and scheduled sounds and resumes them in place. */
function setAudioPaused(paused) {
  if (!ctx) return;
  try {
    if (paused) ctx.suspend();
    else ctx.resume();
  } catch {
    /* ok */
  }
}

function ready() {
  return enabled && ctx && ctx.state === "running";
}

/** One oscillator blip: type, start/end frequency, duration, peak gain. */
function blip(type, f0, f1, dur, peak, delay) {
  if (!ready()) return;
  var t = ctx.currentTime + (delay || 0);
  var o = ctx.createOscillator();
  var g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  g.gain.setValueAtTime(peak, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/** Filtered noise burst for percussive sounds. */
function thump(filterFreq, dur, peak, delay) {
  if (!ready()) return;
  var t = ctx.currentTime + (delay || 0);
  var src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  var f = ctx.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = filterFreq;
  var g = ctx.createGain();
  g.gain.setValueAtTime(peak, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(master);
  src.start(t);
  src.stop(t + dur + 0.02);
}

function shoot() {
  thump(3600, 0.12, 0.8);
  thump(500, 0.22, 0.6);
  blip("square", 700, 70, 0.09, 0.28);
}

function machineGunShot() {
  thump(3000, 0.07, 0.55);
  thump(420, 0.1, 0.4);
  blip("square", 520 + Math.random() * 120, 90, 0.05, 0.18);
}

function pickup() {
  blip("sine", 620, 1240, 0.12, 0.3);
  blip("sine", 930, 1860, 0.16, 0.22, 0.07);
}

function doorOpen() {
  thump(300, 0.5, 0.5);
  blip("sine", 90, 45, 0.5, 0.35);
}

function punch() {
  thump(700, 0.12, 0.8);
  blip("sine", 160, 60, 0.1, 0.4);
}

function playerHit() {
  thump(500, 0.2, 0.6);
  blip("sawtooth", 220, 70, 0.18, 0.25);
}

function agentDown() {
  blip("sawtooth", 420, 40, 0.35, 0.3);
  thump(900, 0.25, 0.4, 0.05);
}

/** Soft step; every other one is a touch lower. */
var stepAlt = false;
function footstep(sprint) {
  stepAlt = !stepAlt;
  thump(stepAlt ? 420 : 340, 0.09, sprint ? 0.2 : 0.12);
  blip("sine", stepAlt ? 95 : 82, 50, 0.07, sprint ? 0.12 : 0.07);
}

/** An agent has noticed you. */
function alertSting() {
  blip("sawtooth", 180, 175, 0.4, 0.1);
  blip("sawtooth", 271, 268, 0.4, 0.09);
  blip("square", 1400, 900, 0.06, 0.05);
}

/** A display case giving way. */
function glass() {
  for (var i = 0; i < 9; i++) {
    blip("triangle", 2200 + Math.random() * 3800, 1500, 0.12, 0.07, Math.random() * 0.28);
  }
  thump(6500, 0.35, 0.3);
}

/** Metal on a hard floor. */
function clang() {
  blip("triangle", 620, 590, 0.4, 0.16);
  blip("square", 1487, 1440, 0.22, 0.05);
  thump(2400, 0.12, 0.3);
}

/** An arm coming round. */
function swing() {
  thump(900, 0.16, 0.22);
  blip("sine", 240, 110, 0.14, 0.08);
}

function enemyShot() {
  thump(1800, 0.14, 0.4);
  blip("square", 420, 90, 0.1, 0.12);
}

function impact() {
  thump(5200, 0.05, 0.18);
  blip("triangle", 1900 + Math.random() * 900, 600, 0.05, 0.05);
}

function hitConfirm() {
  blip("square", 1150, 820, 0.045, 0.1);
}

function dryClick() {
  blip("square", 260, 180, 0.03, 0.06);
}

function heartbeat() {
  blip("sine", 62, 38, 0.13, 0.5);
  blip("sine", 56, 34, 0.15, 0.4, 0.2);
}

function uiTick() {
  blip("square", 880, 1320, 0.05, 0.08);
}

function slowMoEnter() {
  blip("sine", 520, 52, 0.8, 0.4);
  thump(700, 0.7, 0.3);
}

/**
 * Room tone: a low drone with a slow filter sweep. `setTension` brings in a
 * pulse during fights; both run until the game stops them.
 */
function startAmbience() {
  if (!ctx || ambience) return;
  try {
    var t = ctx.currentTime;
    var out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.5, t + 3);
    var lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 260;
    lp.Q.value = 3;
    out.connect(master);
    lp.connect(out);
    var nodes = [];
    [36.71, 55.0, 73.6, 110.3].forEach(function (f, i) {
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      o.type = i < 2 ? "sawtooth" : "triangle";
      o.frequency.value = f;
      o.detune.value = i * 4 - 6;
      g.gain.value = [0.16, 0.1, 0.09, 0.05][i];
      o.connect(g);
      g.connect(lp);
      o.start();
      nodes.push(o);
    });
    var lfo = ctx.createOscillator();
    var lg = ctx.createGain();
    lfo.frequency.value = 0.07;
    lg.gain.value = 130;
    lfo.connect(lg);
    lg.connect(lp.frequency);
    lfo.start();
    nodes.push(lfo);
    ambience = { out: out, nodes: nodes, tension: 0, next: 0, step: 0 };
  } catch {
    ambience = null;
  }
}

/** Call every frame; schedules the fight pulse a little ahead of time. */
function updateAmbience(tension) {
  if (!ambience || !ready()) return;
  ambience.tension += (tension - ambience.tension) * 0.03;
  var now = ctx.currentTime;
  if (ambience.next < now) ambience.next = now + 0.05;
  while (ambience.next < now + 0.12) {
    var k = ambience.tension;
    var d = ambience.next - now;
    if (k > 0.08 && !slowMoMusic) {
      var n = ambience.step % 16;
      var bass = [
        36.71, 0, 36.71, 73.42, 0, 36.71, 43.65, 0, 36.71, 0, 36.71, 73.42, 0, 55, 43.65, 41.2
      ][n];
      if (bass) blip("sawtooth", bass * 2, bass * 1.98, 0.13, 0.13 * k, d);
      if (n % 4 === 0) blip("sine", 120, 40, 0.12, 0.34 * k, d);
      if (n % 2 === 1) thump(7000, 0.03, 0.05 * k, d);
      if (n === 4 || n === 12) thump(2400, 0.1, 0.13 * k, d);
    }
    ambience.step++;
    ambience.next += 0.118;
  }
}

function stopAmbience() {
  if (!ambience) return;
  var a = ambience;
  ambience = null;
  try {
    a.out.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.3);
    a.nodes.forEach(function (n) {
      n.stop(ctx.currentTime + 1.5);
    });
  } catch {
    /* already stopped */
  }
}

/**
 * Matrix Time music: a driving ~150 BPM D-minor groove — 16th-note arpeggio,
 * eighth-note bass pulse, off-beat hat ticks over a detuned pad — scheduled
 * for the full 7s window and faded out early on stop.
 */
var SLOWMO_STEP = 0.15; // 16th note at ~100 BPM double-time feel
var SLOWMO_LEN = 7.4;

function startSlowMoMusic() {
  if (!ready() || slowMoMusic) return;
  var t0 = ctx.currentTime;
  var out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, t0);
  out.gain.exponentialRampToValueAtTime(1, t0 + 0.2);
  var lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 2600;
  out.connect(lp);
  lp.connect(master);

  var sources = [];
  function tone(type, freq, at, dur, peak) {
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(peak, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + dur);
    o.connect(g);
    g.connect(out);
    o.start(at);
    o.stop(at + dur + 0.02);
    sources.push(o);
  }

  // Pad: D3 / F3 / A3 triangles, slightly detuned pairs for width
  var padFreqs = [146.83, 174.61, 220.0];
  for (var i = 0; i < padFreqs.length; i++) {
    for (var d = -1; d <= 1; d += 2) {
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      o.type = "triangle";
      o.frequency.value = padFreqs[i];
      o.detune.value = d * 5;
      g.gain.value = 0.035;
      o.connect(g);
      g.connect(out);
      o.start(t0);
      o.stop(t0 + SLOWMO_LEN);
      sources.push(o);
    }
  }

  var steps = Math.floor((SLOWMO_LEN - 0.4) / SLOWMO_STEP);
  // Arpeggio: two-octave D-minor up/down run, one pluck per 16th
  var arp = [293.66, 349.23, 440.0, 587.33, 698.46, 587.33, 440.0, 349.23];
  // Bass: eighth-note pulse walking D2-D2-F2-A2
  var bass = [73.42, 73.42, 87.31, 110.0];
  for (var n = 0; n < steps; n++) {
    var at = t0 + 0.1 + n * SLOWMO_STEP;
    tone("sine", arp[n % arp.length], at, 0.14, 0.11);
    if (n % 2 === 0) tone("sine", bass[(n / 2) % bass.length], at, 0.26, 0.16);
    // Off-beat hat: a tiny high blip between bass pulses for drive
    if (n % 2 === 1) tone("square", 5200, at, 0.03, 0.02);
  }
  slowMoMusic = { out: out, sources: sources };
}

function stopSlowMoMusic() {
  if (!slowMoMusic || !ctx) return;
  var m = slowMoMusic;
  slowMoMusic = null;
  try {
    var t = ctx.currentTime;
    m.out.gain.cancelScheduledValues(t);
    m.out.gain.setValueAtTime(Math.max(m.out.gain.value, 0.0001), t);
    m.out.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    for (var i = 0; i < m.sources.length; i++) m.sources[i].stop(t + 0.4);
  } catch {
    /* already stopped */
  }
}

function winSting() {
  blip("sine", 440, 880, 0.3, 0.3);
  blip("sine", 660, 1320, 0.35, 0.25, 0.15);
  blip("sine", 880, 1760, 0.5, 0.2, 0.3);
}

function caughtSting() {
  blip("sawtooth", 300, 60, 0.6, 0.35);
  thump(400, 0.6, 0.5, 0.05);
}

export {
  initAudio,
  setAudioEnabled,
  setVolume,
  footstep,
  alertSting,
  glass,
  clang,
  swing,
  enemyShot,
  impact,
  hitConfirm,
  dryClick,
  heartbeat,
  uiTick,
  slowMoEnter,
  startAmbience,
  updateAmbience,
  stopAmbience,
  setAudioPaused,
  shoot,
  machineGunShot,
  pickup,
  doorOpen,
  punch,
  playerHit,
  agentDown,
  startSlowMoMusic,
  stopSlowMoMusic,
  winSting,
  caughtSting
};
