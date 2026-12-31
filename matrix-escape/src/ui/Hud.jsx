import React, { useRef } from "react";
import { currentObjective } from "../logic.js";

var KEY_IDS = ["green", "red", "blue"];

/** Everything drawn over the game while it runs. Fast-changing values are set through refs. */
export default function Hud({ hud, refs, toast, run }) {
  var fireDrag = useRef(null);
  var ob = currentObjective(hud);
  var armed = hud.hasGun || hud.brawlActive;
  var slowText = { ready: "Time", on: "Active", wait: "Wait" }[hud.slow];

  return (
    <div className="hud" data-touch={hud.touch ? "1" : ""} data-slow={hud.slow === "on" ? "1" : ""}>
      <div className="hurt" ref={refs.hurt} aria-hidden="true" />
      <div className="top">
        <div className="objective" aria-live="polite">
          <strong>{ob.text}</strong>
          <span>
            {ob.place}
            {ob.count != null && hud.hostiles > 0 && <b>{hud.hostiles} left</b>}
          </span>
        </div>
        <div className="top-right">
          <span
            className="keys"
            role="img"
            aria-label={"Keys held: " + (KEY_IDS.filter((k) => hud.keys[k]).join(", ") || "none")}
          >
            {KEY_IDS.map(function (k) {
              return <i key={k} data-key={k} data-on={hud.keys[k] ? "1" : ""} />;
            })}
          </span>
          <span className="timer" ref={refs.timer}>
            00:00
          </span>
          <button className="pause-btn" aria-label="Pause" onClick={run.pause}>
            <i />
            <i />
          </button>
        </div>
      </div>

      {hud.brawlActive && (
        <div
          className="boss"
          role="img"
          aria-label={"Agent Smith, " + hud.brawlSmithHp + " hits left"}
        >
          <span>Agent Smith</span>
          <div>
            {[1, 2, 3, 4, 5].map(function (n) {
              return <i key={n} data-on={n <= hud.brawlSmithHp ? "1" : ""} />;
            })}
          </div>
        </div>
      )}

      <div className="marker" ref={refs.marker} aria-hidden="true">
        <i />
        <span ref={refs.markerText} />
      </div>
      <div className="cross" ref={refs.cross} data-armed={armed ? "1" : ""} aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>

      <div className="toast" key={toast.id} role="status">
        {toast.text}
      </div>

      {hud.line && (
        <button className="line" onClick={run.skip} aria-live="polite">
          <b>{hud.line.who}</b>
          <span>{hud.line.text}</span>
          <small>{hud.touch ? "Tap to skip" : "Enter to skip"}</small>
        </button>
      )}

      <div className="vitals">
        <span>Health</span>
        <div className="bar">
          <i ref={refs.hp} />
        </div>
        {!hud.touch && (
          <div className="slow" ref={refs.slow} data-state={hud.slow}>
            <kbd>Space</kbd> Matrix{" "}
            {hud.slow === "wait" ? "Time recharging" : hud.slow === "on" ? "Time active" : "Time"}
          </div>
        )}
      </div>

      {!hud.touch && hud.lock !== "locked" && !hud.paused && (
        <div className="lock-hint">
          {hud.lock === "none" ? "Drag to look, right-click or J to fire" : "Click to look around"}
        </div>
      )}

      <div className="stick" ref={refs.stick} aria-hidden="true">
        <i ref={refs.knob} />
      </div>
      {hud.touch && (
        <div className="pads">
          <button className="pad run" ref={refs.sprint} onClick={run.toggleSprint}>
            Run
          </button>
          <button className="pad time" ref={refs.slow} data-state={hud.slow} onClick={run.slow}>
            {slowText}
          </button>
          <button
            className="pad fire"
            disabled={!armed}
            onPointerDown={function (e) {
              e.preventDefault();
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              fireDrag.current = { x: e.clientX, y: e.clientY };
              run.fire(true);
            }}
            onPointerMove={function (e) {
              if (!fireDrag.current) return;
              run.lookBy(e.clientX - fireDrag.current.x, e.clientY - fireDrag.current.y);
              fireDrag.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerUp={function () {
              fireDrag.current = null;
              run.fire(false);
            }}
            onPointerCancel={function () {
              fireDrag.current = null;
              run.fire(false);
            }}
          >
            {hud.brawlActive ? "Punch" : "Fire"}
          </button>
        </div>
      )}
    </div>
  );
}
