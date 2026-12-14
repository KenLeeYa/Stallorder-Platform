import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { classifyDocsOnly, isDocsPath, previewSkip } from "./preview-docs-only.mjs";

const repository = "KenLeeYa/Stallorder-Platform";
const headSha = "6143ee9ce31793faa02f157bd04ab4080b4103ca";
const baseSha = "f1db7d87ceabc2516accc95f31308ace95a482c8";
const event = { pull_request: {
  number: 413,
  draft: false,
  user: { login: "KenLeeYa" },
  head: { ref: "codex/docs-update", sha: headSha, repo: { full_name: repository } },
  base: { ref: "main", sha: baseSha, repo: { full_name: repository } },
} };
const env = {
  GITHUB_EVENT_NAME: "pull_request",
  GITHUB_REPOSITORY: repository,
  GITHUB_REPOSITORY_OWNER: "KenLeeYa",
  GITHUB_SHA: headSha,
  GITHUB_RUN_ID: "123",
  GITHUB_RUN_ATTEMPT: "2",
};

describe("isDocsPath", () => {
  it.each([
    "README.md",
    "docs/a.ts",
    "docs/adr/ADR-009.md",
    "a/docs/b.txt",
    "guide.mdx",
    "LICENSE",
    "NOTICE.txt",
    "sub/LICENSE-MIT",
  ])("accepts %s", (path) => {
    expect(isDocsPath(path)).toBe(true);
  });

  it.each([
    "SKILL.md",
    "a/b/SKILL.md",
    "skill.md",
    "AGENTS.md",
    "x/AGENTS.md",
    "CLAUDE.md",
    "x/CLAUDE.md",
    "claude.md",
    ".agents/skills/s/SKILL.md",
    ".agents/skills/s/references/qa-matrix.md",
    ".github/workflows/ci.yml",
    ".github/PULL_REQUEST_TEMPLATE.md",
    "docs/.github/x.md",
    "src/app/page.tsx",
    "package.json",
    "scripts/x.mjs",
    "supabase/migrations/1.sql",
  ])("rejects %s", (path) => {
    expect(isDocsPath(path)).toBe(false);
  });
});

describe("classifyDocsOnly", () => {
  it("accepts a non-empty docs-only list and rejects empty, mixed, excluded and non-array input", () => {
    expect(classifyDocsOnly(["README.md", "docs/a.ts"])).toBe(true);
    expect(classifyDocsOnly([])).toBe(false);
    expect(classifyDocsOnly(["README.md", "src/app/page.tsx"])).toBe(false);
    expect(classifyDocsOnly(["README.md", "AGENTS.md"])).toBe(false);
    expect(classifyDocsOnly(["README.md", "CLAUDE.md"])).toBe(false);
    expect(classifyDocsOnly(["README.md", ".github/workflows/ci.yml"])).toBe(false);
    expect(classifyDocsOnly("README.md")).toBe(false);
    expect(classifyDocsOnly(undefined)).toBe(false);
  });
});

describe("previewSkip", () => {
  it("skips only for a valid owner same-repo non-draft allowlisted docs-only PR", () => {
    expect(previewSkip(event, env, ["README.md", "docs/a.ts"])).toBe(true);
    const ux = structuredClone(event);
    ux.pull_request.head.ref = "ux/docs-update";
    expect(previewSkip(ux, env, ["README.md"])).toBe(true);
  });

  it.each([
    ["fork head repo", (pr) => { pr.head.repo.full_name = "other/repo"; }],
    ["non-owner author", (pr) => { pr.user.login = "another-user"; }],
    ["draft", (pr) => { pr.draft = true; }],
    ["non-allowlisted prefix", (pr) => { pr.head.ref = "feat/docs"; }],
  ])("does not skip for %s", (_name, change) => {
    const candidate = structuredClone(event);
    change(candidate.pull_request);
    expect(previewSkip(candidate, env, ["README.md"])).toBe(false);
  });

  it.each([
    ["docs plus SKILL.md", ["README.md", "SKILL.md"]],
    ["docs plus AGENTS.md", ["README.md", "AGENTS.md"]],
    ["docs plus CLAUDE.md", ["README.md", "CLAUDE.md"]],
    ["docs plus .agents path", ["README.md", ".agents/skills/s/references/qa-matrix.md"]],
    ["docs plus .github path", ["README.md", ".github/workflows/ci.yml"]],
    ["mixed docs and code", ["README.md", "src/app/page.tsx"]],
    ["empty list", []],
  ])("does not skip for %s", (_name, paths) => {
    expect(previewSkip(event, env, paths)).toBe(false);
  });

  it("does not skip when the event is not pull_request", () => {
    expect(previewSkip(event, { ...env, GITHUB_EVENT_NAME: "workflow_dispatch" }, ["README.md"])).toBe(false);
  });
});

describe("ephemeral Preview workflow docs-only gate", () => {
  const workflow = readFileSync(new URL("../../.github/workflows/ephemeral-preview.yml", import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const changesStart = workflow.indexOf("\n  changes:\n");
  const validateStart = workflow.indexOf("\n  validate:\n");
  const retainStart = workflow.indexOf("\n  retain-delivery-preview:\n");

  it("gives the changes job contents: read and no environment", () => {
    expect(changesStart).toBeGreaterThan(-1);
    expect(validateStart).toBeGreaterThan(changesStart);
    const changes = workflow.slice(changesStart, validateStart);
    expect(changes).toContain("permissions:\n      contents: read");
    expect(changes).not.toContain("environment:");
  });

  it("makes validate need changes with the exact fail-closed if expression", () => {
    expect(validateStart).toBeGreaterThan(-1);
    expect(retainStart).toBeGreaterThan(validateStart);
    const validate = workflow.slice(validateStart, retainStart);
    expect(validate).toContain("needs: changes");
    expect(validate).toContain("!cancelled() && (github.event_name == 'workflow_dispatch' || (github.event.action != 'closed' && !(needs.changes.result == 'success' && needs.changes.outputs.skip_preview == 'true')))");
  });

  it("has no paths or paths-ignore filter in the on block", () => {
    const onBlock = workflow.slice(workflow.indexOf("on:\n"), workflow.indexOf("\npermissions:"));
    expect(onBlock).not.toMatch(/paths(-ignore)?:/);
  });
});
