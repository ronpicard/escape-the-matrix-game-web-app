import React, { useEffect, useRef } from "react";
import Corridor from "./Corridor.jsx";
import Controls from "./Controls.jsx";
import { formatTime } from "../logic.js";

var PLACE = {
  green: "green key",
  red: "red key",
  blue: "all three keys",
  pistol: "pistol",
  armory: "machine gun",
  smith: "Agent Smith"
};

export default function Title({ save, record, touch, still, onStart, onContinue }) {
  var first = useRef(null);
  // Enter starts the game straight away, wherever the focus is
  useEffect(function () {
    function onKey(e) {
      if (e.key !== "Enter" || e.repeat || e.target.closest("button")) return;
      e.preventDefault();
      first.current.click();
    }
    window.addEventListener("keydown", onKey);
    return function () {
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  return (
    <main className="screen title">
      <Corridor tint="#2bff74" still={still} />
      <div className="title-body">
        <h1>
          <span>Escape</span> <span>the Matrix</span>
        </h1>
        <div className="brief">
          <p>
            Morpheus opens the mission. Find the keys, reach Trinity in the corridor, free her, then
            take the final exit out of the Matrix.
          </p>
          <div className="actions">
            {save ? (
              <React.Fragment>
                <button ref={first} className="btn primary" onClick={onContinue}>
                  Continue
                  <small>
                    {PLACE[save.checkpoint]}, {formatTime(save.time)}
                  </small>
                </button>
                <button className="btn" onClick={onStart}>
                  New game
                </button>
              </React.Fragment>
            ) : (
              <button ref={first} className="btn primary" onClick={onStart}>
                Enter
              </button>
            )}
          </div>
          <Controls touch={touch} />
          {(record.best > 0 || record.secrets.length > 0) && (
            <p className="record">
              {record.best > 0 && <span>Best escape {formatTime(record.best)}</span>}
              {record.secrets.length > 0 && (
                <span>Secret endings {record.secrets.length} of 3</span>
              )}
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
