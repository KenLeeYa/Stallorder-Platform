import { afterAll, beforeAll, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium, type Browser, type Page } from '@playwright/test';
import postcss from 'postcss';
import tailwind from '@tailwindcss/postcss';
import { readFileSync } from 'node:fs';
import path from 'node:path';
type TestWindow = Window & { finish: (status?: number) => void; testRoot: { unmount: () => void }; live: boolean; patches: number; refreshes: number; commands: unknown[] };
let browser: Browser, javascript: string, stylesheet: string;
const fixturePath = '/api/admin/merchant-applications/00000000-0000-4000-8000-000000000001';
beforeAll(async()=>{
 const mock=(text:string)=>({contents:text,loader:'ts' as const});
 const result = await build({
   stdin: { contents: `
     import { StrictMode } from 'react';
     import { createRoot } from 'react-dom/client';
     import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
     import { AdminMerchantApplicationActions } from './src/components/admin-merchant-application-actions';
     window.live = true;
     window.refreshes = window.denials = window.patches = 0;
     window.commands = [];
     window.fetch = (url, options) => {
       if (url !== ${JSON.stringify(fixturePath)} || options?.method !== 'PATCH') {
         window.commands.push({ unexpectedRequest: true });
         throw new Error('Unexpected request in the isolated merchant review fixture');
       }
       window.patches++;
       window.commands.push(JSON.parse(options.body));
       return new Promise(resolve => { window.finish = (status = 200) => resolve(Response.json({}, { status })); });
     };
     window.testRoot = createRoot(document.getElementById('root'));
     window.testRoot.render(<StrictMode><QueryClientProvider client={new QueryClient()}>
       <AdminMerchantApplicationActions applicationId="00000000-0000-4000-8000-000000000001" status="PENDING_REVIEW" reviewers={[{id:"reviewer",displayName:"Reviewer"}]}/>
     </QueryClientProvider></StrictMode>);
   `, resolveDir: process.cwd(), loader: 'tsx' },
   bundle: true, write: false, format: 'iife', jsx: 'automatic',
   define: { 'process.env.NODE_ENV': '"development"' },
   plugins: [{ name: 'actual-action-seams', setup(b) {
     const seams: Record<string,string> = {
       'next/navigation': 'export const useRouter=()=>({refresh:()=>window.refreshes++});',
       '@/lib/csrf-client': 'export const csrfHeaders=()=>({"content-type":"application/json"});',
       '@/lib/messages/admin-client': `import {createAdminTranslator} from '@/lib/messages/admin';
         export const useAdminLocale=()=>{const locale=document.documentElement.lang || "en";return {locale,m:createAdminTranslator(locale)}};`,
       '@/components/operations-query-provider': 'export const useOperationsAuthority=()=>({scope:{},capture:()=>()=>window.live,deny:()=>window.denials++});',
     };
     b.onResolve({filter:/.*/}, a => a.path in seams ? {path:a.path,namespace:'seam'} : undefined);
     b.onLoad({filter:/.*/,namespace:'seam'}, a => mock(seams[a.path]));
     b.onResolve({filter:/^@\//}, a => ({path:path.resolve('src',a.path.slice(2)+'.ts')}));
     if(process.env.AWESOME_QA_STRICTMODE_PREIMAGE==='1')b.onLoad({filter:/admin-merchant-application-actions\.tsx$/},()=>({contents:readFileSync('.superpowers/sdd/2026-10-01-awesome-optimization/batch-2/repair-1/before/src__components__admin-merchant-application-actions.tsx.before','utf8'),loader:'tsx',resolveDir:path.resolve('src/components')}));
   }}],
 });
 javascript = result.outputFiles[0].text;
 const cssFile = path.resolve('src/app/globals.css');
 stylesheet = (await postcss([tailwind()]).process(readFileSync(cssFile, 'utf8'), { from: cssFile })).css;
 browser = await chromium.launch();
},30000);
afterAll(async()=>{await browser?.close();},30000);
async function fixturePage(width = 840) {
  const page = await browser.newPage({ offline: true, serviceWorkers: 'block', viewport: { width, height: 844 } });
  await page.context().route('**/*', route => route.abort());
  return page;
}

async function openCase(locale = 'en', width = 840) {
  const page = await fixturePage(width);
  await page.setContent(`<!doctype html><html lang="${locale}"><body><div id="root"></div></body></html>`);
  await page.addStyleTag({ content: stylesheet });
  await page.addScriptTag({ content: javascript });
  await page.locator('summary').first().waitFor();
  for (const details of await page.locator('details').all()) {
    if (await details.getAttribute('open') === null) await details.locator('summary').click();
  }
  return page;
}

async function finish(page: Page, status = 200) {
  await page.evaluate(code => (window as unknown as TestWindow).finish(code), status);
  await page.getByRole(status === 200 ? 'status' : 'alert').waitFor();
}

function commands(page: Page) {
  return page.evaluate(() => (window as unknown as TestWindow).commands);
}

async function screenshot(page: Page, name: string, fullPage = false) {
  const dir = process.env.MERCHANT_REVIEW_SCREENSHOTS;
  if (dir) await page.screenshot({ path: path.join(dir, name + '.png'), fullPage });
}

const privateNote = 'Private assessment';
const infoNote = 'Please supply a menu';
const reason = '  First line\nSecond  line <test>  ';

async function openReject() {
  const page = await openCase();
  const privateDraft = page.getByLabel('Internal note', { exact: true });
  const info = page.getByLabel('This note is shown to the applicant when requesting information');
  const reject = page.getByLabel('The rejection reason is shown to the applicant');
  const trigger = page.getByRole('button', { name: 'Reject application', exact: true });
  const dialog = page.getByRole('dialog', { name: 'Reject application' });
  await privateDraft.fill(privateNote);
  await info.fill(infoNote);
  await reject.fill(reason);

  await trigger.click();
  await dialog.waitFor();
  return { page, privateDraft, info, reject, trigger, dialog };
}

it('case 2: previews only the exact two-line rejection reason and applicant notification', async () => {
  const { page, dialog } = await openReject();
  expect(await dialog.evaluate((el, expected) => {
    const description = document.getElementById(el.getAttribute('aria-describedby')!);
    return description?.textContent?.includes(expected);
  }, reason)).toBe(true);
  const preview = dialog.getByText(reason, { exact: true });
  expect(await preview.innerText()).toBe(reason);
  expect(await preview.evaluate(el => getComputedStyle(el).whiteSpace)).toBe('pre-wrap');
  await dialog.getByText('Rejection ends this case and sends the reason below to the applicant in an in-app notification.', { exact: true }).waitFor();
  expect(await dialog.innerText()).not.toContain(privateNote);
  expect(await dialog.innerText()).not.toContain(infoNote);
  expect(await commands(page)).toEqual([]);
  await screenshot(page, 'case2-reject-preview');
  await page.close();
}, 30000);

it('case 3: traps focus, returns focus and keeps all drafts on Escape and Cancel without a PATCH', async () => {
  const { page, privateDraft, info, reject, trigger, dialog } = await openReject();
  expect(await dialog.evaluate(el => el.contains(document.activeElement))).toBe(true);
  const first = dialog.getByRole('button', { name: 'Close confirmation' });
  const confirm = dialog.getByRole('button', { name: 'Reject application' });
  await first.focus();
  await page.keyboard.press('Shift+Tab');
  expect(await confirm.evaluate(el => el === document.activeElement)).toBe(true);
  await page.keyboard.press('Tab');
  expect(await first.evaluate(el => el === document.activeElement)).toBe(true);
  await page.keyboard.press('Tab');
  expect(await dialog.getByRole('button', { name: 'Cancel change' }).evaluate(el => el === document.activeElement)).toBe(true);
  await screenshot(page, 'case3-keyboard-focus');
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  expect(await trigger.evaluate(el => el === document.activeElement)).toBe(true);
  expect(await commands(page)).toEqual([]);
  expect(await reject.inputValue()).toBe(reason);
  await trigger.click();
  await dialog.getByRole('button', { name: 'Cancel change' }).click();
  await dialog.waitFor({ state: 'hidden' });
  expect(await trigger.evaluate(el => el === document.activeElement)).toBe(true);
  expect(await commands(page)).toEqual([]);
  expect(await reject.inputValue()).toBe(reason);
  expect(await privateDraft.inputValue()).toBe(privateNote);
  expect(await info.inputValue()).toBe(infoNote);
  await screenshot(page, 'case3-cancel-restores-trigger');
  await page.close();
}, 30000);

it('case 4: confirmation sends the exact rejection PATCH and clears only the successful draft', async () => {
  const { page, privateDraft, info, reject, trigger, dialog } = await openReject();
  const confirm = dialog.getByRole('button', { name: 'Reject application' });
  const payload = { action: 'REJECT', publicReviewNote: reason, reapplicationAllowed: false };
  expect(await commands(page)).toEqual([]);
  await confirm.click();
  expect(await confirm.isDisabled()).toBe(true);
  await finish(page, 400);
  expect(await reject.inputValue()).toBe(reason);
  expect(await commands(page)).toEqual([payload]);
  await trigger.click();
  await confirm.click();
  await finish(page);
  await dialog.waitFor({ state: 'hidden' });
  expect(await commands(page)).toEqual([payload, payload]);
  expect(await reject.inputValue()).toBe('');
  expect(await info.inputValue()).toBe('Please supply a menu');
  expect(await privateDraft.inputValue()).toBe('Private assessment');
  expect(await trigger.evaluate(el => el === document.activeElement)).toBe(true);
  await page.getByText('Application rejected.', { exact: true }).waitFor();
  await page.getByRole('status').scrollIntoViewIfNeeded();
  await screenshot(page, 'case4-reject-confirmed');
  await page.close();
}, 30000);

it('keeps approval, withdrawal, risk and source-block notes scoped to their own payloads', async () => {
  const page = await openCase();
  const field = (label: string) => page.getByRole('textbox', { name: label, exact: true });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const approve = field('Approval note (internal, optional)');
  const withdraw = field('Withdrawal note (internal, optional)');
  const risk = field('Risk assessment reason (internal)');
  const block = field('Reason for blocking this source (internal)');
  await approve.fill('   ');
  await withdraw.fill('  Closed by request  ');
  await risk.fill('Assess this case');
  await block.fill('Block this source');
  await button('Update risk').click();
  await finish(page);
  expect(await risk.inputValue()).toBe('');
  for (const [action, text] of [
    ['Approve and create Trial', '(no text)'],
    ['Platform withdrawal', 'Closed by request'],
    ['Block application source', 'Block this source'],
  ]) {
    await button(action).click();
    const dialog = page.getByRole('dialog', { name: action });
    await dialog.getByText(text, { exact: true }).waitFor();
    await dialog.getByRole('button', { name: action }).click();
    await finish(page);
    await dialog.waitFor({ state: 'hidden' });
  }
  expect(await commands(page)).toEqual([
    { action: 'MARK_RISK', riskLevel: 'HIGH', reason: 'Assess this case' },
    { action: 'APPROVE', internalReviewNote: null },
    { action: 'WITHDRAW', internalReviewNote: 'Closed by request' },
    { action: 'BLOCK_SOURCE', reason: 'Block this source' },
  ]);
  for (const draft of [approve, withdraw, block]) expect(await draft.inputValue()).toBe('');
  await page.close();
}, 30000);

const mobileDialogs = {
  en: [
    ['Approve and create Trial', 'Approval note (internal, optional)', 'Approval creates a Trial workspace while QR and the stall remain disabled. Approve?'],
    ['Platform withdrawal', 'Withdrawal note (internal, optional)', 'Closing this case notifies the applicant that their application has ended. The note below stays internal.'],
    ['Block application source', 'Reason for blocking this source (internal)', 'Blocking prevents the same IP hash or session source from applying again. Continue?'],
  ],
  'zh-TW': [
    ['核准並建立 Trial', '核准備註（僅供內部，可留白）', '核准後會建立 Trial 工作區，但 QR 與攤位仍維持關閉。確定核准？'],
    ['平台撤回', '結案備註（僅供內部，可留白）', '結案後，申請者會收到申請已結束的站內通知。以下備註僅供內部查閱。'],
    ['封鎖申請來源', '封鎖來源原因（僅供內部）', '封鎖後，相同 IP 雜湊或工作階段來源將無法再次送出申請。確定？'],
  ],
};

it.each(['en', 'zh-TW'] as const)('case 5: %s consequence copy, 44px controls and long notes at 390px', async locale => {
  const page = await openCase(locale, 390);
  const cancel = locale === 'en' ? 'Cancel change' : '取消';
  const close = locale === 'en' ? 'Close confirmation' : '關閉確認視窗';
  const cases = mobileDialogs[locale];
  for (const [index, [action, label, consequence]] of cases.entries()) {
    const field = page.getByRole('textbox', { name: label, exact: true });
    const trigger = page.getByRole('button', { name: action, exact: true });
    const slug = ['approve', 'withdraw', 'block-source'][index];
    const maxLength = index === 2 ? 500 : 1000;
    const shortNote = locale === 'en' ? 'Synthetic review note' : '測試用審核備註';
    const longNote = 'W'.repeat(maxLength);
    for (const note of [shortNote, longNote]) {
      await field.fill(note);
      await trigger.click();
      const dialog = page.getByRole('dialog', { name: action, exact: true });
      await dialog.getByRole('heading', { name: action, exact: true }).waitFor();
      await dialog.getByText(consequence, { exact: true }).waitFor();
      await dialog.getByText(label, { exact: true }).waitFor();
      const preview = dialog.getByText(note, { exact: true });
      expect(await preview.innerText()).toBe(note);
      const heights = [];
      for (const name of [close, cancel, action]) {
        const button = dialog.getByRole('button', { name, exact: true });
        heights.push(await button.evaluate(el => el.getBoundingClientRect().height));
      }
      for (const height of heights) expect(height).toBeGreaterThanOrEqual(44);
      const widths = await preview.evaluate(el =>
        [document.documentElement, el.closest('dialog')!, el].map(node => [node.scrollWidth, node.clientWidth]));
      expect(widths[0][1]).toBe(390);
      for (const [scroll, client] of widths) expect(scroll).toBeLessThanOrEqual(client);
      const suffix = note === shortNote ? '' : '-' + maxLength + 'chars';
      if (process.env.MERCHANT_REVIEW_SCREENSHOTS) {
        console.info('case5', locale, slug, note.length, { heights, widths });
        if (note === longNote) await dialog.getByRole('button', { name: action, exact: true }).scrollIntoViewIfNeeded();
        await screenshot(page, 'case5-' + locale + '-' + slug + suffix + '-390px');
      }
      await dialog.getByRole('button', { name: cancel, exact: true }).click();
      await dialog.waitFor({ state: 'hidden' });
    }
  }
  expect(await commands(page)).toEqual([]);
  await page.close();
}, 30000);

it('shows the applicant-visible rejection reason and notification consequence in Traditional Chinese', async () => {
  const page = await openCase('zh-TW');
  await page.getByRole('textbox', { name: '拒絕理由會顯示給申請者' }).fill('門市資料不符');
  await page.getByRole('button', { name: '拒絕申請', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '拒絕申請' });
  expect(await dialog.innerText()).toContain('門市資料不符');
  expect(await dialog.innerText()).toContain('站內通知');
  await dialog.getByRole('button', { name: '取消', exact: true }).click();
  expect(await commands(page)).toEqual([]);
  await page.close();
}, 30000);

it('case 1: private and request-info drafts stay independent through both submissions', async () => {
  const page = await openCase();
  const internal = page.getByLabel('Internal note', { exact: true });
  const info = page.getByLabel('This note is shown to the applicant when requesting information');
  const reject = page.getByLabel('The rejection reason is shown to the applicant');
  const trigger = page.getByRole('button', { name: 'Reject application', exact: true });
  await internal.fill(privateNote);
  expect(await trigger.isDisabled()).toBe(true);
  expect(await page.getByRole('button', { name: 'Block application source' }).isDisabled()).toBe(true);
  await info.fill(infoNote);
  expect(await reject.inputValue()).toBe('');
  expect(await trigger.isDisabled()).toBe(true);
  expect(await commands(page)).toEqual([]);
  await screenshot(page, 'case1-independent-fields', true);
  await page.getByRole('button', { name: 'Assign reviewer' }).click();
  await finish(page);
  expect(await internal.inputValue()).toBe(privateNote);
  await page.getByRole('button', { name: 'Request information', exact: true }).click();
  await finish(page);
  expect(await info.inputValue()).toBe('');
  expect(await internal.inputValue()).toBe(privateNote);
  await page.getByRole('button', { name: 'Save internal note', exact: true }).click();
  await finish(page);
  expect(await internal.inputValue()).toBe('');
  expect(await trigger.isDisabled()).toBe(true);
  expect(await reject.inputValue()).toBe('');
  expect(await commands(page)).toEqual([
    { action: 'ASSIGN_REVIEWER', reviewerProfileId: 'reviewer' },
    { action: 'REQUEST_INFO', publicReviewNote: infoNote },
    { action: 'ADD_INTERNAL_NOTE', internalReviewNote: privateNote },
  ]);
  await page.close();
}, 30000);
async function mounted(){const page=await browser.newPage();await page.setContent('<div id="root"></div>');await page.addScriptTag({content:javascript});await page.getByPlaceholder('Internal review note, hidden from the applicant').fill('Synthetic note');await page.getByRole('button',{name:'Save internal note',exact:true}).click();await page.waitForFunction(()=>typeof (window as unknown as TestWindow).finish==='function');return page;}
it('StrictMode replay still accepts one action response and clears busy',async()=>{const page=await mounted();await page.evaluate(()=> (window as unknown as TestWindow).finish());await page.getByText('Internal note saved.',{exact:true}).waitFor();expect(await page.getByRole('button',{name:'Save internal note',exact:true}).isDisabled()).toBe(true);expect(await page.getByPlaceholder('Internal review note, hidden from the applicant').inputValue()).toBe('');expect(await page.evaluate(()=>({patches:(window as unknown as TestWindow).patches,refreshes:(window as unknown as TestWindow).refreshes}))).toEqual({patches:1,refreshes:1});await page.getByPlaceholder('Internal review note, hidden from the applicant').fill('Another note');expect(await page.getByRole('button',{name:'Save internal note',exact:true}).isEnabled()).toBe(true);await page.close();},30000);
it.each(['unmount','authority-loss'])('late %s action result stays ignored',async mode=>{const page=await mounted();await page.evaluate(mode=>{if(mode==='unmount')(window as unknown as TestWindow).testRoot.unmount();else(window as unknown as TestWindow).live=false;(window as unknown as TestWindow).finish();},mode);await page.waitForTimeout(100);expect(await page.evaluate(()=>(window as unknown as TestWindow).refreshes)).toBe(0);expect(await page.getByText('Internal note saved.',{exact:true}).count()).toBe(0);await page.close();},30000);
