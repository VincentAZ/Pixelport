import assert from "node:assert/strict";

// These positions exercise the final move, which a launch smoke test misses.
export async function verifyProgress({ page, open, close }) {
  const ledger = () =>
    page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("pixelport.progress.v1")) || {
          xp: 0,
          games: {},
        },
    );
  const seed = (id, state) =>
    page.evaluate(
      ([id, state]) =>
        localStorage.setItem("pixelport.table." + id, JSON.stringify(state)),
      [id, state],
    );
  const baseline = (await ledger()).xp;
  const board = Array(42).fill(0);
  board.splice(35, 7, 1, 1, 1, 0, 2, 2, 2);
  await seed("four", { board, turn: 1, difficulty: 2 });
  const four = await open("four");
  const slider = four.getByRole("slider", { name: "Opponent difficulty" });
  assert.equal(await slider.inputValue(), "2");
  assert.ok(await slider.isDisabled());
  await four.locator('.board button[data-column="4"][tabindex="0"]').click();
  await four
    .getByText(/Difficulty · Hard/, { exact: false })
    .last()
    .waitFor();
  assert.match(await four.locator("#overlay-text").textContent(), /Hard/);
  await page
    .locator("#clear-notice")
    .getByText(/Four in a row! · Hard/)
    .waitFor();
  assert.equal((await ledger()).xp, baseline + 75);
  await four.getByRole("button", { name: "Play again" }).click();
  await slider.press("Home");
  assert.equal(await slider.getAttribute("aria-valuetext"), "Easy");
  await four.locator('.board button[data-column="3"][tabindex="0"]').click();
  assert.ok(await slider.isDisabled());
  await close();

  const reversiBoard = Array(64).fill(1);
  reversiBoard[0] = 0;
  reversiBoard[1] = 2;
  await seed("reversi", { board: reversiBoard, turn: 1, difficulty: 0 });
  const reversi = await open("reversi");
  await reversi.locator(".board button:enabled").click();
  assert.match(await reversi.locator("#overlay-text").textContent(), /Easy/);
  await page.waitForFunction(
    (min) =>
      JSON.parse(localStorage.getItem("pixelport.progress.v1")).xp === min,
    baseline + 100,
  );
  assert.match(
    await page.locator("#player-level").textContent(),
    new RegExp("Level " + (Math.floor((baseline + 100) / 100) + 1)),
  );
  assert.match(
    await page.locator("#clear-notice").textContent(),
    /Level up!|Level \d+/,
  );
  await close();

  const deck = Array.from({ length: 52 }, (_, i) => ({
    suit: i % 4,
    rank: 1 + Math.floor(i / 4),
    up: true,
  }));
  const take = (rank, suit) =>
    deck.splice(
      deck.findIndex((c) => c.rank === rank && c.suit === suit),
      1,
    )[0];
  const you = [take(10, 0), take(10, 1)],
    dealer = [take(10, 2), take(8, 3)];
  await seed("blackjack", {
    you,
    dealer,
    pack: deck,
    wins: 0,
    hands: 0,
    result: "",
    difficulty: 2,
  });
  const blackjack = await open("blackjack");
  const stand = blackjack.getByRole("button", { name: "Stand", exact: true });
  await stand.waitFor();
  assert.equal(
    await blackjack.locator(".hand").first().locator(".back").count(),
    1,
  );
  await stand.click();
  assert.equal(
    await blackjack.locator(".hand").first().locator("button").count(),
    3,
    "The Hard dealer must draw when its 18 trails the player's 20",
  );
  assert.match(await blackjack.locator(".turn").textContent(), /You win.*Hard/);
  await page.waitForFunction(
    (min) =>
      JSON.parse(localStorage.getItem("pixelport.progress.v1")).xp === min,
    baseline + 175,
  );
  assert.equal((await ledger()).games.blackjack.wins.Hard, 1);
  const nextSlider = blackjack.getByRole("slider");
  await nextSlider.press("Home");
  assert.match(await blackjack.locator(".turn").textContent(), /You win.*Hard/);
  await close();

  const fifteen = await open("fifteen");
  await fifteen.locator("#puzzlecanvas").waitFor();
  await fifteen
    .locator("#gamemenu div")
    .filter({ hasText: "Game" })
    .first()
    .hover();
  await fifteen.locator("#specific").click();
  await fifteen
    .locator('#dlgform input[type="text"]')
    .fill("4x4:1,2,3,4,5,6,7,8,9,10,11,12,13,14,0,15");
  await fifteen.locator('#dlgform input[value="OK"]').click();
  const canvas = fifteen.locator("#puzzlecanvas");
  const fifteenSlot = await canvas.evaluate(() => "pixelport.board." + location.pathname);
  const box = await canvas.boundingBox();
  await canvas.click({
    position: {
      x: Math.floor(box.width * 0.83),
      y: Math.floor(box.height * 0.83),
    },
  });
  await page
    .locator("#clear-notice")
    .getByText("Puzzle complete!", { exact: true })
    .waitFor();
  assert.equal((await ledger()).xp, baseline + 200);
  await fifteen.locator("#undo").click();
  await canvas.click({
    position: {
      x: Math.floor(box.width * 0.83),
      y: Math.floor(box.height * 0.83),
    },
  });
  await page.waitForTimeout(100);
  assert.equal(
    (await ledger()).xp,
    baseline + 200,
    "A board must count only once",
  );
  await close();
  const beforeLoss = await ledger();
  await seed("blackjack", {
    you,
    dealer,
    pack: deck,
    wins: 0,
    hands: 0,
    result: "",
    difficulty: 0,
  });
  const practice = await open("blackjack");
  const hit = practice.getByRole("button", { name: "Hit", exact: true });
  await hit.waitFor();
  assert.equal(
    await practice.locator(".hand").first().locator(".back").count(),
    0,
  );
  assert.match(
    await practice.locator(".turn").textContent(),
    /Next draw · K♦/,
  );
  await hit.click();
  assert.match(
    await practice.locator(".turn").textContent(),
    /Bust.*Difficulty · Easy/,
  );
  assert.equal(
    await practice
      .locator(".hand")
      .last()
      .getByRole("button", { name: "K of diamonds", exact: true })
      .count(),
    1,
  );
  assert.deepEqual(await ledger(), beforeLoss);
  await close();
  // Switching frames lets the next fixture follow the same stored-game path as a reopened hand.
  await open("cards");
  await close();
  await seed("blackjack", {
    you: dealer,
    dealer: you,
    pack: deck,
    wins: 0,
    hands: 0,
    result: "",
    difficulty: 1,
  });
  const losingHand = await open("blackjack");
  await losingHand.getByRole("button", { name: "Stand", exact: true }).click();
  assert.match(
    await losingHand.locator(".turn").textContent(),
    /Dealer wins.*Normal/,
  );
  assert.deepEqual(await ledger(), beforeLoss);
  await close();
  // This portable save came from v1.0.1 after finishing a board and undoing.
  const legacyBoard = [
    "SAVEFILE:41:Simon Tatham's Portable Puzzle Collection",
    "VERSION :1:1",
    "GAME    :7:Fifteen",
    "PARAMS  :3:3x3",
    "CPARAMS :3:3x3",
    "DESC    :17:1,2,3,4,5,6,7,0,8",
    "NSTATES :1:2",
    "STATEPOS:1:1",
    "MOVE    :4:M2,2",
    "",
  ].join("\n");
  await page.evaluate(
    ([slot, board]) => localStorage.setItem(slot, board),
    [fifteenSlot, legacyBoard],
  );
  const restored = await open("fifteen");
  const restoredCanvas = restored.locator("#puzzlecanvas");
  await restored.locator("#redo:enabled").waitFor();
  await restoredCanvas.press("Control+r");
  assert.equal(
    await restoredCanvas.evaluate(() => wasmExports.pixelport_puzzle_status()),
    1,
  );
  await page.waitForTimeout(100);
  assert.deepEqual(await ledger(), beforeLoss, "Redo must preserve XP");
  await restored.locator("#undo").click();
  const restoredBox = await restoredCanvas.boundingBox();
  await restoredCanvas.click({
    position: {
      x: Math.floor(restoredBox.width * 0.75),
      y: Math.floor(restoredBox.height * 0.75),
    },
  });
  await page.waitForFunction(
    (xp) => JSON.parse(localStorage.getItem("pixelport.progress.v1")).xp === xp,
    beforeLoss.xp + 25,
  );
  await close();
  console.log(
    "Verified locked difficulty, wins on Easy and Hard, XP, level advancement, and deduplicated puzzle clears.",
  );
}
