import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { PREVIEW_BINDING, verifyExistingPreview, verifyPreviewInvocation } from "./delivery-preview-binding.mjs";
import { appDeployment, appPreviewEvent, ownedBranch, PREVIEW_BRANCH_PREFIXES } from "./app-preview-binding.mjs";

const repository = "KenLeeYa/Stallorder-Platform";
const headSha = "a".repeat(40);
const baseSha = "b".repeat(40);
const event = { pull_request: {
  number: 413,
  draft: false,
  user: { login: "KenLeeYa" },
  head: { ref: "codex/dependency-integration-20261123", sha: headSha, repo: { full_name: repository } },
  base: { ref: "main", sha: baseSha, repo: { full_name: repository } },
} };
const env = {
  GITHUB_EVENT_NAME: "pull_request",
  GITHUB_REPOSITORY: repository,
  GITHUB_REPOSITORY_OWNER: "KenLeeYa",
  GITHUB_SHA: "c".repeat(40),
  GITHUB_RUN_ID: "123",
  GITHUB_RUN_ATTEMPT: "2",
  DELIVERY_DEPLOYMENT_ID: "dpl_fixture",
};
const binding = appPreviewEvent(event, env);

describe("retired exact Preview exceptions", () => {
  const retired = [
    [478, "feat/app-pwa-customer-entry-20261219"],
    [479, "feat/app-offline-push-skeleton-20261219"],
    [480, "feat/app-capacitor-scaffold-20261219"],
    [481, "fix/qr-locale-fallback-20261219"],
  ];

  it("keeps no exact PR/ref pairs in the workflow", () => {
    const workflow = readFileSync(new URL("../../.github/workflows/ephemeral-preview.yml", import.meta.url), "utf8");
    const line = workflow.split("\n").find(entry => entry.includes("APP_PREVIEW:"));
    const exactPairs = [...line.matchAll(/github\.event\.pull_request\.number == (\d+) && github\.head_ref == '([^']+)'/g)];
    expect(exactPairs).toEqual([]);
  });

  it.each(retired)("rejects retired exception #%s %s", (number, ref) => {
    const candidate = { ...event.pull_request, number, head: { ...event.pull_request.head, ref } };
    expect(() => appPreviewEvent({ pull_request: candidate }, env)).toThrow();
  });
});

