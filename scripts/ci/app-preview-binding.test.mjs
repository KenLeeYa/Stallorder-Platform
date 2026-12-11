import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { appDeployment, appPreviewEvent, ownedBranch, verifyDepsAuditDiff, verifyDocsRuntimeSource, verifyPayloadContent } from "./app-preview-binding.mjs";
import { verifyPreviewInvocation } from "./delivery-preview-binding.mjs";

const repository = "KenLeeYa/Stallorder-Platform";
const headSha = "a".repeat(40);
const event = { pull_request: {
  number: 413,
  head: { ref: "codex/dependency-integration-20261123", sha: headSha, repo: { full_name: repository } },
  base: { ref: "staging", sha: "04c6c4678767ad23b2f2d4acbed7157b01250e1b", repo: { full_name: repository } },
} };
const env = {
  GITHUB_EVENT_NAME: "pull_request",
  GITHUB_REPOSITORY: repository,
  GITHUB_SHA: "b".repeat(40),
  GITHUB_RUN_ID: "123",
  GITHUB_RUN_ATTEMPT: "2",
  DELIVERY_DEPLOYMENT_ID: "dpl_fixture",
};
const binding = appPreviewEvent(event, env);

const docsBranch = "codex/docs-production-runtime-secrets-20261203";
const controlBranch = "codex/docs-runtime-448-controls";
const controlBase = "a75b5f43ad9e20bc1d7e3c93bf9e4cbf5a3ba22c";
const promotionBase = "e3f3082c4e6a35910b272bea31087f9a80d76778";
const docsEnv = { ...env, DOCS_RUNTIME_CONTROL_HEAD: headSha, DOCS_RUNTIME_PR448_HEAD: headSha,
  DOCS_RUNTIME_PR448_BASE: "c".repeat(40), DOCS_RUNTIME_PROMOTION_HEAD: headSha };

describe.each([
  [454, controlBranch, "staging", controlBase, controlBranch],
  [448, docsBranch, "staging", docsEnv.DOCS_RUNTIME_PR448_BASE, docsBranch],
  [455, "staging", "main", promotionBase, docsBranch],
])("runtime documentation Preview PR %i", (number, branch, base, baseSha, previewBranch) => {
  function request() {
    return { pull_request: { number, head: { ref: branch, sha: headSha, repo: { full_name: repository } },
      base: { ref: base, sha: baseSha, repo: { full_name: repository } } } };
  }
  it("binds the exact source to its isolated Preview", () => {
    expect(appPreviewEvent(request(), docsEnv)).toMatchObject({ branch, gitBranch: previewBranch, head: headSha, base: baseSha });
  });
  it.each([
    ["wrong PR", pr => { pr.number = 999; }],
    ["fork", pr => { pr.head.repo.full_name = "other/repo"; }],
    ["wrong base repository", pr => { pr.base.repo.full_name = "other/repo"; }],
    ["wrong head", pr => { pr.head.sha = env.GITHUB_SHA; }],
    ["wrong base", pr => { pr.base.sha = env.GITHUB_SHA; }],
    ["wrong branch", pr => { pr.head.ref = "other"; }],
    ["wrong target", pr => { pr.base.ref = "other"; }],
  ])("rejects %s", (_name, change) => {
    const input = request();
    change(input.pull_request);
    expect(() => appPreviewEvent(input, docsEnv)).toThrow();
  });
  it("cannot use the shared delivery Preview", () => {
    expect(() => verifyPreviewInvocation({ repository, headRepo: repository, event: "pull_request",
      number, headBranch: branch, baseBranch: base, baseSha, headSha })).toThrow();
  });
});

