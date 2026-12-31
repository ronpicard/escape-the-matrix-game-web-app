import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  LIMITS,
  cleanSettings,
  clearSave,
  loadRecord,
  loadSave,
  loadSettings,
  recordEnding,
  saveSettings,
  storeSave
} from "./storage.js";
import { ENDINGS, SECRET_HINTS } from "./endings.js";

var data;
beforeEach(function () {
  data = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k)
  });
});
afterEach(function () {
  vi.unstubAllGlobals();
});

describe("settings", function () {
  it("follow the system's reduced motion until the player chooses", function () {
    expect(loadSettings(true).reduceMotion).toBe(true);
    var s = loadSettings(true);
    s.reduceMotion = false;
    saveSettings(s);
    expect(loadSettings(true).reduceMotion).toBe(false);
  });

  it("clamp numbers and ignore values of the wrong kind", function () {
    var base = loadSettings(false);
    var s = cleanSettings({ fov: 900, volume: -2, enemySpeed: "fast", quality: "ultra" }, base);
    expect(s.fov).toBe(LIMITS.fov[1]);
    expect(s.volume).toBe(0);
    expect(s.enemySpeed).toBe(1);
    expect(s.quality).toBe("auto");
    expect(cleanSettings(null, base)).toEqual(base);
  });
});

describe("saves and records", function () {
  it("round-trip a checkpoint and clear it", function () {
    storeSave("pistol", 83);
    expect(loadSave()).toEqual({ checkpoint: "pistol", time: 83 });
    clearSave();
    expect(loadSave()).toBeNull();
  });

  it("keep the fastest escape and each secret once", function () {
    recordEnding("won", null, 200);
    recordEnding("won", null, 260);
    recordEnding("won", null, 150);
    recordEnding("booth_abandon", 2, 5);
    recordEnding("booth_abandon", 2, 5);
    recordEnding("caught", null, 9);
    expect(loadRecord()).toEqual({ best: 150, secrets: [2] });
  });

  it("survive blocked storage", function () {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      }
    });
    expect(loadSave()).toBeNull();
    expect(loadRecord()).toEqual({ best: 0, secrets: [] });
    expect(() => storeSave("red", 1)).not.toThrow();
  });
});

describe("endings", function () {
  it("cover every way a run can end", function () {
    [
      "won",
      "caught",
      "brawl",
      "booth_abandon",
      "animal_secret_cat",
      "animal_secret_rabbit",
      "morpheus_secret"
    ].forEach(function (k) {
      expect(ENDINGS[k].title.length).toBeGreaterThan(0);
      expect(ENDINGS[k].lines.length).toBeGreaterThan(0);
      expect(ENDINGS[k].button.length).toBeGreaterThan(0);
    });
  });

  it("hint at each of the three secrets", function () {
    expect(Object.keys(SECRET_HINTS).length).toBe(3);
  });
});