describe("generalized Preview gate", () => {
  it("admits an owner codex PR to main and binds it to its isolated Preview", () => {
    expect(binding).toMatchObject({
      branch: "codex/dependency-integration-20261123",
      gitBranch: "codex/dependency-integration-20261123",
      head: headSha,
      base: baseSha,
      resource: "pr-413-app-123-2",
    });
    expect(binding.reviewedRelease).toBe(true);
  });

  it.each(["codex/x", "ux/x", "docs/x", "ci/x"])("admits allowlisted branch prefix %s", (ref) => {
    const candidate = structuredClone(event);
    candidate.pull_request.head.ref = ref;
    expect(appPreviewEvent(candidate, env).branch).toBe(ref);
  });

  it("rejects a GITHUB_REPOSITORY_OWNER mismatch", () => {
    expect(() => appPreviewEvent(event, { ...env, GITHUB_REPOSITORY_OWNER: "other-owner" })).toThrow();
  });

  it("keeps the workflow APP_PREVIEW prefixes exactly consistent with the exported allowlist", () => {
    const workflow = readFileSync(new URL("../../.github/workflows/ephemeral-preview.yml", import.meta.url), "utf8");
    const line = workflow.split("\n").find((entry) => entry.includes("APP_PREVIEW:"));
    expect(line).toBeTruthy();
    const prefixes = [...line.matchAll(/startsWith\(github\.head_ref,\s*'([^']+)'\)/g)].map((match) => match[1]);
    expect(prefixes).toEqual(PREVIEW_BRANCH_PREFIXES);
    expect(PREVIEW_BRANCH_PREFIXES).toEqual(["codex/", "ux/", "docs/", "ci/"]);
  });

  it.each([
    ["fork head repo", pr => { pr.head.repo.full_name = "other/repo"; }],
    ["fork base repo", pr => { pr.base.repo.full_name = "other/repo"; }],
    ["base not main", pr => { pr.base.ref = "staging"; }],
    ["head branch not codex format", pr => { pr.head.ref = "feature/preview"; }],
    ["author not the repo owner", pr => { pr.user.login = "another-user"; }],
    ["draft PR", pr => { pr.draft = true; }],
    ["malformed SHA", pr => { pr.head.sha = "not-a-sha"; }],
    ["non-allowlisted prefix feat/x", pr => { pr.head.ref = "feat/x"; }],
    ["non-allowlisted prefix fix/x", pr => { pr.head.ref = "fix/x"; }],
    ["non-allowlisted prefix release/x", pr => { pr.head.ref = "release/x"; }],
    ["non-allowlisted branch staging", pr => { pr.head.ref = "staging"; }],
    ["non-allowlisted branch codex-x/y", pr => { pr.head.ref = "codex-x/y"; }],
    ["case-sensitive prefix CODEX/x", pr => { pr.head.ref = "CODEX/x"; }],
    ["case-sensitive prefix Docs/x", pr => { pr.head.ref = "Docs/x"; }],
    ["branch ux without slash", pr => { pr.head.ref = "ux"; }],
    ["branch docs/ with empty name", pr => { pr.head.ref = "docs/"; }],
  ])("rejects %s", (_name, change) => {
    const candidate = structuredClone(event);
    change(candidate.pull_request);
    expect(() => appPreviewEvent(candidate, env)).toThrow();
  });

  it("rejects an event that is not pull_request", () => {
    expect(() => appPreviewEvent(event, { ...env, GITHUB_EVENT_NAME: "workflow_dispatch" })).toThrow();
  });
});

describe("dedicated application Preview", () => {
  it("rejects Primary, borrowed branches, and branches with copied data", () => {
    const branch = {
      name: binding.resource, project_ref: "c".repeat(20),
      id: "7beb0bc1-0bd5-42c1-9f73-83cb10517d83", parent_project_ref: "eyuctbnlvnbnivwasvqr",
      git_branch: binding.branch, is_default: false, with_data: false, persistent: false,
    };
    expect(ownedBranch([branch], binding)).toEqual(branch);
    expect(ownedBranch([{ ...branch, name: "pr-389-oauth-delivery" }], binding)).toBeNull();
    expect(() => ownedBranch([branch, branch], binding)).toThrow();
    for (const alternative of [{ git_branch: "staging" }, { with_data: true }, { is_default: true }, { persistent: true },
      { project_ref: "eyuctbnlvnbnivwasvqr" }, { project_ref: "teunnvfakbfzmodajqjz" }]) {
      expect(() => ownedBranch([{ ...branch, ...alternative }], binding)).toThrow();
    }
  });

  it("binds the deployment to the expected owner, source and run before smoke or cleanup", () => {
    const deployment = {
      id: env.DELIVERY_DEPLOYMENT_ID, projectId: "prj_uoG4FNJIgnF1LdKRiXnfRaieXnUP",
      ownerId: "team_MMfsiG94K9Zy3e6w7Ccc9xY4", target: null,
      url: "stallorder-platform-fixture-ada76145-8663s-projects.vercel.app",
      meta: { githubCommitRef: binding.branch, githubCommitSha: env.GITHUB_SHA,
        stallorderPreviewRun: env.GITHUB_RUN_ID, stallorderPreviewResource: binding.resource },
    };
    expect(appDeployment(deployment, binding, env)).toBe("https://" + deployment.url);
    expect(() => appDeployment({ ...deployment, target: "production" }, binding, env)).toThrow();
    expect(() => appDeployment({ ...deployment, ownerId: "team_other" }, binding, env)).toThrow();
    expect(() => appDeployment({ ...deployment, meta: { ...deployment.meta,
      stallorderPreviewResource: "pr-389" } }, binding, env)).toThrow();
  });
});
