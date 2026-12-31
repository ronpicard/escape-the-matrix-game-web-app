/** Saved progress, records and settings. Every read tolerates missing or damaged data. */
import { parseSave } from "./logic.js";

var SAVE = "escape-the-matrix:save";
var RECORD = "escape-the-matrix:record";
var SETTINGS = "escape-the-matrix:settings";

var DEFAULTS = {
  sensitivity: 1,
  brightness: 1,
  enemySpeed: 1,
  fov: 75,
  volume: 0.8,
  invertY: false,
  soundOn: true,
  reduceMotion: false,
  quality: "auto"
};
var LIMITS = {
  sensitivity: [0.2, 3],
  brightness: [0.6, 1.8],
  enemySpeed: [0.5, 1.5],
  fov: [60, 100],
  volume: [0, 1]
};

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage can be blocked; the game still runs */
  }
}

function cleanSettings(raw, base) {
  var out = Object.assign({}, base);
  if (!raw || typeof raw !== "object") return out;
  Object.keys(LIMITS).forEach(function (k) {
    if (typeof raw[k] === "number" && isFinite(raw[k])) {
      out[k] = Math.max(LIMITS[k][0], Math.min(LIMITS[k][1], raw[k]));
    }
  });
  ["invertY", "soundOn", "reduceMotion"].forEach(function (k) {
    if (typeof raw[k] === "boolean") out[k] = raw[k];
  });
  if (["auto", "high", "low"].indexOf(raw.quality) >= 0) out.quality = raw.quality;
  return out;
}

function loadSettings(prefersReduced) {
  var raw = null;
  try {
    raw = JSON.parse(read(SETTINGS));
  } catch {
    /* use defaults */
  }
  return cleanSettings(raw, Object.assign({}, DEFAULTS, { reduceMotion: !!prefersReduced }));
}

function saveSettings(s) {
  write(SETTINGS, JSON.stringify(s));
}

function loadSave() {
  return parseSave(read(SAVE));
}

function storeSave(checkpoint, time) {
  if (checkpoint === "start") return;
  write(SAVE, JSON.stringify({ checkpoint: checkpoint, time: time }));
}

function clearSave() {
  write(SAVE, null);
}

/** { best: seconds | 0, secrets: number[] } */
function loadRecord() {
  try {
    var o = JSON.parse(read(RECORD));
    return {
      best: Number(o.best) > 0 ? Math.floor(Number(o.best)) : 0,
      secrets: [1, 2, 3].filter(function (n) {
        return Array.isArray(o.secrets) && o.secrets.indexOf(n) >= 0;
      })
    };
  } catch {
    return { best: 0, secrets: [] };
  }
}

function recordEnding(kind, secret, time) {
  var r = loadRecord();
  if (kind === "won" && (!r.best || time < r.best)) r.best = time;
  if (secret && r.secrets.indexOf(secret) < 0) r.secrets.push(secret);
  write(RECORD, JSON.stringify(r));
  return r;
}

export {
  LIMITS,
  cleanSettings,
  loadSettings,
  saveSettings,
  loadSave,
  storeSave,
  clearSave,
  loadRecord,
  recordEnding
};
