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

describe("customer entry Preview routing", () => {
  const ref = "feat/app-pwa-customer-entry-20261219";
  const pr = { ...event.pull_request, number: 478, head: { ...event.pull_request.head, ref } };

  it("routes only the exact PR and ref inside the workflow's Ready owner gate", () => {
    const workflow = readFileSync(new URL("../../.github/workflows/ephemeral-preview.yml", import.meta.url), "utf8");
    const line = workflow.split("\n").find(entry => entry.includes("APP_PREVIEW:"));
    expect(line).toContain(`|| (github.event.pull_request.number == 478 && github.head_ref == '${ref}') || (github.event.pull_request.number == 480 && github.head_ref == 'feat/app-capacitor-scaffold-20261219') || (github.event.pull_request.number == 505 && github.head_ref == 'codex/linepay-disclosure-20261230')) && github.event.pull_request.user.login == github.repository_owner && github.event.pull_request.draft == false`);
  });

  it("binds Ready #478 to its own run even when PR389 is missing", () => {
    expect(() => verifyExistingPreview({ parent: PREVIEW_BINDING.parent, branches: [] })).toThrow();
    const app = appPreviewEvent({ pull_request: pr }, env);
    expect(app).toMatchObject({ resource: "pr-478-app-123-2", gitBranch: ref });
    expect(ownedBranch([], app)).toBeNull();
    expect(ownedBranch([{ name: PREVIEW_BINDING.name }], app)).toBeNull();
  });

  it.each([
    { draft: true }, { number: 479 }, { head: { ...pr.head, ref: ref + "-other" } },
    { user: { login: "another-user" } }, { head: { ...pr.head, repo: { full_name: "fork/repo" } } },
    { base: { ...pr.base, ref: "other" } },
  ])("rejects an unapproved variant %j", change => {
    expect(() => appPreviewEvent({ pull_request: { ...pr, ...change } }, env)).toThrow();
  });

  it("does not grant the draft fallback access to delivery resources", () => {
    expect(() => verifyPreviewInvocation({
      repository, event: "pull_request", headRepo: repository, number: pr.number,
      headBranch: ref, baseBranch: "main",
    })).toThrow("unapproved installation source");
  });
});

describe("offline POS and push Preview routing", () => {
  const ref = "feat/app-offline-push-skeleton-20261219";
  const pr = { ...event.pull_request, number: 479, head: { ...event.pull_request.head, ref } };

  it("admits only the exact PR/ref in the workflow with the existing Ready owner gate", () => {
    const workflow = readFileSync(new URL("../../.github/workflows/ephemeral-preview.yml", import.meta.url), "utf8");
    const line = workflow.split("\n").find(entry => entry.includes("APP_PREVIEW:"));
    const exactPairs = [...line.matchAll(/github\.event\.pull_request\.number == (\d+) && github\.head_ref == '([^']+)'/g)]
      .map(match => [Number(match[1]), match[2]]);
    expect(exactPairs).toContainEqual([479, ref]);
    expect(line).toContain("&& github.event.pull_request.user.login == github.repository_owner && github.event.pull_request.draft == false");
  });

  it("binds Ready #479 to only its own data-less run even when PR389 is missing", () => {
    expect(() => verifyExistingPreview({ parent: PREVIEW_BINDING.parent, branches: [] })).toThrow();
    const app = appPreviewEvent({ pull_request: pr }, env);
    expect(app).toMatchObject({ resource: "pr-479-app-123-2", gitBranch: ref, head: headSha, base: baseSha });
    expect(ownedBranch([], app)).toBeNull();
    expect(ownedBranch([{ name: PREVIEW_BINDING.name }], app)).toBeNull();
    const branch = {
      name: app.resource, project_ref: "c".repeat(20),
      id: "7beb0bc1-0bd5-42c1-9f73-83cb10517d83", parent_project_ref: PREVIEW_BINDING.parent,
      git_branch: ref, is_default: false, with_data: false, persistent: false,
    };
    expect(ownedBranch([branch], app)).toEqual(branch);
    for (const alternative of [
      { project_ref: PREVIEW_BINDING.parent }, { project_ref: PREVIEW_BINDING.project },
      { git_branch: "staging" }, { with_data: true }, { is_default: true }, { persistent: true },
    ]) expect(() => ownedBranch([{ ...branch, ...alternative }], app)).toThrow();
  });

  it.each([
    { draft: true }, { number: 478 }, { number: 480 },
    { head: { ...pr.head, ref: ref + "-other" } },
    { head: { ...pr.head, ref: "feat/app-pwa-customer-entry-20261219" } },
    { user: { login: "another-user" } },
    { head: { ...pr.head, repo: { full_name: "fork/repo" } } },
    { base: { ...pr.base, repo: { full_name: "fork/repo" } } },
    { base: { ...pr.base, ref: "staging" } },
    { head: { ...pr.head, sha: "not-a-sha" } },
  ])("rejects an unapproved #479 variant %j", change => {
    expect(() => appPreviewEvent({ pull_request: { ...pr, ...change } }, env)).toThrow();
  });

  it("does not grant fallback access to the PR389 delivery binding", () => {
    expect(() => verifyPreviewInvocation({
      repository, event: "pull_request", headRepo: repository, number: pr.number,
      headBranch: ref, baseBranch: "main",
    })).toThrow("unapproved installation source");
  });
});

