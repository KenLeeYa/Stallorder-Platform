import { expect, it } from "vitest";
import { chromium } from "@playwright/test";
import { build } from "esbuild";

it("shares one clock across a full product list and releases it on exit", async () => {
  const bundle = await build({
    stdin: {resolveDir:process.cwd(), loader:"tsx", contents:`
      import { createRoot } from "react-dom/client";
      import { ProductAvailabilityButton } from "./src/components/product-availability-editor";
      const root = createRoot(document.querySelector("main"));
      window.leave = () => root.unmount();
      root.render(Array.from({length:100}, (_,i) => <ProductAvailabilityButton key={i} name={String(i)}
        assignment={{isEnabled:true,isSoldOut:true,soldOutUntil:new Date(Date.now()+15000).toISOString()}} onClick={()=>{}}/>));
    `}, bundle:true,write:false,jsx:"automatic", define:{"process.env.NODE_ENV":'"production"'},
  });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.clock.install();
    await page.setContent(`<main></main><script>
      const timers=new Set(), start=window.setInterval, stop=window.clearInterval;
      window.count=()=>timers.size;
      window.setInterval=(fn,ms)=>{const id=start(fn,ms); if(ms===30000)timers.add(id);return id};
      window.clearInterval=id=>{timers.delete(id);stop(id)};
    </script>`);
    await page.addScriptTag({content:bundle.outputFiles[0].text});
    await page.locator("button").first().waitFor();
    expect(await page.locator("button").count()).toBe(100);
    await page.waitForFunction("window.count() > 0");
    expect(await page.evaluate("window.count()")).toBe(1);
    expect(await page.locator("button").first().textContent()).not.toBe("供應中");
    await page.clock.fastForward(31000);
    await page.waitForFunction("document.querySelector('button').textContent === '供應中'");
    await page.evaluate("window.leave()");
    expect(await page.evaluate("window.count()")).toBe(0);
  } finally { await browser.close(); }
}, 30000);
