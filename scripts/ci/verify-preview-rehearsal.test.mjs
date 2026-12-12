import { execFile, execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";
import { validatePreviewRehearsal } from "./verify-preview-rehearsal.mjs";

const sha = "a".repeat(40);
const tree = "b".repeat(40);
const migrations = "c".repeat(40);
const repo = "KenLeeYa/Stallorder-Platform";
const run = {
  id: 123, run_attempt: 2, event: "pull_request", path: ".github/workflows/ephemeral-preview.yml",
  status: "completed", conclusion: "success", head_sha: sha, head_repository: { full_name: repo },
  repository: { full_name: repo }, actor: { login: "KenLeeYa" }, triggering_actor: { login: "KenLeeYa" },
};
const receipt = { runId: "123", attempt: "2", head: sha, tree, migrations, repository: repo, base: "main" };
const expected = { id: "123", repo, owner: "KenLeeYa", tree, migrations, headTree: tree };

describe("Production migration Preview rehearsal", () => {
  it("accepts a successful owner-run rehearsal of the exact release tree", () => {
    expect(() => validatePreviewRehearsal(run, receipt, expected)).not.toThrow();
  });

  it.each([
    ["event", "workflow_dispatch"], ["path", ".github/workflows/ci.yml"], ["conclusion", "skipped"],
    ["status", "in_progress"], ["run_attempt", 3], ["id", 456], ["head_sha", "d".repeat(40)],
    ["actor", { login: "another-user" }], ["triggering_actor", { login: "another-user" }],
    ["head_repository", { full_name: "other/repo" }], ["repository", { full_name: "other/repo" }],
  ])("rejects mismatched run %s", (key, value) => {
    expect(() => validatePreviewRehearsal({ ...run, [key]: value }, receipt, expected)).toThrow();
  });

  it.each(["tree", "migrations", "head", "repository", "base", "attempt", "runId"])("rejects stale receipt %s", key => {
    expect(() => validatePreviewRehearsal(run, { ...receipt, [key]: "other" }, expected)).toThrow();
  });

  it("rejects a receipt from code outside the protected release tree", () => {
    expect(() => validatePreviewRehearsal(run, receipt, { ...expected, headTree: "d".repeat(40) })).toThrow();
  });
});

it("runs the protected verifier against GitHub readbacks and the current Git tree", async () => {
  const git = ref => execFileSync("git", ["rev-parse", ref], { encoding: "utf8" }).trim();
  const head = git("HEAD");
  const currentTree = git("HEAD^{tree}");
  const evidence = { ...receipt, head, tree: currentTree, migrations: git("HEAD:supabase/migrations") };
  const validationRun = { ...run, head_sha: head };
  const api = createServer((request, response) => {
    const path = request.url;
    const data = path === `/repos/${repo}/actions/runs/123` ? validationRun
      : path === `/repos/${repo}/git/commits/${head}` ? { sha: head, tree: { sha: currentTree } } : null;
    response.writeHead(data ? 200 : 404, { "Content-Type": "application/json" });
    response.end(JSON.stringify(data));
  });
  const results = resolve("test-results");
  await mkdir(results, { recursive: true });
  const cwd = await mkdtemp(resolve(results, "preview-rehearsal-"));
  try {
    await new Promise((done, reject) => api.once("error", reject).listen(0, "127.0.0.1", done));
    await mkdir(resolve(cwd, "predecessor-preview"));
    const path = resolve(cwd, "predecessor-preview/rehearsal.json");
    await writeFile(path, JSON.stringify(evidence));
    const output = resolve(cwd, "output");
    const verify = () => promisify(execFile)(process.execPath, [resolve(import.meta.dirname, "verify-preview-rehearsal.mjs")], {
      cwd, timeout: 10000,
      env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, GITHUB_OUTPUT: output,
        GITHUB_REPOSITORY: repo, GITHUB_REPOSITORY_OWNER: expected.owner, PREVIEW_RUN_ID: expected.id,
        GITHUB_API_URL: `http://127.0.0.1:${api.address().port}` },
    });
    await verify();
    expect(await readFile(output, "utf8")).toBe('parameters={"previewRunId":"123","previewAttempt":"2","includeAllMigrations":false}\n');
    await rm(output);
    validationRun.run_attempt++;
    await expect(verify()).rejects.toThrow();
    await expect(readFile(output)).rejects.toMatchObject({ code: "ENOENT" });
  } finally {
    await new Promise(done => api.close(done));
    await rm(cwd, { recursive: true, force: true });
  }
});