describe("QR locale Preview routing", () => {
  const ref = "fix/qr-locale-fallback-20261219";
  const pr = { ...event.pull_request, number: 481, head: { ...event.pull_request.head, ref } };

  it("admits only the exact PR and ref within the workflow's existing Ready owner gate", () => {
    const workflow = readFileSync(new URL("../../.github/workflows/ephemeral-preview.yml", import.meta.url), "utf8");
    const line = workflow.split("\n").find(entry => entry.includes("APP_PREVIEW:"));
    expect(line).toContain(`|| (github.event.pull_request.number == 481 && github.head_ref == '${ref}')`);
    expect(line).toContain("github.event.pull_request.user.login == github.repository_owner && github.event.pull_request.draft == false");
    expect(line).toContain("github.event.pull_request.head.repo.full_name == github.repository && github.event.pull_request.base.repo.full_name == github.repository && github.base_ref == 'main'");
  });

  it("binds Ready #481 to a new run-specific resource rather than existing PR389", () => {
    const app = appPreviewEvent({ pull_request: pr }, env);
    expect(app).toMatchObject({ resource: "pr-481-app-123-2", gitBranch: ref, head: headSha, base: baseSha });
    expect(ownedBranch([], app)).toBeNull();
    expect(ownedBranch([{ name: PREVIEW_BINDING.name }], app)).toBeNull();
    const branch = {
      name: app.resource, project_ref: "c".repeat(20),
      id: "7beb0bc1-0bd5-42c1-9f73-83cb10517d83", parent_project_ref: PREVIEW_BINDING.parent,
      git_branch: app.gitBranch, is_default: false, with_data: false, persistent: false,
    };
    expect(ownedBranch([branch], app)).toEqual(branch);
    for (const change of [
      { project_ref: PREVIEW_BINDING.parent }, { project_ref: PREVIEW_BINDING.project }, { with_data: true },
      { persistent: true }, { is_default: true }, { git_branch: "staging" },
    ]) expect(() => ownedBranch([{ ...branch, ...change }], app)).toThrow();
    expect(ownedBranch([{ ...branch, name: "pr-481-app-123-1" }], app)).toBeNull();
  });

  it.each([
    { draft: true }, { number: 480 }, { head: { ...pr.head, ref: ref + "-other" } },
    { user: { login: "another-user" } }, { head: { ...pr.head, repo: { full_name: "fork/repo" } } },
    { base: { ...pr.base, ref: "staging" } }, { base: { ...pr.base, repo: { full_name: "fork/repo" } } },
    { head: { ...pr.head, sha: "not-a-sha" } },
  ])("rejects an unapproved variant %j", change => {
    expect(() => appPreviewEvent({ pull_request: { ...pr, ...change } }, env)).toThrow();
  });

  it("does not grant #481 fallback access to PR389 delivery resources", () => {
    expect(() => verifyPreviewInvocation({
      repository, event: "pull_request", headRepo: repository, number: pr.number,
      headBranch: ref, baseBranch: "main",
    })).toThrow("unapproved installation source");
  });
});

