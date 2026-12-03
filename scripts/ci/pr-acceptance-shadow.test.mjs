import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import yaml from "js-yaml";
import { classifySource, createReceipt, verifyReceipt } from "./pr-acceptance-shadow.mjs";

const repo = { id: 1298874780, full_name: "KenLeeYa/Stallorder-Platform", fork: false, owner: { id: 9008698 } };
const owner = { type: "User", id: 9008698 };
const bot = { type: "Bot", id: 49699333 };
const base = "b".repeat(40);
const head = "a".repeat(40);
const merge = "c".repeat(40);
const tree = "d".repeat(40);
const now = Date.UTC(2026, 11, 4);
function fixture() {
  return structuredClone({
    event: { number: 9, repository: repo, sender: owner, pull_request: {
      number: 9, state: "open", user: owner, base: { repo, ref: "main", sha: base }, head: { repo, sha: head },
    } },
    context: { runId: "101", attempt: "1", merge, parents: [base, head], tree, live: { base, head, merge } },
  });
}

describe("informational PR source receipts", () => {
  it("binds the owner's source to both parents, current refs, tree and run attempt", () => {
    const { event, context } = fixture();
    const receipt = createReceipt(event, context, now);
    expect(receipt).toMatchObject({ decision: "eligible", acceptance: "not_run", head, base, tree, merge, runId: "101", attempt: "1" });
    expect(verifyReceipt(receipt, event, context, now + 1)).toBe(true);
  });

  it("recognizes an allowlisted GitHub Bot by numeric ID and account type", () => {
    const { event } = fixture();
    event.pull_request.user = bot;
    event.sender = bot;
    expect(classifySource(event)).toBe("eligible");
    event.pull_request.user = { ...bot, type: "User", login: "dependabot[bot]" };
    expect(classifySource(event)).not.toBe("eligible");
  });

  it.each([
    ["fork", (e) => { e.pull_request.head.repo = { ...repo, fork: true }; }],
    ["foreign repository", (e) => { e.pull_request.head.repo = { ...repo, id: 8 }; }],
    ["wrong base", (e) => { e.pull_request.base.ref = "staging"; }],
    ["unknown author", (e) => { e.pull_request.user = { ...owner, id: 17, login: "KenLeeYa" }; }],
    ["unknown sender", (e) => { e.sender = { ...owner, id: 23 }; }],
    ["missing head repo", (e) => { e.pull_request.head.repo = null; }],
  ])("records %s as ineligible and refuses its receipt", (_, change) => {
    const { event, context } = fixture();
    change(event);
    const receipt = createReceipt(event, context, now);
    expect(receipt.decision).not.toBe("eligible");
    expect(verifyReceipt(receipt, event, context, now)).toBe(false);
  });

  it.each([
    ["head advanced", (c) => { c.live.head = "e".repeat(40); }],
    ["base advanced", (c) => { c.live.base = "e".repeat(40); }],
    ["merge ref advanced", (c) => { c.live.merge = "e".repeat(40); }],
    ["different tree", (c) => { c.tree = "e".repeat(40); }],
    ["wrong merge parents", (c) => { c.parents = [head, base]; }],
    ["different run", (c) => { c.runId = "102"; }],
    ["different attempt", (c) => { c.attempt = "2"; }],
  ])("rejects reuse after %s", (_, change) => {
    const { event, context } = fixture();
    const receipt = createReceipt(event, context, now);
    change(context);
    expect(verifyReceipt(receipt, event, context, now)).toBe(false);
  });

  it("rejects stale and future receipts, skipped required checks and fabricated hosted success", () => {
    const { event, context } = fixture();
    const receipt = createReceipt(event, context, now);
    expect(verifyReceipt(receipt, event, context, now + 86400000)).toBe(false);
    expect(verifyReceipt(receipt, event, context, now - 1)).toBe(false);
    expect(verifyReceipt({ ...receipt, sourceCheck: "skipped" }, event, context, now)).toBe(false);
    expect(verifyReceipt({ ...receipt, acceptance: "success" }, event, context, now)).toBe(false);
  });

  it("keeps the cloud skeleton off and outside the source check's permissions", () => {
    const source = readFileSync(new URL("../../.github/workflows/pr-acceptance-shadow.yml", import.meta.url), "utf8");
    const workflow = yaml.load(source);
    expect(workflow.on.pull_request.branches).toEqual(["main"]);
    expect(workflow.permissions).toEqual({ contents: "read" });
    expect(workflow.jobs.cloud.if).toBe(false);
    expect(source).not.toMatch(/secrets\.|pull_request_target|environment:/i);
    expect(workflow.jobs.source.steps.some(step => step.uses?.startsWith("actions/upload-artifact@"))).toBe(true);
  });
});