describe("reviewed Git objects", () => {
  let cwd, before, reviewed, tampered, extra;
  const path = "docs/PRODUCTION_ENVIRONMENT_VARIABLES.md";
  function git(args, input) {
    return execFileSync("git", args, { cwd, input, encoding: "utf8" }).trim();
  }
  function tree(blob, extraPath) {
    const nested = git(["mktree", "--missing"], `100644 blob ${blob}\tPRODUCTION_ENVIRONMENT_VARIABLES.md\n`);
    return git(["mktree", "--missing"], `040000 tree ${nested}\tdocs\n` + (extraPath ? `100644 blob ${blob}\tvercel.json\n` : ""));
  }
  beforeAll(() => {
    cwd = mkdtempSync(join(tmpdir(), "runtime-binding-"));
    git(["init", "--quiet"]);
    before = tree(git(["hash-object", "-w", "--stdin"], "previous\n"));
    // A tree entry can address the owner's reviewed blob without copying the document into the fixture.
    reviewed = tree("49dac0f4217fe6866f3cfe5a8afa95ceb1b62a0d");
    tampered = tree(git(["hash-object", "-w", "--stdin"], "different\n"));
    extra = tree("49dac0f4217fe6866f3cfe5a8afa95ceb1b62a0d", true);
  });
  afterAll(() => { if (cwd) rmSync(cwd, { recursive: true, force: true }); });
  function verifyDocs(head, pinnedTree = head, base = before) {
    verifyDocsRuntimeSource({ branch: docsBranch, base, head },
      { DOCS_RUNTIME_CONTROL_TREE: before, DOCS_RUNTIME_PR448_TREE: pinnedTree }, cwd);
  }
  it("accepts only the approved document after the control tree", () => {
    expect(() => verifyDocs(reviewed)).not.toThrow();
    expect(() => verifyDocs(tampered)).toThrow();
    expect(() => verifyDocs(extra)).toThrow();
    expect(() => verifyDocs(reviewed, tampered)).toThrow();
    expect(() => verifyDocs(reviewed, reviewed, tampered)).toThrow();
  });
  it("compares payload content across unrelated revisions and rejects altered or missing entries", () => {
    // Separate tree objects have no commit ancestry and differ outside the payload.
    expect(() => verifyPayloadContent(reviewed, extra, [path], cwd)).not.toThrow();
    expect(() => verifyPayloadContent(reviewed, tampered, [path], cwd)).toThrow();
    expect(() => verifyPayloadContent(reviewed, tampered, ["missing"], cwd)).toThrow();
  });
});

