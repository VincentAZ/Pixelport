import { racer } from "./road.js";
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
function rect(c, x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}
function label(c, text, x, y, color = "#e6dcfa", size = 10) {
  c.fillStyle = color;
  c.font = `bold ${size}px monospace`;
  c.fillText(text, x, y);
}
function snake({ hud, tone, end, clearStage, scenery }, c) {
  const cols = 24,
    rows = 16,
    cell = 12,
    ox = 48,
    oy = 12;
  let body = [
      { x: 10, y: 8 },
      { x: 9, y: 8 },
      { x: 8, y: 8 },
    ],
    dir = [1, 0],
    next = dir,
    food = { x: 16, y: 8 },
    elapsed = 0,
    score = 0;
  function placeFood() {
    const empty = [];
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++)
        if (!body.some((p) => p.x === x && p.y === y)) empty.push({ x, y });
    food = empty[Math.floor(Math.random() * empty.length)];
  }
  hud("Apples  0", "Orchard 1 · 0/5");
  return {
    key(k) {
      const d = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      }[k];
      if (d && (d[0] !== -dir[0] || d[1] !== -dir[1])) next = d;
    },
    update(dt) {
      elapsed += dt;
      if (elapsed < Math.max(0.071, 0.16 - score * 0.004)) return;
      elapsed = 0;
      dir = next;
      const head = { x: body[0].x + dir[0], y: body[0].y + dir[1] };
      const eat = head.x === food.x && head.y === food.y;
      if (
        head.x < 0 ||
        head.y < 0 ||
        head.x >= cols ||
        head.y >= rows ||
        body
          .slice(0, eat ? body.length : -1)
          .some((p) => p.x === head.x && p.y === head.y)
      ) {
        end("Run complete", score, "apples");
        return;
      }
      body.unshift(head);
      if (!eat) {
        body.pop();
        return;
      }
      score++;
      if (score % 5 === 0) clearStage(score / 5);
      tone(560);
      hud(
        "Apples  " + score,
        "Orchard " + (1 + Math.floor(score / 5)) + " · " + (score % 5) + "/5",
      );
      placeFood();
      if (!food) {
        window.pixelportClear("Grid cleared!");
        end("Grid cleared!", score, "apples");
      }
    },
    draw() {
      c.drawImage(scenery, 0, 0, 384, 216);
      c.fillStyle = "#031a19ca";
      c.fillRect(ox, oy, cols * cell, rows * cell);
      c.lineWidth = 0.55;
      c.strokeStyle = "#b5db9a";
      c.strokeRect(ox - 1, oy - 1, cols * cell + 2, rows * cell + 2);
      c.strokeStyle = "#8fd5b423";
      c.beginPath();
      for (let i = 1; i < cols; i++) {
        c.moveTo(ox + i * cell, oy);
        c.lineTo(ox + i * cell, oy + rows * cell);
      }
      for (let i = 1; i < rows; i++) {
        c.moveTo(ox, oy + i * cell);
        c.lineTo(ox + cols * cell, oy + i * cell);
      }
      c.stroke();
      for (let i = body.length - 1; i >= 0; i--) {
        const x = ox + (body[i].x + 0.5) * cell;
        const y = oy + (body[i].y + 0.5) * cell;
        const scale = i === body.length - 1 ? 4.2 : 5.6;
        const skin = c.createRadialGradient(x - 2, y - 2, 0, x, y, scale);
        skin.addColorStop(0, "#e9ff9a");
        skin.addColorStop(0.55, "#a4d746");
        skin.addColorStop(1, "#3e7f46");
        c.fillStyle = skin;
        c.beginPath();
        c.arc(x, y, scale, 0, Math.PI * 2);
        c.fill();
      }
      const h = body[0];
      rect(
        c,
        ox + h.x * cell + (dir[0] < 0 ? 2 : 7),
        oy + h.y * cell + (dir[1] > 0 ? 7 : 3),
        2,
        2,
        "#14291b",
      );
      if (food) {
        const x = ox + food.x * cell + 6,
          y = oy + food.y * cell + 7;
        const skin = c.createRadialGradient(x - 2, y - 2, 0, x, y, 5);
        skin.addColorStop(0, "#ffe0a8");
        skin.addColorStop(0.35, "#ff7253");
        skin.addColorStop(1, "#ab2946");
        c.fillStyle = skin;
        c.beginPath();
        c.ellipse(x, y, 4.7, 4.2, 0, 0, Math.PI * 2);
        c.fill();
        rect(
          c,
          ox + food.x * cell + 6,
          oy + food.y * cell + 1,
          3,
          2,
          "#96df70",
        );
      }
    },
  };
}
const shapes = [
  [[1, 1, 1, 1]],
  [
    [1, 1],
    [1, 1],
  ],
  [
    [0, 1, 0],
    [1, 1, 1],
  ],
  [
    [1, 0, 0],
    [1, 1, 1],
  ],
  [
    [0, 0, 1],
    [1, 1, 1],
  ],
  [
    [0, 1, 1],
    [1, 1, 0],
  ],
  [
    [1, 1, 0],
    [0, 1, 1],
  ],
];
const colors = [
  "#71cfd3",
  "#efc459",
  "#a682d9",
  "#668bdc",
  "#e89b51",
  "#89ca76",
  "#e27686",
];
function blocks({ hud, tone, end, clearStage, scenery }, c) {
  const board = Array.from({ length: 20 }, () => Array(10).fill(0));
  let bag = [],
    shape,
    x,
    y,
    kind,
    nextKind,
    lines = 0,
    score = 0,
    fall = 0;
  function take() {
    if (!bag.length) {
      bag = [0, 1, 2, 3, 4, 5, 6];
      for (let i = 6; i > 0; i--) {
        let j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
    }
    return bag.pop();
  }
  function fits(s, px, py) {
    return s.every((r, j) =>
      r.every(
        (v, i) =>
          !v ||
          (px + i >= 0 &&
            px + i < 10 &&
            py + j >= 0 &&
            py + j < 20 &&
            !board[py + j][px + i]),
      ),
    );
  }
  function spawn() {
    kind = nextKind;
    nextKind = take();
    shape = shapes[kind];
    x = Math.floor((10 - shape[0].length) / 2);
    y = 0;
    if (!fits(shape, x, y)) end("Stack complete", score, "points");
  }
  function lock() {
    shape.forEach((r, j) =>
      r.forEach((v, i) => {
        if (v) board[y + j][x + i] = kind + 1;
      }),
    );
    const left = board.filter((row) => row.some((n) => !n)),
      removed = 20 - left.length;
    board.splice(
      0,
      20,
      ...Array.from({ length: removed }, () => Array(10).fill(0)),
      ...left,
    );
    score += 10 + [0, 100, 300, 500, 800][removed];
    const stages = Math.floor(lines / 5);
    lines += removed;
    if (Math.floor(lines / 5) > stages) clearStage(stages + 1);
    tone(removed ? 700 : 220);
    hud(
      "Score  " + score,
      "Level " + (1 + Math.floor(lines / 5)) + " · " + (lines % 5) + "/5 lines",
    );
    spawn();
    fall = 0;
  }
  function step() {
    if (fits(shape, x, y + 1)) y++;
    else lock();
  }
  function tile(px, py, col) {
    rect(c, px, py, 9, 9, col);
    rect(c, px, py, 9, 1, "#ffffff77");
    rect(c, px, py, 1, 9, "#ffffff55");
    rect(c, px + 1, py + 7, 8, 2, "#11112277");
    rect(c, px + 2, py + 2, 5, 4, "#ffffff36");
    rect(c, px + 2, py + 2, 2, 1, "#fff9");
  }
  nextKind = take();
  spawn();
  hud("Score  0", "Level 1 · 0/5 lines");
  return {
    key(k) {
      if (k === "ArrowLeft" && fits(shape, x - 1, y)) x--;
      if (k === "ArrowRight" && fits(shape, x + 1, y)) x++;
      if (k === "ArrowUp") {
        const rotated = shape[0].map((_, i) =>
          shape.map((row) => row[i]).reverse(),
        );
        for (const n of [0, -1, 1, -2, 2])
          if (fits(rotated, x + n, y)) {
            shape = rotated;
            x += n;
            break;
          }
      }
      if (k === "ArrowDown") step();
      if (k === " ") {
        while (fits(shape, x, y + 1)) y++;
        lock();
      }
    },
    update(dt) {
      fall += dt;
      if (fall > Math.max(0.12, 0.65 - lines * 0.024)) {
        step();
        fall = 0;
      }
    },
    draw() {
      c.drawImage(scenery, 0, 0, 384, 216);
      rect(c, 242, 16, 52, 47, "#091c23eb");
      rect(c, 242, 16, 52, 1, "#c48e61");
      rect(c, 128, 5, 104, 206, "#c5a17f");
      for (let j = 0; j < 20; j++)
        for (let i = 0; i < 10; i++) {
          rect(c, 130 + i * 10, 8 + j * 10, 10, 10, "#09111de8");
          rect(c, 130 + i * 10, 8 + j * 10, 1, 1, "#53415a");
          if (board[j][i])
            tile(130 + i * 10, 8 + j * 10, colors[board[j][i] - 1]);
        }
      let ghost = y;
      while (fits(shape, x, ghost + 1)) ghost++;
      shape.forEach((r, j) =>
        r.forEach((v, i) => {
          if (v) {
            rect(c, 130 + (x + i) * 10, 8 + (ghost + j) * 10, 9, 9, "#51445a");
            tile(130 + (x + i) * 10, 8 + (y + j) * 10, colors[kind]);
          }
        }),
      );
      label(c, "NEXT", 248, 29, "#c9b7d4");
      shapes[nextKind].forEach((r, j) =>
        r.forEach((v, i) => {
          if (v) tile(248 + i * 10, 38 + j * 10, colors[nextKind]);
        }),
      );
    },
  };
}
function star({ hud, tone, end, clearStage, keys, scenery, sprites }, c) {
  let player = 192,
    shots = [],
    rays = [],
    enemies = [],
    dir = 1,
    wave = 0,
    score = 0,
    lives = 3,
    invincible = 0,
    reload = 0,
    enemyTimer = 1.4;
  let flightTime = 0;
  function newWave() {
    wave++;
    dir = 1;
    enemies = [];
    for (let y = 0; y < 3; y++)
      for (let x = 0; x < 8; x++)
        enemies.push({
          x: 71 + x * 29,
          y: 23 + y * 19,
        });
  }
  function metrics() {
    hud("Score  " + score, "Wave " + wave + "  ·  Lives " + lives);
  }
  function hit() {
    if (invincible > 0) return;
    lives--;
    tone(100, 0.2);
    invincible = 1.4;
    metrics();
    if (!lives) end("Patrol complete", score, "points");
  }
  newWave();
  metrics();
  return {
    pointer(x) {
      player = clamp(x, 10, 374);
    },
    update(dt) {
      player = clamp(
        player +
          ((keys.has("ArrowRight") ? 1 : 0) - (keys.has("ArrowLeft") ? 1 : 0)) *
            190 *
            dt,
        10,
        374,
      );
      flightTime += dt;
      reload -= dt;
      invincible -= dt;
      enemyTimer -= dt;
      if ((keys.has(" ") || keys.has("pointer")) && reload <= 0) {
        shots.push({ x: player, y: 190 });
        reload = 0.16;
        tone(470, 0.025);
      }
      const speed = 17 + wave * 6 + (24 - enemies.length) * 0.5;
      for (const e of enemies) e.x += dir * speed * dt;
      if (enemies.some((e) => e.x < 11 || e.x > 373)) {
        dir *= -1;
        for (const e of enemies) {
          e.y += 7;
          e.x = clamp(e.x, 11, 373);
        }
      }
      if (enemyTimer < 0) {
        const e = enemies[Math.floor(Math.random() * enemies.length)];
        if (e) rays.push({ x: e.x, y: e.y + 4 });
        enemyTimer = Math.max(0.32, 1.25 - wave * 0.065);
      }
      shots = shots.filter((s) => {
        s.y -= dt * 210;
        const idx = enemies.findIndex(
          (e) => Math.abs(e.x - s.x) < 9 && Math.abs(e.y - s.y) < 7,
        );
        if (idx >= 0) {
          enemies.splice(idx, 1);
          score += 25;
          metrics();
          tone(700, 0.035);
          return false;
        }
        return s.y > 0;
      });
      rays = rays.filter((r) => {
        r.y += (86 + wave * 5) * dt;
        if (Math.abs(r.x - player) < 9 && Math.abs(r.y - 193) < 7) {
          hit();
          return false;
        }
        return r.y < 216;
      });
      if (!lives) return;
      if (enemies.some((e) => e.y >= 184)) {
        end("Defense line reached", score, "points");
        return;
      }
      if (!enemies.length) {
        clearStage(wave);
        newWave();
        rays = [];
        metrics();
      }
    },
    draw() {
      c.drawImage(scenery, 0, 0, 384, 216);
      for (let i = 0; i < 42; i++) {
        const depth = 1 + (i % 3);
        rect(
          c,
          (i * 137) % 384,
          (i * 83 + flightTime * depth * 6) % 216,
          0.35 * depth,
          0.5 * depth,
          "#e0def399",
        );
      }
      enemies.forEach((e) => {
        c.drawImage(sprites.drone, e.x - 10, e.y - 6, 20, 13);
      });
      shots.forEach((s) => rect(c, s.x, s.y, 2, 6, "#a7f5e9"));
      rays.forEach((r) => rect(c, r.x, r.y, 2, 5, "#ff9b73"));
      if (invincible <= 0 || Math.floor(invincible * 10) % 2) {
        c.drawImage(sprites.fighter, player - 11, 182, 22, 24);
      }
    },
  };
}
export async function arcade(api) {
  const canvas = document.createElement("canvas");
  const renderScale = 3;
  canvas.width = 384 * renderScale;
  canvas.height = 216 * renderScale;
  canvas.setAttribute("aria-label", api.game.name + " playfield");
  api.surface.append(canvas);
  const ctx = canvas.getContext("2d");
  ctx.scale(renderScale, renderScale);
  const sceneName = {
    sunset: "alpine",
    blocks: "foundry",
    snake: "garden",
    star: "orbit",
  }[api.game.id];
  const spriteNames = {
    sunset: ["coupe", "traffic", "spruce", "heath"],
    star: ["fighter", "drone"],
  };
  const assets = [sceneName, ...(spriteNames[api.game.id] || [])];
  const sprites = Object.fromEntries(
    await Promise.all(
      assets.map(async (name) => {
        const image = new Image();
        image.src = new URL(
          `../../assets/scenes/${name}.webp`,
          import.meta.url,
        ).href;
        await image.decode();
        return [name, image];
      }),
    ),
  );
  const scenery = sprites[sceneName];
  let running = false,
    model,
    last = 0;
  const keys = new Set();
  const aliases = {
    a: "ArrowLeft",
    d: "ArrowRight",
    w: "ArrowUp",
    s: "ArrowDown",
  };
  const bestKey = "pixelport.best." + api.game.id;
  const stageName = {
    snake: "Orchard",
    blocks: "Stack level",
    star: "Wave",
    sunset: "Sector",
  }[api.game.id];
  let lastStage = 0;
  function clearStage(stage) {
    lastStage = stage;
    const title =
      api.game.id === "sunset" && stage === 3
        ? "Race complete!"
        : stageName + " " + stage + " cleared";
    window.pixelportClear(title, { stage });
  }
  function end(title, value, unit) {
    if (!running) return;
    running = false;
    keys.clear();
    const best = Math.max(
      Number(localStorage.getItem(bestKey)) || 0,
      Math.floor(value),
    );
    window.writeGameSave(bestKey, best);
    api.prompt(
      title,
      `${Math.floor(value)} ${unit} · Personal best ${best}` +
        (lastStage ? " · " + stageName + " " + lastStage + " cleared" : ""),
      "Play again",
      () => {
        reset();
        running = true;
      },
    );
  }
  function reset() {
    lastStage = 0;
    model = { snake, blocks, star, sunset: racer }[api.game.id](
      { ...api, end, clearStage, keys, scenery, sprites },
      ctx,
    );
    model.draw();
  }
  reset();
  api.prompt(api.game.name, api.game.help[1], "Start game", () => {
    running = true;
    last = performance.now();
  });
  addEventListener("keydown", (e) => {
    const k = aliases[e.key.toLowerCase()] || e.key;
    if (!running || window.pixelportPaused) return;
    if (["ArrowDown", "ArrowLeft", "ArrowRight", "ArrowUp", " "].includes(k)) {
      e.preventDefault();
      keys.add(k);
      if (
        !e.repeat ||
        (api.game.id === "blocks" && k !== " " && k !== "ArrowUp")
      )
        model.key?.(k);
    }
  });
  addEventListener("keyup", (e) =>
    keys.delete(aliases[e.key.toLowerCase()] || e.key),
  );
  let down, pointerId;
  function releaseInput() {
    keys.clear();
    down = null;
    if (pointerId != null && canvas.hasPointerCapture(pointerId))
      canvas.releasePointerCapture(pointerId);
    pointerId = null;
  }
  addEventListener("blur", releaseInput);
  addEventListener("arcadepause", releaseInput);
  function point(e) {
    const b = canvas.getBoundingClientRect();
    const scale = Math.min(b.width / 384, b.height / 216);
    return [
      (e.clientX - b.left - (b.width - 384 * scale) / 2) / scale,
      (e.clientY - b.top - (b.height - 216 * scale) / 2) / scale,
    ];
  }
  canvas.onpointerdown = (e) => {
    if (!running || window.pixelportPaused || !e.isPrimary || e.button !== 0)
      return;
    pointerId = e.pointerId;
    down = point(e);
    keys.add("pointer");
    model.pointer?.(...down);
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (down && e.pointerId === pointerId) model.pointer?.(...point(e));
  };
  canvas.onpointerup = (e) => {
    if (pointerId !== e.pointerId) return;
    pointerId = null;
    keys.delete("pointer");
    if (down) {
      const [x, y] = point(e),
        dx = x - down[0],
        dy = y - down[1];
      if (Math.max(Math.abs(dx), Math.abs(dy)) > 5)
        model.key?.(
          Math.abs(dx) > Math.abs(dy)
            ? dx > 0
              ? "ArrowRight"
              : "ArrowLeft"
            : dy > 0
              ? "ArrowDown"
              : "ArrowUp",
        );
      else if (api.game.id === "blocks") model.key("ArrowUp");
    }
    down = null;
  };
  canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
    if (pointerId !== e.pointerId) return;
    pointerId = null;
    down = null;
    keys.delete("pointer");
  };
  function tick(now) {
    const dt = Math.min(0.04, (now - last) / 1000);
    last = now;
    if (running) {
      model.update(dt);
      model.draw();
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
