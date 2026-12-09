import { originals } from "../../originals.js";
import { legendFor, padLegendFor, legendHTML } from "../../inputs.js";
import { arcade } from "./realtime.js";
import { tables } from "./tables.js";

const game = originals.find(
  (item) => item.id === new URLSearchParams(location.search).get("game"),
);
document.title = game.name;
const surface = document.querySelector("#surface");
const overlay = document.querySelector("#overlay");
const startButton = document.querySelector("#start");
let audio;
function voice({ f = 480, to = f, d = 0.08, type = "triangle", v = 0.075, at = 0 }) {
  const start = audio.currentTime + at;
  const oscillator = audio.createOscillator();
  const volume = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(f, start);
  if (to !== f) oscillator.frequency.exponentialRampToValueAtTime(to, start + d);
  volume.gain.setValueAtTime(v, start);
  volume.gain.exponentialRampToValueAtTime(0.001, start + d);
  oscillator.connect(volume).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + d);
}
function play(notes) {
  if (
    window.pixelportMuted ||
    window.pixelportPaused ||
    !navigator.userActivation.hasBeenActive
  )
    return;
  audio ??= new AudioContext();
  if (audio.state === "suspended") audio.resume();
  for (const note of notes) voice(note);
}
function tone(frequency = 480, duration = 0.08) {
  play([{ f: frequency, d: duration }]);
}
// Short phrases, so a pickup, a hit and a win do not all sound like one beep.
const phrases = {
  move: [{ f: 250, d: 0.03, type: "square", v: 0.028 }],
  turn: [{ f: 420, to: 520, d: 0.05, v: 0.05 }],
  land: [{ f: 170, to: 90, d: 0.09, type: "sine", v: 0.11 }],
  pick: [
    { f: 620, d: 0.06 },
    { f: 930, d: 0.09, at: 0.055 },
  ],
  clear: [
    { f: 523, d: 0.09 },
    { f: 659, d: 0.09, at: 0.07 },
    { f: 784, d: 0.16, at: 0.14 },
  ],
  shot: [{ f: 880, to: 300, d: 0.07, type: "square", v: 0.025 }],
  burst: [{ f: 300, to: 60, d: 0.16, type: "sawtooth", v: 0.06 }],
  hurt: [
    { f: 190, to: 55, d: 0.28, type: "sawtooth", v: 0.1 },
    { f: 95, to: 40, d: 0.3, type: "square", v: 0.05 },
  ],
  lose: [
    { f: 392, d: 0.16 },
    { f: 311, d: 0.16, at: 0.15 },
    { f: 233, d: 0.34, at: 0.3 },
  ],
  win: [
    { f: 523, d: 0.11 },
    { f: 659, d: 0.11, at: 0.1 },
    { f: 784, d: 0.11, at: 0.2 },
    { f: 1047, d: 0.3, at: 0.3 },
  ],
  place: [{ f: 330, to: 250, d: 0.07, type: "sine", v: 0.1 }],
  deal: [{ f: 520, to: 380, d: 0.045, v: 0.05 }],
};
const sfx = (name) => play(phrases[name]);
function hud(primary, secondary = "") {
  document.querySelector("#metric").textContent = primary;
  document.querySelector("#secondary").textContent = secondary;
}
// A prompt is the start card, a result, or a milestone. Any key or a click
// anywhere dismisses it, so nobody has to aim at one button to play.
let armedAt = 0,
  anyKey = false,
  showKeys = false;
// The card speaks the language of the device in the player's hands.
function wordPrompt() {
  const onPad = window.pixelportDevice === "pad" && padLegendFor(game);
  const keys = document.querySelector("#overlay-keys");
  keys.hidden = !showKeys;
  keys.classList.toggle("pad-prompts", !!onPad);
  keys.innerHTML = showKeys ? legendHTML(onPad || legendFor(game)) : "";
  document.querySelector("#overlay-any").textContent = showKeys
    ? onPad
      ? "Press Ⓐ to start"
      : "Press any key or click to start"
    : onPad
      ? "Press Ⓐ to continue"
      : "Press Enter to continue";
}
addEventListener("arcadedevice", wordPrompt);
function prompt(title, message, label, action, matchResult, options = {}) {
  document
    .querySelector("#game")
    .classList.toggle("completed-match", !!matchResult);
  overlay.dataset.result = matchResult || "";
  document.querySelector("#overlay-title").textContent = title;
  document.querySelector("#overlay-text").textContent = message;
  showKeys = !!options.keys;
  wordPrompt();
  startButton.textContent = label;
  startButton.onclick = () => {
    overlay.hidden = true;
    surface.inert = false;
    surface.focus();
    action();
  };
  // A result waits a beat, so the key that was held when the round ended
  // does not skip straight past the score.
  anyKey = !!options.keys;
  armedAt = performance.now() + (anyKey ? 0 : 650);
  overlay.hidden = false;
  surface.inert = true;
  startButton.focus({ preventScroll: true });
}
const passive = ["Tab", "Escape", "Shift", "Control", "Alt", "Meta", "CapsLock"];
addEventListener(
  "keydown",
  (event) => {
    if (overlay.hidden || window.pixelportPaused) return;
    if (
      passive.includes(event.key) ||
      /^F\d+$/.test(event.key) ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat || performance.now() < armedAt) return;
    // Only the start card takes any key. A result needs a deliberate one.
    if (anyKey || ["Enter", " ", "r", "R"].includes(event.key))
      startButton.click();
  },
  true,
);
overlay.addEventListener("pointerdown", (event) => {
  if (event.target.closest("button") || performance.now() < armedAt) return;
  if (overlay.dataset.result) return;
  if (!event.isPrimary || event.button !== 0) return;
  event.preventDefault();
  startButton.click();
});
surface.tabIndex = -1;
const api = { surface, hud, prompt, tone, sfx, game };
if (["snake", "blocks", "star", "sunset"].includes(game.id)) arcade(api);
else tables(api);
