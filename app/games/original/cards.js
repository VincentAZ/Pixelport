import { shuffled } from "./tables.js";

const suits = ["♠", "♥", "♣", "♦"],
  ranks = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const deck = () =>
  shuffled(
    suits.flatMap((s, suit) =>
      ranks.map((r, rank) => ({ suit, rank: rank + 1, up: true })),
    ),
  );
const red = (card) => card.suit % 2 === 1;
function completeDeck(piles) {
  if (!piles.every(Array.isArray)) return false;
  const cards = piles.flat();
  return (
    cards.length === 52 &&
    cards.every(
      (c) =>
        c &&
        Number.isInteger(c.suit) &&
        c.suit >= 0 &&
        c.suit < 4 &&
        Number.isInteger(c.rank) &&
        c.rank >= 1 &&
        c.rank <= 13,
    ) &&
    new Set(cards.map((c) => c.suit * 13 + c.rank)).size === 52
  );
}
export function validSolitaire(state) {
  return (
    state &&
    Number.isSafeInteger(state.moves) &&
    state.moves >= 0 &&
    Array.isArray(state.piles) &&
    state.piles.length === 7 &&
    Array.isArray(state.foundations) &&
    state.foundations.length === 4 &&
    completeDeck([
      state.stock,
      state.waste,
      ...state.piles,
      ...state.foundations,
    ])
  );
}
export function validBlackjack(state) {
  return (
    Array.isArray(state.you) &&
    state.you.length >= 2 &&
    Array.isArray(state.dealer) &&
    state.dealer.length >= 2 &&
    Number.isSafeInteger(state.hands) &&
    state.hands >= 0 &&
    Number.isSafeInteger(state.wins) &&
    state.wins >= 0 &&
    state.wins <= state.hands &&
    typeof state.result === "string" &&
    completeDeck([state.pack, state.you, state.dealer]) &&
    (state.result !== "" ||
      (state.pack.length > 0 &&
        total(state.you) < 21 &&
        total(state.dealer) < 21))
  );
}
function cardView(card, hidden = false) {
  const b = document.createElement("button");
  b.className = "playing-card " + (hidden ? "back" : red(card) ? "red" : "");
  b.textContent = hidden ? "" : ranks[card.rank - 1] + suits[card.suit];
  if (!hidden) {
    const suit = suits[card.suit];
    const patterns = [
      "",
      "1",
      "11",
      "111",
      "22",
      "212",
      "222",
      "2122",
      "21212",
      "22212",
      "212212",
    ];
    if (card.rank > 10) {
      b.dataset.court = ranks[card.rank - 1];
    } else if (card.rank === 1) {
      b.dataset.emblem = suit;
    } else {
      const pips = document.createElement("span");
      pips.className = "pips";
      pips.setAttribute("aria-hidden", "true");
      for (const count of patterns[card.rank]) {
        const row = document.createElement("span");
        for (let i = 0; i < Number(count); i++) {
          const pip = document.createElement("i");
          pip.textContent = suit;
          row.append(pip);
        }
        pips.append(row);
      }
      b.append(pips);
    }
  }
  b.setAttribute(
    "aria-label",
    hidden
      ? "Face-down card"
      : ranks[card.rank - 1] +
          " of " +
          ["spades", "hearts", "clubs", "diamonds"][card.suit],
  );
  return b;
}
function space(text, label) {
  const b = document.createElement("button");
  b.className = "slot";
  b.textContent = text;
  b.setAttribute("aria-label", label);
  return b;
}
const flipKey = "pixelport.cards.autoflip";
export function solitaire({
  table,
  hud,
  tone,
  sfx,
  message,
  button,
  finish,
  save,
  previous,
}) {
  let state = previous?.state,
    history = Array.isArray(previous?.history)
      ? previous.history.slice(-60).filter((entry) => {
          try {
            return validSolitaire(JSON.parse(entry));
          } catch {
            return false;
          }
        })
      : [],
    selected = null,
    tip = "",
    finishing = false,
    // Cards turn themselves over, as in any other Klondike. Players who
    // like to handle the deck themselves can switch that off.
    autoFlip = localStorage.getItem(flipKey) !== "false";
  if (!state) {
    const stock = deck();
    const piles = Array.from({ length: 7 }, (_, col) =>
      Array.from({ length: col + 1 }, () => ({ ...stock.pop(), up: false })),
    );
    state = {
      stock: stock.map((card) => ({ ...card, up: false })),
      waste: [],
      piles,
      foundations: [[], [], [], []],
      moves: 0,
    };
  }
  const option = document.createElement("label");
  option.className = "table-option";
  const flipBox = document.createElement("input");
  flipBox.type = "checkbox";
  flipBox.checked = autoFlip;
  option.append(flipBox, "Auto-flip");
  option.title = "Turn exposed cards face up automatically";
  document.querySelector("#metric").after(option);
  flipBox.onchange = () => {
    autoFlip = flipBox.checked;
    window.writeGameSave(flipKey, String(autoFlip));
    selected = null;
    tip = "";
    const turned = expose();
    persist();
    draw();
    showTurned(turned);
  };
  // Turn every exposed card face up. Returns what was turned.
  function expose() {
    const turned = [];
    if (!autoFlip && !finishing) return turned;
    state.piles.forEach((pile, col) => {
      const top = pile.at(-1);
      if (top && !top.up) {
        top.up = true;
        turned.push({ type: "pile", col, index: pile.length - 1 });
      }
    });
    const drawn = state.waste.at(-1);
    if (drawn && !drawn.up) {
      drawn.up = true;
      turned.push({ type: "waste", col: 0, index: state.waste.length - 1 });
    }
    return turned;
  }
  function showTurned(turned) {
    if (reducedMotion.matches) return;
    for (const ref of turned) {
      const face = cardAt(ref);
      if (!face) continue;
      face.classList.add("turning");
      face.addEventListener(
        "animationend",
        () => face.classList.remove("turning"),
        { once: true },
      );
    }
  }
  function source(ref) {
    if (ref.type === "pile") return state.piles[ref.col];
    if (ref.type === "foundation") return state.foundations[ref.col];
    return state.waste;
  }
  const allowedRun = (cards) =>
    cards.length &&
    cards.every(
      (c, i) =>
        c.up &&
        (!i ||
          (c.rank === cards[i - 1].rank - 1 && red(c) !== red(cards[i - 1]))),
    );
  function remember() {
    history.push(JSON.stringify(state));
    if (history.length > 60) history.shift();
  }
  function persist() {
    save({ state, history });
  }
  function legal(ref, type, col) {
    if (!ref || (ref.type === type && ref.col === col)) return false;
    if (ref.type === "stock") return type === "waste";
    if (type === "waste") return false;
    const moving = source(ref).slice(ref.index),
      c = moving[0];
    if (!allowedRun(moving)) return false;
    const dest = (type === "foundation" ? state.foundations : state.piles)[col],
      last = dest.at(-1);
    if (type === "foundation")
      return (
        moving.length === 1 &&
        c.suit === col &&
        c.rank === (last?.rank || 0) + 1
      );
    return last
      ? last.up && red(last) !== red(c) && last.rank === c.rank + 1
      : c.rank === 13;
  }
  function cardAt(ref) {
    if (ref.type === "pile")
      return table.querySelectorAll(".pile")[ref.col].children[ref.index];
    if (ref.type === "foundation")
      return table.querySelector(`[data-destination="foundation"][data-column-index="${ref.col}"]`);
    return table.querySelector(`[data-destination="waste"]`);
  }
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const flights = new Set();
  function clearFlights() {
    for (const animation of flights) animation.cancel();
  }
  function visualCopy(card) {
    const copy = card.cloneNode(true);
    copy.inert = true;
    copy.setAttribute("aria-hidden", "true");
    copy.classList.remove("selected", "drag-source", "can-drop", "drop-ready", "flippable", "turning", "in-flight");
    copy.removeAttribute("data-destination");
    copy.removeAttribute("data-column-index");
    return copy;
  }
  function glide(card, from) {
    if (!from || reducedMotion.matches) return;
    const to = card.getBoundingClientRect();
    const flying = visualCopy(card);
    flying.classList.add("card-flight");
    Object.assign(flying.style, {
      top: to.top + "px", left: to.left + "px",
      width: to.width + "px", height: to.height + "px",
    });
    document.body.append(flying);
    card.classList.add("in-flight");
    const animation = flying.animate([
      { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(1.03)` },
      { transform: "none" },
    ], { duration: 190, easing: "cubic-bezier(.2,.75,.3,1)" });
    flights.add(animation);
    animation.onfinish = animation.oncancel = () => {
      flights.delete(animation);
      flying.remove();
      card.classList.remove("in-flight");
    };
  }
  function move(type, col, origins) {
    if (!legal(selected, type, col)) return false;
    remember();
    const src = source(selected),
      cards = src.splice(selected.index);
    const destination = (type === "foundation" ? state.foundations : state.piles)[col];
    const start = destination.length;
    origins ??= cards.map((_, i) =>
      cardAt({ ...selected, index: selected.index + i }).getBoundingClientRect());
    destination.push(...cards);
    state.moves++;
    selected = null;
    tip = "";
    const turned = expose();
    sfx(type === "foundation" ? "pick" : "place");
    persist();
    draw();
    origins.forEach((origin, i) => glide(cardAt({ type, col, index: start + i }), origin));
    showTurned(turned);
    if (state.foundations.every((p) => p.length === 13))
      finish(
        "Solitaire complete!",
        `All four foundations completed in ${state.moves} moves.`,
        true,
      );
    return true;
  }
  // Send a card where it can go without making the player carry it:
  // its foundation first, then the first column that takes it.
  function sendAway(ref, foundationOnly) {
    if (ref.type === "foundation") return false;
    const run = source(ref).slice(ref.index);
    if (!allowedRun(run)) return false;
    const targets = [];
    if (run.length === 1) targets.push(["foundation", run[0].suit]);
    if (!foundationOnly) {
      const columns = state.piles.map((_, col) => col);
      // A king that already heads a column gains nothing from an empty one.
      const settled = ref.type === "pile" && ref.index === 0;
      targets.push(
        ...columns.filter((col) => state.piles[col].length).map((col) => ["pile", col]),
        ...(settled
          ? []
          : columns.filter((col) => !state.piles[col].length).map((col) => ["pile", col])),
      );
    }
    for (const [type, col] of targets)
      if (legal(ref, type, col)) {
        selected = ref;
        return move(type, col);
      }
    return false;
  }
  let lastPick = { time: 0 };
  function activate(ref) {
    const again =
      lastPick.type === ref.type &&
      lastPick.col === ref.col &&
      lastPick.index === ref.index &&
      performance.now() - lastPick.time < 420;
    lastPick = { ...ref, time: performance.now() };
    if (again) {
      lastPick.time = 0;
      selected = null;
      if (sendAway(ref)) return;
      tip = "That card has nowhere to go yet.";
      draw();
      return;
    }
    if (selected && ref.type !== "waste" && move(ref.type, ref.col)) return;
    const list = source(ref).slice(ref.index);
    if (!allowedRun(list)) {
      tip = "Select a descending run of alternating colors.";
      selected = null;
      draw();
      return;
    }
    selected =
      selected?.type === ref.type &&
      selected.col === ref.col &&
      selected.index === ref.index
        ? null
        : ref;
    tip = selected ? "Choose a destination for the selected card or run." : "";
    draw();
  }
  function bind(b, ref) {
    b.onclick = () => activate(ref);
    b.oncontextmenu = (e) => {
      e.preventDefault();
      selected = null;
      if (!sendAway(ref, true)) {
        tip = "That card cannot go to a foundation yet.";
        draw();
      }
    };
    b.setAttribute("aria-pressed", "false");
    if (
      selected?.type === ref.type &&
      selected.col === ref.col &&
      ref.index >= selected.index
    ) {
      b.classList.add("selected");
      b.setAttribute("aria-pressed", "true");
    }
    bindDrag(b, ref);
  }
  function bindDrag(b, ref) {
    b.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0 || window.pixelportPaused) return;
      if (ref.type !== "stock" && !allowedRun(source(ref).slice(ref.index))) return;
      cancelDrag();
      drag = {
        pointerId: e.pointerId,
        card: b,
        ref,
        x: e.clientX,
        y: e.clientY,
      };
      b.setPointerCapture(e.pointerId);
    };
  }

  // Keep the entire gesture in the frame. Native OS drag-and-drop can take
  // focus from the Electron window while the player is still moving a card.
  let drag;
  let suppressClick = false;
  function cancelDrag() {
    if (!drag) return;
    drag.preview?.remove();
    for (const element of table.querySelectorAll(".can-drop, .drag-source"))
      element.classList.remove("can-drop", "drag-source");
    drag.target?.classList.remove("drop-ready");
    const { card, pointerId } = drag;
    drag = null;
    if (card.hasPointerCapture(pointerId))
      card.releasePointerCapture(pointerId);
  }
  function destinationAt(e) {
    const target = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest("[data-destination]");
    return target &&
      table.contains(target) &&
      legal(
        drag.ref,
        target.dataset.destination,
        Number(target.dataset.columnIndex),
      )
      ? target
      : null;
  }
  function makePreview() {
    const preview = document.createElement("div");
    preview.className = "card-drag-preview";
    preview.inert = true;
    const bounds = drag.card.getBoundingClientRect();
    preview.style.left = bounds.left + "px";
    preview.style.top = bounds.top + "px";
    const cards =
      drag.ref.type === "pile"
        ? [...drag.card.parentElement.children].slice(drag.ref.index)
        : [drag.card];
    for (const element of table.querySelectorAll("[data-destination]")) {
      const { destination, columnIndex } = element.dataset;
      if (legal(drag.ref, destination, Number(columnIndex)))
        element.classList.add("can-drop");
    }
    for (const card of cards) {
      const copy = visualCopy(card);
      card.classList.add("drag-source");
      const box = card.getBoundingClientRect();
      copy.style.top = box.top - bounds.top + "px";
      copy.style.width = box.width + "px";
      copy.style.height = box.height + "px";
      preview.append(copy);
    }
    document.body.append(preview);
    return preview;
  }
  table.addEventListener(
    "pointerdown",
    () => {
      suppressClick = false;
      clearFlights();
    },
    true,
  );
  table.addEventListener(
    "click",
    (e) => {
      if (suppressClick && e.detail !== 0) {
        e.preventDefault();
        e.stopPropagation();
      }
      suppressClick = false;
    },
    true,
  );
  table.addEventListener("pointermove", (e) => {
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!drag.preview && Math.hypot(dx, dy) < 5) return;
    drag.preview ??= makePreview();
    drag.preview.style.transform = `translate(${dx}px, ${dy}px)`;
    const target = destinationAt(e);
    if (drag.target !== target) {
      drag.target?.classList.remove("drop-ready");
      target?.classList.add("drop-ready");
      drag.target = target;
    }
  });
  table.addEventListener("pointerup", (e) => {
    if (!drag || drag.pointerId !== e.pointerId) return;
    const target = drag.preview && destinationAt(e);
    const ref = drag.ref;
    const origins = drag.preview && Array.from(drag.preview.children,
      (card) => card.getBoundingClientRect());
    const stock = drag.card;
    suppressClick = !!drag.preview;
    cancelDrag();
    if (target && ref.type === "stock") {
      stockDraw(origins[0]);
    } else if (target) {
      selected = ref;
      move(target.dataset.destination, Number(target.dataset.columnIndex), origins);
    } else if (origins) {
      origins.forEach((origin, i) => glide(ref.type === "stock" ? stock :
        cardAt({ ...ref, index: ref.index + i }), origin));
    }
  });
  for (const event of ["pointercancel", "lostpointercapture"])
    table.addEventListener(event, (e) => {
      if (drag?.pointerId === e.pointerId) cancelDrag();
    });
  window.addEventListener("arcadepause", cancelDrag);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cancelDrag();
  });
  function dropTarget(element, type, col) {
    element.dataset.destination = type;
    element.dataset.columnIndex = col;
  }
  function stockDraw(origin) {
    if (!state.stock.length && !state.waste.length) return;
    remember();
    selected = null;
    const drawn = state.stock.pop();
    if (drawn) {
      drawn.up = autoFlip || finishing;
      state.waste.push(drawn);
    } else {
      state.stock = state.waste.reverse();
      for (const card of state.stock) card.up = false;
      state.waste = [];
    }
    state.moves++;
    tip = drawn && !drawn.up ? "Click the drawn card to flip it." : "";
    sfx("deal");
    persist();
    draw();
    if (drawn) glide(cardAt({ type: "waste" }), origin);
  }
  // With every card face up the rest is bookkeeping, so offer to play it.
  const canFinish = () =>
    state.piles.every((pile) => pile.every((card) => card.up)) &&
    !state.foundations.every((pile) => pile.length === 13);
  function autoFinish() {
    if (finishing || !canFinish()) return;
    finishing = true;
    let budget = 700;
    (function step() {
      if (window.pixelportPaused) return setTimeout(step, 200);
      if (!canFinish() || !budget--) {
        finishing = false;
        return;
      }
      const tops = state.piles
        .map((pile, col) => ({ type: "pile", col, index: pile.length - 1 }))
        .filter((ref) => ref.index >= 0);
      if (state.waste.length)
        tops.push({ type: "waste", col: 0, index: state.waste.length - 1 });
      expose();
      const next = tops.find((ref) =>
        legal(ref, "foundation", source(ref)[ref.index].suit),
      );
      if (next) {
        selected = next;
        move("foundation", source(next)[next.index].suit);
      } else stockDraw(table.querySelector(".card-top > :first-child").getBoundingClientRect());
      setTimeout(step, 70);
    })();
  }
  function bindFlip(b, ref, label) {
    b.classList.add("flippable");
    b.setAttribute("aria-label", label);
    b.title = label;
    function flip(keyboard) {
      remember();
      source(ref)[ref.index].up = true;
      state.moves++;
      selected = null;
      tip = "";
      sfx("turn");
      persist();
      draw();
      const face = cardAt(ref);
      if (keyboard) face.focus({ preventScroll: true });
      if (!reducedMotion.matches) {
        face.classList.add("turning");
        face.addEventListener("animationend", () => face.classList.remove("turning"), { once: true });
      }
    }
    b.onclick = (e) => flip(e.detail === 0);
    // A touchscreen can omit the synthesized click on a tap just after a drag.
    let touchStart;
    b.onpointerdown = (e) => {
      if (e.pointerType === "touch" && e.isPrimary) touchStart = e;
    };
    b.onpointercancel = () => { touchStart = null; };
    b.onpointermove = (e) => {
      if (touchStart?.pointerId === e.pointerId &&
          Math.hypot(e.clientX - touchStart.clientX, e.clientY - touchStart.clientY) > 8)
        touchStart = null;
    };
    b.onpointerup = (e) => {
      if (e.pointerType !== "touch" || !e.isPrimary) return;
      suppressClick = true;
      if (touchStart?.pointerId === e.pointerId && !window.pixelportPaused) flip(false);
      touchStart = null;
    };
  }
  function hint() {
    const back = table.querySelector(".flippable");
    if (back) {
      tip = back.title + ".";
      selected = null;
      draw();
      return;
    }
    const refs = [];
    if (state.waste.length)
      refs.push({ type: "waste", col: 0, index: state.waste.length - 1 });
    state.piles.forEach((p, col) =>
      p.forEach((c, index) => {
        if (c.up) refs.push({ type: "pile", col, index });
      }),
    );
    for (const type of ["foundation", "pile"])
      for (const ref of refs)
        for (let col = 0; col < (type === "pile" ? 7 : 4); col++) {
          if (!legal(ref, type, col)) continue;
          if (
            type === "pile" &&
            !state.piles[col].length &&
            ref.type === "pile" &&
            ref.index === 0
          )
            continue;
          selected = ref;
          tip =
            type === "pile"
              ? "Move the selected run to column " + (col + 1) + "."
              : "Move the selected card to the " + suits[col] + " foundation.";
          draw();
          return;
        }
    selected = null;
    tip = state.stock.length
      ? "Draw the next stock card."
      : state.waste.length
        ? "Recycle the waste pile to return cards to the stock."
        : "No available moves. Undo a move or start a new deal.";
    draw();
  }
  function draw() {
    clearFlights();
    const scrollTop = table.querySelector(".tableau")?.scrollTop ?? 0;
    table.replaceChildren();
    hud(
      "Moves  " + state.moves,
      "Foundations  " +
        state.foundations.reduce((s, p) => s + p.length, 0) +
        " / 52",
    );
    const top = document.createElement("div");
    top.className = "card-top";
    const stock = state.stock.length
      ? cardView(state.stock.at(-1), true)
      : space("↻", "Recycle waste");
    stock.setAttribute(
      "aria-label",
      state.stock.length
        ? "Draw from stock, " + state.stock.length + " cards"
        : "Recycle waste",
    );
    stock.onclick = () => stockDraw(stock.getBoundingClientRect());
    if (state.stock.length) bindDrag(stock, { type: "stock" });
    stock.disabled = !state.stock.length && !state.waste.length;
    top.append(stock);
    const drawn = state.waste.at(-1);
    const waste = drawn
      ? cardView(drawn, !drawn.up)
      : space("·", "Empty waste");
    dropTarget(waste, "waste", 0);
    const wasteRef = { type: "waste", col: 0, index: state.waste.length - 1 };
    if (drawn?.up) bind(waste, wasteRef);
    else if (drawn) bindFlip(waste, wasteRef, "Flip drawn card");
    else waste.setAttribute("aria-disabled", "true");
    top.append(waste, document.createElement("div"));
    state.foundations.forEach((f, col) => {
      const b = f.length
        ? cardView(f.at(-1))
        : space(suits[col], "Empty " + suits[col] + " foundation");
      if (f.length) bind(b, { type: "foundation", col, index: f.length - 1 });
      else
        b.onclick = () => {
          if (!move("foundation", col)) {
            tip = "Foundations start with the ace of each suit.";
            draw();
          }
        };
      dropTarget(b, "foundation", col);
      top.append(b);
    });
    table.append(top);
    const tableau = document.createElement("div");
    tableau.className = "tableau";
    state.piles.forEach((pile, col) => {
      const p = document.createElement("div");
      p.className = "pile";
      dropTarget(p, "pile", col);
      let faceUpAbove = 0;
      let faceDownAbove = 0;
      let offset = "0px";
      if (!pile.length) {
        const blank = space("K", "Empty column " + (col + 1));
        blank.onclick = () => {
          if (!move("pile", col)) {
            tip = "Only a king can start an empty column.";
            draw();
          }
        };
        p.append(blank);
      }
      pile.forEach((c, index) => {
        const b = cardView(c, !c.up);
        offset = `calc(${faceUpAbove} * var(--open-step) + ${faceDownAbove} * var(--closed-step))`;
        b.style.top = offset;
        if (c.up) faceUpAbove++;
        else faceDownAbove++;
        if (c.up) bind(b, { type: "pile", col, index });
        else if (index === pile.length - 1)
          bindFlip(b, { type: "pile", col, index }, "Flip top card in column " + (col + 1));
        else b.disabled = true;
        p.append(b);
      });
      p.style.minHeight = `calc(${offset} + var(--card-height))`;
      tableau.append(p);
    });
    table.append(tableau);
    message(
      tip ||
        (canFinish()
          ? "Every card is face up. Press Finish to play out the rest."
          : autoFlip
            ? "Drag cards to move them. Double-click sends a card where it fits."
            : "Click an exposed card to flip it. Drag face-up cards to move them."),
    );
    const actions = document.createElement("div");
    actions.className = "actions";
    const undo = button(
      "Undo",
      () => {
        state = JSON.parse(history.pop());
        selected = null;
        tip = "";
        // A position saved while flipping by hand may have a card waiting.
        const turned = expose();
        persist();
        draw();
        showTurned(turned);
      },
      "action secondary",
    );
    undo.disabled = !history.length || finishing;
    actions.append(undo, button("Hint", hint, "action secondary"));
    if (canFinish() && !finishing) actions.append(button("Finish", autoFinish));
    table.append(actions);
    tableau.scrollTop = scrollTop;
  }
  expose();
  draw();
  persist();
}
function total(hand) {
  let sum = hand.reduce((s, c) => s + Math.min(c.rank, 10), 0);
  if (hand.some((c) => c.rank === 1) && sum + 10 <= 21) sum += 10;
  return sum;
}
export function twentyOne({
  table,
  hud,
  tone,
  sfx,
  button,
  message,
  save,
  previous,
  opponent,
}) {
  let state = previous?.pack ? previous : null;
  if (state?.result && previous.difficulty === undefined) {
    state.result += " Difficulty · Normal";
  }
  function deal(wins = 0, hands = 0) {
    const pack = deck();
    state = {
      pack,
      you: [pack.pop(), pack.pop()],
      dealer: [pack.pop(), pack.pop()],
      result: "",
      wins,
      hands,
    };
    if (total(state.you) === 21 || total(state.dealer) === 21) settle();
    else draw();
  }
  function settle() {
    const y = total(state.you),
      d = total(state.dealer);
    if (y > 21) state.result = "Bust. Dealer wins.";
    else if (y === d) state.result = "Push. The hand is tied.";
    else if (d > 21 || y > d) {
      state.result =
        y === 21 && state.you.length === 2
          ? "Blackjack! You win."
          : "You win the hand!";
      state.wins++;
      window.pixelportClear("Hand won", { difficulty: opponent.name });
    } else state.result = "Dealer wins the hand.";
    state.result += " Difficulty · " + opponent.name;
    state.hands++;
    sfx(y <= 21 && (d > 21 || y > d) ? "win" : y === d ? "place" : "lose");
    draw();
  }
  function stand() {
    const threshold = opponent.level === 0 ? 15 : 17;
    function hitsSoft17() {
      const minimum = state.dealer.reduce(
        (sum, card) => sum + Math.min(card.rank, 10),
        0,
      );
      return (
        opponent.level === 2 && total(state.dealer) === 17 && minimum === 7
      );
    }
    while (
      total(state.dealer) < threshold ||
      hitsSoft17() ||
      (opponent.level === 2 && total(state.dealer) < total(state.you))
    )
      state.dealer.push(state.pack.pop());
    settle();
  }
  function draw() {
    table.replaceChildren();
    hud("Hands  " + state.hands, "Wins  " + state.wins);
    const hideHoleCard = !state.result && opponent.level !== 0;
    for (const side of ["dealer", "you"]) {
      const group = document.createElement("div");
      group.className = "hand-group";
      const label = document.createElement("p");
      label.className = "hand-label";
      label.textContent =
        (side === "you" ? "You" : "Dealer") +
        " · " +
        (side === "dealer" && hideHoleCard
          ? (state.dealer[0].rank === 1
              ? "A"
              : Math.min(10, state.dealer[0].rank)) + " + ?"
          : total(state[side]));
      const hand = document.createElement("div");
      hand.className = "hand";
      state[side].forEach((c, i) => {
        const b = cardView(c, side === "dealer" && hideHoleCard && i === 1);
        b.disabled = true;
        hand.append(b);
      });
      group.append(label, hand);
      table.append(group);
    }
    opponent.lock(!state.result);
    let instructions = rules[opponent.level];
    if (opponent.level === 0 && !state.result) {
      const next = state.pack.at(-1);
      instructions =
        "Next draw · " +
        ranks[next.rank - 1] +
        suits[next.suit] +
        ". Dealer stands on 15.";
    }
    message(state.result || instructions);
    const actions = document.createElement("div");
    actions.className = "actions";
    if (state.result)
      actions.append(button("Deal again", () => deal(state.wins, state.hands)));
    else
      actions.append(
        button("Hit", () => {
          state.you.push(state.pack.pop());
          sfx("deal");
          if (total(state.you) > 21) settle();
          else if (total(state.you) === 21) stand();
          else draw();
        }),
        button("Stand", stand, "action secondary"),
      );
    table.append(actions);
    save(state);
  }
  const rules = [
    "See both dealer cards and your next draw. Dealer stands on 15.",
    "Dealer stands on 17.",
    "Dealer hits soft 17 and keeps drawing while behind.",
  ];
  function readyToDeal() {
    table.replaceChildren();
    hud("Hands  0", "Wins  0");
    const shoe = document.createElement("div");
    shoe.className = "deal-shoe";
    for (let i = 0; i < 3; i++) {
      const back = cardView(null, true);
      back.disabled = true;
      shoe.append(back);
    }
    table.append(shoe);
    message(rules[opponent.level]);
    table.append(button("Deal hand", () => deal()));
  }
  opponent.onChange = () => {
    if (!state) readyToDeal();
  };
  // H hits, S stands and Enter deals. Space (a controller's A) takes
  // whichever of those is the main action right now.
  addEventListener("keydown", (e) => {
    if (
      window.pixelportPaused ||
      e.repeat ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.target.matches("input")
    )
      return;
    const actions = [...table.querySelectorAll(".action:enabled")];
    const named = (label) => actions.find((b) => b.textContent === label);
    const key = e.key.toLowerCase();
    let pick;
    if (key === "h") pick = named("Hit");
    else if (key === "s") pick = named("Stand");
    else if (e.target.closest("button")) return;
    else if (key === "enter") pick = named("Deal hand") || named("Deal again");
    else if (key === " ") pick = actions[0];
    if (!pick) return;
    e.preventDefault();
    pick.click();
  });
  if (state) draw();
  else readyToDeal();
}
