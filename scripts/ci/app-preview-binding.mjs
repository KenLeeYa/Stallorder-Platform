import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { PREVIEW_BINDING, verifyPreviewConfiguration } from "./delivery-preview-binding.mjs";
import { previewPublicOrigins } from "./delivery-preview-deployment.mjs";

const repo = "KenLeeYa/Stallorder-Platform";
const project = "prj_uoG4FNJIgnF1LdKRiXnfRaieXnUP";
const team = "team_MMfsiG94K9Zy3e6w7Ccc9xY4";
const sha = /^[a-f0-9]{40}$/;
const ref = /^[a-z]{20}$/;

export const PREVIEW_BRANCH_PREFIXES = ["codex/", "ux/", "docs/", "ci/"];

export function appPreviewEvent(event, env) {
  assert.equal(env.GITHUB_EVENT_NAME, "pull_request");
  assert.equal(env.GITHUB_REPOSITORY, repo);
  const pr = event.pull_request;
  assert.equal(pr.head.repo.full_name, repo);
  assert.equal(pr.base.repo.full_name, repo);
  assert.equal(pr.base.ref, "main");
  const customerEntry = pr.number === 478 && pr.head.ref === "feat/app-pwa-customer-entry-20261219";
  const qrLocale = pr.number === 481 && pr.head.ref === "fix/qr-locale-fallback-20261219";
  const offlinePos = pr.number === 479 && pr.head.ref === "feat/app-offline-push-skeleton-20261219";
  const capacitorScaffold = pr.number === 480 && pr.head.ref === "feat/app-capacitor-scaffold-20261219";
  const linePayDisclosure = pr.number === 505 && pr.head.ref === "codex/linepay-disclosure-20261230";
  if (!customerEntry && !offlinePos && !qrLocale && !capacitorScaffold && !linePayDisclosure) {
    assert.match(pr.head.ref, /^(?:codex|ux|docs|ci)\/[A-Za-z0-9][A-Za-z0-9._/-]*$/u);
  }
  assert.equal(env.GITHUB_REPOSITORY_OWNER, "KenLeeYa");
  assert.equal(pr.user.login, env.GITHUB_REPOSITORY_OWNER);
  assert.equal(pr.draft, false);
  assert.match(pr.head.sha, sha);
  assert.match(pr.base.sha, sha);
  assert.match(env.GITHUB_SHA, sha);
  assert.ok(Number.isSafeInteger(pr.number) && pr.number > 0);
  assert.match(env.GITHUB_RUN_ID, /^[1-9][0-9]*$/);
  assert.match(env.GITHUB_RUN_ATTEMPT, /^[1-9][0-9]*$/);
  return {
    reviewedRelease: true,
    head: pr.head.sha,
    base: pr.base.sha,
    branch: pr.head.ref,
    gitBranch: pr.head.ref,
    resource: "pr-" + pr.number + "-app-" + env.GITHUB_RUN_ID + "-" + env.GITHUB_RUN_ATTEMPT,
  };
}

export function ownedBranch(branches, binding) {
  assert.ok(Array.isArray(branches) && branches.length <= 200);
  const matches = branches.filter(branch => branch.name === binding.resource);
  if (matches.length === 0) return null;
  assert.equal(matches.length, 1);
  const branch = matches[0];
  assert.match(branch.id, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
  assert.match(branch.project_ref, ref);
  assert.notEqual(branch.project_ref, PREVIEW_BINDING.parent);
  assert.notEqual(branch.project_ref, PREVIEW_BINDING.project);
  assert.equal(branch.parent_project_ref, PREVIEW_BINDING.parent);
  assert.equal(branch.git_branch, binding.gitBranch);
  assert.equal(branch.is_default, false);
  assert.equal(branch.with_data, false);
  assert.equal(branch.persistent, false);
  return branch;
}

export function appDeployment(d, binding, env) {
  assert.equal(d.id, env.DELIVERY_DEPLOYMENT_ID);
  assert.match(d.id, /^dpl_[A-Za-z0-9]+$/);
  assert.equal(d.projectId, project);
  const owners = [d.teamId, d.ownerId, d.team?.id].filter(value => value !== undefined);
  assert.ok(owners.length > 0 && owners.every(owner => owner === team));
  assert.ok(d.target === null || d.target === "preview");
  assert.equal(d.meta.githubCommitSha, env.GITHUB_SHA);
  assert.equal(d.meta.githubCommitRef, binding.branch);
  assert.equal(d.meta.stallorderPreviewRun, env.GITHUB_RUN_ID);
  assert.equal(d.meta.stallorderPreviewResource, binding.resource);
  return previewPublicOrigins(d.url.startsWith("https://") ? d.url : "https://" + d.url);
}

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

function jsonInput() {
  const bytes = readFileSync(0);
  assert.ok(bytes.length <= 2 * 1024 * 1024);
  return JSON.parse(bytes);
}

function main(mode, env) {
  const binding = appPreviewEvent(JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, "utf8")), env);
  assert.equal(env.SUPABASE_PARENT_PROJECT_REF, PREVIEW_BINDING.parent);
  const input = () => jsonInput();
  if (mode === "source") {
    assert.equal(git("rev-parse", "HEAD"), env.GITHUB_SHA);
    assert.equal(git("rev-parse", "HEAD^1"), binding.base);
    assert.equal(git("rev-parse", "HEAD^2"), binding.head);
    assert.equal(git("rev-parse", "HEAD^{tree}"), git("rev-parse", binding.head + "^{tree}"));
    assert.equal(git("rev-parse", "refs/remotes/origin/" + binding.branch), binding.head);
    console.log(JSON.stringify({ resource: binding.resource, branch: binding.branch, gitBranch: binding.gitBranch }));
  } else if (mode === "branch") {
    const branch = ownedBranch(input(), binding);
    if (branch) console.log(JSON.stringify({
      id: branch.id, project: branch.project_ref,
      ready: branch.preview_project_status === "ACTIVE_HEALTHY"
        && ["ACTIVE_HEALTHY", "MIGRATIONS_FAILED"].includes(branch.status),
    }));
  } else if (mode === "config") {
    assert.match(env.APP_PREVIEW_CHILD, ref);
    assert.notEqual(env.APP_PREVIEW_CHILD, PREVIEW_BINDING.parent);
    verifyPreviewConfiguration(input(), env.APP_PREVIEW_CHILD);
  } else if (mode === "deployment" || mode === "cleanup-deployment") {
    const deployment = input();
    const origin = appDeployment(deployment, binding, env);
    if (mode === "deployment") {
      assert.equal(deployment.readyState, "READY");
      assert.equal(origin, env.DELIVERY_DEPLOYMENT_URL);
    }
    console.log(origin);
  } else assert.fail("Invalid application Preview operation");
}

if (process.argv[1] && process.argv[1].endsWith("app-preview-binding.mjs")) {
  try {
    main(process.argv[2], process.env);
  } catch {
    console.error("APP_PREVIEW_BINDING_REJECTED");
    process.exitCode = 1;
  }
}