describe("cumulative exact Preview exceptions", () => {
  const pairs = [
    [478, "feat/app-pwa-customer-entry-20261219"],
    [479, "feat/app-offline-push-skeleton-20261219"],
    [480, "feat/app-capacitor-scaffold-20261219"],
    [481, "fix/qr-locale-fallback-20261219"],
  ];

  it("keeps exactly the authorized pairs in the workflow", () => {
    const workflow = readFileSync(new URL("../../.github/workflows/ephemeral-preview.yml", import.meta.url), "utf8");
    const line = workflow.split("\n").find(entry => entry.includes("APP_PREVIEW:"));
    const exactPairs = [...line.matchAll(/github\.event\.pull_request\.number == (\d+) && github\.head_ref == '([^']+)'/g)]
      .map(match => [Number(match[1]), match[2]])
      .sort((a, b) => a[0] - b[0]);
    expect(exactPairs).toEqual([...pairs, [505, "codex/linepay-disclosure-20261230"]]);
  });

  it("rejects every cross-paired PR/ref and binds each correct pair independently", () => {
    for (const [number, ref] of pairs) {
      for (const [otherNumber, otherRef] of pairs) {
        const candidate = { ...event.pull_request, number, head: { ...event.pull_request.head, ref: otherRef } };
        if (number === otherNumber) {
          expect(appPreviewEvent({ pull_request: candidate }, env)).toMatchObject({ resource: `pr-${number}-app-123-2`, gitBranch: ref });
        } else {
          expect(() => appPreviewEvent({ pull_request: candidate }, env)).toThrow();
        }
      }
    }
    for (const [, otherRef] of pairs) {
      const candidate = { ...event.pull_request, number: 505, head: { ...event.pull_request.head, ref: otherRef } };
      expect(() => appPreviewEvent({ pull_request: candidate }, env)).toThrow();
    }
    const linePay = { ...event.pull_request, number: 505, head: { ...event.pull_request.head, ref: "codex/linepay-disclosure-20261230" } };
    expect(appPreviewEvent({ pull_request: linePay }, env)).toMatchObject({ resource: "pr-505-app-123-2", gitBranch: "codex/linepay-disclosure-20261230" });
  });
});

describe("Capacitor scaffold #480 Preview routing", () => {
  const ref = "feat/app-capacitor-scaffold-20261219";
  const pr = { ...event.pull_request, number: 480, head: { ...event.pull_request.head, ref } };

  it("routes only the exact PR and ref inside the workflow's Ready owner gate", () => {
    const workflow = readFileSync(new URL("../../.github/workflows/ephemeral-preview.yml", import.meta.url), "utf8");
    const line = workflow.split("\n").find(entry => entry.includes("APP_PREVIEW:"));
    expect(line).toContain(`|| (github.event.pull_request.number == 480 && github.head_ref == '${ref}') || (github.event.pull_request.number == 505 && github.head_ref == 'codex/linepay-disclosure-20261230')) && github.event.pull_request.user.login == github.repository_owner && github.event.pull_request.draft == false`);
  });

  it("binds Ready #480 to its own run even when PR389 is missing", () => {
    expect(() => verifyExistingPreview({ parent: PREVIEW_BINDING.parent, branches: [] })).toThrow();
    const app = appPreviewEvent({ pull_request: pr }, env);
    expect(app).toMatchObject({ resource: "pr-480-app-123-2", gitBranch: ref });
    expect(ownedBranch([], app)).toBeNull();
    expect(ownedBranch([{ name: PREVIEW_BINDING.name }], app)).toBeNull();
    const branch = {
      name: app.resource, project_ref: "c".repeat(20),
      id: "7beb0bc1-0bd5-42c1-9f73-83cb10517d83", parent_project_ref: PREVIEW_BINDING.parent,
      git_branch: ref, is_default: false, with_data: false, persistent: false,
    };
    expect(ownedBranch([branch], app)).toEqual(branch);
    for (const alternative of [{ git_branch: "staging" }, { with_data: true }, { is_default: true }, { persistent: true },
      { project_ref: PREVIEW_BINDING.parent }, { project_ref: PREVIEW_BINDING.project }]) {
      expect(() => ownedBranch([{ ...branch, ...alternative }], app)).toThrow();
    }
  });

  it.each([
    { draft: true }, { number: 479 }, { number: 481 }, { head: { ...pr.head, ref: ref + "-other" } },
    { user: { login: "another-user" } }, { head: { ...pr.head, repo: { full_name: "fork/repo" } } },
    { base: { ...pr.base, repo: { full_name: "fork/repo" } } }, { base: { ...pr.base, ref: "other" } },
    { head: { ...pr.head, sha: "not-a-sha" } }, { base: { ...pr.base, sha: "not-a-sha" } },
  ])("rejects an unapproved variant %j", change => {
    expect(() => appPreviewEvent({ pull_request: { ...pr, ...change } }, env)).toThrow();
  });

  it("does not grant #480 access to delivery resources", () => {
    expect(() => verifyPreviewInvocation({
      repository, event: "pull_request", headRepo: repository, number: pr.number,
      headBranch: ref, baseBranch: "main",
    })).toThrow("unapproved installation source");
  });
});

