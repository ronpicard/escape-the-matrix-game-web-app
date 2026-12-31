import React from "react";

var KEYS = [
  [["W", "A", "S", "D"], "Move"],
  [["Mouse"], "Look"],
  [["Click"], "Fire, or punch"],
  [["Shift"], "Sprint"],
  [["Space"], "Matrix Time"],
  [["Esc"], "Pause"]
];
var MORE = [
  [["Q", "E"], "Turn without a mouse"],
  [["R", "F"], "Look up and down"],
  [["J"], "Fire without a mouse"],
  [["Enter"], "Skip a line of dialogue"]
];
var TOUCH = [
  [["Left thumb"], "Move"],
  [["Right thumb"], "Look"],
  [["Fire"], "Shoot, and drag to aim"],
  [["Time"], "Matrix Time"]
];

/** How to play, for the input in use. */
export default function Controls({ touch, all }) {
  var rows = touch ? TOUCH : all ? KEYS.concat(MORE) : KEYS;
  return (
    <dl className="controls">
      {rows.map(function (r) {
        return (
          <div key={r[1]}>
            <dt>
              {r[0].map(function (k) {
                return <kbd key={k}>{k}</kbd>;
              })}
            </dt>
            <dd>{r[1]}</dd>
          </div>
        );
      })}
    </dl>
  );
}