describe("dedicated application Preview", () => {
  it("admits a direct-to-main PR only for its exact reviewed source tuple", () => {
    const pr = structuredClone(event);
    pr.pull_request.base.ref = "main";
    const { number, base, head } = pr.pull_request;
    const pinned = { ...env, REVIEWED_PREVIEW_SOURCE: [number, base.sha, head.sha].join(":") };
    expect(appPreviewEvent(pr, pinned).reviewedRelease).toBe(true);
    expect(() => appPreviewEvent(pr, env)).toThrow();
    pr.pull_request.head.sha = "c".repeat(40);
    expect(() => appPreviewEvent(pr, pinned)).toThrow();
  });

  const depsBranch = "codex/deps-audit-447-staging";
  const depsEnv = { ...env, DEPS_AUDIT_PR452_HEAD: headSha, DEPS_AUDIT_PROMOTION_PR: "453", DEPS_AUDIT_PROMOTION_HEAD: headSha };
  const depsCases = [
    [452, depsBranch, "staging", "91f3d795b7bb927cf5fc40c926f5b442767e3aa5"],
    [453, "staging", "main", "22dd1251fa04fa909f72532aa5ce9255934db404"],
  ];

  describe.each(depsCases)("dependency audit PR %i", (number, branch, base, baseSha) => {
    function request() {
      const pr = structuredClone(event.pull_request);
      pr.number = number;
      Object.assign(pr.head, { ref: branch });
      Object.assign(pr.base, { ref: base, sha: baseSha });
      return pr;
    }

    it("binds the reviewed source and a dedicated Preview Git branch", () => {
      expect(appPreviewEvent({ pull_request: request() }, depsEnv)).toMatchObject({ gitBranch: depsBranch, branch, base: baseSha, head: headSha });
      expect(() => appPreviewEvent({ pull_request: request() }, env)).toThrow();
    });

    it.each([
      ["head SHA", pr => { pr.head.sha = env.GITHUB_SHA; }],
      ["base SHA", pr => { pr.base.sha = env.GITHUB_SHA; }],
      ["target branch", pr => { pr.base.ref = "elsewhere"; }],
      ["source branch", pr => { pr.head.ref = "elsewhere"; }],
      ["PR number", pr => { pr.number = 999; }],
      ["fork source", pr => { pr.head.repo.full_name = "fork/Stallorder-Platform"; }],
    ])("rejects a different %s", (_field, mutate) => {
      const pr = request();
      mutate(pr);
      expect(() => appPreviewEvent({ pull_request: pr }, depsEnv)).toThrow();
    });

    it("cannot fall back to the shared delivery resource", () => {
      const invocation = { repository, headRepo: repository, event: "pull_request", number,
        headBranch: branch, baseBranch: base, headSha, depsPromotionPr: "453", depsPromotionHead: headSha };
      expect(() => verifyPreviewInvocation(invocation)).toThrow();
      if (branch === "staging") {
        expect(() => verifyPreviewInvocation({ ...invocation, number: 999 })).toThrow();
        expect(() => verifyPreviewInvocation({ ...invocation, headSha: env.GITHUB_SHA })).toThrow();
        expect(() => verifyPreviewInvocation({ ...invocation, number: 999, depsPromotionPr: undefined,
          depsPromotionHead: undefined, includesDepsPayload: true })).toThrow();
      }
    });
  });

  describe("dependency audit file and tree binding", () => {
    const product = ["docs/ARCHITECTURE_AND_FEATURE_CHANGELOG.md", "package-lock.json", "package.json", "scripts/dependency-security.test.mjs"];
    const controls = [".github/workflows/ephemeral-preview.yml", "scripts/ci/app-preview-binding.mjs",
      "scripts/ci/app-preview-binding.test.mjs", "scripts/ci/delivery-preview-binding.mjs"];
    it("accepts the pinned tree with the reviewed payload and Preview controls", () => {
      expect(() => verifyDepsAuditDiff(headSha, headSha, product, controls)).not.toThrow();
    });
    it.each([
      ["wrong tree", env.GITHUB_SHA, product, controls],
      ["missing pin", undefined, product, controls],
      ["extra payload file", headSha, [...product, "vercel.json"], controls],
      ["missing payload file", headSha, product.slice(1), controls],
      ["extra control file", headSha, product, [...controls, "supabase/extra.sql"]],
      ["dependency edit after the reviewed payload", headSha, product, [...controls, "package-lock.json"]],
    ])("rejects %s", (_reason, tree, payloadFiles, controlFiles) => {
      expect(() => verifyDepsAuditDiff(headSha, tree, payloadFiles, controlFiles)).toThrow();
    });
  });

  it.each([
    [417, "codex/pr365-menu-search", "staging", "d59f693fa4d6273f30b3bb8de08ad28f7cb4dddc", "codex/pr365-menu-search"],
    [423, "staging", "main", "0079effa188847f2d3c832c8413e59b82ba5689c", "codex/pr423-menu-search-preview"],
    [421, "codex/recovery-loader-fix", "staging", "e94890556e37dc0afbaffcacb0a1176ad26213af", "codex/recovery-loader-fix"],
    [422, "staging", "main", "bdd968cf3fceb6d392e003e32d8f602f633f7541", "codex/pr422-recovery-preview"],
  ])("binds PR %i to its source and isolated branch", (number, head, base, sha, gitBranch) => {
    const input = structuredClone(event);
    input.pull_request.number = number;
    input.pull_request.head.ref = head;
    Object.assign(input.pull_request.base, { ref: base, sha });
    expect(appPreviewEvent(input, env)).toMatchObject({ gitBranch, resource: `pr-${number}-app-123-2` });
    input.pull_request.base.sha = "c".repeat(40);
    expect(() => appPreviewEvent(input, env)).toThrow();
  });

  it.each([
    [436, "codex/webprnt-next-ticket-20261128", "staging", "13a18caa5fd9914de52a49c518f67b514a5f3755", "codex/webprnt-next-ticket-20261128"],
    [437, "staging", "main", "7a0c7867e3e076558b1f23e162f047a0f04a7792", "codex/webprnt-next-ticket-promotion-20261128"],
  ])("requires the pinned next-ticket head and base for PR %i", (number, branch, base, sha, gitBranch) => {
    const candidate = structuredClone(event);
    Object.assign(candidate.pull_request, { number });
    candidate.pull_request.head.ref = branch;
    Object.assign(candidate.pull_request.base, { ref: base, sha });
    const pinned = { ...env, WEBPRNT_NEXT_PR436_HEAD: headSha, WEBPRNT_NEXT_PROMOTION_PR: "437", WEBPRNT_NEXT_PROMOTION_HEAD: headSha };
    expect(appPreviewEvent(candidate, pinned).gitBranch).toBe(gitBranch);
    expect(() => appPreviewEvent(candidate, env)).toThrow();
    candidate.pull_request.base.sha = headSha;
    expect(() => appPreviewEvent(candidate, pinned)).toThrow();
  });

  it.each([
    [432, "codex/web-catalog-after-print-20261127", "staging", "3a31fbfdf9a7ea35cdc916089c917cbd46283624", "codex/web-catalog-after-print-20261127"],
    [435, "staging", "main", "a55e5ff8795d539d24d1ac27299e2157b78e4059", "codex/web-catalog-promotion-20261128"],
  ])("requires the pinned catalog head and base for PR %i", (number, branch, base, sha, gitBranch) => {
    const candidate = structuredClone(event);
    Object.assign(candidate.pull_request, { number });
    candidate.pull_request.head.ref = branch;
    Object.assign(candidate.pull_request.base, { ref: base, sha });
    const pinned = { ...env, WEB_CATALOG_PR432_HEAD: headSha, WEB_CATALOG_PROMOTION_PR: "435", WEB_CATALOG_PROMOTION_HEAD: headSha };
    expect(appPreviewEvent(candidate, pinned).gitBranch).toBe(gitBranch);
    expect(() => appPreviewEvent(candidate, env)).toThrow();
    candidate.pull_request.base.sha = headSha;
    expect(() => appPreviewEvent(candidate, pinned)).toThrow();
  });

  it.each([
    [433, "codex/webprnt-claim-20261128", "staging", "63557efdc7523a296e760f931fe97b29326892ff", "codex/webprnt-claim-20261128"],
    [434, "staging", "main", "dc752e718a1a04c096637c8d39757aa8eb062bfa", "codex/webprnt-claim-promotion-20261128"],
  ])("requires the pinned WebPRNT head and base for PR %i", (number, branch, base, sha, gitBranch) => {
    const candidate = structuredClone(event);
    Object.assign(candidate.pull_request, { number });
    candidate.pull_request.head.ref = branch;
    Object.assign(candidate.pull_request.base, { ref: base, sha });
    const pinned = { ...env, WEBPRNT_CLAIM_PR433_HEAD: headSha, WEBPRNT_CLAIM_PROMOTION_PR: "434", WEBPRNT_CLAIM_PROMOTION_HEAD: headSha };
    expect(appPreviewEvent(candidate, pinned).gitBranch).toBe(gitBranch);
    expect(() => appPreviewEvent(candidate, env)).toThrow();
    candidate.pull_request.base.sha = headSha;
    expect(() => appPreviewEvent(candidate, pinned)).toThrow();
  });

  it("binds the print deferral to the reviewed head and staging baseline", () => {
    const candidate = structuredClone(event);
    candidate.pull_request.number = 425;
    candidate.pull_request.head.ref = "codex/hold-print-424-20261127";
    candidate.pull_request.base.sha = "62f473c9c5779117875668716d7aa75b913eba74";
    const pinned = { ...env, HOLD_PRINT_PR425_HEAD: headSha };
    expect(appPreviewEvent(candidate, pinned).gitBranch).toBe(candidate.pull_request.head.ref);
    expect(() => appPreviewEvent(candidate, env)).toThrow();
    expect(() => appPreviewEvent(candidate, { ...pinned, HOLD_PRINT_PR425_HEAD: env.GITHUB_SHA })).toThrow();
    candidate.pull_request.base.sha = env.GITHUB_SHA;
    expect(() => appPreviewEvent(candidate, pinned)).toThrow();
  });

  it("requires the registered checkout hotfix head, PR, branch and Staging revision", () => {
    const candidate = structuredClone(event);
    candidate.pull_request.number = 429;
    candidate.pull_request.head.ref = "codex/checkout-print-hotfix-20261127";
    candidate.pull_request.base.sha = "434e798642b1d6c56a55e7bfae4c1e31f0490a98";
    const registered = { ...env, CHECKOUT_PRINT_PR429_HEAD: headSha };
    expect(appPreviewEvent(candidate, registered).gitBranch).toBe(candidate.pull_request.head.ref);
    expect(() => appPreviewEvent(candidate, env)).toThrow();
    for (const alter of [
      pr => { pr.number++; },
      pr => { pr.head.ref = "staging"; },
      pr => { pr.head.sha = env.GITHUB_SHA; },
      pr => { pr.base.ref = "main"; },
      pr => { pr.base.sha = env.GITHUB_SHA; },
    ]) {
      const wrong = structuredClone(candidate);
      alter(wrong.pull_request);
      expect(() => appPreviewEvent(wrong, registered)).toThrow();
    }
  });

  it("requires the separately registered web application PR, revision and base", () => {
    const candidate = structuredClone(event);
    Object.assign(candidate.pull_request, { number: 426 });
    candidate.pull_request.head.ref = "codex/web-shared-contracts-20261127";
    const registered = { ...env, WEB_APPLICATIONS_PR426_HEAD: headSha, WEB_APPLICATIONS_PR426_BASE: candidate.pull_request.base.sha };
    expect(appPreviewEvent(candidate, registered).gitBranch).toBe(candidate.pull_request.head.ref);
    expect(() => appPreviewEvent(candidate, env)).toThrow();
    expect(() => appPreviewEvent(candidate, { ...registered, WEB_APPLICATIONS_PR426_BASE: headSha })).toThrow();
    const promotion = structuredClone(candidate);
    Object.assign(promotion.pull_request, { number: 428 });
    promotion.pull_request.head.ref = "staging";
    Object.assign(promotion.pull_request.base, { ref: "main", sha: "750d205f9a9338bdb3c04dedc2fdbd3272862359" });
    const pinned = { ...env, WEB_APPLICATIONS_PROMOTION_PR: "428", WEB_APPLICATIONS_PROMOTION_HEAD: headSha };
    expect(appPreviewEvent(promotion, pinned).gitBranch).toBe("codex/pr428-web-applications-preview");
    expect(() => appPreviewEvent(promotion, { ...pinned, WEB_APPLICATIONS_PROMOTION_PR: "429" })).toThrow();
    expect(() => appPreviewEvent(promotion, { ...pinned, WEB_APPLICATIONS_PROMOTION_HEAD: env.GITHUB_SHA })).toThrow();
  });

  it("admits only the pinned integration PR and exact base", () => {
    expect(binding.resource).toBe("pr-413-app-123-2");
    for (const field of ["number", "base", "head"]) {
      const candidate = structuredClone(event);
      if (field === "number") candidate.pull_request.number = 414;
      else candidate.pull_request[field].sha = "c".repeat(40);
      if (field === "head") candidate.pull_request.head.repo.full_name = "other/repository";
      expect(() => appPreviewEvent(candidate, env)).toThrow();
    }
    expect(() => appPreviewEvent(event, { ...env, GITHUB_EVENT_NAME: "workflow_dispatch" })).toThrow();
  });

  it("keeps the promotion source and Supabase Git binding distinct", () => {
    const promotion = structuredClone(event);
    Object.assign(promotion.pull_request, { number: 414 });
    Object.assign(promotion.pull_request.head, { ref: "staging" });
    Object.assign(promotion.pull_request.base, { ref: "main", sha: "bf42bdfb10974d8fe57ef3509d2d3dd4d7cef4fa" });
    const expected = appPreviewEvent(promotion, env);
    expect(expected).toMatchObject({ branch: "staging", gitBranch: "codex/preview-pr-414-20261123", resource: "pr-414-app-123-2" });
    const repair = structuredClone(promotion);
    repair.pull_request.number = 415;
    repair.pull_request.head.ref = "codex/app-release-recovery-20261123";
    Object.assign(repair.pull_request.base, { ref: "staging", sha: "6c7c0524c4e75b2dc06295e2f90303fee4a629f2" });
    expect(appPreviewEvent(repair, env)).toMatchObject({ gitBranch: repair.pull_request.head.ref, resource: "pr-415-app-123-2" });
    promotion.pull_request.number = 416;
    expect(() => appPreviewEvent(promotion, env)).toThrow();
  });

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