describe("LINE Pay disclosure #505 Preview routing", () => {
  const ref = "codex/linepay-disclosure-20261230";
  const pr = { ...event.pull_request, number: 505, head: { ...event.pull_request.head, ref } };

  it("pins the exact PR and ref within the workflow's existing Ready owner gate", () => {
    const workflow = readFileSync(new URL("../../.github/workflows/ephemeral-preview.yml", import.meta.url), "utf8");
    const line = workflow.split("\n").find(entry => entry.includes("APP_PREVIEW:"));
    expect(line).toContain(`|| (github.event.pull_request.number == 505 && github.head_ref == '${ref}')) && github.event.pull_request.user.login == github.repository_owner && github.event.pull_request.draft == false`);
  });

  it("binds Ready #505 to a new run-specific resource rather than existing PR389", () => {
    expect(() => verifyExistingPreview({ parent: PREVIEW_BINDING.parent, branches: [] })).toThrow();
    const app = appPreviewEvent({ pull_request: pr }, env);
    expect(app).toMatchObject({ resource: "pr-505-app-123-2", gitBranch: ref, head: headSha, base: baseSha });
    expect(ownedBranch([], app)).toBeNull();
    expect(ownedBranch([{ name: PREVIEW_BINDING.name }], app)).toBeNull();
    const branch = {
      name: app.resource, project_ref: "c".repeat(20),
      id: "7beb0bc1-0bd5-42c1-9f73-83cb10517d83", parent_project_ref: PREVIEW_BINDING.parent,
      git_branch: app.gitBranch, is_default: false, with_data: false, persistent: false,
    };
    expect(ownedBranch([branch], app)).toEqual(branch);
    for (const change of [
      { project_ref: PREVIEW_BINDING.parent }, { project_ref: PREVIEW_BINDING.project }, { with_data: true },
      { persistent: true }, { is_default: true }, { git_branch: "staging" },
    ]) expect(() => ownedBranch([{ ...branch, ...change }], app)).toThrow();
    expect(ownedBranch([{ ...branch, name: "pr-505-app-123-1" }], app)).toBeNull();
  });

  it.each([
    { draft: true },
    { user: { login: "another-user" } }, { head: { ...pr.head, repo: { full_name: "fork/repo" } } },
    { base: { ...pr.base, ref: "staging" } }, { base: { ...pr.base, repo: { full_name: "fork/repo" } } },
    { head: { ...pr.head, sha: "not-a-sha" } },
  ])("rejects an unapproved variant %j", change => {
    expect(() => appPreviewEvent({ pull_request: { ...pr, ...change } }, env)).toThrow();
  });

  it("does not grant #505 fallback access to PR389 delivery resources", () => {
    expect(() => verifyPreviewInvocation({
      repository, event: "pull_request", headRepo: repository, number: pr.number,
      headBranch: ref, baseBranch: "main",
    })).toThrow("unapproved installation source");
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
