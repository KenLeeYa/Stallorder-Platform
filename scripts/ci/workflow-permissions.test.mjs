import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");
const workflowsDir = join(root, ".github", "workflows");
const files = readdirSync(workflowsDir)
  .filter((name) => name.endsWith(".yml"))
  .sort();
const contents = new Map(
  files.map((name) => [
    name,
    readFileSync(join(workflowsDir, name), "utf8").replace(/\r\n/g, "\n"),
  ]),
);

const actionsReadAllowList = [
  "production-application-release.yml",
  "production-readiness.yml",
  "production-delivery-edge-rehearsal.yml",
  "production-delivery-edge-restore.yml",
  "production-delivery-evidence.yml",
  "production-public-order-secret-recovery.yml",
  "status-page-deploy.yml",
];

const pullRequestsReadAllowList = [
  "production-application-release.yml",
  "production-readiness.yml",
  "status-page-deploy.yml",
  "production-public-order-secret-recovery.yml",
  "weekly-report.yml",
];

function topLevelPermissions(text) {
  const match = text.match(/^permissions:\n((?: {2}[^\n]*(?:\n|$))+)/m);
  if (!match) return null;
  return match[1]
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function jobSection(text, job) {
  const start = text.search(new RegExp("^  " + job + ":$", "m"));
  if (start < 0) return "";
  const after = text.slice(start + 1);
  const next = after.match(/\n  [A-Za-z0-9_-]+:\n/);
  return next ? after.slice(0, next.index + 1) : after;
}

function checkoutSlices(text) {
  const slices = [];
  const pattern = /actions\/checkout/g;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    const rest = text.slice(match.index);
    const next = rest.slice(1).search(/\n {6}- /);
    slices.push(next >= 0 ? rest.slice(0, next + 1) : rest);
  }
  return slices;
}

describe("workflow permissions", () => {
  it("gives every workflow a top-level permissions block", () => {
    for (const name of files) {
      const permissions = topLevelPermissions(contents.get(name));
      expect(permissions, name).not.toBeNull();
      expect(permissions.length, name).toBeGreaterThan(0);
    }
  });

  it("contains no broad or removed permissions", () => {
    for (const name of files) {
      const text = contents.get(name);
      expect(text, name).not.toContain("write-all");
      expect(text, name).not.toContain("id-token: write");
      expect(text, name).not.toContain("contents: write");
      expect(text, name).not.toContain("pull-requests: write");
      expect(text, name).not.toContain("statuses:");
    }
  });

  it("confines security-events write to the codeql analyze job", () => {
    for (const name of files) {
      if (name !== "codeql.yml") {
        expect(contents.get(name), name).not.toContain("security-events: write");
      }
    }
    const codeql = contents.get("codeql.yml");
    expect(topLevelPermissions(codeql)).not.toContain("security-events: write");
    expect(jobSection(codeql, "analyze")).toContain("security-events: write");
  });

  it("confines actions read to the allow-list", () => {
    const actual = files
      .filter((name) => /^\s*actions: read\s*$/m.test(contents.get(name)))
      .sort();
    expect(actual).toEqual([...actionsReadAllowList].sort());
  });

  it("confines pull-requests read to the allow-list", () => {
    const actual = files
      .filter((name) => /^\s*pull-requests: read\s*$/m.test(contents.get(name)))
      .sort();
    expect(actual).toEqual([...pullRequestsReadAllowList].sort());
  });

  it("keeps production top-level permissions to contents read", () => {
    for (const name of ["production-application-release.yml", "production-readiness.yml"]) {
      expect(topLevelPermissions(contents.get(name)), name).toEqual(["contents: read"]);
    }
  });

  it("disables credential persistence for checkout in ci and codeql", () => {
    for (const name of ["ci.yml", "codeql.yml"]) {
      const slices = checkoutSlices(contents.get(name));
      expect(slices.length, name).toBeGreaterThan(0);
      for (const slice of slices) {
        expect(slice, name).toContain("persist-credentials: false");
      }
    }
  });

  it("gives the retain-delivery-preview job empty permissions", () => {
    expect(jobSection(contents.get("ephemeral-preview.yml"), "retain-delivery-preview"))
      .toContain("permissions: {}");
  });
});
