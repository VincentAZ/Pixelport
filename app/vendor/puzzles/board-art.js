// Each family keeps the puzzle's semantic colors (e.g. the dark and light
// stones in Pearl), but uses a different substrate, ink, and edge treatment.
(() => {
  const id = location.pathname.split("/").pop().replace(".html", "");
  const circuit = ["net", "netslide", "blackbox", "lightup", "flip", "inertia"];
  const wood = [
    "fifteen",
    "sixteen",
    "pegs",
    "twiddle",
    "cube",
    "dominosa",
    "samegame",
    "untangle",
  ];
  const field = [
    "tents",
    "tracks",
    "map",
    "bridges",
    "range",
    "galaxies",
    "undead",
    "magnets",
  ];
  const family = circuit.includes(id)
    ? "circuit"
    : wood.includes(id)
      ? "wood"
      : field.includes(id)
        ? "field"
        : "paper";
  document.documentElement.dataset.material = family;
  document.documentElement.style.setProperty(
    "--desktop",
    `url("../../assets/scenes/${id}-table.webp")`,
  );

  const theme = {
    circuit: { paper: "#152d3d", ink: "#f8e8bc", highlight: "#4be2bb" },
    wood: { paper: "#dcbd87", ink: "#3a251e", highlight: "#8d381e" },
    field: { paper: "#d6dfbf", ink: "#193b39", highlight: "#236548" },
    paper: { paper: "#f0e1c1", ink: "#302d3d", highlight: "#6b384e" },
  }[family];
  // Only Net uses a fully dark board. Some other games explicitly need
  // black walls or white/black indicators regardless of the surrounding art.
  const dark = id === "net" || id === "netslide";
  const base = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const mix = (a, b, w) => a.map((v, i) => Math.round(v + (b[i] - v) * w));
  const rgb = (c) => "rgb(" + c.join(",") + ")";
  const ink = base(
    dark ? "#101b28" : family === "circuit" ? "#162e40" : theme.ink,
  );
  const paper = base(
    dark ? theme.paper : family === "circuit" ? "#c9d8d1" : theme.paper,
  );
  const accents = {
    "#ff0000": dark ? "#ff927c" : "#b53344",
    "#0000ff": dark ? "#6295c5" : "#285ca3",
    "#00ffff": dark ? "#6affc8" : "#007f88",
    "#00ff00": "#309764",
    "#ffff00": "#f2bc49",
    "#ff00ff": "#b44c91",
  };
  function palette(hex, index) {
    const color = hex.toLowerCase();
    if (id === "mines") {
      // The native renderer draws closed tile faces with 0 and opened ones with 1.
      const mines = {
        1: "#eee4c9",
        17: "#c2423c",
        18: "#37282b",
        20: "#b6c9a5",
        21: "#354c49",
      };
      if (mines[index]) return mines[index];
    }
    if (id === "unruly") {
      const cells = [
        "#e6d0ac",
        "#4b5454",
        "#98a9a3",
        "#fff1d5",
        "#fffced",
        "#ae9473",
        "#293541",
        "#8799a1",
        "#15232c",
      ];
      if (cells[index]) return cells[index];
    }
    if (index === 0) return rgb(paper);
    if (dark && index === 3) return "#e6d5a6";
    if (accents[color]) return accents[color];
    const c = base(color);
    const range = Math.max(...c) - Math.min(...c);
    if (range > 28) return rgb(mix(c, ink, 0.15));
    const v = c.reduce((a, b) => a + b) / 765;
    if (dark) return rgb(mix([125, 150, 155], paper, v));
    if (v > 0.97) return "#fff9eb";
    return rgb(mix(ink, paper, v ** 1.28));
  }
  const numbered = id === "fifteen" || id === "sixteen";
  let lastSquare;
  const material = new Image();
  const surface = {
    circuit: "copper",
    wood: "oak",
    field: "linen",
    paper: "rag",
  }[family];
  material.src = "../../assets/scenes/" + surface + ".webp";
  const parts = {};
  const pieces =
    {
      tents: ["spruce", "tent"],
      pegs: ["marble", "socket"],
      lightup: ["bulb"],
    }[id] || [];
  const ready = Promise.all([
    material.decode().catch(() => {}),
    ...pieces.map(async (name) => {
      const image = new Image();
      image.src = "../../assets/scenes/" + name + ".webp";
      if (
        await image.decode().then(
          () => true,
          () => false,
        )
      )
        parts[name] = image;
    }),
  ]);
  function piece(ctx, name, x, y, w, h) {
    if (!parts[name]) return false;
    ctx.drawImage(parts[name], x, y, w, h);
    return true;
  }
  const paints = new Map();
  function finishSurface(ctx, color, index) {
    if (!material.naturalWidth) return color;
    const key = index + "/" + color;
    if (paints.has(key)) return paints.get(key);
    const tile = document.createElement("canvas");
    tile.width = tile.height = 256;
    const paint = tile.getContext("2d");
    paint.fillStyle = color;
    paint.fillRect(0, 0, 256, 256);
    const bare = index === 0 && (family !== "circuit" || dark);
    paint.globalCompositeOperation = bare ? "source-over" : "soft-light";
    paint.globalAlpha = bare
      ? { circuit: 0.68, wood: 0.56, field: 0.34, paper: 0.4 }[family]
      : 0.55;
    paint.drawImage(material, 0, 0, 256, 256);
    const pattern = ctx.createPattern(tile, "repeat");
    paints.set(key, pattern);
    return pattern;
  }
  function rect(ctx, x, y, w, h, color, index) {
    if (numbered && w === h && w > 6) {
      lastSquare = { x, y, size: w, index };
      // The engine paints the empty recess and each moving tile in separate passes.
      ctx.fillStyle = finishSurface(ctx, "#564031", -1);
      ctx.fillRect(x, y, w, h);
      return;
    }
    if (id === "tents" && index === 3) {
      const tile = h / 0.6;
      if (
        piece(
          ctx,
          "spruce",
          x + w / 2 - tile * 0.38,
          y - tile * 0.26,
          tile * 0.76,
          tile * 0.9,
        )
      )
        return;
    }
    ctx.fillStyle =
      index === 0 || (w >= 9 && h >= 9)
        ? finishSurface(ctx, color, index)
        : color;
    ctx.fillRect(x, y, w, h);
    if (index === 0 || w < 9 || h < 9) return;
    if (id === "unruly" && w === h && (index === 3 || index === 6)) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `600 ${Math.round(w * 0.47)}px Georgia, serif`;
      ctx.fillStyle = index === 3 ? "#6b523b" : "#f2ddad";
      ctx.fillText(index === 3 ? "0" : "1", x + w / 2, y + h * 0.52);
      ctx.restore();
    }
    const size = Math.min(w, h);
    if (family === "wood" || family === "circuit") {
      const light = ctx.createLinearGradient(x, y, x + w, y + h);
      light.addColorStop(0, "#fff3cb38");
      light.addColorStop(0.52, "#ffffff00");
      light.addColorStop(1, "#25192538");
      ctx.fillStyle = light;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "#fffbe63b";
      ctx.fillRect(x, y, w, Math.max(1, size * 0.023));
      ctx.fillStyle = "#0b192d42";
      ctx.fillRect(x, y + h - 1, w, 1);
    }
    if (dark && [3, 4, 5].includes(index) && Math.abs(w - h) < 2) {
      const gap = Math.max(2, size * 0.16);
      ctx.strokeStyle = "#ffffff6b";
      ctx.lineWidth = Math.max(1, size * 0.04);
      ctx.strokeRect(x + gap, y + gap, w - 2 * gap, h - 2 * gap);
      ctx.fillStyle = color;
      ctx.fillRect(x + gap * 1.5, y + gap * 1.5, gap, gap);
    }
  }
  function numberedFace(ctx, number) {
    if (!lastSquare) return;
    const { x, y, size, index } = lastSquare;
    const pad = Math.max(1, size * 0.034);
    ctx.save();
    ctx.fillStyle = "#493322";
    ctx.fillRect(x, y, size, size);
    ctx.beginPath();
    ctx.roundRect(x + pad / 2, y, size - pad, size - pad, size * 0.075);
    ctx.clip();
    const sheen = ctx.createLinearGradient(x, y, x + size * 0.4, y + size);
    sheen.addColorStop(0, index === 3 ? "#ad8460" : "#ffebbc");
    sheen.addColorStop(0.45, "#efd09c");
    sheen.addColorStop(1, "#c69564");
    ctx.fillStyle = sheen;
    ctx.fillRect(x, y, size, size);
    if (material.naturalWidth) {
      const sourceSize = Math.min(material.width, material.height) * 0.57;
      const offset = Number(number) * 31;
      ctx.globalCompositeOperation = "soft-light";
      ctx.globalAlpha = 0.6;
      ctx.drawImage(
        material,
        offset % (material.width - sourceSize),
        (offset * 3) % (material.height - sourceSize),
        sourceSize,
        sourceSize,
        x,
        y,
        size,
        size,
      );
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    }
    ctx.beginPath();
    ctx.roundRect(
      x + pad * 2,
      y + pad * 1.5,
      size - pad * 4,
      size - pad * 4,
      size * 0.047,
    );
    ctx.strokeStyle = "#87562d6b";
    ctx.lineWidth = Math.max(0.65, size * 0.012);
    ctx.stroke();
    ctx.restore();
    lastSquare = undefined;
  }
  function circle(ctx, x, y, radius, color) {
    const paint = ctx.createRadialGradient(
      x - 0.32 * radius,
      y - 0.38 * radius,
      0.05 * radius,
      x,
      y,
      radius,
    );
    paint.addColorStop(0, `color-mix(in srgb, ${color}, white 30%)`);
    paint.addColorStop(0.65, color);
    paint.addColorStop(1, `color-mix(in srgb, ${color}, #101622 28%)`);
    return paint;
  }
  function terminal(ctx, corners, fill) {
    const [a, b, c] = corners;
    const side = Math.hypot(a[0] - b[0], a[1] - b[1]);
    const next = Math.hypot(c[0] - b[0], c[1] - b[1]);
    if (side < 7 || Math.abs(side - next) > 1.5) return;
    ctx.save();
    ctx.translate((a[0] + c[0]) / 2, (a[1] + c[1]) / 2);
    ctx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
    ctx.fillStyle = "#152c38";
    ctx.fillRect(-side * 0.36, -side * 0.36, side * 0.72, side * 0.72);
    ctx.strokeStyle = "#d1ba80";
    ctx.lineWidth = Math.max(1, side * 0.045);
    ctx.strokeRect(-side * 0.36, -side * 0.36, side * 0.72, side * 0.72);
    ctx.beginPath();
    ctx.arc(0, 0, side * 0.2, 0, Math.PI * 2);
    ctx.fillStyle = circle(
      ctx,
      0,
      0,
      side * 0.2,
      fill === 4 ? "#5382ab" : fill === 5 ? "#65ffc6" : "#ffd36d",
    );
    ctx.fill();
    ctx.restore();
  }
  window.puzzleArt = {
    palette,
    rect,
    circle,
    ready,
    piece,
    parts,
    terminal,
    numberedFace,
    finishSurface,
  };
})();
