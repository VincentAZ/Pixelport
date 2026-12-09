// Keep puzzle notices inside the game. A native alert would take focus away
// from the Electron window and trigger an unrelated pause.
window.showPuzzleMessage = (message) => {
  let dialog = document.querySelector("#puzzle-message");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "puzzle-message";
    dialog.setAttribute("role", "alertdialog");
    dialog.setAttribute("aria-label", "Puzzle message");
    dialog.setAttribute("aria-describedby", "puzzle-message-text");
    const text = document.createElement("p");
    text.id = "puzzle-message-text";
    const ok = document.createElement("button");
    ok.textContent = "OK";
    ok.onclick = () => dialog.close();
    dialog.append(text, ok);
    document.body.append(dialog);
  }
  dialog.querySelector("p").textContent = message;
  if (!dialog.open) dialog.showModal();
};

// Reuse the collection's own portable save format to resume each board.
(() => {
  const slot = "pixelport.board." + location.pathname;
  function save() {
    if (!window.calledRun || !window.Module?._get_save_file) return;
    const ptr = Module._get_save_file();
    if (!ptr) return;
    try {
      window.writeGameSave(slot, UTF8ToString(ptr));
    } finally {
      Module._free_save_file(ptr);
    }
  }
  function restore() {
    if (!window.calledRun || !document.querySelector("#puzzlecanvas")?.width) {
      setTimeout(restore, 35);
      return;
    }
    // The native frontend consults this element again whenever a preset changes.
    // A tall new board must fit the same space as the one it replaces.
    const area = document.querySelector("#board-area");
    containing_div = area;
    const text = localStorage.getItem(slot);
    if (text) {
      const bytes = new TextEncoder().encode(text);
      let position = 0;
      savefile_read_callback = (buffer, count) => {
        if (position + count > bytes.length) return false;
        writeArrayToMemory(bytes.subarray(position, position + count), buffer);
        position += count;
        return true;
      };
      try {
        Module._load_game();
      } finally {
        savefile_read_callback = null;
      }
    }
    function fitBoard() {
      if (!area.clientWidth || !area.clientHeight) return;
      const scale = window.devicePixelRatio || 1;
      Module._resize_puzzle(
        Math.floor(area.clientWidth * scale),
        Math.floor(area.clientHeight * scale),
      );
    }
    fitBoard();
    let resizeFrame;
    new ResizeObserver(() => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(fitBoard);
    }).observe(area);
    window.savePixelportGame = save;
    window.addEventListener("pagehide", save);
    let pendingSave;
    for (const event of ["pointerup", "keyup", "click", "change"])
      document.addEventListener(event, () => {
        clearTimeout(pendingSave);
        pendingSave = setTimeout(save, 80);
      });
  }
  window.addEventListener("load", restore);
})();
// The download dialog is built by JavaScript and has no native puzzle
// configuration to cancel or submit. Use its own dismissal callback.
window.addEventListener(
  "keydown",
  (event) => {
    const form = document.querySelector("#dlgform");
    if (!form?.querySelector("a[download]")) return;
    if (event.key === "Escape" || event.key === "Enter") {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.key === "Enter" && event.target.matches("a[download]"))
        event.target.click();
      else form.querySelector('input[value="OK"]').click();
    }
  },
  true,
);
window.addEventListener("arcadepause", (event) => {
  if (!event.detail && typeof timer_reference === "number")
    timer_reference = performance.now();
});

// The native counter advances on a newly played winning move. Loading,
// navigating history and using Solve all leave it unchanged.
(() => {
  let lastCompletion = 0;
  function checkCompletion() {
    if (!window.calledRun) return;
    const count = wasmExports.pixelport_puzzle_completions();
    if (count === lastCompletion) return;
    lastCompletion = count;
    const ptr = Module._get_save_file();
    if (!ptr) return;
    let saved;
    try {
      saved = UTF8ToString(ptr);
    } finally {
      Module._free_save_file(ptr);
    }
    const position = Number(/^STATEPOS\s*:\d+:(\d+)/m.exec(saved)?.[1]);
    const history = [...saved.matchAll(/^(MOVE|SOLVE|RESTART)\s*:/gm)]
      .slice(0, position - 1)
      .map((move) => move[1]);
    if (history.lastIndexOf("SOLVE") > history.lastIndexOf("RESTART")) return;
    const identity = saved
      .split("\n")
      .filter((line) => /^(PARAMS|DESC|PRIVDESC)\s*:/.test(line))
      .join("\n");
    crypto.subtle
      .digest("SHA-256", new TextEncoder().encode(identity))
      .then((hash) => {
        const key = Array.from(new Uint8Array(hash), (byte) =>
          byte.toString(16).padStart(2, "0"),
        ).join("");
        window.pixelportClear("Puzzle complete!", { boardKey: key });
      });
  }
  for (const event of ["mousedown", "mousemove", "mouseup", "keydown", "click"])
    document.addEventListener(event, checkCompletion);
})();
