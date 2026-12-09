// Illustration is separate from the small engine's logical pixels. The original
// character masks, rectangle colors, rotations and collision tests still run.
window.arcadeArt = (() => {
  const source = new Map();
  function atlas(file, names) {
    const image = new Image();
    image.src = "../../assets/scenes/" + file + ".webp";
    names.forEach((name, index) => source.set(name, { image, index }));
    return image.decode().catch(() => {});
  }
  const ready = Promise.all([
    atlas("arcade-pieces", [
      "car",
      "frog",
      "golfball",
      "skier",
      "sub",
      "plane",
      "lander",
      "fish",
      "runner",
      "stride",
      "kite",
      "balloon",
      "coin",
      "star",
      "ufo",
      "rocket",
    ]),
    atlas("arcade-objects", [
      "caver",
      "spike",
      "astronaut",
      "planet",
      "pilot",
      "vine",
      "branch",
      "climbingpin",
      "glassball",
      "blade",
      "drop",
      "mole",
      "cardback",
      "gymnast",
      "rod",
      "wheel",
    ]),
  ]);
  const characters = {
    ctower: { a: "runner", b: "stride" },
    castn: { b: "fish" },
    kite: { a: "kite", b: "kite", d: "coin" },
    descents: { a: "lander" },
    divarr: { a: "rocket", d: "runner" },
    findastar: { c: "star" },
    graveler: { a: "plane" },
    ladderdrop: {
      a: "runner",
      b: "stride",
      c: "runner",
      d: "stride",
      i: "coin",
    },
    lland: { a: "lander" },
    mirrorfloor: { a: "runner", b: "stride", c: "coin" },
    reflector: { a: "ufo", b: "ufo" },
    scaffold: { d: "runner", e: "stride" },
    scrambird: { c: "plane", d: "plane" },
    subjump: { a: "sub", b: "sub", c: "coin" },
    teeter: { a: "golfball" },
    twolane: { a: "car", b: "coin" },
  };
  const id = new URLSearchParams(location.search).get("game");
  const cast = characters[id];
  const sprites = new Map();
  let ctx;
  let hitOnly = false;
  function sprite(name, tint) {
    const key = name + "/" + tint;
    if (sprites.has(key)) return sprites.get(key);
    const { image, index: i } = source.get(name);
    const cell = document.createElement("canvas");
    cell.width = cell.height = 128;
    const brush = cell.getContext("2d");
    if (tint) brush.filter = tint;
    brush.drawImage(
      image,
      (i % 4) * 128,
      Math.floor(i / 4) * 128,
      128,
      128,
      0,
      0,
      128,
      128,
    );
    sprites.set(key, cell);
    return cell;
  }
  function paint(name, x, y, width, height, angle = 0, flip = 1, tint = "") {
    if (!source.get(name)?.image.naturalWidth) return;
    ctx ??= document.querySelector("canvas").getContext("2d");
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(flip, 1);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(sprite(name, tint), -width / 2, -height / 2, width, height);
    ctx.restore();
  }
  function character(c, x, y, options) {
    const name = cast?.[c];
    if (
      !name ||
      options.color === "transparent" ||
      !source.get(name)?.image.naturalWidth
    )
      return false;
    const { scale, mirror, rotation, color } = options;
    const centerX = x + 3 * scale.x,
      centerY = y + 3 * scale.y;
    const vehicle = ["plane", "sub", "fish", "rocket", "ufo"].includes(name);
    const width = 6 * scale.x,
      height = (vehicle ? 4.2 : 6) * scale.y;
    let angle = (rotation * Math.PI) / 2;
    if (id === "twolane" && c === "a") angle -= Math.PI / 2;
    const flip = (name === "fish" || id === "ctower" ? -1 : 1) * mirror.x;
    const tint = color.startsWith("light_")
      ? "opacity(58%)"
      : name === "fish" && color === "red"
        ? "sepia(.8) saturate(2.2)"
        : "";
    ctx ??= document.querySelector("canvas").getContext("2d");
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.scale(Math.sign(scale.x) || 1, mirror.y * (Math.sign(scale.y) || 1));
    paint(name, 0, 0, Math.abs(width), Math.abs(height), angle, flip, tint);
    ctx.restore();
    return true;
  }
  function actor(name, x, y, width, height, geometry, angle = 0, tint = "") {
    if (!source.get(name)?.image.naturalWidth) return geometry();
    hitOnly = true;
    let collision;
    try {
      collision = geometry();
    } finally {
      hitOnly = false;
    }
    paint(name, x, y, width, height, angle, 1, tint);
    return collision;
  }
  return {
    ready,
    actor,
    paint,
    character,
    get hitOnly() {
      return hitOnly;
    },
  };
})();
