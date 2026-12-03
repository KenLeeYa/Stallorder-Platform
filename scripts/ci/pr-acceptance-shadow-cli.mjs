import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createReceipt, verifyReceipt } from "./pr-acceptance-shadow.mjs";

const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
if (!Number.isSafeInteger(event.number) || event.number < 1 || process.env.GITHUB_EVENT_NAME !== "pull_request") {
  throw new Error("Expected a pull_request event");
}
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const refs = ["refs/heads/main", `refs/pull/${event.number}/head`, `refs/pull/${event.number}/merge`];
function observe() {
  const merge = git("rev-parse", "HEAD");
  if (merge !== process.env.GITHUB_SHA) throw new Error("Checkout does not match event");
  const remote = git("ls-remote", "https://github.com/KenLeeYa/Stallorder-Platform.git", ...refs);
  const current = new Map(remote.split("\n").map(line => line.split("\t").reverse()));
  return {
    runId: process.env.GITHUB_RUN_ID, attempt: process.env.GITHUB_RUN_ATTEMPT,
    merge, tree: git("rev-parse", "HEAD^{tree}"), parents: git("show", "-s", "--format=%P", "HEAD").split(" "),
    live: { base: current.get(refs[0]), head: current.get(refs[1]), merge: current.get(refs[2]) },
  };
}
const path = join(process.env.RUNNER_TEMP, "pr-acceptance-shadow.json");
const receipt = createReceipt(event, observe());
writeFileSync(path, JSON.stringify(receipt, null, 2) + "\n", { flag: "wx" });
const stored = JSON.parse(readFileSync(path, "utf8"));
if (stored.decision === "eligible" && !verifyReceipt(stored, event, observe())) {
  throw new Error("Source changed during receipt verification");
}
console.log(`Source decision: ${stored.decision}. Hosted acceptance: not_run.`);
