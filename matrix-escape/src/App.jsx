import React, { useCallback, useEffect, useRef, useState } from "react";
import * as sfx from "./audio.js";
import { startGame } from "./engine.js";
import { ENDINGS } from "./endings.js";
import {
  loadSettings,
  saveSettings,
  loadSave,
  storeSave,
  clearSave,
  loadRecord,
  recordEnding
} from "./storage.js";
import Title from "./ui/Title.jsx";
import Ending from "./ui/Ending.jsx";
import Hud from "./ui/Hud.jsx";
import PauseMenu from "./ui/PauseMenu.jsx";

var REF_NAMES = [
  "hp",
  "timer",
  "marker",
  "markerText",
  "cross",
  "slow",
  "hurt",
  "stick",
  "knob",
  "sprint"
];

function media(q) {
  return typeof window !== "undefined" && window.matchMedia(q).matches;
}

export default function App() {
  var screenState = useState("title"); // title | loading | play | end
  var screen = screenState[0];
  var setScreen = screenState[1];
  var hudState = useState(null);
  var hud = hudState[0];
  var setHud = hudState[1];
  var toastState = useState({ id: 0, text: "" });
  var setToast = toastState[1];
  var resultState = useState(null);
  var setResult = resultState[1];
  var saveState = useState(loadSave);
  var setSave = saveState[1];
  var recordState = useState(loadRecord);
  var setRecord = recordState[1];
  var settingsState = useState(function () {
    return loadSettings(media("(prefers-reduced-motion: reduce)"));
  });
  var settings = settingsState[0];
  var setSettings = settingsState[1];
  var errorState = useState("");
  var setError = errorState[1];

  var host = useRef(null);
  var run = useRef(null);
  var from = useRef(null);
  var live = useRef(settings);
  var refs = useRef(null);
  if (!refs.current) {
    refs.current = {};
    REF_NAMES.forEach(function (n) {
      refs.current[n] = { current: null };
    });
  }

  useEffect(
    function () {
      live.current = settings;
      saveSettings(settings);
      sfx.setAudioEnabled(settings.soundOn);
      sfx.setVolume(settings.volume);
      if (run.current) run.current.applySettings();
    },
    [settings]
  );

  var begin = useCallback(
    function (save) {
      from.current = save;
      sfx.initAudio();
      sfx.uiTick();
      setHud(null);
      setToast({ id: 0, text: "" });
      setError("");
      setScreen("loading");
    },
    [setHud, setToast, setError, setScreen]
  );

  // Two frames let the loading text paint before the scene is built.
  useEffect(
    function () {
      if (screen !== "loading") return undefined;
      var id = setTimeout(function () {
        setScreen("play");
      }, 60);
      return function () {
        clearTimeout(id);
      };
    },
    [screen, setScreen]
  );

  useEffect(
    function () {
      if (screen !== "play") return undefined;
      var n = 0;
      var state = { touch: media("(pointer: coarse)"), paused: false, lock: "" };
      var sprint = null;
      var ui = {
        refs: refs.current,
        set: function (patch) {
          state = Object.assign({}, state, patch);
          setHud(state);
        },
        toast: function (text) {
          n++;
          setToast({ id: n, text: text });
        },
        sprinting: function (on) {
          if (on === sprint) return;
          sprint = on;
          if (refs.current.sprint.current) refs.current.sprint.current.dataset.on = on ? "1" : "";
        },
        end: function (r) {
          if (r.kind === "won") clearSave();
          setRecord(recordEnding(r.kind, ENDINGS[r.kind].secret, r.time));
          setSave(loadSave());
          setResult(r);
          setScreen("end");
        }
      };
      try {
        run.current = startGame({
          container: host.current,
          ui: ui,
          settings: function () {
            return live.current;
          },
          save: storeSave,
          from: from.current
        });
      } catch (err) {
        console.error(err);
        setError("This game needs WebGL 2, and this browser could not start it.");
        setScreen("title");
      }
      return function () {
        if (run.current) run.current.dispose();
        run.current = null;
      };
    },
    [screen, setHud, setToast, setRecord, setSave, setResult, setScreen, setError]
  );

  var call = useRef({
    pause: () => run.current && run.current.pause(),
    skip: () => run.current && run.current.skip(),
    slow: () => run.current && run.current.slow(),
    fire: (v) => run.current && run.current.fire(v),
    lookBy: (x, y) => run.current && run.current.lookBy(x, y),
    toggleSprint: () => run.current && run.current.toggleSprint()
  }).current;

  function toTitle() {
    setSave(loadSave());
    setScreen("title");
  }

  if (screen === "title") {
    return (
      <React.Fragment>
        <Title
          save={saveState[0]}
          record={recordState[0]}
          touch={media("(pointer: coarse)")}
          still={settings.reduceMotion}
          onStart={function () {
            clearSave();
            begin(null);
          }}
          onContinue={function () {
            begin(loadSave());
          }}
        />
        {errorState[0] && (
          <p className="error" role="alert">
            {errorState[0]}
          </p>
        )}
      </React.Fragment>
    );
  }
  if (screen === "end") {
    return (
      <Ending
        result={resultState[0]}
        record={recordState[0]}
        canContinue={!!saveState[0]}
        still={settings.reduceMotion}
        onRetry={function () {
          begin(loadSave());
        }}
        onTitle={toTitle}
      />
    );
  }
  return (
    <main className="screen play">
      <h1 className="sr-only">Escape the Matrix</h1>
      <div className="stage" ref={host}>
        {screen === "play" && hud && hud.keys && (
          <Hud hud={hud} refs={refs.current} toast={toastState[0]} run={call} />
        )}
      </div>
      {!hud && (
        <p className="loading" role="status">
          Loading the simulation…
        </p>
      )}
      {hud && hud.paused && (
        <PauseMenu
          settings={settings}
          onChange={function (k, v) {
            setSettings(function (s) {
              return Object.assign({}, s, { [k]: v });
            });
          }}
          secrets={recordState[0].secrets}
          touch={hud.touch}
          onResume={function () {
            run.current.resume();
          }}
          onRestart={function () {
            begin(loadSave());
          }}
          onQuit={toTitle}
        />
      )}
    </main>
  );
}
