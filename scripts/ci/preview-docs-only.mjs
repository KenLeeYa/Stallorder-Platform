import { readFileSync } from "node:fs";
import { appPreviewEvent } from "./app-preview-binding.mjs";

export function isDocsPath(path) {
  if (typeof path !== "string" || path.length === 0) return false;
  const normalized = path.replace(/\\/g, "/");
  const segments = normalized.split("/");
  if (segments.some((segment) => segment === ".github" || segment === ".agents")) return false;
  const basename = segments[segments.length - 1] ?? "";
  const lowerBasename = basename.toLowerCase();
  if (lowerBasename === "skill.md" || lowerBasename === "agents.md" || lowerBasename === "claude.md") return false;
  return (
    normalized.endsWith(".md")
    || normalized.endsWith(".mdx")
    || segments.includes("docs")
    || basename.startsWith("LICENSE")
    || basename.startsWith("NOTICE")
  );
}

export function classifyDocsOnly(paths) {
  return Array.isArray(paths) && paths.length > 0 && paths.every((path) => isDocsPath(path));
}

export function previewSkip(event, env, paths) {
  try {
    appPreviewEvent(event, env);
    return classifyDocsOnly(paths);
  } catch {
    return false;
  }
}

function main(env) {
  const paths = readFileSync(0, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, "utf8"));
  return previewSkip(event, env, paths);
}

if (process.argv[1] && process.argv[1].endsWith("preview-docs-only.mjs")) {
  try {
    console.log(`skip_preview=${main(process.env)}`);
  } catch {
    console.log("skip_preview=false");
  }
}
