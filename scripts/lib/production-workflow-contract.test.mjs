import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");
const ci = read(".github/workflows/ci.yml");
const readiness = read(".github/workflows/production-readiness.yml");
const applicationRelease = read(".github/workflows/production-application-release.yml");
const ephemeralPreview = read(".github/workflows/ephemeral-preview.yml");
const previewBinding = read("scripts/ci/delivery-preview-binding.mjs");
const statusPage = read(".github/workflows/status-page-deploy.yml");
const productionApproval = read("scripts/lib/production-approval.mjs");
const vercel = JSON.parse(read("vercel.json"));

describe("Production workflow approval contract", () => {
  it("accepts just the actual app proxy or fixed Primary Edge session URL for the live browser", async () => {
    const { isProductionQrSession } = await import("../qa-production-qr-menu.ts");
    for (const url of ["https://app.qidaigo.com/api/public-order/create-order-session",
      "https://eyuctbnlvnbnivwasvqr.supabase.co/functions/v1/create-order-session"]) expect(isProductionQrSession(url)).toBe(true);
    for (const url of ["https://another.supabase.co/functions/v1/create-order-session",
      "https://app.qidaigo.com/api/public-order/create-public-order",
      "https://eyuctbnlvnbnivwasvqr.supabase.co/functions/v1/create-public-order"]) expect(isProductionQrSession(url)).toBe(false);
  });

  it("confines live menu search to the owner on protected main and the dedicated test QR", () => {
    const workflow = read(".github/workflows/production-qr-menu-search.yml");
    for (const guard of ["workflow_dispatch:", "github.ref == 'refs/heads/main'", "github.actor == github.repository_owner",
      "github.triggering_actor == github.repository_owner", "environment: production", "ref: ${{ github.sha }}",
      "persist-credentials: false", "group: production-application-release", "cancel-in-progress: false"]) {
      expect(workflow).toContain(guard);
    }
    expect(workflow.match(/secrets\.[A-Za-z0-9_]+/g)).toEqual(["secrets.PRODUCTION_TEST_QR_URL"]);
  });

  it("limits the incident smoke to the deployed source and a single dedicated QR secret", () => {
    const smoke = read(".github/workflows/production-qr-recheck.yml");
    expect(smoke).toContain("workflow_dispatch:");
    expect(smoke).toContain("github.ref == 'refs/heads/main'");
    expect(smoke).toContain("github.actor == github.repository_owner");
    expect(smoke).toContain("environment: production");
    expect(smoke).toContain("ref: bdd968cf3fceb6d392e003e32d8f602f633f7541");
    expect(smoke).toContain('PRODUCTION_TEST_QR_REQUIRED: "true"');
    expect(smoke.match(/secrets\.[A-Z_]+/g)).toEqual(["secrets.PRODUCTION_TEST_QR_URL"]);
    expect(smoke).toContain("group: production-application-release");
    expect(smoke).toContain("node scripts/production-smoke-test.mjs");
    expect(smoke).not.toMatch(/vercel (?:deploy|promote|rollback)|workflow_call:|pull_request:/);
  });

  it("runs the native WebPRNT regression on Chromium and WebKit in CI", () => {
    expect(ci).toContain("npx playwright test --config playwright.webprnt.config.ts");
    expect(ci).toContain("npx playwright install --with-deps chromium webkit");
    expect(ci).toContain("run: npm run test:e2e");
  });

  it("uses the fail-closed bounded dependency audit runner in every release gate", () => {
    for (const workflow of [ci, readiness, applicationRelease]) {
      expect(workflow).toContain("node scripts/run-npm-audit.mjs");
      expect(workflow).not.toContain("npm audit --audit-level=moderate");
    }
  });

  it("keeps main Git pushes in Plan mode and gates Apply with a matching receipt", () => {
    expect(readiness).toContain("name: Create immutable Production plan receipt");
    expect(readiness).toContain("name: Verify manual approval is bound to the immutable plan");
    expect(readiness).toContain("description: Type APPLY_PRODUCTION_RELEASE when applying");
    expect(readiness).toMatch(
      /name: Apply pending migrations\r?\n\s+if: inputs\.apply_migrations/u,
    );
    expect(readiness).toMatch(
      /name: Promote approved deployment and smoke Production\r?\n\s+if: inputs\.apply_migrations/u,
    );
  });

  it("supports an immutable application-only release without database mutation", () => {
    const deploy = applicationRelease.indexOf(
      "name: Build application-only Production deployment without assigning domains",
    );
    const previewSmoke = applicationRelease.indexOf(
      "name: Smoke application deployment before promotion",
    );
    const promote = applicationRelease.indexOf(
      "name: Promote approved application deployment and smoke Production",
    );

    expect(productionApproval).toContain('"production-application"');
    expect(applicationRelease).toContain("APPLY_PRODUCTION_APPLICATION");
    expect(applicationRelease).toContain("production-approval.mjs verify");
    expect(applicationRelease).toContain("production-application-plan-${{ github.run_id }}");
    expect(deploy).toBeGreaterThan(-1);
    expect(deploy).toBeLessThan(previewSmoke);
    expect(previewSmoke).toBeLessThan(promote);
    expect(applicationRelease).not.toMatch(/supabase\s+db\s+(?:push|reset)/u);
    expect(applicationRelease).not.toContain("supabase functions deploy");
    expect(applicationRelease).not.toContain("production-primary-migration");
  });

  it("injects active Supabase public-order secrets into every Production application deployment", () => {
    for (const workflow of [readiness, applicationRelease]) {
      expect(workflow).toContain("node scripts/export-public-order-runtime-secrets.mjs");
      for (const name of [
        "ABUSE_HASH_SECRET",
        "TOKEN_DERIVATION_SECRET",
        "TURNSTILE_SECRET_KEY",
      ]) {
        expect(workflow).toContain(`-e "${name}=\${${name}}"`);
      }
    }

    const readinessRemote = readiness.slice(readiness.indexOf("  verify-remote:"));
    const lockedInstall = readinessRemote.indexOf("npm ci --ignore-scripts");
    const secretExport = readinessRemote.indexOf(
      "node scripts/export-public-order-runtime-secrets.mjs",
    );
    expect(lockedInstall).toBeGreaterThan(-1);
    expect(lockedInstall).toBeLessThan(secretExport);
  });

  it("requires a prior Plan receipt for status-page Apply", () => {
    expect(statusPage).toContain("plan_run_id:");
    expect(statusPage.indexOf("production-approval.mjs verify")).toBeLessThan(
      statusPage.indexOf("name: Deploy Worker and custom domain"),
    );
  });

  it("gates Production paths on verified main CI instead of the staging tree", () => {
    const secretRecovery = read(".github/workflows/production-public-order-secret-recovery.yml");
    for (const workflow of [applicationRelease, readiness, statusPage, secretRecovery]) {
      expect(workflow).toContain("node scripts/lib/verified-main.mjs");
      expect(workflow).toContain("pull-requests: read");
      expect(workflow).not.toContain("origin/staging");
    }
  });

  it("requires same-tree Preview evidence before temporary Production access", () => {
    const verify = readiness.indexOf("node scripts/ci/verify-preview-rehearsal.mjs");
    expect(verify).toBeGreaterThan(readiness.indexOf("name: Download successful Preview rehearsal"));
    expect(verify).toBeLessThan(readiness.indexOf("node scripts/export-primary-database-url.mjs"));
    expect(readiness.match(/steps\.rehearsal\.outputs\.parameters/g)).toHaveLength(2);
    expect(readiness).toContain("cmp approved-plan/additive-plan.json artifacts/additive-plan.json");
    expect(ephemeralPreview.indexOf("name: Record completed release rehearsal")).toBeGreaterThan(ephemeralPreview.indexOf("name: Verify isolated migration history"));
    expect(ephemeralPreview).toContain("name: preview-migrations-${{ github.run_id }}");
    expect(applicationRelease).not.toContain("retire_dr_runtime");
  });

  it("keeps dispatch inputs out of shell source and scopes database secrets after install", () => {
    expect(readiness).not.toContain('test "${{ inputs.');
    expect(readiness).not.toContain("format('{\"");
  });

  it("keeps main and the print timing pilot branch free of Git auto-deploy", () => {
    expect(vercel.git.deploymentEnabled).toEqual({ main: false, "codex/print-timing-pilot": false });
  });

  it("enables print timings only on the approved synthetic Preview target for PR 463", () => {
    expect(ephemeralPreview).toContain("github.event.pull_request.number == 463 && github.head_ref == 'codex/print-timing-pilot' && github.event.pull_request.draft == false");
    expect(ephemeralPreview).toContain('if [ "$APP_PREVIEW" = true ] && [ "$QA_PRINT_TIMING_PILOT" = true ]; then');
    expect(ephemeralPreview).toContain('--env "PRINT_TIMING_PILOT_STALL=aming-chicken"');
    expect(ephemeralPreview).not.toContain('--build-env "PRINT_TIMING_PILOT');
    expect(ephemeralPreview).toContain("env.APP_PREVIEW == 'true' && env.QA_PRINT_TIMING_PILOT == 'true'");
  });

  it("requires the exact existing isolated branch and stable database before Preview migrations", () => {
    expect(ephemeralPreview).toContain("timeout-minutes: 50");
    expect(previewBinding).toContain("preview_project_status:'ACTIVE_HEALTHY'");
    expect(previewBinding).toContain("is_default:false,persistent:false,with_data:false");
    expect(previewBinding).toContain("['ACTIVE_HEALTHY','MIGRATIONS_FAILED']");
    expect(ephemeralPreview.match(/supabase branches create/g)).toHaveLength(1);
    expect(ephemeralPreview).toContain("app-preview-binding.mjs source");
    expect(ephemeralPreview).toContain("group: stallorder-preview-pr389-writer");
    expect(ephemeralPreview).toContain("cancel-in-progress: false");

    const branchCreation = ephemeralPreview.indexOf(
      "name: Verify the one existing data-less Preview Branch",
    );
    const branchConfiguration = ephemeralPreview.indexOf(
      "name: Load and mask Preview Branch configuration",
    );
    const branchCreationStep = ephemeralPreview.slice(
      branchCreation,
      branchConfiguration,
    );
    const stability = ephemeralPreview.indexOf(
      "name: Wait for Preview Branch database stability",
    );
    const migrations = ephemeralPreview.indexOf(
      "name: Apply reviewed migrations and synthetic fixtures",
    );
    const stabilityStep = ephemeralPreview.slice(stability, migrations);

    expect(branchCreation).toBeGreaterThan(-1);
    expect(branchCreation).toBeLessThan(branchConfiguration);
    expect(branchCreationStep).toContain("supabase branches list");
    const isolatedWrite = branchCreationStep.indexOf("supabase branches create");
    expect(isolatedWrite).toBeGreaterThan(branchCreationStep.indexOf('if [ "$APP_PREVIEW" = true ]'));
    expect(isolatedWrite).toBeLessThan(branchCreationStep.indexOf("else"));
    expect(branchCreationStep).not.toContain("--with-data");
    expect(branchCreationStep).toContain("node scripts/ci/delivery-preview-binding.mjs branches");
    expect(ephemeralPreview.slice(branchConfiguration, stability)).toContain(
      "node scripts/ci/delivery-preview-binding.mjs config",
    );
    expect(stability).toBeGreaterThan(-1);
    expect(stability).toBeLessThan(migrations);
    expect(stabilityStep).toContain("for attempt in $(seq 1 60); do");
    expect(stabilityStep).toContain('if [ "$attempt" -lt 60 ]; then');
    expect(stabilityStep).toContain("stable_connections");
    expect(stabilityStep).toContain(
      'supabase migration list --db-url "$EPHEMERAL_DATABASE_URL"',
    );
    expect(stabilityStep).toContain('[ "$stable_connections" -ge 2 ]');

    const migrationHistory = ephemeralPreview.indexOf(
      "name: Verify isolated migration history",
    );
    const migrationStep = ephemeralPreview.slice(migrations, migrationHistory);

    expect(migrationStep).toContain("max_attempts=3");
    expect(migrationStep).toContain(
      "terminating connection due to administrator command|Connection timed out|failed to connect to postgres",
    );
    expect(migrationStep).toContain(
      "Preview migration push failed with a non-transient error.",
    );
  });

  it("makes Preview Function deployment bounded and fail closed", () => {
    expect(ephemeralPreview).toContain(
      "for function_directory in supabase/functions/*; do",
    );
    expect(ephemeralPreview).not.toContain("deployment already exists");
    expect(ephemeralPreview).toContain("unexpected deploy status (429|500|502|503|504)");
    expect(ephemeralPreview).toContain("for attempt in 1 2 3; do");
  });

  it("gates the matching Preview with read-only smoke before synthetic writes", () => {
    const deployPreview = ephemeralPreview.indexOf("name: Deploy matching Vercel Preview");
    const readOnlySmoke = ephemeralPreview.indexOf(
      "name: Run matching Preview read-only smoke",
    );
    const catalogTranslationSmoke = ephemeralPreview.indexOf(
      "name: Run isolated catalog translation glossary smoke",
    );
    const syntheticSmoke = ephemeralPreview.indexOf(
      "name: Run synthetic OAuth and delivery smoke tests",
    );

    expect(deployPreview).toBeGreaterThan(-1);
    expect(deployPreview).toBeLessThan(readOnlySmoke);
    expect(readOnlySmoke).toBeLessThan(catalogTranslationSmoke);
    expect(catalogTranslationSmoke).toBeLessThan(syntheticSmoke);
    expect(ephemeralPreview).toContain(
      "PRODUCTION_BASE_URL: ${{ steps.vercel-preview.outputs.url }}",
    );
    expect(ephemeralPreview).toContain('SMOKE_SKIP_DOMAIN_REDIRECTS: "true"');
    expect(ephemeralPreview).toContain('PRODUCTION_TEST_QR_REQUIRED: "false"');
    expect(ephemeralPreview).toContain("run: npm run production:smoke");
    expect(ephemeralPreview).toContain(
      "CATALOG_TRANSLATION_SYNTHETIC_CONFIRMATION: EPHEMERAL_PREVIEW_ONLY",
    );
    expect(ephemeralPreview).toContain(
      "run: npm run preview:catalog-translation-smoke",
    );
  });

  it("attaches matching Preview to the PR branch and gates optional Azure smoke", () => {
    const deployPreview = ephemeralPreview.slice(
      ephemeralPreview.indexOf("name: Deploy matching Vercel Preview"),
      ephemeralPreview.indexOf("name: Run matching Preview read-only smoke"),
    );

    expect(ephemeralPreview).toContain(
      "PREVIEW_GIT_BRANCH: codex/conversion-source-checks-20261023",
    );
    expect(deployPreview).toContain('git branch --show-current');
    expect(deployPreview).toContain('node ../control/scripts/ci/delivery-preview-source.mjs product');
    expect(deployPreview).toContain('node ../control/scripts/ci/delivery-preview-deployment.mjs');
    expect(deployPreview).toContain('--meta "githubCommitSha=$DELIVERY_PRODUCT_COMMIT"');
    expect(deployPreview).toContain(
      "Vercel did not attach the matching Preview to the requested Git branch.",
    );
    expect(deployPreview).not.toContain('--meta "githubDeployment=1"');
    expect(deployPreview).toContain(
      '--meta "githubCommitRef=$PREVIEW_GIT_BRANCH"',
    );
    for (const name of [
      "AI_TRANSLATION_PROVIDER",
      "AZURE_TRANSLATOR_KEY",
      "AZURE_TRANSLATOR_REGION",
      "CATALOG_TRANSLATION_ENABLED",
    ]) {
      expect(deployPreview).toContain(name);
    }
    expect(deployPreview).not.toContain(
      '--env "AI_TRANSLATION_PROVIDER=$AI_TRANSLATION_PROVIDER"',
    );
    expect(deployPreview).not.toContain(
      '--build-env "AI_TRANSLATION_PROVIDER=$AI_TRANSLATION_PROVIDER"',
    );
    expect(ephemeralPreview).not.toContain(
      "AI_TRANSLATION_PROVIDER: vercel-ai-gateway",
    );
    expect(deployPreview).toContain("configured_translation_envs=0");
    expect(deployPreview).toContain(
      "Matching Preview has incomplete catalog translation configuration",
    );
    expect(ephemeralPreview).toContain(
      "if: steps.vercel-auth.outputs.enabled == 'true' && steps.vercel-preview.outputs.translation_enabled == 'true'",
    );
  });

  it("keeps live LINE Preview checks and writes in one prepared SQL statement", () => {
    const fixture = read("supabase/fixtures/line_live_preview.sql");
    const blocks = fixture.split("$line_preview$");

    expect(blocks).toHaveLength(3);
    expect(blocks[0].trim()).toBe("do");
    expect(blocks[2].trim()).toBe(";");
    expect(blocks[1]).toContain("raise exception 'LINE Preview OAuth feature flags are missing'");
    expect(blocks[1]).toContain("insert into public.resilience_feature_flag_overrides");
    expect(fixture).toContain("'OAUTH_IDENTITY_FOUNDATION_ENABLED', 'OAUTH_LINE_ENABLED'");
  });

  it("retains borrowed paired resources while preserving owned fixture cleanup", () => {
    const retain = workflowJob(ephemeralPreview, "retain-delivery-preview");
    expect(retain).toContain("github.event.action == 'closed'");
    expect(retain).toContain("no creation or resource deletion is authorized");
    expect(retain).not.toContain("secrets.");
    const appCleanupStart = ephemeralPreview.indexOf("      - name: Remove only this run's verified application Vercel deployment");
    expect(appCleanupStart).toBeGreaterThan(0);
    const borrowed = ephemeralPreview.slice(0, appCleanupStart);
    expect(borrowed).not.toContain("supabase branches delete");
    expect(borrowed).not.toMatch(/vercel[^\n]* remove /u);
    const appCleanup = ephemeralPreview.slice(appCleanupStart, ephemeralPreview.indexOf("      - name: Record completed release rehearsal"));
    expect(appCleanup.match(/env.APP_PREVIEW == 'true'/g)).toHaveLength(2);
    expect(appCleanup).toContain("app-preview-binding.mjs cleanup-deployment");
    expect(appCleanup).toContain("app-preview-binding.mjs branch");
    expect(appCleanup).toContain("steps.app-reservation.outputs.owned == 'true'");
    const cleanupStart = ephemeralPreview.indexOf("      - name: Clean reusable Preview-only fixture state");
    const cleanupEnd = ephemeralPreview.indexOf("      - name:", cleanupStart + 1);
    expect(cleanupStart).toBeGreaterThan(-1);
    expect(cleanupEnd).toBeGreaterThan(cleanupStart);
    const cleanup = ephemeralPreview.slice(cleanupStart, cleanupEnd);
    expect(cleanup).toContain("if: always() && env.EPHEMERAL_DATABASE_URL != ''");
    expect(cleanup).toContain('--db-url "$EPHEMERAL_DATABASE_URL"');
    expect(cleanup).toContain("--file supabase/fixtures/delivery_mock_preview_cleanup.sql");
    expect(cleanup).not.toContain("|| true");
  });

  it("deploys and verifies every Production Function only during Apply", () => {
    expect(readiness).toMatch(
      /name: Deploy Production Edge Functions\r?\n\s+if: inputs\.apply_migrations/u,
    );
    expect(readiness).toMatch(
      /name: Verify deployed Production Edge Functions\r?\n\s+if: inputs\.apply_migrations/u,
    );
    expect(readiness).toContain("for function_directory in supabase/functions/*; do");
    expect(readiness).toContain("for attempt in 1 2 3; do");
    expect(readiness).not.toContain("deployment already exists");
    expect(readiness).toContain("--use-api");
    expect(readiness).toContain("--import-map supabase/functions/deno.json");
    expect(readiness).toContain("supabase functions list");
    expect(readiness).toContain(
      '(.slug // .name) == $function_name and .status == "ACTIVE"',
    );
    expect(readiness).toContain("missing or not ACTIVE after deployment");
    expect(readiness).not.toContain("--prune");

    const postApplyLint = readiness.indexOf("name: Lint remote database after apply");
    const deployFunctions = readiness.indexOf("name: Deploy Production Edge Functions");
    const verifyFunctions = readiness.indexOf("name: Verify deployed Production Edge Functions");
    const promote = readiness.indexOf("name: Promote approved deployment and smoke Production");
    expect(postApplyLint).toBeGreaterThan(-1);
    expect(postApplyLint).toBeLessThan(deployFunctions);
    expect(deployFunctions).toBeLessThan(verifyFunctions);
    expect(verifyFunctions).toBeLessThan(promote);
  });

  it("requires the protected Production QR before running Apply smoke", () => {
    expect(readiness).toContain(
      "PRODUCTION_TEST_QR_URL: ${{ secrets.PRODUCTION_TEST_QR_URL }}",
    );
    expect(readiness).toContain("PRODUCTION_TEST_QR_REQUIRED: \"true\"");
    expect(readiness).toContain(
      "for name in PRODUCTION_TEST_QR_URL VERCEL_TOKEN VERCEL_ORG_ID VERCEL_PROJECT_ID; do",
    );
    expect(readiness).toContain("resolveProductionTestQrUrl({");
  });
});

function read(path) {
  return readFileSync(resolve(root, path), "utf8");
}

function workflowJob(source, jobName) {
  const escaped = jobName.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  const match = source.match(new RegExp(
    `^  ${escaped}:\\r?\\n[\\s\\S]*?(?=^  [a-z0-9-]+:\\r?$|(?![\\s\\S]))`,
    "imu",
  ));
  if (!match) throw new Error(`WORKFLOW_JOB_NOT_FOUND_${jobName}`);
  return match[0];
}
