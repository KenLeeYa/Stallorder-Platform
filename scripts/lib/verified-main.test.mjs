import { describe, expect, it } from "vitest";
import { verifyVerifiedMainCommit } from "./verified-main.mjs";

const COMMIT_SHA = "a".repeat(40);
const MERGE_SHA = "d".repeat(40);
const RUN_ID = 987654321;

function successfulRun(overrides = {}) {
  return {
    id: RUN_ID,
    path: ".github/workflows/ci.yml",
    head_sha: COMMIT_SHA,
    head_branch: "main",
    event: "push",
    status: "completed",
    conclusion: "success",
    ...overrides,
  };
}

function mergedPullRequest(overrides = {}) {
  return {
    number: 321,
    merged_at: "2026-12-11T00:00:00Z",
    merge_commit_sha: COMMIT_SHA,
    base: { ref: "main" },
    ...overrides,
  };
}

function stubFetchJson({ runs = [successfulRun()], pulls = [mergedPullRequest()], failRuns = false, failPulls = false } = {}) {
  return async (path) => {
    if (path.includes("/actions/workflows/")) {
      if (failRuns) throw new Error("boom");
      return { total_count: runs.length, workflow_runs: runs };
    }
    if (path.includes("/pulls")) {
      if (failPulls) throw new Error("boom");
      return pulls;
    }
    throw new Error(`unexpected path ${path}`);
  };
}

function verify(overrides = {}) {
  return verifyVerifiedMainCommit({
    repository: "KenLeeYa/Stallorder-Platform",
    commitSha: COMMIT_SHA,
    fetchJson: stubFetchJson(),
    isAncestorOfMain: async () => true,
    isAncestorOfCommit: async () => false,
    ...overrides,
  });
}

describe("verified main CI gate", () => {
  it("accepts a main-ancestor commit with successful main CI and a merged PR", async () => {
    await expect(verify()).resolves.toEqual({
      commitSha: COMMIT_SHA,
      verifiedCiRunId: String(RUN_ID),
      mergedPrNumber: 321,
    });
  });

  it("accepts a commit contained in the merged PR merge commit", async () => {
    const result = await verify({
      fetchJson: stubFetchJson({
        pulls: [mergedPullRequest({ merge_commit_sha: MERGE_SHA })],
      }),
      isAncestorOfCommit: async (ancestor, descendant) => ancestor === COMMIT_SHA && descendant === MERGE_SHA,
    });
    expect(result.verifiedCiRunId).toBe(String(RUN_ID));
  });

  it("rejects a commit that is not on main without calling the API", async () => {
    let called = false;
    await expect(verify({
      fetchJson: async () => { called = true; return {}; },
      isAncestorOfMain: async () => false,
    })).rejects.toThrow("COMMIT_NOT_ON_MAIN");
    expect(called).toBe(false);
  });

  it("rejects when the main CI run is missing", async () => {
    await expect(verify({
      fetchJson: stubFetchJson({ runs: [] }),
    })).rejects.toThrow("MAIN_CI_NOT_VERIFIED");
  });

  it("rejects when the main CI run failed", async () => {
    await expect(verify({
      fetchJson: stubFetchJson({ runs: [successfulRun({ conclusion: "failure" })] }),
    })).rejects.toThrow("MAIN_CI_NOT_VERIFIED");
  });

  it("rejects when the main CI run has not completed", async () => {
    await expect(verify({
      fetchJson: stubFetchJson({ runs: [successfulRun({ status: "in_progress", conclusion: null })] }),
    })).rejects.toThrow("MAIN_CI_NOT_VERIFIED");
  });

  it("rejects runs from another branch, event, or commit", async () => {
    await expect(verify({
      fetchJson: stubFetchJson({ runs: [successfulRun({ head_branch: "staging" })] }),
    })).rejects.toThrow("MAIN_CI_NOT_VERIFIED");
    await expect(verify({
      fetchJson: stubFetchJson({ runs: [successfulRun({ event: "pull_request" })] }),
    })).rejects.toThrow("MAIN_CI_NOT_VERIFIED");
    await expect(verify({
      fetchJson: stubFetchJson({ runs: [successfulRun({ head_sha: "e".repeat(40) })] }),
    })).rejects.toThrow("MAIN_CI_NOT_VERIFIED");
  });

  it("rejects when no merged PR reached main", async () => {
    await expect(verify({
      fetchJson: stubFetchJson({ pulls: [] }),
    })).rejects.toThrow("MERGED_PR_NOT_FOUND");
    await expect(verify({
      fetchJson: stubFetchJson({ pulls: [mergedPullRequest({ merged_at: null })] }),
    })).rejects.toThrow("MERGED_PR_NOT_FOUND");
    await expect(verify({
      fetchJson: stubFetchJson({ pulls: [mergedPullRequest({ base: { ref: "staging" } })] }),
    })).rejects.toThrow("MERGED_PR_NOT_FOUND");
    await expect(verify({
      fetchJson: stubFetchJson({ pulls: [mergedPullRequest({ merge_commit_sha: MERGE_SHA })] }),
    })).rejects.toThrow("MERGED_PR_NOT_FOUND");
  });

  it("fails closed on GitHub API errors", async () => {
    await expect(verify({
      fetchJson: stubFetchJson({ failRuns: true }),
    })).rejects.toThrow("MAIN_CI_LOOKUP_FAILED");
    await expect(verify({
      fetchJson: stubFetchJson({ failPulls: true }),
    })).rejects.toThrow("MERGED_PR_LOOKUP_FAILED");
  });
});
