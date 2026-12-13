import { test, expect } from "@playwright/test";

test("fallback media decodes, rewinds and stops without a wake API", async ({ page }) => {
  await page.evaluate(() => {
    Object.defineProperty(navigator, "wakeLock", { value: undefined });
    window.rewinds = 0;
    document.addEventListener("seeked", () => window.rewinds++, true);
  });
  await page.locator("#startBtn").tap();
  const video = page.locator("video");
  await expect.poll(() => page.evaluate(() => window.rewinds), { timeout: 10000 }).toBeGreaterThan(1);
  await expect(video).toHaveJSProperty("error", null);
  await expect(video).toHaveJSProperty("paused", false);
  await page.locator("#startBtn").tap();
  await page.locator("#end").tap();
  await expect(video).toHaveJSProperty("paused", true);
});

test("missing wake API: play fallback on start and pause it on completion", async ({ page }) => {
  await page.evaluate(() => {
    Object.defineProperty(navigator, "wakeLock", { value: undefined });
    HTMLMediaElement.prototype.play = async function () {
      Object.defineProperty(this, "paused", { value: false });
      window.played = true;
    };
    HTMLMediaElement.prototype.pause = function () {
      window.stopped = true;
    };
  });
  await page.locator("#startBtn").tap();
  expect(await page.evaluate(() => window.played)).toBe(true);
  await page.clock.fastForward(210000);
  expect(await page.evaluate(() => window.stopped)).toBe(true);
});

test("one cue per countdown second; no burst of missed chimes on resume", async ({ page }) => {
  await page.evaluate(() => {
    window.tones = [];
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      window.tones.push(this.frequency.value);
      return start.apply(this, args);
    };
  });
  await page.locator("#startBtn").tap();
  await page.clock.fastForward(27000);
  await page.clock.runFor(3000);
  expect(await page.evaluate(() => window.tones)).toEqual([
    700, 1050, 1500, 520, 520, 520, 700, 1050, 1500,
  ]);
  await page.clock.fastForward(48500);
  expect(await page.evaluate(() => window.tones.length)).toBe(9);
});

test.beforeEach(async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    window.locks = [];
    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: {
        async request() {
          const lock = new EventTarget();
          lock.release = async () => {
            lock.released = true;
            lock.dispatchEvent(new Event("release"));
          };
          window.locks.push(lock);
          return lock;
        },
      },
    });
  });
  await page.goto("/");
});

test("last valid settings survive reload, without a video or thumbnail", async ({ page }) => {
  await expect(page.locator("iframe,img,video")).toHaveCount(0);
  await expect(page.getByRole("link")).toHaveAttribute("href", "https://youtu.be/k0nsShguOsU");
  const input = page.locator("#dose");
  await input.clear();
  await input.pressSequentially("70");
  await expect(page.locator("#startBtn")).toBeDisabled();
  await page.reload();
  await expect(input).toHaveValue("20");
  await input.fill("22.5");
  await page.reload();
  await expect(input).toHaveValue("22.5");
  await page.locator("[data-steps='8']").tap();
  await page.locator("#sound").tap();
  await page.reload();
  await expect(input).toHaveValue("22.5");
  await expect(page.locator("#sound")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#water")).toHaveText("337.5");
  await expect(page.locator("#total")).toHaveText("3:00");
  await expect(page.locator("#schedule tr")).toHaveCount(8);
  await page.locator("#startBtn").tap();
  await expect(page.locator("#target")).toHaveText("42.2");
  await page.clock.fastForward(180000);
  await expect(page.locator("#done")).toBeVisible();
});

test("countdown, pour transition, drawdown, finish and restart", async ({ page }) => {
  const start = page.locator("#startBtn");
  await start.tap();
  await expect(page.locator("#target")).toHaveText("30");
  await page.clock.fastForward(27000);
  await expect(page.locator(".next")).toHaveClass(/soon/);
  await page.clock.fastForward(3000);
  await expect(page.locator("#target")).toHaveText("60");
  await expect(page.locator("#nextGoal")).toContainText("90g");
  await page.clock.fastForward(120000);
  await expect(page.locator("#nextTitle")).toHaveText("추출 완료까지");
  await expect(page.locator("#target")).toHaveText("300");
  await page.clock.fastForward(60000);
  await expect(page.locator("#done")).toBeVisible();
  expect(await page.evaluate(() => window.locks[0].released)).toBe(true);
  await start.tap();
  await start.tap();
  await expect(page.locator("#target")).toHaveText("30");
  await expect(page.locator("#nextTitle")).toHaveText("다음 물 붓기까지");
});

test("unexpected release, repeated resumes and cancel vs confirm", async ({ page }) => {
  const start = page.locator("#startBtn");
  await start.tap();
  await page.evaluate(async () => {
    await window.locks[0].release();
    for (let i = 0; i < 25; i++) document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(await page.evaluate(() => window.locks.length)).toBe(2);
  await start.tap();
  await page.clock.fastForward(31000);
  await page.locator("#resume").tap();
  await expect(page.locator("#target")).toHaveText("60");
  await start.tap();
  await page.locator("#end").tap();
  await expect(page.locator("#setup")).toBeVisible();
  expect(await page.evaluate(() => window.locks.every((l) => l.released))).toBe(true);
});

test("wake lock rejection and audio unavailability do not block the timer", async ({ page }) => {
  await page.evaluate(() => {
    navigator.wakeLock.request = async () => {
      throw new Error("unavailable");
    };
    window.AudioContext = window.webkitAudioContext = undefined;
    HTMLMediaElement.prototype.play = async () => {
      window.playAttempted = true;
      throw new Error("blocked");
    };
  });
  await page.locator("#startBtn").tap();
  expect(await page.evaluate(() => window.playAttempted)).toBe(true);
  await page.clock.fastForward(46000);
  await expect(page.locator("#target")).toHaveText("90");
});

test("fractional targets fit small portrait and landscape screens", async ({ page }) => {
  await page.locator("#dose").fill("59.5");
  await page.locator("[data-steps='8']").tap();
  await page.locator("#startBtn").tap();
  await page.clock.fastForward(119000);
  for (const [width, height] of [
    [320, 568],
    [360, 640],
    [390, 844],
    [430, 932],
    [568, 320],
    [667, 375],
    [844, 390],
    [874, 292],
    [667, 240],
  ]) {
    await page.setViewportSize({ width, height });
    if (height <= 292) {
      await page.evaluate(() => document.documentElement.style.setProperty("--bottom", "21px"));
    }
    expect(
      await page.evaluate(() => {
        const rect = (s) => document.querySelector(s).getBoundingClientRect();
        return (
          document.documentElement.scrollWidth <= innerWidth &&
          rect(".target").width <= rect(".hero").width + 1 &&
          rect("#add").bottom <= rect("footer").top + 1 &&
          rect(".next").bottom <= rect("footer").top + 1 &&
          rect(".remaining").right <= innerWidth
        );
      }),
      `${width}x${height}`,
    ).toBe(true);
  }
});
