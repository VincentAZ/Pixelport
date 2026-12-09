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
function snake({ hud, sfx, end, clearStage, scenery, fx }, c) {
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
    from = body.map((p) => ({ ...p })),
    dir = [1, 0],
    // Turns wait in line, so two quick taps make a U-turn instead of one
    // of them being lost between steps.
    turns = [],
    food = { x: 16, y: 8 },
    elapsed = 0,
    score = 0,
    stopped = false;
  const stepTime = () => Math.max(0.08, 0.15 - score * 0.003);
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
      if (!d || turns.length >= 2) return;
      const heading = turns.at(-1) || dir;
      // Ignore a reversal into the neck and a repeat of the current heading.
      if (d[0] === -heading[0] && d[1] === -heading[1]) return;
      if (d[0] === heading[0] && d[1] === heading[1]) return;
      turns.push(d);
    },
    update(dt) {
      elapsed += dt;
      const step = stepTime();
      if (elapsed < step) return;
      elapsed -= step;
      if (turns.length) dir = turns.shift();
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
        stopped = true;
        fx.shake(6);
        fx.burst(
          ox + (body[0].x + 0.5) * cell,
          oy + (body[0].y + 0.5) * cell,
          "#e9ff9a",
          26,
          95,
        );
        sfx("hurt");
        end("Run complete", score, "apples");
        return;
      }
      from = body.map((p) => ({ ...p }));
      body.unshift(head);
      if (!eat) {
        body.pop();
        return;
      }
      score++;
      fx.burst(ox + (head.x + 0.5) * cell, oy + (head.y + 0.5) * cell, "#ff9a7a", 12, 60);
      if (score % 5 === 0) clearStage(score / 5);
      else sfx("pick");
      hud(
        "Apples  " + score,
        "Orchard " + (1 + Math.floor(score / 5)) + " · " + (score % 5) + "/5",
      );
      placeFood();
      if (!food) {
        window.pixelportClear("Grid cleared!");
        end("Grid cleared!", score, "apples", true);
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
      // Glide each segment from the cell it left to the cell it now owns.
      const t = stopped ? 1 : Math.min(1, elapsed / stepTime());
      const at = (i) => {
        const a = from[i] || body[i],
          b = body[i];
        return [
          ox + (a.x + (b.x - a.x) * t + 0.5) * cell,
          oy + (a.y + (b.y - a.y) * t + 0.5) * cell,
        ];
      };
      for (let i = body.length - 1; i >= 0; i--) {
        const [x, y] = at(i);
        const scale = i === body.length - 1 ? 4.2 : i === 0 ? 6 : 5.6;
        const skin = c.createRadialGradient(x - 2, y - 2, 0, x, y, scale);
        skin.addColorStop(0, "#e9ff9a");
        skin.addColorStop(0.55, "#a4d746");
        skin.addColorStop(1, "#3e7f46");
        c.fillStyle = skin;
        c.beginPath();
        c.arc(x, y, scale, 0, Math.PI * 2);
        c.fill();
      }
      const [hx, hy] = at(0);
      for (const sideways of [-1, 1])
        rect(
          c,
          hx + dir[0] * 2 - dir[1] * sideways * 2.4 - 1,
          hy + dir[1] * 2 + dir[0] * sideways * 2.4 - 1,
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
function blocks({ hud, sfx, end, clearStage, scenery, keys, fx }, c) {
  const board = Array.from({ length: 20 }, () => Array(10).fill(0));
  // Hold to slide after a short delay; a landed piece can still be nudged.
  const slideDelay = 0.16,
    slideEvery = 0.04,
    softDrop = 0.04,
    lockDelay = 0.5;
  let bag = [],
    shape,
    x,
    y,
    kind,
    nextKind,
    held = null,
    canHold = true,
    lines = 0,
    score = 0,
    fall = 0,
    lockTimer = 0,
    nudges = 0,
    slide = { dir: 0, wait: 0 };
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
  const grounded = () => !fits(shape, x, y + 1);
  function enter(next) {
    kind = next;
    shape = shapes[kind];
    x = Math.floor((10 - shape[0].length) / 2);
    y = 0;
    fall = 0;
    lockTimer = 0;
    nudges = 0;
    if (!fits(shape, x, y)) {
      fx.shake(5);
      end("Stack complete", score, "points");
    }
  }
  function spawn() {
    const next = nextKind;
    nextKind = take();
    canHold = true;
    enter(next);
  }
  function hold() {
    if (!canHold) return;
    const swap = held;
    held = kind;
    if (swap === null) spawn();
    else enter(swap);
    canHold = false;
    sfx("turn");
  }
  // Moving a landed piece buys a little more time, but not forever.
  function nudged() {
    if (grounded() && nudges < 14) {
      lockTimer = 0;
      nudges++;
    }
  }
  function shift(n, quiet) {
    if (!fits(shape, x + n, y)) return false;
    x += n;
    nudged();
    if (!quiet) sfx("move");
    return true;
  }
  function rotate(back) {
    const turned = shape[0].map((_, i) =>
      back
        ? shape.map((row) => row[row.length - 1 - i])
        : shape.map((row) => row[i]).reverse(),
    );
    // Turn about the middle of the piece, then try the nearest free spot.
    const cx = x + Math.trunc((shape[0].length - turned[0].length) / 2);
    for (const [dx, dy] of [
      [0, 0],
      [-1, 0],
      [1, 0],
      [0, -1],
      [-2, 0],
      [2, 0],
      [-1, -1],
      [1, -1],
      [0, -2],
    ])
      if (fits(turned, cx + dx, y + dy)) {
        shape = turned;
        x = cx + dx;
        y += dy;
        nudged();
        sfx("turn");
        return;
      }
  }
  function lock() {
    shape.forEach((r, j) =>
      r.forEach((v, i) => {
        if (v) board[y + j][x + i] = kind + 1;
      }),
    );
    const full = [];
    board.forEach((row, j) => {
      if (row.every(Boolean)) full.push(j);
    });
    for (const j of full)
      for (let i = 0; i < 10; i++)
        fx.burst(135 + i * 10, 13 + j * 10, colors[board[j][i] - 1], 3, 55);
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
    if (removed) {
      fx.shake(1.5 + removed);
      fx.flash("#fff6da", 0.1 + removed * 0.06);
    }
    if (Math.floor(lines / 5) > stages) clearStage(stages + 1);
    else sfx(removed ? "clear" : "land");
    hud(
      "Score  " + score,
      "Level " + (1 + Math.floor(lines / 5)) + " · " + (lines % 5) + "/5 lines",
    );
    spawn();
  }
  function tile(px, py, col) {
    rect(c, px, py, 9, 9, col);
    rect(c, px, py, 9, 1, "#ffffff77");
    rect(c, px, py, 1, 9, "#ffffff55");
    rect(c, px + 1, py + 7, 8, 2, "#11112277");
    rect(c, px + 2, py + 2, 5, 4, "#ffffff36");
    rect(c, px + 2, py + 2, 2, 1, "#fff9");
  }
  function preview(piece, px, title, dim) {
    rect(c, px, 16, 52, 47, "#091c23eb");
    rect(c, px, 16, 52, 1, "#c48e61");
    label(c, title, px + 6, 29, "#c9b7d4");
    if (piece === null) return;
    c.globalAlpha = dim ? 0.4 : 1;
    shapes[piece].forEach((r, j) =>
      r.forEach((v, i) => {
        if (v) tile(px + 6 + i * 10, 38 + j * 10, colors[piece]);
      }),
    );
    c.globalAlpha = 1;
  }
  nextKind = take();
  spawn();
  hud("Score  0", "Level 1 · 0/5 lines");
  return {
    key(k) {
      if (k === "ArrowLeft" || k === "ArrowRight") {
        const n = k === "ArrowLeft" ? -1 : 1;
        shift(n);
        slide = { dir: n, wait: slideDelay };
      }
      if (k === "ArrowUp" || k === "x") rotate(false);
      if (k === "z") rotate(true);
      if (k === "c" || k === "Shift") hold();
      // Pressing down on a landed piece sets it without the wait.
      if (k === "ArrowDown" && grounded()) lock();
      if (k === " ") {
        let dropped = 0;
        while (fits(shape, x, y + 1)) {
          y++;
          dropped++;
        }
        score += dropped * 2;
        fx.shake(1.6);
        lock();
      }
    },
    update(dt) {
      const want =
        (keys.has("ArrowRight") ? 1 : 0) - (keys.has("ArrowLeft") ? 1 : 0);
      if (want !== slide.dir) slide = { dir: want, wait: slideDelay };
      else if (want) {
        slide.wait -= dt;
        while (slide.wait <= 0) {
          if (!shift(want, true)) {
            slide.wait = 0;
            break;
          }
          slide.wait += slideEvery;
        }
      }
      const gravity = Math.max(0.1, 0.65 - lines * 0.022);
      const soft = keys.has("ArrowDown");
      const every = soft ? Math.min(softDrop, gravity) : gravity;
      if (grounded()) {
        fall = 0;
        lockTimer += dt;
        if (lockTimer >= lockDelay) lock();
        return;
      }
      // Never bank more than one step, or the first frame of a soft drop
      // would spend everything saved up at the slower pace.
      fall = Math.min(fall + dt, every);
      while (fall >= every && !grounded()) {
        y++;
        fall -= every;
        // Each new row gets the full pause before locking.
        lockTimer = 0;
        if (soft) score++;
      }
    },
    draw() {
      c.drawImage(scenery, 0, 0, 384, 216);
      preview(nextKind, 242, "NEXT");
      preview(held, 66, "HOLD", !canHold);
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
    },
  };
}
function star({ hud, sfx, end, clearStage, keys, scenery, sprites, fx }, c) {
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
    sfx("hurt");
    fx.shake(6);
    fx.flash("#ff7a5c", 0.28);
    fx.burst(player, 194, "#ffd9a0", 18, 85);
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
            215 *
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
        sfx("shot");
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
          fx.burst(enemies[idx].x, enemies[idx].y, "#ffbe76", 10, 70);
          enemies.splice(idx, 1);
          score += 25;
          metrics();
          sfx("burst");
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
// Sparks, a camera shake and a flash, shared by every canvas game.
function effects(c) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let sparks = [],
    shake = 0,
    flash = 0,
    tint = "#fff";
  return {
    burst(x, y, color, count = 10, speed = 60) {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2,
          pace = speed * (0.35 + Math.random() * 0.65);
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * pace,
          vy: Math.sin(angle) * pace - speed * 0.25,
          age: 0,
          life: 0.3 + Math.random() * 0.35,
          size: 1 + Math.random() * 1.7,
          color,
        });
      }
    },
    shake(amount) {
      if (!calm.matches) shake = Math.max(shake, amount);
    },
    flash(color, strength = 0.3) {
      if (calm.matches) return;
      tint = color;
      flash = Math.max(flash, strength);
    },
    reset() {
      sparks = [];
      shake = flash = 0;
    },
    update(dt) {
      shake = Math.max(0, shake - dt * 16);
      flash = Math.max(0, flash - dt * 1.5);
      sparks = sparks.filter((p) => {
        p.age += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 150 * dt;
        return p.age < p.life;
      });
    },
    camera() {
      if (shake > 0.05)
        c.translate(
          (Math.random() - 0.5) * shake,
          (Math.random() - 0.5) * shake,
        );
    },
    draw() {
      for (const p of sparks) {
        c.globalAlpha = 1 - p.age / p.life;
        c.fillStyle = p.color;
        c.fillRect(p.x, p.y, p.size, p.size);
      }
      if (flash > 0) {
        c.globalAlpha = flash;
        c.fillStyle = tint;
        c.fillRect(-10, -10, 404, 236);
      }
      c.globalAlpha = 1;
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
  const fx = effects(ctx);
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
    last = 0,
    // After a run ends the scene plays on for a moment, so the player sees
    // what happened before the result covers it.
    aftermath = 0,
    result = null;
  const keys = new Set();
  const aliases = {
    a: "ArrowLeft",
    d: "ArrowRight",
    w: "ArrowUp",
    s: "ArrowDown",
  };
  const listens = ["ArrowDown", "ArrowLeft", "ArrowRight", "ArrowUp", " "];
  if (api.game.id === "blocks") listens.push("z", "x", "c", "Shift");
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
    api.sfx("clear");
    fx.flash("#ffe7a8", 0.18);
    window.pixelportClear(title, { stage });
  }
  function end(title, value, unit, won = false) {
    if (!running) return;
    running = false;
    keys.clear();
    const points = Math.floor(value),
      previous = Number(localStorage.getItem(bestKey)) || 0,
      best = Math.max(previous, points);
    window.writeGameSave(bestKey, best);
    aftermath = 0.75;
    result = () => {
      api.sfx(won || points > previous ? "win" : "lose");
      api.prompt(
        points > previous && previous > 0 ? title + " · New best!" : title,
        `${points} ${points === 1 ? unit.replace(/s$/, "") : unit} · Personal best ${best}` +
          (lastStage ? " · " + stageName + " " + lastStage + " cleared" : ""),
        "Play again",
        () => {
          reset();
          running = true;
          last = performance.now();
        },
      );
    };
  }
  function frame() {
    ctx.save();
    fx.camera();
    model.draw();
    fx.draw();
    ctx.restore();
  }
  function reset() {
    lastStage = 0;
    fx.reset();
    model = { snake, blocks, star, sunset: racer }[api.game.id](
      { ...api, end, clearStage, keys, scenery, sprites, fx },
      ctx,
    );
    frame();
  }
  reset();
  api.prompt(
    api.game.name,
    api.game.summary,
    "Start game",
    () => {
      running = true;
      last = performance.now();
    },
    undefined,
    { keys: true },
  );
  addEventListener("keydown", (e) => {
    const k =
      aliases[e.key.toLowerCase()] ||
      (e.key.length === 1 ? e.key.toLowerCase() : e.key);
    if (!running || window.pixelportPaused) return;
    if (listens.includes(k)) {
      e.preventDefault();
      keys.add(k);
      if (!e.repeat) model.key?.(k);
    }
  });
  addEventListener("keyup", (e) =>
    keys.delete(
      aliases[e.key.toLowerCase()] ||
        (e.key.length === 1 ? e.key.toLowerCase() : e.key),
    ),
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
    if (running) model.update(dt);
    if (running || aftermath > 0) {
      fx.update(dt);
      frame();
      if (!running && (aftermath -= dt) <= 0) {
        const show = result;
        result = null;
        show?.();
      }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
