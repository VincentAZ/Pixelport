import { opponentDifficulty } from "./difficulty.js";
import {
  solitaire,
  twentyOne,
  validSolitaire,
  validBlackjack,
} from "./cards.js";

const directions = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [-1, -1],
  [-1, 1],
  [1, -1],
];
export function shuffled(array) {
  const out = [...array];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
// Only time spent in the active game counts toward a pending turn.
function afterPlayDelay(callback, remaining) {
  let timer = null,
    started;
  function sync() {
    if (window.pixelportPaused) {
      if (timer !== null) {
        clearTimeout(timer);
        remaining = Math.max(0, remaining - (performance.now() - started));
        timer = null;
      }
    } else if (timer === null) {
      started = performance.now();
      timer = setTimeout(() => {
        window.removeEventListener("arcadepause", sync);
        callback();
      }, remaining);
    }
  }
  window.addEventListener("arcadepause", sync);
  sync();
}
const natural = (n) => Number.isSafeInteger(n) && n >= 0;
const specimenNames = [
  "Poppy",
  "Sunflower",
  "Thistle",
  "Daisy",
  "Monarch butterfly",
  "Blue beetle",
  "Cherries",
  "Oak leaf",
];
// Preserve the symbols stored in older deals as stable specimen identifiers.
const memorySymbols = ["✿", "☼", "♧", "❖", "✦", "☘", "❀", "☾"];
function validMemory(state) {
  const { deck, matched, moves, open = [] } = state;
  if (
    !Array.isArray(deck) ||
    deck.length !== 16 ||
    !natural(moves) ||
    !Array.isArray(matched) ||
    !Array.isArray(open) ||
    open.length > 2
  )
    return false;
  const revealed = [...matched, ...open];
  return (
    revealed.every((i) => natural(i) && i < 16) &&
    new Set(revealed).size === revealed.length &&
    memorySymbols.every(
      (s) =>
        deck.filter((v) => v === s).length === 2 &&
        matched.filter((i) => deck[i] === s).length % 2 === 0,
    )
  );
}
function validSave(id, state) {
  if (!state || typeof state !== "object") return false;
  if (id === "cards") return validSolitaire(state.state);
  if (id === "blackjack") return validBlackjack(state);
  if (id === "pairs") return validMemory(state);
  const board = state.board;
  if (!Array.isArray(board)) return false;
  if (id === "merge")
    return (
      board.length === 16 &&
      board.some(Boolean) &&
      natural(state.score) &&
      board.every(
        (n) =>
          natural(n) && (n === 0 || (n >= 2 && Number.isInteger(Math.log2(n)))),
      )
    );
  return (
    board.length === (id === "four" ? 42 : 64) &&
    [1, 2].includes(state.turn) &&
    board.every((cell) => [0, 1, 2].includes(cell)) &&
    (id !== "reversi" || board.filter(Boolean).length >= 4)
  );
}
export function tables(api) {
  const id = api.game.id,
    table = document.createElement("div");
  table.className = "table-game " + id;
  api.surface.append(table);
  // Keep keyboard players at the same control when a turn redraws the table.
  let lastControl,
    lastCell = -1,
    boardCols = 0,
    steering = false;
  const cellsNow = () => [...table.querySelectorAll(".board > button")];
  table.addEventListener("focusin", ({ target }) => {
    lastControl =
      steering || target.matches("button:focus-visible") ? target : null;
    lastCell = lastControl ? cellsNow().indexOf(lastControl) : -1;
  });
  table.addEventListener("pointerdown", () => table.classList.remove("steered"));
  // Arrow keys (and a controller's D-pad) walk the board.
  function boardKeys(cols, columnsOnly = false) {
    boardCols = cols;
    addEventListener("keydown", (e) => {
      const step = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      }[e.key];
      if (
        !step ||
        window.pixelportPaused ||
        !document.querySelector("#overlay").hidden ||
        // The difficulty slider uses the same keys on a keyboard. A
        // controller's D-pad (which arrives untrusted) always means the board.
        (e.isTrusted && e.target.matches?.("input, select"))
      )
        return;
      const cells = [...table.querySelectorAll(".board > button")];
      const open = cells.filter((b) => !b.disabled && b.tabIndex !== -1);
      if (!open.length) return;
      e.preventDefault();
      const place = (b) => {
        const i = cells.indexOf(b);
        return [i % cols, Math.floor(i / cols)];
      };
      const [dx, dy] = step;
      let next;
      if (!open.includes(document.activeElement)) {
        next = open[Math.floor((open.length - 1) / 2)];
      } else {
        const [x, y] = place(document.activeElement);
        let best = Infinity;
        for (const b of open) {
          const [bx, by] = place(b);
          const along = (bx - x) * dx + (by - y) * dy;
          if (along <= 0 || (columnsOnly && !dx)) continue;
          const across = Math.abs((bx - x) * dy) + Math.abs((by - y) * dx);
          const cost = along + (columnsOnly ? 0 : across * 2.5);
          if (cost < best) {
            best = cost;
            next = b;
          }
        }
      }
      if (!next) return;
      steering = true;
      table.classList.add("steered");
      next.focus({ preventScroll: true });
      steering = false;
    });
  }
  new MutationObserver(() => {
    if (
      !lastControl ||
      lastControl.isConnected ||
      !document.hasFocus() ||
      document.activeElement !== document.body ||
      api.surface.inert
    )
      return;
    const choices = [
      ...table.querySelectorAll('button:enabled:not([tabindex="-1"])'),
    ];
    const label = lastControl.getAttribute("aria-label");
    const match = choices.find((b) => {
      if (lastControl.dataset.column)
        return b.dataset.column === lastControl.dataset.column;
      return label
        ? b.getAttribute("aria-label") === label
        : b.textContent === lastControl.textContent;
    });
    // When the square just played can no longer hold focus, stay beside it
    // instead of jumping to the first square on the board.
    let near;
    if (!match && lastCell >= 0 && boardCols) {
      const cells = cellsNow();
      const spot = (i) => [i % boardCols, Math.floor(i / boardCols)];
      const [x, y] = spot(lastCell);
      let best = Infinity;
      for (const b of choices) {
        const i = cells.indexOf(b);
        if (i < 0) continue;
        const [bx, by] = spot(i);
        const distance = Math.abs(bx - x) + Math.abs(by - y);
        if (distance < best) {
          best = distance;
          near = b;
        }
      }
    }
    (match || near || choices[0])?.focus({ preventScroll: true });
  }).observe(table, { childList: true });
  const slot = "pixelport.table." + id;
  let previous;
  try {
    const state = JSON.parse(localStorage.getItem(slot));
    if (validSave(id, state)) previous = state;
  } catch {}
  let latest = previous;
  const hasOpponent = ["four", "reversi", "blackjack"].includes(id);
  const opponent = hasOpponent
    ? opponentDifficulty(id, previous, () => {
        if (latest) save(latest);
      })
    : null;
  function save(state) {
    latest = state;
    if (opponent) state.difficulty = opponent.level;
    window.writeGameSave(slot, JSON.stringify(state));
  }
  function grid(cols, rows, renderCell) {
    const board = document.createElement("div");
    board.className = "board";
    board.style.gridTemplateColumns = `repeat(${cols},1fr)`;
    board.style.width = `min(${cols * (cols === 4 ? 128 : 88)}px,calc((100cqh - 42px) * ${cols / rows}),96cqw)`;
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) board.append(renderCell(col, row));
    table.append(board);
    return board;
  }
  function message(text) {
    const p = document.createElement("p");
    p.className = "turn";
    p.textContent = text;
    table.append(p);
  }
  function button(label, fn, className = "action") {
    const b = document.createElement("button");
    b.className = className;
    b.textContent = label;
    b.onclick = fn;
    return b;
  }
  function finish(title, description, won = false) {
    localStorage.removeItem(slot);
    api.sfx(won ? "win" : "lose");
    if (won) window.pixelportClear(title, { difficulty: opponent?.name });
    api.prompt(
      title,
      description + (opponent ? " Difficulty · " + opponent.name : ""),
      "Play again",
      () => location.reload(),
      opponent ? (won ? "win" : "finished") : undefined,
    );
  }
  const ctx = {
    ...api,
    table,
    grid,
    message,
    button,
    finish,
    save,
    previous,
    opponent,
    boardKeys,
  };
  ({
    four: connect,
    reversi,
    pairs: memory,
    merge,
    blackjack: twentyOne,
    cards: solitaire,
  })[id](ctx);
}
function connect({
  table,
  grid,
  message,
  hud,
  sfx,
  finish,
  save,
  previous,
  opponent,
  boardKeys,
}) {
  const w = 7,
    h = 6;
  let board = previous?.board || Array(w * h).fill(0),
    turn = previous?.turn || 1,
    ended = false;
  function drop(b, col, player) {
    for (let r = h - 1; r >= 0; r--) {
      if (!b[r * w + col]) {
        b[r * w + col] = player;
        return r;
      }
    }
    return -1;
  }
  const lines = [];
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
        [1, 1],
        [-1, 1],
      ]) {
        const endX = c + 3 * dx,
          endY = r + 3 * dy;
        if (endX < 0 || endX >= w || endY >= h) continue;
        lines.push([0, 1, 2, 3].map((n) => (r + n * dy) * w + c + n * dx));
      }
    }
  }
  const winningLine = (b, player) =>
    lines.find((line) => line.every((i) => b[i] === player));
  let winning = [],
    lastMove = previous?.lastMove;
  const attack = [0, 1, 5, 28, 500],
    defense = [0, 1, 5, 32, 500];
  function potential(b) {
    let value = 0;
    for (const line of lines) {
      let us = 0,
        them = 0;
      for (const i of line) {
        if (b[i] === 2) us++;
        if (b[i] === 1) them++;
      }
      if (!them) value += attack[us];
      if (!us) value -= defense[them];
    }
    return value;
  }
  const order = [3, 2, 4, 1, 5, 0, 6];
  function search(b, depth, computer, alpha, beta) {
    if (winningLine(b, 2)) return 10000 + depth;
    if (winningLine(b, 1)) return -10000 - depth;
    if (!depth) return potential(b);
    let best = computer ? -Infinity : Infinity;
    for (const col of order) {
      if (b[col]) continue;
      const next = b.slice();
      drop(next, col, computer ? 2 : 1);
      const v = search(next, depth - 1, !computer, alpha, beta);
      best = computer ? Math.max(best, v) : Math.min(best, v);
      if (computer) alpha = Math.max(alpha, best);
      else beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return Number.isFinite(best) ? best : 0;
  }
  function move(col) {
    if (ended) return;
    const row = drop(board, col, turn);
    if (row < 0) return;
    lastMove = row * w + col;
    opponent.lock(true);
    sfx("place");
    const player = turn;
    turn = 3 - turn;
    winning = winningLine(board, player) || [];
    ended = !!winning.length || board.every(Boolean);
    draw();
    if (ended) {
      const won = winning.length > 0 && player === 1;
      finish(
        winning.length ? (won ? "Four in a row!" : "Computer wins") : "Draw",
        winning.length
          ? won
            ? "You connected the four highlighted discs."
            : "The computer connected the four highlighted discs."
          : "The board is full.",
        won,
      );
      return;
    }
    save({ board, turn, lastMove });
    if (turn === 2) afterPlayDelay(bot, 520);
  }
  function bot() {
    if (ended || turn !== 2) return;
    if (opponent.level === 0) {
      const open = order.filter((col) => !board[col]);
      move(open[Math.floor(Math.random() * open.length)]);
      return;
    }
    let best = -Infinity,
      pick;
    for (const col of order) {
      if (board[col]) continue;
      const next = board.slice();
      drop(next, col, 2);
      const v = search(
        next,
        opponent.level === 2 ? 5 : 3,
        false,
        best,
        Infinity,
      );
      if (v > best) {
        best = v;
        pick = col;
      }
    }
    move(pick);
  }
  function draw() {
    table.replaceChildren();
    hud("You · Lilac", "Computer · Amber");
    grid(w, h, (c, r) => {
      const b = document.createElement("button");
      const piece = board[r * w + c];
      b.dataset.column = String(c + 1);
      b.setAttribute(
        "aria-label",
        `Column ${c + 1}, row ${r + 1}: ${piece === 1 ? "your disc" : piece === 2 ? "computer disc" : "empty"}. Drop in column ${c + 1}.`,
      );
      b.tabIndex = !piece && (r === h - 1 || board[(r + 1) * w + c]) ? 0 : -1;
      b.disabled = ended || turn !== 1 || !!board[c];
      if (winning.includes(r * w + c)) b.classList.add("winning-disc");
      if (r * w + c === lastMove) {
        b.classList.add("last-move");
        b.style.setProperty("--fall", r);
      }
      b.onclick = () => move(c);
      if (piece)
        b.innerHTML =
          '<span class="disc ' + (piece === 1 ? "light" : "dark") + '"></span>';
      return b;
    });
    message(
      turn === 1
        ? "Choose a column to drop your disc."
        : "Computer is choosing a column…",
    );
  }
  opponent.lock(board.some(Boolean));
  draw();
  boardKeys(w, true);
  if (turn === 2) afterPlayDelay(bot, 240);
}
function reversi({
  table,
  grid,
  message,
  hud,
  sfx,
  finish,
  save,
  previous,
  opponent,
  boardKeys,
}) {
  let board = previous?.board || Array(64).fill(0),
    turn = previous?.turn || 1,
    notice = "",
    lastMove = previous?.lastMove,
    changedThisTurn = [],
    ended = false;
  if (!previous) {
    board[27] = board[36] = 2;
    board[28] = board[35] = 1;
  }
  function flips(at, player, b = board) {
    if (b[at]) return [];
    const changed = [];
    for (const [dx, dy] of directions) {
      let x = (at % 8) + dx,
        y = Math.floor(at / 8) + dy;
      const line = [];
      while (
        x >= 0 &&
        x < 8 &&
        y >= 0 &&
        y < 8 &&
        b[y * 8 + x] === 3 - player
      ) {
        line.push(y * 8 + x);
        x += dx;
        y += dy;
      }
      if (x >= 0 && x < 8 && y >= 0 && y < 8 && b[y * 8 + x] === player)
        changed.push(...line);
    }
    return changed;
  }
  const moves = (player, b = board) =>
    b.map((_, i) => i).filter((i) => flips(i, player, b).length);
  function move(i) {
    const change = flips(i, turn);
    if (!change.length || ended) return;
    opponent.lock(true);
    lastMove = i;
    changedThisTurn = change;
    for (const p of [i, ...change]) board[p] = turn;
    sfx("place");
    turn = 3 - turn;
    notice = "";
    if (!moves(turn).length) {
      notice = turn === 1 ? "Your turn was passed. " : "Computer passed. ";
      turn = 3 - turn;
      if (!moves(turn).length) ended = true;
    }
    draw();
    if (ended) {
      const a = board.filter((v) => v === 1).length,
        b = board.filter((v) => v === 2).length;
      finish(
        a === b ? "Draw" : a > b ? "You win!" : "Computer wins",
        `Final count · You ${a}, computer ${b}.`,
        a > b,
      );
      return;
    }
    save({ board, turn, lastMove });
    if (turn === 2) afterPlayDelay(bot, 560);
  }
  function bot() {
    const choices = moves(2);
    if (opponent.level === 0) {
      if (choices.length)
        move(choices[Math.floor(Math.random() * choices.length)]);
      return;
    }
    let best = -Infinity,
      pick;
    for (const i of choices) {
      const changed = flips(i, 2),
        next = board.slice();
      for (const j of [i, ...changed]) next[j] = 2;
      let score =
        ([0, 7, 56, 63].includes(i) ? 90 : 0) +
        changed.length -
        moves(1, next).length * 2 -
        ([1, 6, 8, 9, 14, 15, 48, 49, 54, 55, 57, 62].includes(i) ? 12 : 0);
      if (opponent.level === 2) {
        const replies = moves(1, next);
        // Assume the player takes their strongest reply, especially a corner.
        let penalty = -12;
        for (const reply of replies) {
          const after = next.slice();
          const captures = flips(reply, 1, next);
          for (const j of [reply, ...captures]) after[j] = 1;
          penalty = Math.max(
            penalty,
            ([0, 7, 56, 63].includes(reply) ? 100 : 0) +
              captures.length -
              2 * moves(2, after).length,
          );
        }
        score -= penalty;
      }
      if (score > best) {
        pick = i;
        best = score;
      }
    }
    if (pick !== undefined) move(pick);
  }
  function draw() {
    table.replaceChildren();
    hud(
      "Light  " + board.filter((v) => v === 1).length,
      "Dark  " + board.filter((v) => v === 2).length,
    );
    grid(8, 8, (x, y) => {
      const i = y * 8 + x,
        b = document.createElement("button"),
        legal = turn === 1 && flips(i, 1).length;
      b.disabled = ended || !legal;
      if (i === lastMove) b.classList.add("last-move");
      if (changedThisTurn.includes(i)) b.classList.add("flipped");
      b.setAttribute(
        "aria-label",
        `${String.fromCharCode(65 + x)}${y + 1} · ${board[i] === 1 ? "Light" : board[i] === 2 ? "Dark" : legal ? "Legal move" : "Empty"}`,
      );
      b.onclick = () => move(i);
      if (board[i])
        b.innerHTML =
          '<span class="disc ' +
          (board[i] === 1 ? "light" : "dark") +
          '"></span>';
      else if (legal) b.innerHTML = '<span class="legal"></span>';
      return b;
    });
    message(
      notice +
        (turn === 1
          ? "Place a light disc on a marked square."
          : "Computer is choosing a move…"),
    );
  }
  opponent.lock(board.filter(Boolean).length > 4);
  draw();
  boardKeys(8);
  if (turn === 2) afterPlayDelay(bot, 300);
}
function memory({
  table,
  grid,
  message,
  hud,
  sfx,
  finish,
  save,
  previous,
  boardKeys,
}) {
  const deck = previous?.deck || shuffled(memorySymbols.flatMap((s) => [s, s]));
  let matched = previous?.matched || [],
    moves = previous?.moves || 0,
    open = previous?.open || [],
    fresh = [];
  const persist = () => save({ deck, matched, moves, open });
  function concealPair() {
    afterPlayDelay(() => {
      open = [];
      persist();
      draw();
    }, 850);
  }
  function pick(i) {
    if (open.length === 2 || matched.includes(i) || open.includes(i)) return;
    open.push(i);
    fresh = [i];
    sfx("turn");
    if (open.length === 2) {
      moves++;
      if (deck[open[0]] === deck[open[1]]) {
        fresh = [...open];
        matched.push(...open);
        open = [];
        sfx("pick");
      } else concealPair();
    }
    persist();
    draw();
    if (matched.length === 16)
      finish(
        "Garden complete!",
        `All eight pairs found in ${moves} moves.`,
        true,
      );
  }
  function draw() {
    table.replaceChildren();
    hud("Moves  " + moves, "Pairs  " + matched.length / 2 + " / 8");
    grid(4, 4, (x, y) => {
      const i = y * 4 + x,
        b = document.createElement("button"),
        show = matched.includes(i) || open.includes(i);
      b.className = matched.includes(i) ? "matched" : show ? "open" : "";
      if (fresh.includes(i)) b.classList.add("fresh");
      const specimen = memorySymbols.indexOf(deck[i]);
      if (show) {
        b.style.backgroundPosition = `${((specimen % 4) * 100) / 3}% ${Math.floor(specimen / 4) * 100}%`;
      } else b.textContent = "❧";
      b.setAttribute(
        "aria-label",
        show
          ? specimenNames[specimen] + (matched.includes(i) ? ", matched" : "")
          : "Reveal tile " + (i + 1),
      );
      b.disabled = show;
      b.onclick = () => pick(i);
      return b;
    });
    message("Turn two tiles to find a pair.");
    fresh = [];
  }
  if (open.length === 2) concealPair();
  persist();
  draw();
  boardKeys(4);
}
function merge({
  table,
  grid,
  message,
  hud,
  sfx,
  finish,
  save,
  previous,
  prompt,
}) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let board = previous?.board || Array(16).fill(0),
    score = previous?.score || 0,
    reached = previous?.reached || board.some((tile) => tile >= 2048);
  function add() {
    const empty = board.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
    if (!empty.length) return -1;
    const spot = empty[Math.floor(Math.random() * empty.length)];
    board[spot] = Math.random() < 0.9 ? 2 : 4;
    return spot;
  }
  // Each tile travels from the cell it left; a merged tile then pops.
  function animate(trips, born) {
    if (calm.matches) return;
    const cells = [...table.querySelectorAll(".board > .tile")];
    const box = (i) => cells[i].getBoundingClientRect();
    for (const { from, to, merged } of trips) {
      const a = box(from),
        b = box(to);
      cells[to].animate(
        [
          { transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` },
          { transform: "none" },
        ],
        { duration: 105, easing: "cubic-bezier(.2,.7,.3,1)" },
      );
      if (merged)
        cells[to].animate(
          [{ transform: "scale(1)" }, { transform: "scale(1.16)" }, { transform: "scale(1)" }],
          { duration: 150, delay: 100 },
        );
    }
    if (born >= 0)
      cells[born].animate(
        [
          { transform: "scale(.2)", opacity: 0 },
          { transform: "scale(.2)", opacity: 0, offset: 0.45 },
          { transform: "scale(1)", opacity: 1 },
        ],
        { duration: 210 },
      );
  }
  if (!previous) {
    add();
    add();
    save({ board, score, reached });
  }
  function move(key) {
    const before = board.join(),
      vertical = ["ArrowUp", "ArrowDown"].includes(key),
      reverse = ["ArrowDown", "ArrowRight"].includes(key),
      trips = [];
    let joined = false;
    for (let i = 0; i < 4; i++) {
      const ids = Array.from({ length: 4 }, (_, j) =>
        vertical ? j * 4 + i : i * 4 + j,
      );
      if (reverse) ids.reverse();
      const filled = ids.filter((j) => board[j]),
        line = filled.map((j) => board[j]),
        out = [];
      for (let j = 0; j < line.length; j++) {
        let v = line[j];
        const merged = line[j + 1] === v;
        if (merged) {
          v *= 2;
          score += v;
          joined = true;
        }
        // A merged tile is drawn arriving from the farther of its two halves.
        trips.push({
          from: filled[merged ? j + 1 : j],
          to: ids[out.length],
          merged,
        });
        if (merged) j++;
        out.push(v);
      }
      ids.forEach((idx, j) => (board[idx] = out[j] || 0));
    }
    if (before === board.join()) return;
    const born = add();
    sfx(joined ? "pick" : "move");
    draw();
    animate(trips, born);
    if (board.includes(2048) && !reached) {
      reached = true;
      window.pixelportClear("2048 tile reached");
      prompt(
        "2048!",
        "You reached the target. Keep going for a higher score.",
        "Keep playing",
        () => {},
      );
    }
    save({ board, score, reached });
    if (
      board.every(
        (v, i) =>
          v &&
          (i % 4 === 3 || v !== board[i + 1]) &&
          (i >= 12 || v !== board[i + 4]),
      )
    )
      finish(
        "Board complete",
        `Final score ${score}. Your largest tile was ${Math.max(...board)}.`,
      );
  }
  function draw() {
    table.replaceChildren();
    hud("Score  " + score, "Target  2048");
    const palette = [
      "#584640",
      "#fff0cc",
      "#b8dce3",
      "#79c7c1",
      "#f4b27c",
      "#ef866c",
      "#e7c261",
      "#a1bc73",
      "#6fadc5",
      "#cf93b0",
      "#b1a2cd",
      "#f2d583",
    ];
    grid(4, 4, (x, y) => {
      const v = board[y * 4 + x],
        tile = document.createElement("span");
      tile.className = "tile";
      tile.textContent = v || "";
      tile.style.setProperty(
        "--glaze",
        palette[Math.min(11, Math.log2(v || 1))],
      );
      if (v) tile.classList.add("glazed");
      return tile;
    });
    message("Use arrow keys or swipe to merge tiles.");
  }
  addEventListener("keydown", (e) => {
    const k =
      { w: "ArrowUp", s: "ArrowDown", a: "ArrowLeft", d: "ArrowRight" }[
        e.key.toLowerCase()
      ] || e.key;
    if (
      k.startsWith("Arrow") &&
      !window.pixelportPaused &&
      document.querySelector("#overlay").hidden
    ) {
      e.preventDefault();
      move(k);
    }
  });
  let down;
  table.onpointerdown = (e) => {
    if (!e.isPrimary || !e.target.closest(".board")) return;
    down = [e.clientX, e.clientY];
    table.setPointerCapture(e.pointerId);
  };
  table.onpointercancel = () => {
    down = null;
  };
  addEventListener("arcadepause", () => {
    down = null;
  });
  table.onpointerup = (e) => {
    if (!down || !e.isPrimary) return;
    const x = e.clientX - down[0],
      y = e.clientY - down[1];
    down = null;
    if (Math.max(Math.abs(x), Math.abs(y)) > 8)
      move(
        Math.abs(x) > Math.abs(y)
          ? x > 0
            ? "ArrowRight"
            : "ArrowLeft"
          : y > 0
            ? "ArrowDown"
            : "ArrowUp",
      );
  };
  draw();
}
