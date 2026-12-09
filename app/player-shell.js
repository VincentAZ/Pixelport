import { showProgress, recordCompletion } from "./progress.js";
import { icon } from "./icons.js";
import { genreColors, genreIcons, gameUrl } from "./catalog.js";
import { legendFor, padLegendFor, legendHTML } from "./inputs.js";
import { initGamepad } from "./gamepad.js";
const $ = (s) => document.querySelector(s);
export function initPlayer({
  isFavorite,
  toggleFavorite,
  toggleMute,
  gameStarted,
  onClose,
  onSaveError,
}) {
  const dialog = $("#play-dialog"),
    stage = $("#stage"),
    layer = $("#pause-layer");
  let current,
    frame,
    trigger,
    mode = "",
    device = "keys";
  const win = () => frame?.contentWindow;
  showProgress();
  function favorite() {
    const b = $("#playing-fav"),
      on = isFavorite(current.id);
    b.innerHTML = icon("heart", 17);
    b.classList.toggle("is-favorite", on);
    b.setAttribute("aria-pressed", on);
    b.setAttribute(
      "aria-label",
      on ? "Remove from favorites" : "Add to favorites",
    );
    b.title = b.getAttribute("aria-label");
  }
  // The prompt bar follows whichever device the player touched last.
  function legend() {
    const onPad = device === "pad" && padLegendFor(current);
    return { pairs: onPad || legendFor(current), onPad: !!onPad };
  }
  function prompts() {
    if (!current) return;
    const { pairs, onPad } = legend();
    const bar = $("#control-hint");
    bar.classList.toggle("pad-prompts", onPad);
    bar.innerHTML = legendHTML(pairs);
    $("#pause kbd").textContent = device === "pad" ? "Start" : "Esc";
  }
  function setDevice(next) {
    document.body.classList.toggle("pad-nav", next === "pad");
    if (device === next) return;
    device = next;
    win()?.setInputDevice?.(device);
    prompts();
  }
  function focusGame() {
    if (!frame) return;
    frame.focus({ preventScroll: true });
    const doc = frame.contentDocument;
    const target = doc?.querySelector(
      "#dlgform input, #dlgform select, #dlgform a",
    );
    (
      target ||
      doc?.querySelector("#overlay:not([hidden]) #start, #puzzlecanvas")
    )?.focus({ preventScroll: true });
  }
  function pauseLabel(paused) {
    $("#pause").innerHTML =
      icon(paused ? "play" : "pause", 16) +
      (paused ? " Resume " : " Pause ") +
      `<kbd>${device === "pad" ? "Start" : "Esc"}</kbd>`;
  }
  function resume() {
    mode = "";
    layer.hidden = true;
    frame.inert = false;
    win()?.setGamePaused?.(false);
    focusGame();
    pauseLabel(false);
  }
  function action(label, fn, primary = false) {
    const b = document.createElement("button");
    b.className = primary ? "primary" : "outline";
    b.textContent = label;
    b.onclick = fn;
    $("#pause-actions").append(b);
    return b;
  }
  function overlay(next) {
    pad.release();
    mode = next;
    win()?.setGamePaused?.(true);
    frame.inert = true;
    layer.hidden = false;
    $("#pause-symbol").innerHTML = icon(
      next === "help"
        ? "circle-help"
        : next === "restart"
          ? "rotate-ccw"
          : "pause",
      26,
    );
    $("#pause-title").textContent =
      next === "help"
        ? "How to play"
        : next === "restart"
          ? "Start a new game?"
          : "Game paused";
    const copy = $("#pause-copy");
    copy.replaceChildren();
    if (next !== "restart") {
      const { pairs, onPad } = legend();
      if (pairs.length) {
        const keys = document.createElement("div");
        keys.className = "legend" + (onPad ? " pad-prompts" : "");
        keys.innerHTML = legendHTML(pairs);
        copy.append(keys);
      }
    }
    const lines =
      next === "help"
        ? current.help
        : next === "restart"
          ? ["Your current round will be replaced."]
          : [];
    for (const text of lines) {
      const p = document.createElement("p");
      p.textContent = text;
      copy.append(p);
    }
    if (next === "help") {
      if (current.engine === "crisp") {
        const p = document.createElement("p");
        p.textContent =
          "A run has three lives. Lose one and the stage starts over with your score kept. For the original one-hit rules, choose Classic under Arcade lives in Player settings.";
        copy.append(p);
      }
      const p = document.createElement("p");
      p.className = "credit";
      p.textContent = current.credit;
      copy.append(p);
    }
    $("#pause-actions").replaceChildren();
    const main = action(
      next === "restart" ? "Keep playing" : "Resume game",
      resume,
      true,
    );
    if (next === "restart") action("New game", restart);
    if (next === "paused") {
      action("Restart", () => overlay("restart"));
      action("How to play", () => overlay("help"));
      action("Back to library", close);
    }
    pauseLabel(true);
    main.focus();
  }
  function restart() {
    if (current.engine === "puzzle") {
      const doc = frame.contentDocument;
      doc
        .querySelector(
          '#dlgform input[value="Cancel"], #dlgform:has(a[download]) input[value="OK"]',
        )
        ?.click();
      doc.querySelector("#new")?.click();
      resume();
      return;
    }
    if (current.engine === "original")
      localStorage.removeItem("pixelport.table." + current.id);
    mount(current);
    resume();
  }
  function close() {
    if (!dialog.open) return;
    pad.release();
    win()?.savePixelportGame?.();
    win()?.setGamePaused?.(true);
    frame.inert = true;
    dialog.close();
    document.body.style.overflow = "";
    mode = "";
    layer.hidden = true;
    onClose(current, trigger);
  }
  function mount(game) {
    win()?.savePixelportGame?.();
    frame?.remove();
    frame = document.createElement("iframe");
    frame.title = game.name + " game";
    frame.src = gameUrl(game);
    frame.setAttribute("allow", "autoplay");
    frame.addEventListener("load", () => {
      const cover = new URL(`assets/covers/${game.id}.webp`, document.baseURI);
      frame.contentDocument.documentElement.style.setProperty("--cover-art", `url("${cover}")`);
      win()?.setInputDevice?.(device);
      if (!dialog.open || mode) {
        win()?.setGamePaused?.(true);
      } else focusGame();
    });
    stage.prepend(frame);
  }
  function open(g, b) {
    const same = current?.id === g.id && frame;
    current = g;
    showProgress(g.id);
    $("#clear-notice").hidden = true;
    trigger = b;
    gameStarted(g);
    prompts();
    $("#playing-title").textContent = g.name;
    $("#playing-genre").textContent = g.genre;
    $("#player-genre-icon").innerHTML = icon(genreIcons[g.genre], 21);
    $("#player-genre-icon").style.color = genreColors[g.genre];
    favorite();
    dialog.showModal();
    document.body.style.overflow = "hidden";
    if (!same) mount(g);
    resume();
  }
  // The desktop app owns the window; a browser preview uses the page itself.
  function showFullscreen(on) {
    const b = $("#expand");
    b.innerHTML = icon(on ? "minimize-2" : "expand", 16);
    b.setAttribute("aria-label", on ? "Leave full screen" : "Full screen");
    b.title = b.getAttribute("aria-label") + " (F11)";
    b.setAttribute("aria-pressed", on);
  }
  async function toggleFullscreen() {
    const desktop = window.pixelportDesktop?.fullscreen;
    if (desktop) showFullscreen(await desktop());
    else if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen().catch(() => {});
    if (dialog.open && !mode) focusGame();
  }
  document.addEventListener("fullscreenchange", () => {
    if (!window.pixelportDesktop?.fullscreen)
      showFullscreen(!!document.fullscreenElement);
  });
  window.pixelportDesktop?.onFullscreen?.(showFullscreen);
  $("#playing-fav").onclick = () => {
    toggleFavorite(current.id);
    favorite();
  };
  $("#close-game").onclick = close;
  $("#pause").onclick = () => (mode ? resume() : overlay("paused"));
  $("#how").onclick = () => (mode === "help" ? resume() : overlay("help"));
  $("#expand").onclick = toggleFullscreen;
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    mode ? resume() : overlay("paused");
  });
  addEventListener("keydown", (e) => {
    if (e.isTrusted) setDevice("keys");
    if (e.key === "F11") {
      e.preventDefault();
      if (!e.repeat) toggleFullscreen();
    }
  });
  addEventListener(
    "pointerdown",
    (e) => {
      if (e.isTrusted) setDevice("keys");
    },
    true,
  );
  window.addEventListener("message", (e) => {
    if (e.source !== win() || e.origin !== location.origin) return;
    if (e.data?.type === "pixelport-save-error") onSaveError();
    if (e.data?.type === "pixelport-clear" && typeof e.data.title === "string")
      recordCompletion(current, e.data, onSaveError);
    if (!dialog.open) return;
    if (e.data?.type === "pixelport-input") setDevice("keys");
    if (e.data?.type === "pixelport-fullscreen") toggleFullscreen();
    if (e.data?.type === "pixelport-mute") toggleMute();
    if (e.data?.type === "pixelport-pause") mode ? resume() : overlay("paused");
  });
  const pad = initGamepad({
    used: () => setDevice("pad"),
    // START pauses and resumes from anywhere in a game.
    pause() {
      if (dialog.open) mode ? resume() : overlay("paused");
    },
    back() {
      if (dialog.open && mode) resume();
      else document.querySelector("dialog[open] [id^='close-']")?.click();
    },
    game(name, down) {
      if (!dialog.open || mode) return false;
      // A game that is still loading swallows input instead of leaking it
      // to the menus behind it.
      if (!win()?.pixelportPadKey) return true;
      // A game that names its own buttons gets only those; the rest do
      // nothing there rather than fall back to a default that may be a move.
      const key = name.startsWith("Arrow")
        ? name
        : (current.padKeys ||
            (current.engine === "puzzle"
              ? { A: "Enter", B: " ", X: "u", Y: "r" }
              : { A: " ", B: "Enter" }))[name];
      if (key) win().pixelportPadKey(key, down);
      return true;
    },
  });
  const suspend = () => {
    // Solitaire has no clock or autonomous turns. Only an explicit pause
    // should cover the cards, even if the compositor changes window focus.
    if (dialog.open && !mode && current.id !== "cards") overlay("paused");
  };
  window.pixelportDesktop?.onWindowBlur(suspend);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) suspend();
  });
  return { open };
}
