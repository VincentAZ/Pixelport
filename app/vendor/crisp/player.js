const id = new URLSearchParams(location.search).get("game");
const catalog = await fetch("../../arcades.json").then((response) =>
  response.json(),
);
const game = catalog.find((entry) => entry.id === id);
if (!game) throw Error("Unknown arcade game");

const hud = document.querySelector(".stage-hud");
const card = document.querySelector("#run-card");
// Relaxed play gives a run three lives: losing one starts the stage over with
// the score kept. Classic is the original rule, where the first hit ends the
// run. Each keeps its own personal best, since one is much easier to raise.
const classicRules = () => localStorage.getItem("pixelport.arcade.lives") === "1";
// A run keeps the rules it started under, even if the setting changes while
// it is suspended in the library.
let runIsClassic = classicRules();
const bestKeyFor = () => "pixelport.best" + (runIsClassic ? "." : "3.") + id;
const readBest = () =>
  Math.max(0, Number(localStorage.getItem(bestKeyFor())) || 0);
const hearts = hud.querySelector(".lives");
let bestScore = readBest();
let stage = 1;
let lastRun;
let lives = 1,
  fullLives = 1;
function showLives() {
  hearts.hidden = fullLives === 1;
  hearts.textContent = "♥".repeat(lives) + "♡".repeat(fullLives - lives);
  hearts.setAttribute("aria-label", lives + " of " + fullLives + " lives");
}
function newRun() {
  runIsClassic = classicRules();
  fullLives = lives = runIsClassic ? 1 : 3;
  bestScore = readBest();
  document.body.classList.remove("spared");
  showLives();
}
window.arcadeLives = {
  // The engine asks when a game tries to end the run. True means a life was
  // spent instead, and the engine will start the stage over.
  spend() {
    if (lives <= 1) return false;
    lives--;
    showLives();
    document.body.classList.add("spared");
    return true;
  },
  // The stage has started over.
  back() {
    document.body.classList.remove("spared");
  },
};
const target = (stage) => (game.stagePoints * stage * (stage + 1)) / 2;

window.pixelportScore = (score) => {
  if (window.isReplaying) return;
  const points = Math.floor(score);
  const completed = Math.floor(
    (Math.sqrt(1 + (8 * Math.max(0, points)) / game.stagePoints) - 1) / 2,
  );
  if (completed >= stage) {
    window.pixelportClear(
      completed === stage
        ? "Stage " + stage + " cleared"
        : "Stages " + stage + "–" + completed + " cleared",
      { count: completed - stage + 1, stage: completed },
    );
    stage = completed + 1;
  }
  const start = target(stage - 1),
    goal = target(stage);
  hud.querySelector("strong").textContent = "Score " + points;
  hud.querySelector("small").textContent = "Best " + bestScore;
  hud.querySelector("span").textContent = "Stage " + stage + " · Goal " + goal;
  const meter = hud.querySelector("progress");
  meter.value = Math.max(0, (points - start) / (goal - start));
};

function summary() {
  document.querySelector("#run-title").textContent = lastRun
    ? "Run finished"
    : game.name;
  document.querySelector("#run-info").textContent = lastRun
    ? "Score " + lastRun.score + " · Personal best " + lastRun.best
    : game.controls;
  const targetText =
    (lastRun?.stage > 0
      ? "Stage " + lastRun.stage + " cleared"
      : "Reach " + game.stagePoints + " points to clear Stage 1") +
    ((lastRun ? runIsClassic : classicRules())
      ? " · Classic, one life"
      : " · Three lives");
  document.querySelector("#run-stage").textContent = targetText;
  const onPad = window.pixelportDevice === "pad";
  document.querySelector("#run-key").textContent =
    (onPad ? "Press Ⓐ to play" : "Click or press Space to play") +
    (lastRun ? " again" : "");
}
window.addEventListener("arcadedevice", () => {
  if (!card.hidden) summary();
});
window.pixelportEndRun = (score) => {
  if (window.isReplaying) return;
  const points = Math.floor(score);
  const best = Math.max(readBest(), points);
  window.writeGameSave(bestKeyFor(), best);
  bestScore = best;
  lastRun = { score: points, best, stage: stage - 1 };
  summary();
};
window.pixelportState = (state) => {
  const previous = document.body.dataset.gameState;
  if (state === "inGame" && previous !== "rewind") {
    stage = 1;
    lastRun = null;
    newRun();
  }
  if (state !== "inGame") document.body.classList.remove("spared");
  document.body.dataset.gameState = state;
  card.hidden = state !== "gameOver" && state !== "title";
  hud.hidden = state !== "inGame";
  if (!card.hidden) summary();
  parent.postMessage({ type: "pixelport-state", state }, location.origin);
};
document.body.style.setProperty(
  "--cover-art",
  `url("../../assets/covers/${id}.webp")`,
);
const backdrop = new Image();
backdrop.src = `../../assets/scenes/${id}-field.webp`;
document.body.style.setProperty("--backdrop", `url("${backdrop.src}")`);
const script = document.createElement("script");
script.src = id + ".js";
const loaded = new Promise((resolve, reject) => {
  script.onload = resolve;
  script.onerror = reject;
});
document.head.append(script);
const [hasBackdrop] = await Promise.all([
  backdrop.decode().then(
    () => true,
    () => false,
  ),
  loaded,
  window.arcadeArt.ready,
  window.arcadeSurface.ready,
]);
window.options ??= {};
window.options.theme = ["dark", "pixel", "shapeDark", "crt"].includes(
  window.options.theme,
)
  ? "dark"
  : "simple";
window.options.isCapturing = false;
window.options.isMinifying = false;
window.options.highScore = bestScore;
window.options.isShowingScore = false;
if (hasBackdrop) window.options.backdrop = backdrop;
window.onLoad();
window.setGameMuted(window.pixelportMuted);
