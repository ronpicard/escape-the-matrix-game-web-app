/**
 * Keyboard, mouse and touch. All three stay active at once, so a touch laptop
 * can use whichever is at hand.
 */
import { MOUSE_SENS, TOUCH_LOOK_SENS, JOY_RADIUS } from "./constants.js";
import { stickVector, clampJoy, inMoveZone } from "./logic.js";

var MOVE_KEYS = {
  KeyW: "f",
  ArrowUp: "f",
  KeyS: "b",
  ArrowDown: "b",
  KeyA: "l",
  ArrowLeft: "l",
  KeyD: "r",
  ArrowRight: "r"
};
var USED = /^(Key[WASDQERFJP]|Arrow\w+|Space|Enter|Shift\w+|Escape)$/;
var TURN_RATE = 2.2;

/**
 * h: { isPlaying(), settings(), onFire(down), onSlow(), onPause(), onSkip(),
 *      onTouchMode(on), onLock(state), refs: { stick, knob } }
 */
function createInput(surface, h) {
  var keys = {};
  var stick = { id: -1, ox: 0, oy: 0, x: 0, z: 0, push: 0 };
  var look = { id: -1, x: 0, y: 0, moved: 0 };
  var drag = null;
  var turn = { yaw: 0, pitch: 0 };
  var locked = false;
  var canLock = typeof surface.requestPointerLock === "function";
  var everLocked = false;
  var lockFails = 0;
  var releasing = false;
  var touchMode = null;
  var offs = [];

  function on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    offs.push(function () {
      target.removeEventListener(type, fn, opts);
    });
  }

  function addLook(dx, dy, sens) {
    var s = h.settings();
    turn.yaw -= dx * sens * s.sensitivity;
    turn.pitch -= dy * sens * s.sensitivity * (s.invertY ? -1 : 1);
  }

  function setTouchMode(v) {
    if (touchMode === v) return;
    touchMode = v;
    h.onTouchMode(v);
  }

  function lock() {
    if (!canLock || locked || touchMode) return;
    function failed() {
      lockFails++;
      h.onLock(everLocked || lockFails < 2 ? "retry" : "none");
    }
    try {
      var p = surface.requestPointerLock({ unadjustedMovement: true });
      if (p && p.catch) {
        p.catch(function () {
          var q = surface.requestPointerLock();
          if (q && q.catch) q.catch(failed);
        });
      }
    } catch {
      failed();
    }
  }

  function release() {
    if (document.pointerLockElement) {
      releasing = true;
      document.exitPointerLock();
    }
  }

  function clear() {
    keys = {};
    stick.id = -1;
    stick.x = stick.z = stick.push = 0;
    look.id = -1;
    drag = null;
    h.onFire(false);
    if (h.refs.stick.current) h.refs.stick.current.dataset.on = "";
  }

  on(document, "pointerlockchange", function () {
    var was = locked;
    locked = document.pointerLockElement === surface;
    if (locked) {
      everLocked = true;
      lockFails = 0;
      h.onLock("locked");
    } else if (was) {
      clear();
      if (!releasing) h.onPause();
      releasing = false;
    }
  });
  on(window, "blur", function () {
    clear();
  });
  on(document, "visibilitychange", function () {
    if (document.hidden) {
      clear();
      h.onPause();
    }
  });

  on(window, "keydown", function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || !h.isPlaying()) return;
    if (e.target && e.target.closest && e.target.closest("button, input, select, a")) {
      if (e.code === "Space" || e.code === "Enter") return;
    }
    if (!USED.test(e.code)) return;
    e.preventDefault();
    if (!e.repeat) {
      if (e.code === "Space") h.onSlow();
      else if (e.code === "KeyJ") h.onFire(true);
      else if (e.code === "Enter") h.onSkip();
      else if (e.code === "KeyP" || e.code === "Escape") {
        release();
        h.onPause();
        return;
      }
    }
    keys[e.code] = true;
  });
  on(window, "keyup", function (e) {
    if (keys[e.code] && e.code === "KeyJ") h.onFire(false);
    delete keys[e.code];
  });

  on(surface, "contextmenu", function (e) {
    e.preventDefault();
  });
  on(surface, "pointerdown", function (e) {
    if (!h.isPlaying() || (!locked && e.target.closest("button"))) return;
    if (e.pointerType === "mouse") {
      setTouchMode(false);
      if (locked) {
        if (e.button === 0) h.onFire(true);
        return;
      }
      if (canLock && lockFails < 2) lock();
      else if (e.button === 2) h.onFire(true);
      drag = { x: e.clientX, y: e.clientY };
      return;
    }
    setTouchMode(true);
    e.preventDefault();
    var r = surface.getBoundingClientRect();
    var x = e.clientX - r.left;
    var y = e.clientY - r.top;
    try {
      surface.setPointerCapture(e.pointerId);
    } catch {
      /* the pointer is already gone */
    }
    if (stick.id < 0 && inMoveZone(x, r.width) && y > r.height * 0.28) {
      stick.id = e.pointerId;
      stick.ox = Math.max(JOY_RADIUS + 14, x);
      stick.oy = Math.min(r.height - JOY_RADIUS - 14, y);
      if (h.refs.stick.current) {
        h.refs.stick.current.dataset.on = "1";
        h.refs.stick.current.style.left = stick.ox + "px";
        h.refs.stick.current.style.top = stick.oy + "px";
      }
      moveStick(x, y);
    } else if (look.id < 0) {
      look.id = e.pointerId;
      look.x = e.clientX;
      look.y = e.clientY;
      look.moved = 0;
    }
  });

  function moveStick(x, y) {
    var dx = x - stick.ox;
    var dy = y - stick.oy;
    var v = stickVector(dx, dy, JOY_RADIUS);
    stick.x = v.x;
    stick.z = v.z;
    stick.push = v.push;
    var k = clampJoy(dx, dy);
    if (h.refs.knob.current) {
      h.refs.knob.current.style.transform = "translate(" + k.x + "px," + k.y + "px)";
    }
  }

  on(window, "pointermove", function (e) {
    if (e.pointerType === "mouse") {
      if (!h.isPlaying()) return;
      if (locked) addLook(e.movementX, e.movementY, MOUSE_SENS);
      else if (drag && e.buttons) {
        addLook(e.clientX - drag.x, e.clientY - drag.y, MOUSE_SENS * 1.6);
        drag = { x: e.clientX, y: e.clientY };
      }
      return;
    }
    if (e.pointerId === stick.id) {
      var r = surface.getBoundingClientRect();
      moveStick(e.clientX - r.left, e.clientY - r.top);
    } else if (e.pointerId === look.id) {
      addLook(e.clientX - look.x, e.clientY - look.y, TOUCH_LOOK_SENS);
      look.moved += Math.abs(e.clientX - look.x) + Math.abs(e.clientY - look.y);
      look.x = e.clientX;
      look.y = e.clientY;
    }
  });
  function up(e) {
    if (e.pointerType === "mouse") {
      drag = null;
      h.onFire(false);
      return;
    }
    if (e.pointerId === stick.id) {
      stick.id = -1;
      stick.x = stick.z = stick.push = 0;
      if (h.refs.stick.current) h.refs.stick.current.dataset.on = "";
    } else if (e.pointerId === look.id) look.id = -1;
  }
  on(window, "pointerup", up);
  on(window, "pointercancel", up);

  return {
    lock: lock,
    release: release,
    clear: clear,
    setTouchMode: setTouchMode,
    isTouch: function () {
      return !!touchMode;
    },
    /** Fire button on touch: dragging it also turns the camera. */
    lookBy: function (dx, dy) {
      addLook(dx, dy, TOUCH_LOOK_SENS);
    },
    /** Movement (-1..1 each way) and the camera turn since the last read. */
    read: function (dt) {
      var x = 0;
      var z = 0;
      for (var c in keys) {
        var m = MOVE_KEYS[c];
        if (m === "f") z -= 1;
        else if (m === "b") z += 1;
        else if (m === "l") x -= 1;
        else if (m === "r") x += 1;
      }
      x = Math.max(-1, Math.min(1, x)) + stick.x;
      z = Math.max(-1, Math.min(1, z)) + stick.z;
      var len = Math.hypot(x, z);
      if (len > 1) {
        x /= len;
        z /= len;
      }
      if (keys.KeyQ) turn.yaw += TURN_RATE * dt;
      if (keys.KeyE) turn.yaw -= TURN_RATE * dt;
      if (keys.KeyR) turn.pitch += TURN_RATE * 0.6 * dt;
      if (keys.KeyF) turn.pitch -= TURN_RATE * 0.6 * dt;
      var out = {
        x: x,
        z: z,
        yaw: turn.yaw,
        pitch: turn.pitch,
        sprint: !!(keys.ShiftLeft || keys.ShiftRight)
      };
      turn.yaw = turn.pitch = 0;
      return out;
    },
    dispose: function () {
      offs.forEach(function (f) {
        f();
      });
      release();
    }
  };
}

export { createInput };
