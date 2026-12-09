// The ledger belongs to the local player and survives a round or app restart.
const key = "pixelport.progress.v1";
const band = 100;
const awards = new Map([
  ["Easy", 25],
  ["Normal", 50],
  ["Hard", 75],
]);
const isCount = (value) => Number.isSafeInteger(value) && value > 0;
const levelOf = (xp) => 1 + Math.floor(xp / band);

function readLedger() {
  const result = { xp: 0, games: {}, boards: {} };
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(key));
  } catch {
    return result;
  }
  if (!saved || !Number.isSafeInteger(saved.xp) || saved.xp < 0) return result;
  result.xp = saved.xp;
  for (const [gameId, stats] of Object.entries(saved.games || {})) {
    if (!isCount(stats?.clears) || !/^[a-z0-9]+$/.test(gameId)) continue;
    const entry = { clears: stats.clears };
    if (isCount(stats.bestStage)) entry.bestStage = stats.bestStage;
    if (awards.has(stats.bestDifficulty))
      entry.bestDifficulty = stats.bestDifficulty;
    for (const label of awards.keys()) {
      const wins = stats.wins?.[label];
      if (!isCount(wins)) continue;
      entry.wins ??= {};
      entry.wins[label] = wins;
      if (awards.get(label) > (awards.get(entry.bestDifficulty) || 0))
        entry.bestDifficulty = label;
    }
    result.games[gameId] = entry;
  }
  for (const [gameId, boards] of Object.entries(saved.boards || {})) {
    if (Array.isArray(boards) && /^[a-z0-9]+$/.test(gameId))
      result.boards[gameId] = boards.filter(
        (board) => typeof board === "string",
      );
  }
  return result;
}
const ledger = readLedger();
let noticeTimer;

function describe(stats) {
  const clears = stats.clears + (stats.clears === 1 ? " clear" : " clears");
  if (stats.bestDifficulty)
    return (
      stats.clears +
      (stats.clears === 1 ? " win" : " wins") +
      " · Best win on " +
      stats.bestDifficulty
    );
  if (stats.bestStage) return clears + " · Best stage " + stats.bestStage;
  return clears;
}

export function showProgress(gameId) {
  const name = "Level " + levelOf(ledger.xp);
  const points = ledger.xp % band;
  document.querySelector("#profile-level").textContent = name;
  document.querySelector("#player-level").textContent =
    name + " · " + points + "/" + band + " XP";
  for (const bar of document.querySelectorAll(
    "#profile-level-bar, #player-level-bar",
  )) {
    bar.value = points;
    bar.setAttribute(
      "aria-valuetext",
      points + " of " + band + " XP toward the next level",
    );
  }
  const stats = ledger.games[gameId];
  const record = document.querySelector("#game-record");
  record.textContent = stats ? describe(stats) : "";
  record.hidden = !stats;
}

export function showProfileRecords(games) {
  const level = levelOf(ledger.xp);
  const points = ledger.xp % band;
  document.querySelector("#record-level").textContent = "Level " + level;
  document.querySelector("#record-total").textContent =
    ledger.xp + " XP earned";
  document.querySelector("#record-bar").value = points;
  document.querySelector("#record-next").textContent =
    band - points + " XP to Level " + (level + 1);
  const list = document.querySelector("#record-list");
  list.replaceChildren();
  for (const game of games
    .filter((game) => isCount(ledger.games[game.id]?.clears))
    .sort((a, b) => a.name.localeCompare(b.name))) {
    const stats = ledger.games[game.id];
    const item = document.createElement("li");
    const name = document.createElement("strong");
    name.textContent = game.name;
    const result = document.createElement("span");
    result.textContent = describe(stats);
    item.append(name, result);
    if (stats.wins) {
      const wins = document.createElement("small");
      wins.textContent = Array.from(awards.keys())
        .filter((label) => stats.wins[label])
        .map((label) => label + " × " + stats.wins[label])
        .join(" · ");
      item.append(wins);
    }
    list.append(item);
  }
  document.querySelector("#record-empty").hidden = !!list.childElementCount;
}

export function recordCompletion(game, event, onSaveError) {
  const difficulty = awards.has(event.difficulty) ? event.difficulty : "";
  const count =
    game.engine === "crisp" && isCount(event.count) ? event.count : 1;
  const award = difficulty ? awards.get(difficulty) : count * 25;
  if (event.boardKey) {
    const boards = (ledger.boards[game.id] ??= []);
    if (boards.includes(event.boardKey)) return;
    boards.push(event.boardKey);
  }
  const oldLevel = levelOf(ledger.xp);
  const stats = (ledger.games[game.id] ??= { clears: 0 });
  stats.clears += count;
  if (difficulty) {
    stats.wins ??= {};
    stats.wins[difficulty] = (stats.wins[difficulty] || 0) + 1;
    if (award > (awards.get(stats.bestDifficulty) || 0))
      stats.bestDifficulty = difficulty;
  }
  if (isCount(event.stage))
    stats.bestStage = Math.max(stats.bestStage || 0, event.stage);
  ledger.xp += award;
  try {
    localStorage.setItem(key, JSON.stringify(ledger));
  } catch {
    onSaveError();
  }
  showProgress(game.id);
  const newLevel = levelOf(ledger.xp);
  const notice = document.querySelector("#clear-notice");
  notice.querySelector("strong").textContent =
    event.title + (difficulty ? " · " + difficulty : "");
  notice.querySelector("span").textContent =
    "+" +
    award +
    " XP · " +
    (newLevel > oldLevel ? "Level up! Level " + newLevel : "Level " + newLevel);
  notice.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    notice.hidden = true;
  }, 4500);
}
