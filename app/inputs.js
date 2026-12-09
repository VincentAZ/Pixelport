// What a player presses, shown as keycaps instead of paragraphs.
// A legend is a list of [input, action] pairs. Inputs separated by a space
// are separate caps ("← →"); "+" joins a chord ("Shift+Click").
const escape = (text) =>
  String(text).replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        ch
      ],
  );
const spoken = {
  "←": "Left arrow",
  "→": "Right arrow",
  "↑": "Up arrow",
  "↓": "Down arrow",
  Arrows: "Arrow keys",
};
const mouse = /click|drag|mouse|pointer/i;
// These arcade games follow the pointer. The other 34 need a single button.
const pointerGames = new Set(
  "darkcave balloon bmath bblast breedc findastar balance makemaze gloop crossline thanoi molen interspace pileup pairsdrop skyfloor".split(
    " ",
  ),
);

export function legendFor(game) {
  if (game.inputs) return game.inputs;
  if (game.engine === "crisp")
    return [[pointerGames.has(game.id) ? "Mouse" : "Space Click", game.controls]];
  return [];
}
// The same game on a controller, or null when it needs a mouse.
export function padLegendFor(game) {
  if (game.padInputs) return game.padInputs;
  if (game.engine === "crisp" && !pointerGames.has(game.id))
    return [["Ⓐ", game.controls]];
  // Puzzles are mouse games first. Where one has a keyboard cursor the
  // D-pad drives it, but the bar keeps showing the prompts that always work.
  return null;
}
export const usesPointer = (game) =>
  game.engine === "crisp" && pointerGames.has(game.id);

function cap(token) {
  if (token === "Arrows")
    return `<span class="cap-cluster" role="img" aria-label="Arrow keys"><kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd></span>`;
  const chord = token
    .split("+")
    .map(
      (key) =>
        `<kbd${mouse.test(key) ? ' class="mouse"' : ""}${spoken[key] ? ` aria-label="${spoken[key]}"` : ""}>${escape(key)}</kbd>`,
    );
  return chord.join('<i aria-hidden="true">+</i>');
}
export function legendHTML(pairs) {
  return pairs
    .map(
      ([input, action]) =>
        `<span class="prompt"><span class="caps">${input.split(" ").map(cap).join("")}</span><span class="does">${escape(action)}</span></span>`,
    )
    .join("");
}
