import assert from "node:assert/strict";
import { createRequire } from "node:module";

const resolve = createRequire(import.meta.url).resolve;
const playwright = await import(resolve(process.env.PLAYWRIGHT_MODULE || "playwright"));
const { webkit, devices } = playwright.default ?? playwright;
const base = process.env.LOGGER_QA_URL || "http://127.0.0.1:3295";
const now = "2024-02-29T15:00:00Z";
const id = i => "e0000000-0000-4000-8000-" + String(i).padStart(12,"0");
const categories=[
 {id:"studio",label:"Studio",emoji:"lucide:shapes",colour:"cyan",sort_order:0,archived:false},
 {id:"study",label:"Research",emoji:"lucide:shapes",colour:"#845aa3",sort_order:1,archived:false},
];
const tasks=["Design review","A long research title for screen overflow testing"].map((title,i)=>({id:id(i),title,course_id:categories[i].id,status:"to_do",priority:"normal",created_at:"2024-01-01T10:00:00Z"}));
const pauseTiming={
 start:"2024-02-29T08:00:00.000Z",end:"2024-02-29T12:00:00.000Z",
 pauses:[{start:"2024-02-29T09:00:00.000Z",end:"2024-02-29T09:20:00.000Z"},{start:"2024-02-29T10:30:00.000Z",end:"2024-02-29T11:10:00.000Z"}],
};
const original = [
 {id:id(114),task_id:id(0),date:"2024-02-26",start_time:"10:30",end_time:"13:00",hours:2.5},
 {id:id(115),task_id:id(1),date:"2024-02-27",start_time:"14:00",end_time:"17:15",hours:3.25},
 {id:id(110),task_id:id(1),date:"2024-02-02",start_time:"08:00",end_time:"11:00",hours:3},
 {id:id(111),task_id:id(0),date:"2024-02-08",start_time:"09:00",end_time:"15:00",hours:6},
 {id:id(112),task_id:id(1),date:"2024-02-14",start_time:"07:00",end_time:"17:00",hours:10},
 {id:id(113),task_id:id(0),date:"2024-02-22",start_time:"15:30",end_time:"20:00",hours:4.5},
 {id:id(101),task_id:id(0),date:"2024-02-29",start_time:"09:00",end_time:"13:00",hours:3,paused_seconds:3600,timing:pauseTiming},
 {id:id(102),task_id:id(1),date:"2024-02-29",start_time:"10:00",end_time:"12:00",hours:1.75,paused_seconds:900},
 {id:id(103),task_id:id(1),date:"2024-02-29",hours:1},
 {id:id(104),task_id:id(0),date:"2024-02-28",start_time:"23:00",end_date:"2024-02-29",end_time:"01:00",hours:2},
 {id:id(105),task_id:id(0),date:"2024-01-31",start_time:"10:00",end_time:"12:00",hours:2},
];

