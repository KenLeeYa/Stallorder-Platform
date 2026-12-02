import {
  GameDayError,
  buildGameDayPlan,
} from "./lib/resilience-game-day.mjs";

function optionValues(name, argv) {
  return argv.flatMap((value, index) => value === name ? [argv[index + 1] ?? ""] : []);
}

const argv = process.argv.slice(2);

try {
  if (argv.includes("--apply")) throw new GameDayError("GAME_DAY_APPLY_NOT_SUPPORTED");
  if (argv.includes("--verify-dry-runs")) throw new GameDayError("DR_DRILL_RETIRED");
  const scenarioIds = optionValues("--scenario", argv)
    .map((value) => value.trim().toUpperCase())
    .filter(Boolean);
  const plan = buildGameDayPlan({ scenarioIds });
  console.log(JSON.stringify({
    ...plan,
  }, null, 2));
} catch (error) {
  console.error(JSON.stringify({
    event: "resilience_game_day_failed",
    reason: error instanceof GameDayError ? error.code : "GAME_DAY_FAILED",
  }));
  process.exitCode = 1;
}
