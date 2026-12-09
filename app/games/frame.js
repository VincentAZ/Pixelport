// Shared lifecycle for self-contained game frames.
window.pixelportPaused = false;
window.pixelportClear = (title, details = {}) => {
  parent.postMessage({ type: "pixelport-clear", title, ...details }, location.origin);
};
window.pixelportMuted = localStorage.getItem("pixelport.muted") === "true";
window.writeGameSave = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    if (error.name !== "QuotaExceededError" && error.name !== "SecurityError")
      throw error;
    parent.postMessage({ type: "pixelport-save-error" }, location.origin);
  }
};
const nativeFrame = window.requestAnimationFrame.bind(window);
const cancelNativeFrame = window.cancelAnimationFrame.bind(window);
const pendingFrames = new Map();
let frameId = 0;
window.requestAnimationFrame = (callback) => {
  const id = ++frameId;
  const task = { callback, nativeId: 0 };
  function schedule() {
    task.nativeId = nativeFrame((stamp) => {
      task.nativeId = 0;
      if (window.pixelportPaused) return;
      pendingFrames.delete(id);
      callback(stamp);
    });
  }
  task.schedule = schedule;
  pendingFrames.set(id, task);
  if (!window.pixelportPaused) schedule();
  return id;
};
window.cancelAnimationFrame = (id) => {
  const task = pendingFrames.get(id);
  if (task) cancelNativeFrame(task.nativeId);
  pendingFrames.delete(id);
};
function syncAudio() {
  if (window.sss && window.sss.setVolume) {
    window.sss.setVolume(
      window.pixelportMuted || window.pixelportPaused ? 0 : 0.065,
    );
  }
}
window.setGamePaused = (paused) => {
  window.pixelportPaused = paused;
  syncAudio();
  if (!paused)
    pendingFrames.forEach((task) => {
      if (!task.nativeId) task.schedule();
    });
  window.dispatchEvent(new CustomEvent("arcadepause", { detail: paused }));
};
window.setGameMuted = (muted) => {
  window.pixelportMuted = muted;
  syncAudio();
};
// Keys every game shares. Puzzles take typed letters as moves, so only the
// arcade and table games claim F and M.
const typesLetters = location.pathname.includes("/vendor/puzzles/");
let padInUse = false;
function tell(type) {
  parent.postMessage({ type }, location.origin);
}
window.addEventListener(
  "keydown",
  (event) => {
    if (!event.isTrusted) return;
    if (padInUse) {
      padInUse = false;
      tell("pixelport-input");
    }
    const key = event.key.toLowerCase();
    const shortcut =
      event.key === "Escape" && !document.querySelector("#dlgform, dialog[open]")
        ? "pixelport-pause"
        : event.key === "F11" ||
            (key === "f" && !typesLetters && !event.ctrlKey && !event.metaKey)
          ? "pixelport-fullscreen"
          : key === "m" && !typesLetters && !event.ctrlKey && !event.metaKey
            ? "pixelport-mute"
            : "";
    if (!shortcut) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) tell(shortcut);
  },
  true,
);
window.addEventListener(
  "pointerdown",
  (event) => {
    if (event.isTrusted && padInUse) {
      padInUse = false;
      tell("pixelport-input");
    }
  },
  true,
);
// The shell says which device the player last touched, so a game can word
// its own prompts to match.
window.pixelportDevice = "keys";
window.setInputDevice = (device) => {
  // Remember a controller is in use even if it has not pressed a game key
  // yet, so the first real key or click hands the prompts back.
  padInUse = device === "pad";
  if (window.pixelportDevice === device) return;
  window.pixelportDevice = device;
  window.dispatchEvent(new CustomEvent("arcadedevice", { detail: device }));
};
// A controller button arrives from the shell as the key it stands in for.
const padCodes = {
  " ": ["Space", 32],
  Enter: ["Enter", 13],
  Backspace: ["Backspace", 8],
  ArrowLeft: ["ArrowLeft", 37],
  ArrowUp: ["ArrowUp", 38],
  ArrowRight: ["ArrowRight", 39],
  ArrowDown: ["ArrowDown", 40],
};
window.pixelportPadKey = (key, down) => {
  padInUse = true;
  const focused = document.activeElement;
  // A puzzle takes its keys on the board, wherever focus was left, unless
  // one of its own dialogs is open.
  const board = document.querySelector("#dlgform")
    ? null
    : document.querySelector("#puzzlecanvas");
  const target =
    board || (focused && focused !== document.body ? focused : document.body);
  const [code, keyCode] = padCodes[key] || [
    "Key" + key.toUpperCase(),
    key.toUpperCase().charCodeAt(0),
  ];
  const unhandled = target.dispatchEvent(
    new KeyboardEvent(down ? "keydown" : "keyup", {
      key,
      code,
      keyCode,
      which: keyCode,
      bubbles: true,
      cancelable: true,
    }),
  );
  // A synthetic key never presses a button by itself.
  if (down && unhandled && (key === "Enter" || key === " "))
    target.closest?.("button, summary")?.click();
};
