import { isDeepStrictEqual } from "node:util";

const repositoryId = 1298874780;
const repository = "KenLeeYa/Stallorder-Platform";
const ownerId = 9008698;
const dependabotId = 49699333;
const day = 24 * 60 * 60 * 1000;
const sha = /^[0-9a-f]{40}$/;
const positive = /^[1-9][0-9]*$/;

function trustedActor(actor) {
  return (actor?.type === "User" && actor.id === ownerId)
    || (actor?.type === "Bot" && actor.id === dependabotId);
}

function sameRepository(repo) {
  return repo?.id === repositoryId && repo.full_name === repository && repo.fork === false;
}

export function classifySource(event) {
  const pr = event.pull_request;
  if (!sameRepository(event.repository) || event.repository.owner?.id !== ownerId
      || !sameRepository(pr?.base?.repo) || !sameRepository(pr?.head?.repo)) return "external-source";
  if (!Number.isSafeInteger(event.number) || event.number < 1 || pr.number !== event.number
      || pr.state !== "open" || pr.base.ref !== "main") return "wrong-target";
  if (!trustedActor(pr.user) || !trustedActor(event.sender)) return "unknown-identity";
  return "eligible";
}

export function createReceipt(event, context, issuedAt = Date.now()) {
  const pr = event.pull_request;
  const { runId, attempt, merge, parents, tree, live } = context;
  const base = pr?.base?.sha;
  const head = pr?.head?.sha;
  let decision = classifySource(event);
  if (decision === "eligible" && (!positive.test(runId) || !positive.test(attempt)
      || ![base, head, merge, tree].every(value => typeof value === "string" && sha.test(value))
      || !isDeepStrictEqual(parents, [base, head]) || !isDeepStrictEqual(live, { base, head, merge }))) {
    decision = "binding-mismatch";
  }
  return {
    schema: 1, purpose: "pr-acceptance-shadow", repositoryId, pr: event.number,
    authorId: pr?.user?.id, senderId: event.sender?.id, base, head, merge, tree, runId, attempt,
    issuedAt, decision, sourceCheck: decision === "eligible" ? "success" : "rejected", acceptance: "not_run",
  };
}

// The caller supplies a fresh, independently observed context at consumption time.
export function verifyReceipt(receipt, event, context, now = Date.now()) {
  if (receipt?.decision !== "eligible" || !Number.isSafeInteger(receipt.issuedAt)
      || receipt.issuedAt > now || now - receipt.issuedAt >= day) return false;
  return isDeepStrictEqual(receipt, createReceipt(event, context, receipt.issuedAt));
}
