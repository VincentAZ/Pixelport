// Controllers with the standard layout. While a game has the stage its
// buttons are handed to the game; everywhere else the D-pad or left stick
// moves focus, A presses the focused control and B goes back.
const names = {
  0: "A",
  1: "B",
  2: "X",
  3: "Y",
  9: "START",
  12: "ArrowUp",
  13: "ArrowDown",
  14: "ArrowLeft",
  15: "ArrowRight",
};
const stick = 0.55;
const steps = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

function focusable() {
  const scope = [...document.querySelectorAll("dialog[open]")].at(-1) || document;
  return [
    ...scope.querySelectorAll("button, input, select, summary, a[href]"),
  ].filter(
    (el) =>
      !el.disabled &&
      el.tabIndex >= 0 &&
      !el.classList.contains("skip") &&
      !el.closest("[inert], [hidden]") &&
      el.getClientRects().length,
  );
}
export function moveFocus(key) {
  const items = focusable();
  if (!items.length) return;
  const from = document.activeElement;
  if (!items.includes(from)) {
    (
      items.find((el) =>
        el.matches("#pause-actions button, .hero-actions .play, .game-open"),
      ) || items[0]
    ).focus();
    return;
  }
  const [dx, dy] = steps[key];
  const a = from.getBoundingClientRect();
  let best,
    bestCost = Infinity;
  for (const el of items) {
    if (el === from) continue;
    const b = el.getBoundingClientRect();
    // Distance between facing edges, so wide and narrow controls compare fairly.
    const along = dx
      ? dx > 0
        ? b.left - a.right
        : a.left - b.right
      : dy > 0
        ? b.top - a.bottom
        : a.top - b.bottom;
    if (along < -2) continue;
    const across = dx
      ? Math.max(0, b.top - a.bottom, a.top - b.bottom)
      : Math.max(0, b.left - a.right, a.left - b.right);
    const centers = dx
      ? Math.abs(b.top + b.height / 2 - (a.top + a.height / 2))
      : Math.abs(b.left + b.width / 2 - (a.left + a.width / 2));
    const cost = Math.max(0, along) + across * 4 + centers * 0.3;
    if (cost < bestCost) {
      bestCost = cost;
      best = el;
    }
  }
  if (!best) return;
  best.focus();
  best.scrollIntoView({ block: "nearest", inline: "nearest" });
}

// `game(name, down)` returns true when a running game took the input.
export function initGamepad({ game, back, pause, used }) {
  const held = new Map();
  let frame = 0;
  function read(p) {
    const s = {};
    for (const [index, name] of Object.entries(names))
      s[name] = !!p.buttons[index]?.pressed;
    const [x = 0, y = 0] = p.axes;
    s.ArrowLeft ||= x < -stick;
    s.ArrowRight ||= x > stick;
    s.ArrowUp ||= y < -stick;
    s.ArrowDown ||= y > stick;
    return s;
  }
  function menu(name) {
    if (steps[name]) moveFocus(name);
    else if (name === "A") {
      const el = document.activeElement;
      if (focusable().includes(el)) el.click();
    } else if (name === "B") back();
  }
  function poll(now) {
    const merged = {};
    let connected = false;
    for (const p of navigator.getGamepads?.() || []) {
      // An unmapped device numbers its buttons and axes its own way; reading
      // it as standard could turn a resting axis into a held direction.
      if (!p?.connected || p.mapping !== "standard") continue;
      connected = true;
      for (const [name, down] of Object.entries(read(p))) merged[name] ||= down;
    }
    for (const name of Object.values(names)) {
      const down = !!merged[name],
        hold = held.get(name);
      if (down && !hold) {
        used();
        if (name === "START") {
          held.set(name, { toGame: false, next: Infinity });
          pause();
          continue;
        }
        const toGame = game(name, true);
        held.set(name, { toGame, next: now + 380 });
        if (!toGame) menu(name);
      } else if (!down && hold) {
        held.delete(name);
        if (hold.toGame) game(name, false);
      } else if (down && !hold.toGame && steps[name] && now >= hold.next) {
        hold.next = now + 110;
        menu(name);
      }
    }
    frame = connected ? requestAnimationFrame(poll) : 0;
  }
  const start = () => {
    frame ||= requestAnimationFrame(poll);
  };
  addEventListener("gamepadconnected", start);
  // A controller that was already awake when the app opened.
  if (
    [...(navigator.getGamepads?.() || [])].some(
      (p) => p?.connected && p.mapping === "standard",
    )
  )
    start();
  return {
    // Let go of everything a game is holding, e.g. when it pauses.
    release() {
      for (const [name, hold] of held) {
        if (hold.toGame) game(name, false);
        hold.toGame = false;
        hold.next = Infinity;
      }
    },
  };
}
