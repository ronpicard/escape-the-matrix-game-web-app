import React, { useEffect, useRef, useState } from "react";
import Controls from "./Controls.jsx";
import { SECRET_HINTS } from "../endings.js";
import { LIMITS } from "../storage.js";

var SLIDERS = [
  ["sensitivity", "Look speed", 0.1, (v) => v.toFixed(1) + "×"],
  ["volume", "Volume", 0.05, (v) => Math.round(v * 100) + "%"],
  ["brightness", "Brightness", 0.1, (v) => Math.round(v * 100) + "%"],
  ["enemySpeed", "Agent speed", 0.1, (v) => v.toFixed(1) + "×"],
  ["fov", "Field of view", 5, (v) => v + "°"]
];
var SWITCHES = [
  ["soundOn", "Sound"],
  ["invertY", "Invert look"],
  ["reduceMotion", "Reduce motion"]
];

export default function PauseMenu({
  settings,
  onChange,
  secrets,
  touch,
  onResume,
  onRestart,
  onQuit
}) {
  var box = useRef(null);
  var tabState = useState("options");
  var tab = tabState[0];
  var setTab = tabState[1];
  useEffect(function () {
    box.current.querySelector(".primary").focus({ preventScroll: true });
  }, []);
  function onKey(e) {
    if (e.key === "Escape") {
      e.stopPropagation();
      onResume();
    }
    if (e.key !== "Tab") return;
    var f = box.current.querySelectorAll("button, input, select");
    var edge = e.shiftKey ? f[0] : f[f.length - 1];
    if (document.activeElement === edge) {
      e.preventDefault();
      f[e.shiftKey ? f.length - 1 : 0].focus();
    }
  }
  return (
    <div
      className="pause"
      role="dialog"
      aria-modal="true"
      aria-label="Paused"
      ref={box}
      onKeyDown={onKey}
    >
      <div className="pause-card">
        <h2>Paused</h2>
        <div className="actions">
          <button className="btn primary" onClick={onResume}>
            Resume
          </button>
          <button className="btn" onClick={onRestart}>
            Last checkpoint
          </button>
          <button className="btn" onClick={onQuit}>
            Quit to title
          </button>
        </div>
        <div className="tabs">
          {["options", "controls", "secrets"].map(function (t) {
            return (
              <button
                key={t}
                aria-pressed={tab === t}
                onClick={function () {
                  setTab(t);
                }}
              >
                {t}
              </button>
            );
          })}
        </div>
        {tab === "options" && (
          <div className="options">
            {SLIDERS.map(function (s) {
              return (
                <label key={s[0]}>
                  <span>{s[1]}</span>
                  <input
                    type="range"
                    min={LIMITS[s[0]][0]}
                    max={LIMITS[s[0]][1]}
                    step={s[2]}
                    value={settings[s[0]]}
                    onChange={function (e) {
                      onChange(s[0], Number(e.target.value));
                    }}
                  />
                  <output>{s[3](settings[s[0]])}</output>
                </label>
              );
            })}
            {SWITCHES.map(function (s) {
              return (
                <label key={s[0]} className="check">
                  <span>{s[1]}</span>
                  <input
                    type="checkbox"
                    checked={settings[s[0]]}
                    onChange={function (e) {
                      onChange(s[0], e.target.checked);
                    }}
                  />
                </label>
              );
            })}
            <label>
              <span>Graphics</span>
              <select
                value={settings.quality}
                onChange={function (e) {
                  onChange("quality", e.target.value);
                }}
              >
                <option value="auto">Auto</option>
                <option value="high">High</option>
                <option value="low">Low</option>
              </select>
              <output>from the next start</output>
            </label>
          </div>
        )}
        {tab === "controls" && <Controls touch={touch} all />}
        {tab === "secrets" && (
          <ol className="secrets">
            {SECRET_HINTS.map(function (h, i) {
              return (
                <li key={h} data-found={secrets.indexOf(i + 1) >= 0 ? "1" : ""}>
                  {h}
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}
