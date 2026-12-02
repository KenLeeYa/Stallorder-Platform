import { afterAll, beforeAll, expect, it } from 'vitest';
import { build } from 'esbuild';
import { chromium, type Browser, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
type TestWindow = Window & { finish: (status?: number) => void; testRoot: { unmount: () => void }; live: boolean; patches: number; refreshes: number; commands: unknown[] };
let browser: Browser, javascript: string;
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
     window.fetch = (_url, options) => {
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
 browser = await chromium.launch();
},30000);
afterAll(async()=>{await browser?.close();},30000);
async function openCase(locale = 'en') {
  const page = await browser.newPage();
  await page.setContent(`<html lang="${locale}"><body><div id="root"></div></body></html>`);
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

it('previews the exact public rejection reason, traps focus, and submits only on confirmation', async () => {
  const page = await openCase();
  const privateDraft = page.getByLabel('Internal note', { exact: true });
  const info = page.getByLabel('This note is shown to the applicant when requesting information');
  const reject = page.getByLabel('The rejection reason is shown to the applicant');
  const trigger = page.getByRole('button', { name: 'Reject application', exact: true });
  const dialog = page.getByRole('dialog', { name: 'Reject application' });
  const reason = '  First line\nSecond  line <test>  ';
  await privateDraft.fill('Private assessment');
  await info.fill('Please supply a menu');
  await reject.fill(reason);

  await trigger.click();
  await dialog.waitFor();
  expect(await dialog.evaluate((el, expected) => {
    const description = document.getElementById(el.getAttribute('aria-describedby')!);
    return description?.textContent?.includes(expected);
  }, reason)).toBe(true);
  expect(await dialog.innerText()).toContain('in-app notification');
  expect(await dialog.innerText()).not.toContain('Private assessment');
  expect(await dialog.evaluate(el => el.contains(document.activeElement))).toBe(true);
  const first = dialog.getByRole('button', { name: 'Close confirmation' });
  const confirm = dialog.getByRole('button', { name: 'Reject application' });
  await first.focus();
  await page.keyboard.press('Shift+Tab');
  expect(await confirm.evaluate(el => el === document.activeElement)).toBe(true);
  await page.keyboard.press('Tab');
  expect(await first.evaluate(el => el === document.activeElement)).toBe(true);

  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  expect(await trigger.evaluate(el => el === document.activeElement)).toBe(true);
  await trigger.click();
  await dialog.getByRole('button', { name: 'Cancel change' }).click();
  expect(await trigger.evaluate(el => el === document.activeElement)).toBe(true);
  expect(await commands(page)).toEqual([]);

  const payload = { action: 'REJECT', publicReviewNote: reason, reapplicationAllowed: false };
  await trigger.click();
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

it('typing an internal note cannot enable rejection or a source block', async () => {
  const page = await openCase();
  await page.getByPlaceholder('Internal review note, hidden from the applicant').fill('Private assessment');
  expect(await page.getByRole('button', { name: 'Reject application', exact: true }).isDisabled()).toBe(true);
  expect(await page.getByRole('button', { name: 'Block application source' }).isDisabled()).toBe(true);
  await page.getByRole('button', { name: 'Assign reviewer' }).click();
  await finish(page);
  expect(await page.getByPlaceholder('Internal review note, hidden from the applicant').inputValue()).toBe('Private assessment');
  await page.close();
}, 30000);
async function mounted(){const page=await browser.newPage();await page.setContent('<div id="root"></div>');await page.addScriptTag({content:javascript});await page.getByPlaceholder('Internal review note, hidden from the applicant').fill('Synthetic note');await page.getByRole('button',{name:'Save internal note',exact:true}).click();await page.waitForFunction(()=>typeof (window as unknown as TestWindow).finish==='function');return page;}
it('StrictMode replay still accepts one action response and clears busy',async()=>{const page=await mounted();await page.evaluate(()=> (window as unknown as TestWindow).finish());await page.getByText('Internal note saved.',{exact:true}).waitFor();expect(await page.getByRole('button',{name:'Save internal note',exact:true}).isDisabled()).toBe(true);expect(await page.getByPlaceholder('Internal review note, hidden from the applicant').inputValue()).toBe('');expect(await page.evaluate(()=>({patches:(window as unknown as TestWindow).patches,refreshes:(window as unknown as TestWindow).refreshes}))).toEqual({patches:1,refreshes:1});await page.getByPlaceholder('Internal review note, hidden from the applicant').fill('Another note');expect(await page.getByRole('button',{name:'Save internal note',exact:true}).isEnabled()).toBe(true);await page.close();},30000);
it.each(['unmount','authority-loss'])('late %s action result stays ignored',async mode=>{const page=await mounted();await page.evaluate(mode=>{if(mode==='unmount')(window as unknown as TestWindow).testRoot.unmount();else(window as unknown as TestWindow).live=false;(window as unknown as TestWindow).finish();},mode);await page.waitForTimeout(100);expect(await page.evaluate(()=>(window as unknown as TestWindow).refreshes)).toBe(0);expect(await page.getByText('Internal note saved.',{exact:true}).count()).toBe(0);await page.close();},30000);
