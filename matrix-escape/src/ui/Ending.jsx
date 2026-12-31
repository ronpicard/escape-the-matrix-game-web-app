import React, { useEffect, useRef } from "react";
import Corridor from "./Corridor.jsx";
import { ENDINGS } from "../endings.js";
import { formatTime } from "../logic.js";

export default function Ending({ result, record, canContinue, still, onRetry, onTitle }) {
  var e = ENDINGS[result.kind] || ENDINGS.caught;
  var first = useRef(null);
  useEffect(function () {
    first.current.focus({ preventScroll: true });
  }, []);
  var won = result.kind === "won";
  return (
    <main className="screen ending" style={{ "--tint": e.tint }}>
      <Corridor tint={e.tint} still={still} />
      <div className="ending-body" role="status">
        {e.secret && <p className="secret">Secret ending {e.secret} of 3</p>}
        <h1>{e.title}</h1>
        {e.lines.map(function (l) {
          return <p key={l}>{l}</p>;
        })}
        <p className="time">
          <strong>{formatTime(result.time)}</strong>
          {won
            ? record.best === result.time
              ? "Your best time"
              : "Best " + formatTime(record.best)
            : "on the clock"}
        </p>
        <div className="actions">
          <button ref={first} className="btn primary" onClick={onRetry}>
            {e.button}
            {canContinue && <small>from your checkpoint</small>}
          </button>
          <button className="btn" onClick={onTitle}>
            Title screen
          </button>
        </div>
      </div>
    </main>
  );
}