(async () => {
  const browser = await webkit.launch();
  try {
    for (const width of [320, 375, 393, 1440]) {
      const ctx = await browser.newContext({
        ...(width < 768 ? devices["iPhone 13"] : {}), viewport: { width, height: 844 },
        timezoneId: "Europe/Madrid", serviceWorkers: "block",
      });
      await ctx.route("**/*", route => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.origin !== new URL(base).origin || url.pathname.startsWith("/api/")) {
          return route.fulfill({ json: [] });
        }
        return request.method() === "GET" ? route.continue() : route.abort();
      });
      await ctx.route("**/rest/v1/**", route => {
        const request = route.request();
        const table = new URL(request.url()).pathname.split("/").pop();
        if (request.method() !== "GET") return route.fulfill({ json: [] });
        return route.fulfill({ json: table === "categories" ? categories : table === "tasks" ? tasks : table === "time_logs" ? original : [] });
      });
      const page = await ctx.newPage();
      page.setDefaultTimeout(9000);
      await page.clock.setFixedTime(new Date(now));
      await page.goto(base + "/?tab=logger");
      const ranges = page.getByRole("group", { name: "Logger range" });
      const week = page.getByRole("region", { name: "Weekly calendar" });
      const summary = page.getByRole("region", { name: "Weekly summary" });
      const composition = page.getByRole("region", { name: "Weekly working time" });
      const checkWidth = async () => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
      async function checkAxis(first, last) {
        await week.locator(`[data-week-start-hour="${first}"][data-week-end-hour="${last}"]`).waitFor();
        assert.equal(await week.locator("[data-week-date]").count(), 7);
        await checkWidth();
      }

      await ranges.getByRole("button", { name: /^week$/i }).click();
      await summary.getByRole("heading", { name: "13h 30m logged" }).waitFor();
      assert.equal(await summary.getByText("4 active days").count(), 1);
      assert.deepEqual(await summary.locator("[data-week-total]").evaluateAll(items => items.map(item => item.lastElementChild.textContent)),
        ["2h 30m", "3h 15m", "1h", "6h 45m", "0m", "0m", "0m"]);
      await composition.getByText("13h 30m", { exact: true }).waitFor();
      await composition.getByText("7h 30m", { exact: true }).first().waitFor();
      await composition.getByText("6h", { exact: true }).first().waitFor();
      assert.equal(await week.count(), 0);
      await checkWidth();

      const show = summary.getByRole("button", { name: "Show timeline" });
      assert.equal(await show.getAttribute("aria-expanded"), "false");
      await show.click();
      await checkAxis(0, 24);
      assert.equal(await week.locator('[data-week-part="pause"]').count(), 2);
      await week.getByText("Untimed logs (1)").click();
      await week.locator("details").getByRole("button", { name: /long research title.*1h/ }).click();
      const editor = page.getByRole("dialog", { name: "Logger entry" });
      await editor.getByRole("button", { name: "Delete", exact: true }).waitFor();
      await editor.getByRole("button", { name: "Cancel", exact: true }).click();

      await page.getByRole("button", { name: "Previous Logger range" }).click();
      await checkAxis(14, 21);
      const event = week.getByRole("button", { name: /Design review, 15:30–20:00/ });
      await event.click();
      const details = week.getByRole("dialog", { name: "Session details" });
      await details.getByText("Design review", { exact: true }).waitFor();
      await details.getByRole("button", { name: "Edit log" }).click();
      await editor.getByLabel("Start time").waitFor();
      assert.equal(await editor.getByLabel("Start time").inputValue(), "15:30");
      await editor.getByRole("button", { name: "Cancel", exact: true }).click();

      await week.getByRole("button", { name: "Full Day" }).click();
      await checkAxis(0, 24);
      await week.getByRole("button", { name: "Adaptive" }).click();
      await checkAxis(14, 21);
      await summary.getByRole("button", { name: "Hide timeline" }).click();
      assert.equal(await week.count(), 0);
      await show.click();
      await checkAxis(14, 21);
      await page.getByRole("button", { name: "Today", exact: true }).click();
      await summary.getByRole("heading", { name: "13h 30m logged" }).waitFor();
      await page.getByRole("button", { name: "Next Logger range" }).click();
      await week.getByText("No timed sessions this week.").waitFor();
      await summary.getByRole("heading", { name: "0m logged" }).waitFor();
      await week.getByRole("button", { name: "Full Day" }).click();
      await checkAxis(0, 24);

      await page.getByRole("button", { name: "Today", exact: true }).click();
      await ranges.getByRole("button", { name: /^day$/i }).click();
      await page.getByRole("region", { name: "Daily timeline" }).waitFor();
      await page.getByRole("button", { name: "Log time", exact: true }).first().click();
      await editor.getByRole("group", { name: "Recent tasks" }).waitFor();
      await editor.getByRole("searchbox").fill("research");
      await editor.getByRole("group", { name: "Logging search results" }).getByRole("button", { name: /long research title/ }).click();
      assert.equal(await editor.getByRole("button", { name: /^Log completed/ }).isEnabled(), true);
      await editor.getByRole("button", { name: "Close Log time", exact: true }).click();
      await checkWidth();
      await ctx.close();
      console.log(`Logger Week WebKit ${width}px passed`);
    }
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
