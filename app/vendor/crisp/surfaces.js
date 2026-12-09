// Select textures by each game's existing surface colors. The engine still
// registers the original shape before this renderer paints it.
window.arcadeSurface = (() => {
  const id = new URLSearchParams(location.search).get("game");
  const maps = {
    parking: { road: "asphalt" },
    ctower: { cyan: "facade", light_cyan: "facade" },
    golfme: { blue: "turf" },
    jujump: { blue: "turf" },
    portalj: { green: "deckplate" },
    skyfloor: { light_blue: "deckplate" },
    graveler: { blue: "deckplate" },
    interspace: { red: "deckplate" },
    scrambird: { purple: "deckplate" },
    twolane: { light_black: "asphalt", light_green: "linen" },
    lland: { red: "deckplate", cyan: "deckplate" },
  };
  const mapsForGame = maps[id] || {};
  const materials = new Map();
  const ready = Promise.all(
    [...new Set(Object.values(mapsForGame))].map(async (name) => {
      const image = new Image();
      image.src = "../../assets/scenes/" + name + ".webp";
      if (
        await image.decode().then(
          () => true,
          () => false,
        )
      )
        materials.set(name, image);
    }),
  );
  function draw(ctx, x, y, w, h, color) {
    const name = mapsForGame[color];
    const texture = materials.get(name);
    if (!texture || w < 7 || h < 4) return false;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    if (name === "asphalt") {
      ctx.drawImage(texture, 0, 0, 384, (384 * h) / w, x, y, w, h);
    } else {
      ctx.drawImage(texture, x, y, w, h);
    }
    if (id === "ctower") {
      const shade = ctx.createLinearGradient(x, y, x + w, y);
      shade.addColorStop(0, "#07172c9c");
      shade.addColorStop(0.34, color === "cyan" ? "#1a91aa22" : "#ccf2da40");
      shade.addColorStop(1, "#0c183cbb");
      ctx.fillStyle = shade;
      ctx.fillRect(x, y, w, h);
    } else if (
      id === "lland" ||
      id === "interspace" ||
      id === "scrambird" ||
      id === "portalj"
    ) {
      const edge = {
        red: "#e56c56",
        cyan: "#6ff1cd",
        purple: "#b783e2",
        green: "#83d2a0",
      }[color];
      ctx.fillStyle = edge;
      ctx.fillRect(x, y, w, Math.min(1.3, h));
      if (id === "interspace") ctx.fillRect(x, y + h - 1, w, 1);
    }
    ctx.restore();
    return true;
  }
  function parkingRoad(distance) {
    const asphalt = materials.get("asphalt");
    if (!asphalt) return;
    const ctx = document.querySelector("canvas").getContext("2d");
    const shift = ((-distance % 50) + 50) % 50;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    for (let y = shift - 50; y < 100; y += 50)
      ctx.drawImage(asphalt, 9, y, 82, 50);
    ctx.fillStyle = "#d4b993";
    ctx.fillRect(10, 0, 0.7, 100);
    ctx.fillRect(89.3, 0, 0.7, 100);
    ctx.restore();
  }
  return { ready, draw, parkingRoad };
})();
