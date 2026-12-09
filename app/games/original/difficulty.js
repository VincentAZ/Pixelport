const names = ["Easy", "Normal", "Hard"];

// Remember the preferred opponent separately from the level of a saved match.
export function opponentDifficulty(id, previous, saveSelection) {
  const key = "pixelport.difficulty." + id;
  const preference = localStorage.getItem(key);
  let level =
    previous?.difficulty ??
    (previous || preference === null ? 1 : Number(preference));
  if (![0, 1, 2].includes(level)) level = 1;
  const label = document.createElement("label");
  label.className = "opponent-difficulty";
  const caption = document.createElement("span");
  const slider = document.createElement("input");
  slider.type = "range";
  slider.min = 0;
  slider.max = 2;
  slider.step = 1;
  slider.value = level;
  slider.setAttribute("aria-label", "Opponent difficulty");
  label.append(caption);
  for (const node of ["Easy", slider, "Hard"]) {
    if (node === slider) label.append(slider);
    else {
      const end = document.createElement("small");
      end.textContent = node;
      end.setAttribute("aria-hidden", "true");
      label.append(end);
    }
  }
  document.querySelector("#metric").after(label);
  function show() {
    caption.textContent = "Difficulty · " + names[level];
    slider.setAttribute("aria-valuetext", names[level]);
    label.title = slider.disabled
      ? "This match is underway. Choose a difficulty before the next match."
      : "Choose Easy, Normal or Hard";
  }
  slider.oninput = () => {
    level = Number(slider.value);
    window.writeGameSave(key, String(level));
    saveSelection(level);
    control.onChange?.();
    show();
  };
  show();
  const control = {
    get level() {
      return level;
    },
    get name() {
      return names[level];
    },
    lock(locked) {
      slider.disabled = locked;
      show();
    },
  };
  return control;
}
