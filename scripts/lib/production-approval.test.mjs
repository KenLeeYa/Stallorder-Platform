import { describe, expect, it } from "vitest";
import {
  createProductionApprovalReceipt,
  createProductionOperationEvidence,
  stableJson,
  validateProductionApprovalReceipt,
  validateProductionOperationEvidence,
} from "./production-approval.mjs";

const NOW = new Date("2026-08-02T00:00:00.000Z");
const COMMIT_SHA = "a".repeat(40);
const TREE_SHA = "b".repeat(40);
const VERIFIED_CI_RUN_ID = "30723323488";

function validReceipt(overrides = {}) {
  return createProductionApprovalReceipt({
    repository: "KenLeeYa/Stallorder-Platform",
    planRunId: "30723323487",
    commitSha: COMMIT_SHA,
    treeSha: TREE_SHA,
    verifiedCiRunId: VERIFIED_CI_RUN_ID,
    operation: "production-migrations",
    parameters: { includeAllMigrations: false },
    requestedBy: "KenLeeYa",
    createdAt: NOW,
    ...overrides,
  });
}

function validMetadata(overrides = {}) {
  return {
    id: 30723323487,
    path: ".github/workflows/production-readiness.yml",
    head_branch: "main",
    head_sha: COMMIT_SHA,
    status: "completed",
    conclusion: "success",
    event: "push",
    actor: { login: "KenLeeYa" },
    created_at: NOW.toISOString(),
    updated_at: new Date(NOW.getTime() + 60_000).toISOString(),
    ...overrides,
  };
}

function validate(receipt = validReceipt(), overrides = {}) {
  return validateProductionApprovalReceipt({
    receipt,
    expected: {
      repository: "KenLeeYa/Stallorder-Platform",
      planRunId: "30723323487",
      commitSha: COMMIT_SHA,
      treeSha: TREE_SHA,
      verifiedCiRunId: VERIFIED_CI_RUN_ID,
      operation: "production-migrations",
      parameters: { includeAllMigrations: false },
      repositoryOwner: "KenLeeYa",
      applyActor: "KenLeeYa",
      ...overrides.expected,
    },
    runMetadata: overrides.runMetadata ?? validMetadata(),
    now: overrides.now ?? new Date("2026-08-02T01:00:00.000Z"),
  });
}

describe("production approval receipts", () => {
  it("creates and validates an immutable receipt bound to the verified main CI run", () => {
    expect(validate()).toMatchObject({
      operation: "production-migrations",
      planRunId: "30723323487",
      commitSha: COMMIT_SHA,
    });
  });

  it("binds an application-only release to its dedicated workflow", () => {
    const receipt = validReceipt({
      operation: "production-application",
      parameters: { databaseChanges: false, edgeFunctionChanges: false },
    });

    expect(validate(receipt, {
      expected: {
        operation: "production-application",
        parameters: { databaseChanges: false, edgeFunctionChanges: false },
      },
      runMetadata: validMetadata({
        path: ".github/workflows/production-application-release.yml",
        event: "workflow_dispatch",
      }),
    })).toMatchObject({ operation: "production-application" });
  });

  it("binds predecessor evidence to a completed successful operation run", () => {
    const evidence = createProductionOperationEvidence({
      repository: "KenLeeYa/Stallorder-Platform",
      runId: "40723323487",
      commitSha: COMMIT_SHA,
      treeSha: TREE_SHA,
      operation: "production-migrations",
      completedBy: "KenLeeYa",
    });
    const expected = {
      repository: "KenLeeYa/Stallorder-Platform",
      runId: "40723323487",
      commitSha: COMMIT_SHA,
      treeSha: TREE_SHA,
      operation: "production-migrations",
      repositoryOwner: "KenLeeYa",
      verifyingActor: "KenLeeYa",
    };
    const runMetadata = validMetadata({
      id: 40723323487,
      path: ".github/workflows/production-readiness.yml",
      event: "workflow_dispatch",
    });

    expect(validateProductionOperationEvidence({
      evidence,
      expected,
      runMetadata,
    })).toMatchObject({
      operation: "production-migrations",
      runId: "40723323487",
    });
    expect(() => validateProductionOperationEvidence({
      evidence: { ...evidence, completed: false },
      expected,
      runMetadata,
    })).toThrow("EVIDENCE_NOT_COMPLETED");
    expect(() => validateProductionOperationEvidence({
      evidence,
      expected,
      runMetadata: { ...runMetadata, conclusion: "failure" },
    })).toThrow("EVIDENCE_RUN_NOT_SUCCESSFUL");
  });

  it("canonicalizes parameters before hashing", () => {
    expect(stableJson({ z: 1, a: { y: true, x: false } })).toBe(
      '{"a":{"x":false,"y":true},"z":1}',
    );
  });

  it("rejects a plan with an invalid or mismatched verified CI run", () => {
    expect(() => validReceipt({ verifiedCiRunId: "not-a-run-id" })).toThrow(
      "VERIFIED_CI_RUN_ID_INVALID",
    );
    expect(() => validate(validReceipt({ verifiedCiRunId: "999" }))).toThrow(
      "PLAN_VERIFIED_CI_RUN_MISMATCH",
    );
  });

  it("rejects modified parameters even when the receipt digest is unchanged", () => {
    const receipt = validReceipt();
    receipt.parameters.includeAllMigrations = true;
    expect(() => validate(receipt)).toThrow("PLAN_PARAMETERS_MISMATCH");
  });

  it("rejects a replay after the 24-hour validity window", () => {
    expect(() =>
      validate(validReceipt(), { now: new Date("2026-08-03T00:00:01.000Z") }),
    ).toThrow("PLAN_EXPIRED");
  });

  it("rejects a plan from another workflow or commit", () => {
    expect(() =>
      validate(validReceipt(), {
        runMetadata: validMetadata({
          path: ".github/workflows/status-page-deploy.yml",
        }),
      }),
    ).toThrow("PLAN_RUN_WORKFLOW_MISMATCH");
    expect(() =>
      validate(validReceipt(), {
        runMetadata: validMetadata({ head_sha: "c".repeat(40) }),
      }),
    ).toThrow("PLAN_RUN_COMMIT_MISMATCH");
  });

  it("requires both the planner and applier to be the repository owner", () => {
    expect(() =>
      validate(validReceipt(), {
        expected: { applyActor: "untrusted-user" },
      }),
    ).toThrow("APPLY_ACTOR_NOT_REPOSITORY_OWNER");
    expect(() =>
      validate(validReceipt({ requestedBy: "untrusted-user" })),
    ).toThrow("PLAN_REQUESTER_NOT_REPOSITORY_OWNER");
  });

  it("requires a completed successful source run", () => {
    expect(() =>
      validate(validReceipt(), {
        runMetadata: validMetadata({ status: "in_progress", conclusion: null }),
      }),
    ).toThrow("PLAN_RUN_NOT_COMPLETED");
  });

  it("accepts a receipt created during a long-running plan", () => {
    const receiptCreatedAt = new Date(NOW.getTime() + 30 * 60_000);
    const receipt = validReceipt({ createdAt: receiptCreatedAt });
    expect(
      validate(receipt, {
        runMetadata: validMetadata({
          updated_at: new Date(NOW.getTime() + 35 * 60_000).toISOString(),
        }),
        now: new Date(NOW.getTime() + 36 * 60_000),
      }),
    ).toMatchObject({ planRunId: "30723323487" });
  });
});
