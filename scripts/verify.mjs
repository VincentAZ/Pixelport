import { verifyProgress } from "./verify-progress.mjs";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { _electron as electron } from "playwright";
const profile = await mkdtemp(join(tmpdir(), "pixelport-test-"));
const errors = [];
const requests = new Set();
const displayArgs =
  process.platform === "linux" && process.env.DISPLAY
    ? ["--ozone-platform=x11"]
    : [];
const launch = () =>
  electron.launch({
    chromiumSandbox: true,
    ...(process.env.PIXELPORT_EXECUTABLE
      ? {
          executablePath: resolve(process.env.PIXELPORT_EXECUTABLE),
          args: displayArgs,
        }
      : { args: [...displayArgs, "."] }),
    env: { ...process.env, PIXELPORT_TEST_PROFILE: profile },
  });
let app,
  checking = "library";
async function start() {
  app = await launch();
  const page = await app.firstWindow();
  page.setDefaultTimeout(10000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (
      m.type() === "error" &&
      !/favicon|AudioContext was not allowed|GPU stall/.test(m.text())
    )
      errors.push(m.text());
  });
  page.on("request", (req) => {
    if (/^(https?|wss?):/.test(req.url())) requests.add(req.url());
  });
  await page.locator(".game-card").first().waitFor();
  return page;
}
const catalog = JSON.parse(await readFile("app/puzzles.json", "utf8")).concat(
  JSON.parse(await readFile("app/arcades.json", "utf8")),
);
const originals = [
  "snake",
  "blocks",
  "star",
  "cards",
  "sunset",
  "four",
  "reversi",
  "blackjack",
  "pairs",
  "merge",
];
const allIds = [...originals, ...catalog.map((g) => g.id)];
assert.equal(allIds.length, 100);
assert.equal(new Set(allIds).size, 100);
for (const id of allIds) await access("app/assets/covers/" + id + ".webp");
try {
  let page = await start();
  let netBoard;
  const names = await page.evaluate(async () =>
    Object.fromEntries(
      (await import("./catalog.js")).games.map((g) => [g.id, g.name]),
    ),
  );
  const open = async (id) => {
    await page.locator("#search").fill(names[id]);
    await page.locator(`.game-open[data-play="${id}"]`).click();
    const iframe = page.frameLocator("#stage iframe");
    return iframe;
  };
  const close = () => page.locator("#close-game").click();
  assert.equal(await page.locator("#game-count").textContent(), "100 games");
  await page.locator(".skip").focus();
  await page.keyboard.press("Enter");
  assert.equal(new URL(page.url()).hash, "#library");
  await page.locator('[data-nav="All games"]').click();
  const found = new Set();
  for (let n = 0; n < 7; n++) {
    for (const id of await page
      .locator(".game-open")
      .evaluateAll((nodes) => nodes.map((el) => el.dataset.play)))
      found.add(id);
    if (n < 6) await page.locator('[data-page="1"]').click();
  }
  assert.deepEqual([...found].sort(), allIds.sort());
  await page.locator('[data-nav="Discover"].nav-button').click();
  await page.locator('.fav[data-fav="snake"]').click();
  await page.locator('.fav[data-fav="cards"]').click();
  await page.locator('[data-nav="Favorites"]').click();
  await page.locator('[data-genre="Cards"]').click();
  await page.locator('.fav[data-fav="cards"]').click();
  assert.equal(await page.locator(".game-card").count(), 1);
  assert.equal(
    await page
      .locator('#filters [aria-pressed="true"]')
      .getAttribute("data-genre"),
    "All games",
  );
  await page.locator('[data-nav="All games"]').click();
  await page.locator('[data-genre="Cards"]').click();
  assert.deepEqual(await page.locator(".game-card h2").allTextContents(), [
    "Pocket Solitaire",
    "Twenty One",
  ]);
  await page.locator("#sort").selectOption("za");
  assert.equal(
    await page.locator(".game-card h2").first().textContent(),
    "Twenty One",
  );
  await page.locator("#sort").selectOption("featured");
  await page.locator("#list-view").click();
  assert.ok(
    await page
      .locator("#games")
      .evaluate((el) => el.classList.contains("list-mode")),
  );
  await page.locator("#grid-view").click();
  await page.locator('[data-nav="Brain teasers"]').click();
  assert.ok(
    (await page.locator("#game-count").textContent()).includes("games"),
  );
  await page.keyboard.press("/");
  assert.ok(
    await page
      .locator("#search")
      .evaluate((el) => el === document.activeElement),
  );
  await page.locator("#search").fill("not-a-real-game");
  assert.ok(await page.getByText("No matching games").isVisible());
  await page.keyboard.press("Escape");
  await page.locator("#profile").click();
  await page.locator("#name-field").fill("Tester");
  await page.locator("#save-profile").click();
  await page.locator("#sound").click();
  assert.equal(
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].webContents.isAudioMuted(),
    ),
    true,
  );
  console.log(
    "Verified 100 unique library entries, pagination, collections, filters, search, sorting, favorites, layout, settings and keyboard shortcuts.",
  );
  for (const id of originals) {
    checking = id;
    if (id === "reversi")
      await page.evaluate(() =>
        localStorage.setItem("pixelport.table.reversi", "{}"),
      );
    let f = await open(id);
    if (["snake", "blocks", "star", "sunset"].includes(id)) {
      // The window fills with the game and the bar names its keys.
      assert.deepEqual(
        await page.locator("#play-dialog").evaluate((d) => [d.offsetWidth, d.offsetHeight]),
        await page.evaluate(() => [innerWidth, innerHeight]),
      );
      assert.ok(await page.locator("#control-hint kbd").count());
      // The start card appears once the scenery has loaded.
      await f.locator("#overlay-keys kbd").first().waitFor();
      // Any key starts, even when the Start button no longer has focus.
      await f.locator("#start").evaluate((button) => button.blur());
      await page.keyboard.press(id === "snake" ? "ArrowUp" : "Enter");
      await f.locator("#overlay").waitFor({ state: "hidden" });
      const screen = () => f.locator("canvas").evaluate((el) => el.toDataURL());
      const a = await screen();
      await page.keyboard.press(id === "blocks" ? "Space" : "ArrowRight");
      await page.waitForTimeout(240);
      assert.notEqual(await screen(), a, id + " playfield should respond");
      if (id === "blocks")
        assert.notEqual(await f.locator("#metric").textContent(), "Score  0");
      if (id === "star") {
        await page.keyboard.down("Space");
        await page.waitForTimeout(650);
        await page.keyboard.up("Space");
      }
      await page.keyboard.press("Escape");
      await page
        .getByRole("heading", { name: "Game paused", exact: true })
        .waitFor();
      const paused = await screen();
      await page.waitForTimeout(100);
      assert.equal(await screen(), paused);
      await page
        .getByRole("button", { name: "Resume game", exact: true })
        .click();
    } else if (id === "cards") {
      // A new deal arrives with its seven top cards already face up.
      await f.locator(".tableau .pile").first().waitFor();
      assert.equal(await f.locator(".tableau .flippable").count(), 0);
      assert.equal(await f.locator(".tableau .playing-card:not(.back)").count(), 7);
      await f.getByRole("button", { name: /Draw from stock/ }).click();
      assert.equal(await f.locator("#metric").textContent(), "Moves  1");
      assert.equal(await f.locator('[data-destination="waste"].back').count(), 0);
      await f.getByRole("button", { name: "Undo", exact: true }).click();
      assert.equal(await f.locator("#metric").textContent(), "Moves  0");
      await f.getByRole("button", { name: "Hint", exact: true }).click();
      assert.ok((await f.locator(".turn").textContent()).length > 5);
    } else if (id === "four") {
      const column = f.locator('.board button[data-column="4"][tabindex="0"]');
      await column.waitFor();
      assert.equal(await f.locator('.board button[tabindex="0"]').count(), 7);
      // Arrow keys pick the column: the first lands mid-board, the next moves on.
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("ArrowLeft");
      assert.equal(
        await f.locator(".board button:focus").getAttribute("data-column"),
        "3",
      );
      await page.keyboard.press("ArrowRight");
      await column.press("Enter");
      await f.locator(".disc.dark").waitFor();
      assert.equal(await f.locator(".disc.light").count(), 1);
    } else if (id === "reversi") {
      await f.locator(".board button:enabled").first().click();
      await f.locator(".disc").nth(5).waitFor();
      assert.equal(await f.locator(".disc").count(), 6);
    } else if (id === "blackjack") {
      await f.getByRole("button", { name: "Deal hand", exact: true }).waitFor();
      await page.keyboard.press("Enter");
      await f.locator(".hand").first().waitFor();
      if (await f.getByRole("button", { name: "Deal again" }).isVisible())
        await f.getByRole("button", { name: "Deal again" }).click();
      if (
        await f.getByRole("button", { name: "Stand", exact: true }).isVisible()
      )
        await page.keyboard.press("s");
      await f.getByRole("button", { name: "Deal again" }).waitFor();
    } else if (id === "pairs") {
      await f.locator(".board button").nth(0).click();
      const saved = await page.evaluate(() =>
        JSON.parse(localStorage.getItem("pixelport.table.pairs")),
      );
      assert.deepEqual(saved.open, [0]);
      const different = saved.deck.findIndex(
        (symbol) => symbol !== saved.deck[0],
      );
      await f.locator(".board button").nth(different).click();
      await page.locator("#pause").click();
      await page.waitForTimeout(950);
      assert.equal(await f.locator(".board .open").count(), 2);
      await page
        .getByRole("button", { name: "Resume game", exact: true })
        .click();
      await f.locator(".board .open").first().waitFor({ state: "hidden" });
      assert.equal(await f.locator("#metric").textContent(), "Moves  1");
      await f.locator(".board button").nth(0).click();
    } else if (id === "merge") {
      await f.locator(".board").click();
      const start = await f.locator(".tile").allTextContents();
      for (const key of ["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"])
        await page.keyboard.press(key);
      assert.notDeepEqual(await f.locator(".tile").allTextContents(), start);
    }
    await page.locator("#how").click();
    await page.locator("#pause-copy p").first().waitFor();
    assert.ok(await page.locator("#pause-copy").textContent());
    assert.ok(await page.locator("#pause-copy .legend kbd").count());
    await page
      .getByRole("button", { name: "Resume game", exact: true })
      .click();
    await close();
  }
  console.log(
    "Verified play input and controls in all 10 Pixelport originals.",
  );
  checking = "controller and shared keys";
  // A stand-in controller with the standard layout: 0 is A, 1 is B, 9 is
  // Start and 15 is D-pad right.
  await page.evaluate(() => {
    const pad = (window.testPad = { buttons: Array(17).fill(false) });
    navigator.getGamepads = () => [
      {
        connected: true,
        mapping: "standard",
        axes: [0, 0, 0, 0],
        buttons: pad.buttons.map((pressed) => ({ pressed })),
      },
    ];
    dispatchEvent(new Event("gamepadconnected"));
  });
  const tap = async (button) => {
    await page.evaluate((b) => (window.testPad.buttons[b] = true), button);
    await page.waitForTimeout(90);
    await page.evaluate((b) => (window.testPad.buttons[b] = false), button);
    await page.waitForTimeout(90);
  };
  // Three racing games share a row whatever the library is sorted by.
  await page.locator("#search").fill("Racing");
  const sunsetCard = page.locator('.game-open[data-play="sunset"]');
  // The arrow keys walk the same grid from a focused card.
  await sunsetCard.focus();
  await page.keyboard.press("ArrowRight");
  if (await sunsetCard.evaluate((card) => card === document.activeElement))
    await page.keyboard.press("ArrowLeft");
  assert.ok(
    await page.evaluate(() => {
      const play = document.activeElement.dataset.play;
      return play && play !== "sunset";
    }),
    "Arrow keys should move between game cards",
  );
  await sunsetCard.focus();
  await tap(15);
  let neighbour = await page.evaluate(() => document.activeElement.dataset.play);
  if (neighbour === "sunset") {
    await tap(14);
    neighbour = await page.evaluate(() => document.activeElement.dataset.play);
  }
  assert.ok(neighbour && neighbour !== "sunset", "The D-pad should move between game cards");
  await sunsetCard.focus();
  await tap(0);
  const drive = page.frameLocator("#stage iframe");
  await drive.locator("#overlay-keys").getByText("Ⓐ").waitFor();
  assert.match(await page.locator("#control-hint").textContent(), /Ⓐ/);
  await tap(0);
  await drive.locator("#overlay").waitFor({ state: "hidden" });
  await tap(9);
  await page.locator("#pause-layer").waitFor();
  await tap(1);
  await page.locator("#pause-layer").waitFor({ state: "hidden" });
  // Touching the keyboard hands the prompts back to it.
  await page.keyboard.press("ArrowLeft");
  await page.waitForFunction(
    () => !document.querySelector("#control-hint").textContent.includes("Ⓐ"),
  );
  const soundWas = await page.locator("#player-sound").getAttribute("aria-pressed");
  await page.keyboard.press("m");
  await page.waitForFunction(
    (was) => document.querySelector("#player-sound").getAttribute("aria-pressed") !== was,
    soundWas,
  );
  await page.keyboard.press("m");
  await page.keyboard.press("F11");
  await page.waitForFunction(
    () => document.querySelector("#expand").getAttribute("aria-pressed") === "true",
  );
  await page.keyboard.press("F11");
  await page.waitForFunction(
    () => document.querySelector("#expand").getAttribute("aria-pressed") === "false",
  );
  await close();
  await page.evaluate(() => {
    navigator.getGamepads = () => [];
  });
  console.log("Verified controller navigation and play, device prompts, mute and full screen keys.");
  for (const [index, g] of catalog.entries()) {
    checking = g.id;
    const f = await open(g.id);
    if (g.engine === "puzzle") {
      const canvas = f.locator("#puzzlecanvas");
      await canvas.waitFor();
      const loaded = page
        .frames()
        .find((frame) => frame.url().endsWith("/" + g.id + ".html"));
      await loaded.waitForFunction(
        () => typeof window.savePixelportGame === "function",
      );
      const save = () =>
        loaded.evaluate(() => {
          savePixelportGame();
          return localStorage.getItem("pixelport.board." + location.pathname);
        });
      const before = await save();
      assert.ok(before.includes("GAME"), g.id + " should serialize a board");
      if (g.id === "mines") {
        await f.locator("#solve").click();
        await f.getByRole("alertdialog", { name: "Puzzle message" }).waitFor();
        await page.keyboard.press("Escape");
        await f.locator("#puzzle-message").waitFor({ state: "hidden" });
        assert.ok(await page.locator("#pause-layer").isHidden());
      }
      await canvas.click();
      await f.locator("#new").click();
      const after = await save();
      assert.ok(
        after.includes("DESC") && after !== before,
        g.id + " new board",
      );
      if (g.id === "net") {
        await f
          .locator("#gamemenu div")
          .filter({ hasText: "Game" })
          .first()
          .hover();
        await f.locator("#save").click();
        const exportPath = join(profile, "net.sav");
        await app.evaluate(({ session }, path) => {
          session.defaultSession.once("will-download", (_event, item) => item.setSavePath(path));
        }, exportPath);
        await f.locator("#dlgform a[download]").press("Enter");
        let exported;
        for (let attempt = 0; attempt < 50; attempt++) {
          exported = await readFile(exportPath, "utf8").catch(() => "");
          if (exported.includes("DESC")) break;
          await page.waitForTimeout(100);
        }
        assert.ok(exported.includes("SAVEFILE") && exported.includes("DESC"));
        await page.keyboard.press("Escape");
        await f.locator("#dlgform").waitFor({ state: "hidden" });
        assert.ok(!(await page.locator("#pause-layer").isVisible()));
        await canvas.click({
          position: {
            x: Math.floor((await canvas.boundingBox()).width * 0.4),
            y: Math.floor((await canvas.boundingBox()).height * 0.4),
          },
        });
        assert.ok(await f.locator("#undo").isEnabled());
        await f.locator("#undo").click();
        netBoard = (await save())
          .split("\n")
          .filter((line) => line.startsWith("DESC") || line.startsWith("MOVE"))
          .join("\n");
      }
    } else {
      const canvas = f.locator("canvas");
      await canvas.waitFor();
      await f
        .locator('body[data-game-state="title"]')
        .waitFor({ state: "attached" });
      await canvas.click({ delay: 50 });
      const loaded = page
        .frames()
        .find((frame) => frame.url().endsWith("game=" + g.id));
      await loaded.waitForFunction(
        () => document.body.dataset.gameState === "inGame" && window.ticks > 1,
      );
      if (g.id === "flipo") {
        // Relaxed rules: losing a life starts the stage over and keeps the score.
        const hearts = f.locator(".stage-hud .lives");
        const stateNow = () => loaded.evaluate(() => document.body.dataset.gameState);
        // The scene holds for a beat, then the game begins again from tick zero.
        const startedOver = () =>
          loaded.waitForFunction(
            () => !document.body.classList.contains("spared") && window.ticks > 2,
          );
        assert.equal(await hearts.textContent(), "♥♥♥");
        await loaded.evaluate(() => {
          window.addScore(7);
          window.end();
        });
        assert.equal(await hearts.textContent(), "♥♥♡");
        assert.equal(await stateNow(), "inGame");
        const held = await loaded.evaluate(() => window.ticks);
        await loaded.evaluate(() => window.end());
        assert.equal(await hearts.textContent(), "♥♥♡", "One hit costs one life");
        await startedOver();
        assert.ok(
          (await loaded.evaluate(() => window.ticks)) < held + 60,
          "The stage should restart its clock",
        );
        assert.match(
          await f.locator(".stage-hud strong").textContent(),
          /^Score ([7-9]|\d\d+)$/,
          "The score is kept",
        );
        await loaded.evaluate(() => window.end());
        assert.equal(await hearts.textContent(), "♥♡♡");
        await startedOver();
        await loaded.evaluate(() => window.end());
        assert.equal(await stateNow(), "gameOver", "The last life ends the run");
        // Classic rules end the run on the first hit.
        await page.evaluate(() => localStorage.setItem("pixelport.arcade.lives", "1"));
        await loaded.waitForFunction(() => window.ticks > 25);
        const box = await canvas.boundingBox();
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await loaded.waitForFunction(
          () => document.body.dataset.gameState === "inGame" && window.ticks > 3,
        );
        // The press that started the run is still held, and is not a move in it.
        assert.equal(await loaded.evaluate(() => input.isPressed), false);
        await page.mouse.up();
        await loaded.evaluate(() => new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve))));
        await page.mouse.down();
        await loaded.waitForFunction(() => input.isPressed);
        await page.mouse.up();
        assert.ok(await hearts.isHidden());
        await loaded.evaluate(() => window.end());
        assert.equal(await stateNow(), "gameOver");
        // Back to the default for a fresh run, which the checks below play.
        await page.evaluate(() => localStorage.removeItem("pixelport.arcade.lives"));
        await loaded.waitForFunction(() => window.ticks > 25);
        await canvas.click({ delay: 50 });
        await loaded.waitForFunction(
          () => document.body.dataset.gameState === "inGame" && window.ticks > 1,
        );
        assert.equal(await hearts.textContent(), "♥♥♥");
      }
      if (g.id === "ctower") {
        await page.keyboard.down("Space");
        await page.keyboard.down("a");
        await page.keyboard.up("a");
        await loaded.evaluate(() => new Promise(resolve =>
          requestAnimationFrame(() => requestAnimationFrame(resolve))));
        assert.equal(await loaded.evaluate(() => input.isPressed), true,
          "Releasing A must not cancel a held Space");
        await page.locator("#pause").click();
        await page.keyboard.up("Space");
        await page.getByRole("button", { name: "Resume game", exact: true }).click();
        await loaded.waitForFunction(() => !input.isPressed);
        const quickTap = await loaded.evaluate(async () => {
          document.dispatchEvent(new KeyboardEvent("keydown", { code: "Space", key: " ", bubbles: true }));
          document.dispatchEvent(new KeyboardEvent("keyup", { code: "Space", key: " ", bubbles: true }));
          for (let i=0; i<8; i++) {
            await new Promise(requestAnimationFrame);
            if (input.isJustPressed) return input.isJustReleased && !input.isPressed;
          }
          return false;
        });
        assert.ok(quickTap, "A complete tap between animation frames must deliver its release");
      }
      const snap = () =>
        loaded.evaluate(() => document.querySelector("canvas").toDataURL());
      const before = await snap();
      await page.keyboard.down("Space");
      await page.waitForTimeout(130);
      await page.keyboard.up("Space");
      await page.waitForTimeout(115);
      assert.ok(
        await loaded.evaluate(
          () =>
            typeof window.update === "function" &&
            typeof window.score === "number",
        ),
      );
      const changed = before !== (await snap());
      if (!changed) {
        const box = await canvas.boundingBox();
        await canvas.click({
          position: {
            x: Math.round(box.width * 0.15),
            y: Math.round(box.height * 0.78),
          },
          delay: 60,
        });
        await page.waitForTimeout(80);
        assert.ok(
          before !== (await snap()),
          g.id + " gameplay must respond to input",
        );
      }
    }
    await close();
    if ((index + 1) % 10 === 0)
      console.log("Verified " + (index + 1) + " / 90 bundled games");
    if (errors.length) throw Error(g.id + " errors: " + errors.join("\n"));
  }
  await page.locator("#search").fill("");
  await page.locator('[data-nav="Recently played"]').click();
  assert.equal(await page.locator("#game-count").textContent(), "100 games");
  await app.close();
  app = null;
  page = await start();
  assert.equal(await page.locator("#player-name").textContent(), "Tester");
  await page.locator('[data-nav="Favorites"]').click();
  assert.equal(
    await page.locator(".game-card h2").textContent(),
    "Neon Serpent",
  );
  await page.locator('[data-nav="Recently played"]').click();
  assert.equal(await page.locator("#game-count").textContent(), "100 games");
  checking = "restart and persistence";
  const f = await open("four");
  await f.locator(".board").waitFor();
  assert.equal(await f.locator(".disc").count(), 2);
  await close();
  const puzzle = await open("net");
  await puzzle.locator("#puzzlecanvas").waitFor();
  const restoredPuzzle = page
    .frames()
    .find((frame) => frame.url().endsWith("/net.html"));
  await restoredPuzzle.waitForFunction(
    () => typeof window.savePixelportGame === "function",
  );
  const restoredBoard = await restoredPuzzle.evaluate(() => {
    savePixelportGame();
    return localStorage
      .getItem("pixelport.board." + location.pathname)
      .split("\n")
      .filter((line) => line.startsWith("DESC") || line.startsWith("MOVE"))
      .join("\n");
  });
  assert.ok(netBoard && netBoard.startsWith("DESC"));
  assert.equal(
    restoredBoard,
    netBoard,
    "The puzzle layout and move history must survive restart",
  );
  await restoredPuzzle.evaluate(() => {
    // Exercise the failure path in the temporary test profile.
    Storage.prototype.setItem = () => {
      throw new DOMException("Storage full", "QuotaExceededError");
    };
    savePixelportGame();
  });
  await page.locator("#game-save-warning").waitFor();
  await close();
  await page.locator("#play-dialog").waitFor({ state: "hidden" });
  const memory = await open("pairs");
  await memory.locator(".board .open").waitFor();
  assert.equal(await memory.locator(".board .open").count(), 1);
  assert.equal(await memory.locator("#metric").textContent(), "Moves  1");
  await close();
  checking = "Solitaire card gestures";
  await page.evaluate(() => {
    const pack = Array.from({ length: 52 }, (_, index) => ({
      rank: Math.floor(index / 4) + 1, suit: index % 4, up: true,
    }));
    const take = (rank, suit) =>
      pack.splice(pack.findIndex((card) => card.rank === rank && card.suit === suit), 1)[0];
    const covered = { ...take(7, 3), up: false };
    const piles = [[take(1, 0)], [covered, take(12, 1), take(11, 2)], [take(13, 0)], [], [], [], []];
    const state = { stock: pack, waste: [], piles, foundations: [[], [], [], []], moves: 0 };
    localStorage.setItem("pixelport.table.cards", JSON.stringify({ state, history: [] }));
    // The gestures below are for players who turn cards over by hand.
    localStorage.setItem("pixelport.cards.autoflip", "false");
  });
  const cards = await open("cards");
  assert.equal(await cards.getByRole("checkbox", { name: "Auto-flip" }).isChecked(), false);
  const ace = cards.getByRole("button", { name: "A of spades", exact: true });
  const queen = cards.getByRole("button", { name: "Q of hearts", exact: true });
  const king = cards.getByRole("button", { name: "K of spades", exact: true });
  const foundation = cards.getByRole("button", { name: "Empty ♠ foundation", exact: true });
  const readDeal = () => page.evaluate(() =>
    JSON.parse(localStorage.getItem("pixelport.table.cards")).state);
  async function startDrag(card) {
    const box = await card.boundingBox();
    await page.mouse.move(box.x + 8, box.y + 6);
    await page.mouse.down();
    await page.mouse.move(box.x + 20, box.y + 6, { steps: 4 });
    await cards.locator(".card-drag-preview").waitFor({ state: "attached" });
  }
  async function releaseOn(destination) {
    const box = await destination.boundingBox();
    await page.mouse.move(box.x + 12, box.y + 10, { steps: 8 });
    await page.mouse.up();
    assert.equal(await page.locator("#pause-layer").isVisible(), false);
    assert.equal(await cards.locator(".card-drag-preview, .can-drop, .drag-source").count(), 0);
  }
  await ace.waitFor();
  await ace.evaluate(() => {
    window.nativeCardDrags = 0;
    document.addEventListener("dragstart", () => window.nativeCardDrags++);
  });
  await startDrag(queen);
  await releaseOn(foundation);
  assert.equal((await readDeal()).moves, 0, "Illegal drop must leave the deal intact");
  await startDrag(queen);
  await page.keyboard.press("Escape");
  await page.locator("#pause-layer").waitFor();
  assert.equal(await cards.locator(".card-drag-preview").count(), 0);
  await page.mouse.up();
  await page.getByRole("button", { name: "Resume game", exact: true }).click();
  await startDrag(queen);
  assert.equal(await cards.locator(".card-drag-preview .playing-card").count(), 2);
  assert.equal(await cards.locator(".pile.can-drop").count(), 1);
  await releaseOn(king);
  assert.deepEqual((await readDeal()).piles[2].map((card) => card.rank), [13, 12, 11]);
  assert.equal((await readDeal()).piles[1][0].up, false);
  await startDrag(ace);
  // Some compositors report focus loss during an in-window card gesture.
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].webContents.send("arcade:blur"));
  await page.waitForTimeout(100);
  assert.equal(await page.locator("#pause-layer").isVisible(), false);
  await releaseOn(foundation);
  assert.equal((await readDeal()).foundations[0].length, 1);
  await cards.getByRole("button", { name: "Undo", exact: true }).click();
  await ace.press("Enter");
  await foundation.click();
  assert.equal((await readDeal()).moves, 2);
  assert.equal(await cards.locator(".cards").evaluate(() => window.nativeCardDrags), 0);
  const flipColumn = cards.getByRole("button", { name: "Flip top card in column 2" });
  await flipColumn.press("Enter");
  assert.equal((await readDeal()).piles[1][0].up, true);
  await cards.getByRole("button", { name: "Undo", exact: true }).click();
  assert.equal((await readDeal()).piles[1][0].up, false);

  const stock = cards.getByRole("button", { name: /Draw from stock/ });
  const waste = cards.locator('[data-destination="waste"]');
  await startDrag(stock);
  await releaseOn(waste);
  const concealed = await readDeal();
  assert.equal(concealed.waste.at(-1).up, false);
  assert.equal(await waste.getAttribute("aria-label"), "Flip drawn card");
  const touch = await page.context().newCDPSession(page);
  const wasteBox = await waste.boundingBox();
  await touch.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: wasteBox.x + wasteBox.width / 2, y: wasteBox.y + wasteBox.height / 2 }],
  });
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  assert.equal((await readDeal()).waste.at(-1).up, true);
  assert.equal((await readDeal()).moves, concealed.moves + 1);
  await touch.send("Emulation.setTouchEmulationEnabled", { enabled: false });
  await touch.detach();
  await cards.getByRole("button", { name: "Undo", exact: true }).click();
  await close();
  await open("pairs");
  await close();
  await open("cards");
  await waste.waitFor();
  assert.equal(await waste.getAttribute("aria-label"), "Flip drawn card");
  await waste.press("Space");
  assert.equal((await readDeal()).waste.at(-1).up, true);
  await cards.getByRole("button", { name: "Undo", exact: true }).click();
  assert.deepEqual(await readDeal(), concealed);
  for (let i = 0; i < concealed.stock.length; i++) await stock.click();
  await cards.getByRole("button", { name: "Recycle waste", exact: true }).click();
  await stock.click();
  assert.deepEqual((await readDeal()).waste, concealed.waste);
  assert.equal(await waste.getAttribute("aria-label"), "Flip drawn card");
  await close();
  console.log("Verified Solitaire drags, manual stock and tableau flips, recycling, saved face-down cards, undo and keyboard selection.");
  checking = "Solitaire automatic handling";
  const seedDeal = (nearlyWon) =>
    page.evaluate((nearlyWon) => {
      const pack = Array.from({ length: 52 }, (_, index) => ({
        rank: Math.floor(index / 4) + 1, suit: index % 4, up: true,
      }));
      const take = (rank, suit) =>
        pack.splice(pack.findIndex((card) => card.rank === rank && card.suit === suit), 1)[0];
      const down = (card) => ({ ...card, up: false });
      let state;
      if (nearlyWon) {
        // Two full runs on the table, the low ranks home, the rest in the deck.
        const piles = [
          [take(13, 0), take(12, 1), take(11, 2), take(10, 3)],
          [take(13, 1), take(12, 0), take(11, 3), take(10, 2)],
          [], [], [], [], [],
        ];
        const foundations = [0, 1, 2, 3].map((suit) =>
          pack.filter((card) => card.suit === suit && card.rank <= 9));
        state = { piles, foundations, stock: pack.filter((card) => card.rank > 9).map(down) };
      } else {
        const piles = [[take(1, 0)], [down(take(7, 3)), take(2, 0)], [], [], [], [], []];
        state = { piles, foundations: [[], [], [], []], stock: pack.map(down) };
      }
      localStorage.setItem("pixelport.table.cards",
        JSON.stringify({ state: { moves: 0, waste: [], ...state }, history: [] }));
      localStorage.removeItem("pixelport.cards.autoflip");
    }, nearlyWon);
  const reopenCards = async () => {
    await open("pairs");
    await close();
    await open("cards");
  };
  await seedDeal(false);
  await reopenCards();
  const autoFlip = cards.getByRole("checkbox", { name: "Auto-flip" });
  assert.ok(await autoFlip.isChecked(), "Cards turn themselves over unless switched off");
  await ace.dblclick();
  assert.equal((await readDeal()).foundations[0].length, 1, "Double-click sends a card to its foundation");
  await cards.getByRole("button", { name: "2 of spades", exact: true }).click({ button: "right" });
  const sent = await readDeal();
  assert.equal(sent.foundations[0].length, 2, "Right-click sends a card to its foundation");
  assert.equal(sent.piles[1][0].up, true, "The uncovered card turns itself over");
  await stock.click();
  assert.equal((await readDeal()).waste.at(-1).up, true, "A drawn card arrives face up");
  await cards.getByRole("button", { name: "Undo", exact: true }).click();
  await autoFlip.uncheck();
  await stock.click();
  assert.equal(await waste.getAttribute("aria-label"), "Flip drawn card");
  await autoFlip.check();
  assert.equal((await readDeal()).waste.at(-1).up, true, "Switching Auto-flip on turns the waiting card");
  await close();
  // With every card face up, Finish plays the rest: eight from the table and eight from the deck.
  await seedDeal(true);
  await reopenCards();
  await cards.getByRole("button", { name: "Finish", exact: true }).click();
  await cards.getByRole("heading", { name: "Solitaire complete!", exact: true }).waitFor();
  await close();
  console.log("Verified Solitaire auto-flip, double-click and right-click to a foundation, and Finish.");
  checking = "level progression and difficulty";
  await verifyProgress({ page, open, close });
  checking = "restoring a puzzle in a hidden player";
  // Close before the saved board finishes loading, then resume the same frame.
  const inertia = await open("inertia");
  const inertiaSlot = "pixelport.board./vendor/puzzles/inertia.html";
  const readyToSave = () => page.waitForFunction(
    () => typeof document.querySelector("#stage iframe")?.contentWindow?.savePixelportGame === "function",
  );
  await readyToSave();
  const savedInertia = await inertia.locator("#puzzlecanvas").evaluate((_, slot) => {
    window.savePixelportGame();
    return localStorage.getItem(slot);
  }, inertiaSlot);
  assert.ok(savedInertia);
  await close();
  await open("cards");
  await close();
  await page.locator("#search").fill("Inertia");
  await page.locator('.game-open[data-play="inertia"]').evaluate((button) => {
    button.click();
    document.querySelector("#close-game").click();
  });
  await readyToSave();
  const resumedInertia = await open("inertia");
  await page.waitForFunction(() => {
    const canvas = document.querySelector("#stage iframe")?.contentDocument?.querySelector("#puzzlecanvas");
    return canvas?.width > 100 && canvas.height > 100;
  });
  assert.equal(await resumedInertia.locator("#puzzlecanvas").evaluate((_, slot) => {
    window.savePixelportGame();
    return localStorage.getItem(slot);
  }, inertiaSlot), savedInertia);
  await close();
  console.log("Verified a saved puzzle can finish loading in the library and resume at a playable size.");

  const savedXP = await page.locator("#player-level").textContent();
  await app.close();
  page = await start();
  await page.locator("#profile").click();
  await page.locator("#records summary").click();
  assert.match(await page.locator("#record-list").textContent(), /Four in a Row.*Best win on Hard/);
  assert.match(await page.locator("#record-list").textContent(), /Reversi.*Best win on Easy/);
  await page.locator("#close-settings").click();
  const continued = await open("four");
  assert.equal(await page.locator("#player-level").textContent(), savedXP);
  assert.equal(await continued.getByRole("slider").getAttribute("aria-valuetext"), "Easy");
  assert.ok(await continued.getByRole("slider").isDisabled());
  assert.equal(requests.size, 0, "All resources must be local");
  assert.deepEqual(errors, []);
  console.log(
    "PASS · All 100 games launched and responded to play input. Local progress survived a desktop restart. No remote requests or runtime errors.",
  );
} catch (error) {
  console.error("While verifying " + checking);
  throw error;
} finally {
  if (app) await app.close();
  await rm(profile, { recursive: true, force: true });
}
