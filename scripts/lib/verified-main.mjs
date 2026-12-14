import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const SHA_PATTERN = /^[0-9a-f]{40}$/u;
const RUN_ID_PATTERN = /^[1-9][0-9]{0,19}$/u;
const REPOSITORY_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/u;
const CI_WORKFLOW_FILE = "ci.yml";
const CI_WORKFLOW_PATH = ".github/workflows/ci.yml";
const PER_PAGE = 100;
const MAX_PAGES = 10;

export function createGitHubJsonFetcher({ apiUrl, token }) {
  if (typeof token !== "string" || !token.trim()) {
    throw gateError("GITHUB_TOKEN_MISSING");
  }
  const baseUrl = String(apiUrl ?? "https://api.github.com").replace(/\/+$/u, "");
  return async function fetchJson(path) {
    let response;
    try {
      response = await fetch(`${baseUrl}${path}`, {
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${token}`,
          "X-GitHub-Api-Version": "2022-11-28",
        },
        signal: AbortSignal.timeout(20_000),
      });
    } catch {
      throw gateError("GITHUB_API_LOOKUP_FAILED");
    }
    if (!response.ok) throw gateError("GITHUB_API_LOOKUP_FAILED");
    try {
      return await response.json();
    } catch {
      throw gateError("GITHUB_API_LOOKUP_FAILED");
    }
  };
}

export async function verifyVerifiedMainCommit({
  repository,
  commitSha,
  fetchJson,
  isAncestorOfMain,
  isAncestorOfCommit,
}) {
  if (typeof repository !== "string" || !REPOSITORY_PATTERN.test(repository)) {
    throw gateError("MAIN_CI_NOT_VERIFIED");
  }
  if (typeof commitSha !== "string" || !SHA_PATTERN.test(commitSha)) {
    throw gateError("MAIN_CI_NOT_VERIFIED");
  }
  if (typeof fetchJson !== "function" || typeof isAncestorOfMain !== "function") {
    throw gateError("MAIN_CI_NOT_VERIFIED");
  }

  let onMain;
  try {
    onMain = await isAncestorOfMain(commitSha);
  } catch {
    throw gateError("MAIN_CI_NOT_VERIFIED");
  }
  if (onMain !== true) throw gateError("COMMIT_NOT_ON_MAIN");

  const verifiedCiRunId = await findSuccessfulMainCiRunId({ repository, commitSha, fetchJson });
  const mergedPrNumber = await findMergedPullRequestNumber({
    repository,
    commitSha,
    fetchJson,
    isAncestorOfCommit,
  });
  return { commitSha, verifiedCiRunId, mergedPrNumber };
}

async function findSuccessfulMainCiRunId({ repository, commitSha, fetchJson }) {
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const path = `/repos/${repository}/actions/workflows/${CI_WORKFLOW_FILE}/runs`
      + `?branch=main&event=push&status=completed&per_page=${PER_PAGE}&page=${page}`;
    let payload;
    try {
      payload = await fetchJson(path);
    } catch {
      throw gateError("MAIN_CI_LOOKUP_FAILED");
    }
    if (!payload || !Array.isArray(payload.workflow_runs)) {
      throw gateError("MAIN_CI_LOOKUP_FAILED");
    }
    if (!Number.isSafeInteger(payload.total_count) || payload.total_count < 0) {
      throw gateError("MAIN_CI_LOOKUP_FAILED");
    }
    for (const run of payload.workflow_runs) {
      if (isSuccessfulMainCiRun(run, commitSha)) return String(run.id);
    }
    if (payload.total_count <= page * PER_PAGE) {
      throw gateError("MAIN_CI_NOT_VERIFIED");
    }
  }
  throw gateError("MAIN_CI_NOT_VERIFIED");
}

function isSuccessfulMainCiRun(run, commitSha) {
  if (!run || typeof run !== "object") return false;
  if (!RUN_ID_PATTERN.test(String(run.id))) return false;
  if (run.path != null && run.path !== CI_WORKFLOW_PATH) return false;
  return run.head_sha === commitSha
    && run.head_branch === "main"
    && run.event === "push"
    && run.status === "completed"
    && run.conclusion === "success";
}

async function findMergedPullRequestNumber({ repository, commitSha, fetchJson, isAncestorOfCommit }) {
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const path = `/repos/${repository}/commits/${commitSha}/pulls?per_page=${PER_PAGE}&page=${page}`;
    let payload;
    try {
      payload = await fetchJson(path);
    } catch {
      throw gateError("MERGED_PR_LOOKUP_FAILED");
    }
    if (!Array.isArray(payload)) throw gateError("MERGED_PR_LOOKUP_FAILED");
    for (const pullRequest of payload) {
      if (await isMergedMainPullRequest(pullRequest, commitSha, isAncestorOfCommit)) {
        return pullRequest.number ?? null;
      }
    }
    if (payload.length < PER_PAGE) throw gateError("MERGED_PR_NOT_FOUND");
  }
  throw gateError("MERGED_PR_NOT_FOUND");
}

async function isMergedMainPullRequest(pullRequest, commitSha, isAncestorOfCommit) {
  if (!pullRequest || typeof pullRequest !== "object") return false;
  if (pullRequest.base?.ref !== "main") return false;
  if (!pullRequest.merged_at) return false;
  if (pullRequest.merge_commit_sha === commitSha) return true;
  if (typeof isAncestorOfCommit !== "function") return false;
  if (typeof pullRequest.merge_commit_sha !== "string"
    || !SHA_PATTERN.test(pullRequest.merge_commit_sha)) {
    return false;
  }
  let contained;
  try {
    contained = await isAncestorOfCommit(commitSha, pullRequest.merge_commit_sha);
  } catch {
    throw gateError("MAIN_CI_NOT_VERIFIED");
  }
  return contained === true;
}

export function gitFetchMain() {
  try {
    execFileSync("git", ["fetch", "--no-tags", "origin", "main"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    throw gateError("MAIN_CI_NOT_VERIFIED");
  }
}

export function gitIsAncestor(ancestor, descendant) {
  try {
    execFileSync("git", ["merge-base", "--is-ancestor", ancestor, descendant], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return true;
  } catch (error) {
    if (error?.status === 1) return false;
    throw gateError("MAIN_CI_NOT_VERIFIED");
  }
}

function requiredEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) throw gateError(`${name}_MISSING`);
  return value;
}

function gateError(code) {
  return new Error(code);
}

async function main() {
  const repository = requiredEnv("GITHUB_REPOSITORY");
  const commitSha = requiredEnv("GITHUB_SHA");
  const token = requiredEnv("GITHUB_TOKEN");
  const apiUrl = process.env.GITHUB_API_URL?.trim() || "https://api.github.com";
  const result = await verifyVerifiedMainCommit({
    repository,
    commitSha,
    fetchJson: createGitHubJsonFetcher({ apiUrl, token }),
    isAncestorOfMain: async (sha) => {
      gitFetchMain();
      return gitIsAncestor(sha, "origin/main");
    },
    isAncestorOfCommit: async (ancestor, descendant) => gitIsAncestor(ancestor, descendant),
  });
  console.log(JSON.stringify({
    event: "verified_main_ci",
    commitSha: result.commitSha,
    verifiedCiRunId: result.verifiedCiRunId,
    mergedPrNumber: result.mergedPrNumber,
  }));
}

const invokedAsScript = process.argv[1]
  && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invokedAsScript) {
  try {
    await main();
  } catch (error) {
    const message = error instanceof Error ? error.message : "MAIN_CI_NOT_VERIFIED";
    const reason = /^[A-Z0-9_]+$/u.test(message) ? message : "MAIN_CI_NOT_VERIFIED";
    console.error(JSON.stringify({ event: "verified_main_ci_failed", reason }));
    process.exitCode = 1;
  }
}
