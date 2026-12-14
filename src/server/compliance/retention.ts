export const deletionTargets = ["DATABASE_CONTACT", "PRINT_PAYLOAD", "STORAGE", "CACHE", "SEARCH", "NOTIFICATIONS", "EXPORTS", "ANALYTICS", "VENDOR"] as const;

type ApprovedRetentionPolicy = { start_event: string; retain_days: number };

export function contactRetentionDue(
  endedAt: Date | null | undefined,
  policy: ApprovedRetentionPolicy | undefined,
  now: Date,
): boolean {
  return endedAt && policy?.start_event === "PURPOSE_ENDED"
    ? endedAt.getTime() + policy.retain_days * 86400000 <= now.getTime()
    : false;
}
