const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
function drawCar(c, x, y, width, sprite) {
  const height = (width * sprite.naturalHeight) / sprite.naturalWidth;
  c.fillStyle = "#0c101ba6";
  c.beginPath();
  c.ellipse(
    x,
    y - height * 0.08,
    width * 0.52,
    height * 0.12,
    0,
    0,
    Math.PI * 2,
  );
  c.fill();
  c.drawImage(sprite, x - width / 2, y - height, width, height);
}
export function racer(
  { hud, sfx, end, clearStage, keys, scenery, sprites, fx },
  c,
) {
  let distance = 0,
    speed = 29,
    side = 0,
    // The wheel eases toward the held direction, so a tap is a small
    // correction and a hold is a full lane change.
    steer = 0,
    lives = 3,
    invincible = 0,
    traffic = [],
    spawnIn = 1.2,
    remaining = 108;
  const horizon = 88,
    finish = 3000;
  function road(t) {
    const curve =
      Math.sin(distance * 0.003) * 46 + Math.sin(distance * 0.0065) * 21;
    return {
      x: 192 + curve * (1 - t) * (1 - t),
      half: 11 + t * t * 160,
      y: horizon + Math.pow(t, 1.7) * 128,
    };
  }
  // Sample a single textured ground plane one horizontal strip at a time.
  // Its middle 384 texels are asphalt, the rest is the repeating verge.
  const ground = document.createElement("canvas");
  ground.width = 4096;
  ground.height = 384;
  const material = ground.getContext("2d");
  material.fillStyle = material.createPattern(sprites.heath, "repeat");
  material.fillRect(0, 0, ground.width, ground.height);
  material.fillStyle = "#21263e65";
  material.fillRect(0, 0, ground.width, ground.height);
  const asphalt = material.createImageData(384, ground.height);
  for (let x = 0; x < 384; x++) {
    const wear = Math.cos((x * Math.PI) / 32) * 2 + Math.sin(x * 0.025) * 3;
    const glow = Math.exp(-((x - 278) ** 2) / 2400);
    for (let y = 0; y < ground.height; y++) {
      const offset = (y * 384 + x) * 4;
      const grain = (Math.random() - 0.5) * 17 + wear;
      asphalt.data[offset] = 60 + grain + 33 * glow;
      asphalt.data[offset + 1] = 55 + grain + 19 * glow;
      asphalt.data[offset + 2] = 70 + grain + 12 * glow;
      asphalt.data[offset + 3] = 255;
    }
  }
  material.putImageData(asphalt, ground.width / 2 - 192, 0);
  const strips = Array.from({ length: 216 - horizon }, (_, row) => {
    const t = ((row + 0.5) / 128) ** (1 / 1.7);
    const scale = road(t).half / 192;
    return { t, scale, depth: 42 / t };
  });
  function metrics() {
    hud(
      Math.min(3, distance / 1000).toFixed(2) +
        " / 3.00 km  ·  " +
        Math.ceil(remaining) +
        "s",
      Math.round(speed * 3.6) + " km/h  ·  Lives " + lives,
    );
  }
  metrics();
  return {
    pointer(x) {
      side = clamp((x - 192) / 124, -1.1, 1.1);
    },
    update(dt) {
      const target = keys.has("ArrowUp") ? 49 : keys.has("ArrowDown") ? 17 : 30;
      speed += (target - speed) * Math.min(dt * 1.9, 1);
      const turning =
        (keys.has("ArrowRight") ? 1 : 0) - (keys.has("ArrowLeft") ? 1 : 0);
      steer += (turning - steer) * Math.min(1, dt * 11);
      side = clamp(side + steer * dt * 2.15, -1.13, 1.13);
      if (Math.abs(side) > 1) speed = Math.max(14, speed - dt * 22);
      const sector = Math.floor(distance / 1000);
      distance += dt * speed;
      remaining = Math.max(0, remaining - dt);
      invincible -= dt;
      spawnIn -= dt;
      if (spawnIn <= 0) {
        traffic.push({
          away: 210,
          lane: [-0.68, 0, 0.68][Math.floor(Math.random() * 3)],
          checked: false,
        });
        spawnIn = 1.9 + Math.random() * 1.6;
      }
      traffic.forEach((a) => {
        a.away -= dt * speed * 0.9;
        if (a.away < 14 && !a.checked) {
          a.checked = true;
          if (Math.abs(side - a.lane) < 0.26 && invincible <= 0) {
            lives--;
            sfx("hurt");
            fx.shake(8);
            fx.flash("#ff8a66", 0.3);
            fx.burst(192 + side * 135, 190, "#ffd9b0", 22, 110);
            speed = Math.min(speed, 15);
            invincible = 1.8;
          }
        }
      });
      traffic = traffic.filter((a) => a.away > 0);
      metrics();
      if (!lives) {
        end("End of the road", distance, "metres");
        return;
      }
      if (Math.floor(distance / 1000) > sector) clearStage(sector + 1);
      if (distance >= finish) end("Finish line!", finish, "metres", true);
      else if (!remaining) end("The sun has set", distance, "metres");
    },
    draw() {
      const drift = Math.sin(distance * 0.003) * 8;
      c.drawImage(scenery, -12 + drift, -30, 408, horizon + 31);
      for (let row = 0; row < strips.length; row++) {
        const { t, scale, depth } = strips[row];
        const center = road(t).x;
        const sourceY = (384 - (((distance + depth) * 5) % 384)) % 384;
        const sourceWidth = Math.min(ground.width, 384 / scale);
        const sourceX = clamp(
          ground.width / 2 - center / scale,
          0,
          ground.width - sourceWidth,
        );
        c.drawImage(
          ground,
          sourceX,
          sourceY,
          sourceWidth,
          1,
          0,
          horizon + row,
          384,
          1,
        );
      }
      const haze = c.createLinearGradient(0, horizon, 0, horizon + 24);
      haze.addColorStop(0, "#585168cc");
      haze.addColorStop(1, "#58516800");
      c.fillStyle = haze;
      c.fillRect(0, horizon, 384, 24);

      // Draw a continuous ribbon so the bend and painted edges stay smooth.
      function ribbon(left, right, paint) {
        c.fillStyle = paint;
        c.beginPath();
        for (let i = 0; i <= 48; i++) {
          const r = road(i / 48);
          c.lineTo(r.x + left * r.half, r.y);
        }
        for (let i = 48; i >= 0; i--) {
          const r = road(i / 48);
          c.lineTo(r.x + right * r.half, r.y);
        }
        c.closePath();
        c.fill();
      }
      ribbon(-1, -0.982, "#f1c6a0");
      ribbon(0.982, 1, "#f1c6a0");
      const phase = (distance / 14) % 1;
      for (let i = 23; i >= 0; i--) {
        const t = 1 / (1 + (i + 1 - phase) * 0.36);
        const far = road(t);
        const near = road(Math.min(1, 1 / (1 + (i + 0.4 - phase) * 0.36)));
        for (const lane of [-1 / 3, 1 / 3]) {
          c.fillStyle = "#f8d8b9";
          c.beginPath();
          c.moveTo(far.x + far.half * lane, far.y);
          c.lineTo(far.x + far.half * (lane + 0.014), far.y);
          c.lineTo(near.x + near.half * (lane + 0.014), near.y);
          c.lineTo(near.x + near.half * lane, near.y);
          c.fill();
        }
      }
      // Stagger the two verges in world space as the camera passes each grove.
      const grovePosition = distance / 21;
      for (let i = 20; i >= 0; i--) {
        const grove = Math.floor(grovePosition) + i;
        for (const sign of [-1, 1]) {
          const ahead = grove - grovePosition + (sign > 0 ? 0.6 : 0.1);
          const t = 1 / Math.max(0.7, 1 + ahead * 0.52);
          const r = road(t);
          const variation = Math.sin(grove * 4.1 + sign);
          const height = t * (43 + 13 * variation);
          const x = r.x + sign * (r.half * 1.38 + height * 0.62);
          c.drawImage(
            sprites.spruce,
            x - height * 0.55,
            r.y - height,
            height * 1.1,
            height,
          );
        }
      }
      for (const sign of [-1, 1]) {
        for (let i = 28; i >= 0; i--) {
          const t = 1 / Math.max(0.74, 1 + (i - phase) * 0.32);
          const r = road(t),
            x = r.x + sign * r.half * 1.18;
          c.fillStyle = "#252c3c";
          c.fillRect(x, r.y - t * 11, 2.5 * t, t * 11);
          c.fillStyle = "#ffb977";
          c.fillRect(x, r.y - t * 11, 2.5 * t, t * 2);
        }
        c.strokeStyle = "#a1949e";
        c.beginPath();
        for (let i = 0; i <= 52; i++) {
          const t = i / 48,
            r = road(t);
          c.lineTo(r.x + sign * r.half * 1.18, r.y - t * 7);
        }
        c.lineWidth = 0.8;
        c.stroke();
      }
      for (const a of [...traffic].sort((a, b) => b.away - a.away)) {
        const t = clamp(1 - a.away / 220, 0, 1),
          r = road(t);
        drawCar(c, r.x + r.half * a.lane, r.y, 4 + 60 * t * t, sprites.traffic);
      }
      if (invincible <= 0 || Math.floor(invincible * 9) % 2) {
        // Lean the car into the turn.
        c.save();
        c.translate(Math.round(192 + side * 135), 204);
        c.rotate(steer * 0.055);
        drawCar(c, 0, 0, 82, sprites.coupe);
        c.restore();
      }
      c.fillStyle = "#282137";
      c.fillRect(8, 7, 105, 4);
      c.fillStyle = "#dcc0fa";
      c.fillRect(8, 7, Math.min(105, (105 * distance) / finish), 4);
    },
  };
}
