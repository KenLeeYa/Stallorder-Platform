import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export function validatePreviewRehearsal(run, receipt, { id, repo, owner, tree, migrations, headTree }) {
  assert.equal(run.repository?.full_name, repo);
  assert.equal(run.head_repository?.full_name, repo);
  assert.equal(run.path, ".github/workflows/ephemeral-preview.yml");
  assert.equal(run.event, "pull_request");
  assert.equal(run.status, "completed");
  assert.equal(run.conclusion, "success");
  assert.equal(run.actor?.login, owner);
  assert.equal(run.triggering_actor?.login, owner);
  assert.equal(String(run.id), id);
  assert.equal(receipt.runId, id);
  assert.equal(typeof receipt.attempt, "string");
  assert.match(receipt.attempt, /^[1-9][0-9]*$/u);
  assert.equal(receipt.attempt, String(run.run_attempt));
  assert.equal(receipt.repository, repo);
  assert.equal(receipt.base, "main");
  assert.match(run.head_sha, /^[a-f0-9]{40}$/u);
  assert.equal(receipt.head, run.head_sha);
  assert.equal(headTree, tree);
  assert.equal(receipt.tree, tree);
  assert.equal(receipt.migrations, migrations);
}

async function verify(env) {
  const id = env.PREVIEW_RUN_ID;
  assert.match(id, /^[1-9][0-9]{0,19}$/u);
  const repo = env.GITHUB_REPOSITORY;
  async function get(path) {
    const response = await fetch(`${env.GITHUB_API_URL}/repos/${repo}/${path}`, {
      headers: { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: "application/vnd.github+json" },
      redirect: "error", signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error(`GitHub evidence read failed (${response.status})`);
    return response.json();
  }
  const run = await get(`actions/runs/${id}`);
  assert.match(run.head_sha, /^[a-f0-9]{40}$/u);
  const commit = await get(`git/commits/${run.head_sha}`);
  assert.equal(commit.sha, run.head_sha);
  const receipt = JSON.parse(readFileSync("predecessor-preview/rehearsal.json", "utf8"));
  const git = ref => execFileSync("git", ["rev-parse", ref], { encoding: "utf8" }).trim();
  validatePreviewRehearsal(run, receipt, {
    id, repo, owner: env.GITHUB_REPOSITORY_OWNER, headTree: commit.tree.sha,
    tree: git("HEAD^{tree}"), migrations: git("HEAD:supabase/migrations"),
  });
  const parameters = { previewRunId: id, previewAttempt: receipt.attempt, includeAllMigrations: false };
  appendFileSync(env.GITHUB_OUTPUT, `parameters=${JSON.stringify(parameters)}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await verify(process.env);
}
