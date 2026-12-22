import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4199, strictPort: true },
});
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1120, height: 750 } });
  p.setDefaultTimeout(3000);
  p.on("pageerror", (e) => console.error(e));
  await p.goto("http://127.0.0.1:4199");
  const click = (name) => p.getByTitle(name, { exact: true }).click();
  const shot = async (name) => {
    await p.waitForTimeout(320);
    await p.screenshot({ path: "test-output/" + name + ".png" });
  };
  await shot("Margin");
  await click("New note (Ctrl+N)");
  await shot("blank");
  await p.keyboard.type("Test");
  await p.keyboard.press("Enter");
  await p.keyboard.type("Hello Margin");
  const paper = () => p.locator(".paper").boundingBox();
  const blank = await paper();
  assert.ok(blank.height >= 320 && blank.y + blank.height < 710);
  await p.locator("textarea").fill("More lines\n".repeat(25));
  assert.ok((await paper()).height > blank.height);
  await p.locator("textarea").fill("Hello Margin");
  assert.equal((await paper()).height, blank.height);
  await click("Draw");
  await p.mouse.click(480, blank.y + blank.height - 12);
  assert.ok((await paper()).height > blank.height);
  await click("Undo ink");
  assert.equal((await paper()).height, blank.height);
  const stroke = p.locator(".paper path").last();
  const path = () => stroke.getAttribute("d");
  await p.mouse.move(blank.x + 50, blank.y + 100);
  await p.mouse.down();
  await p.mouse.move(blank.x - 50, blank.y + 150);
  await p.mouse.move(blank.x + 200, blank.y + 150);
  await p.mouse.up();
  assert.match(await path(), / L-24\.0 101\.\d$/);
  await click("Undo ink");
  async function hold([first, ...rest]) {
    await p.mouse.move(...first);
    await p.mouse.down();
    for (const point of rest) await p.mouse.move(...point, { steps: 3 });
    await p.waitForTimeout(1350);
    return path();
  }
  const oval = (rx, ry) =>
    Array.from({ length: 25 }, (_, i) => {
      const a = (i * Math.PI) / 12;
      return [
        480 + rx * Math.cos(a),
        350 + ry * Math.sin(a) + 2 * Math.sin(3 * a),
      ];
    });
  for (const [points, pattern] of [
    [
      [
        [581, 400],
        [558, 385],
        [558, 353],
        [556, 284],
        [490, 282],
        [440, 275],
        [396, 265],
        [397, 338],
        [392, 395],
        [474, 399],
        [537, 394],
        [577, 397],
        [561, 384],
      ],
      / H.* V.* H.* Z$/,
    ],
    [
      [
        [490, 454],
        [472, 435],
        [435, 370],
        [411, 337],
        [403, 305],
        [403, 264],
        [410, 256],
        [426, 261],
        [451, 288],
        [471, 344],
        [471, 300],
        [479, 270],
        [489, 262],
        [520, 262],
        [540, 278],
        [552, 314],
        [552, 350],
        [537, 395],
        [510, 430],
        [491, 447],
      ],
      / C.* Z$/,
    ],
    [
      [
        [500, 445],
        [486, 420],
        [477, 380],
        [456, 329],
        [457, 300],
        [468, 281],
        [478, 295],
        [493, 367],
        [493, 306],
        [506, 277],
        [518, 289],
        [529, 338],
        [525, 406],
        [514, 445],
        [500, 445],
      ],
      / C.* Z$/,
    ],
    [oval(55, 54), / A.* A.* Z$/],
    [oval(92, 42), / A.* A.* Z$/],
    [
      [
        [420, 410],
        [480, 300],
        [542, 408],
        [422, 411],
      ],
      / L.* L.* Z$/,
    ],
    [
      [
        [420, 310],
        [540, 312],
        [542, 399],
        [418, 400],
        [420, 310],
      ],
      / H.* V.* H.* Z$/,
    ],
    [
      [
        [480, 410],
        [425, 355],
        [418, 325],
        [430, 305],
        [455, 300],
        [480, 320],
        [505, 301],
        [530, 305],
        [542, 325],
        [535, 355],
        [480, 410],
      ],
      / C.* Z$/,
    ],
    [
      [
        [420, 320],
        [540, 320],
        [561, 329],
        [570, 350],
        [561, 371],
        [540, 380],
        [420, 380],
        [399, 371],
        [390, 350],
        [399, 329],
        [420, 320],
      ],
      / H.* A.* H.* A.* Z$/,
    ],
  ]) {
    assert.match(await hold(points), pattern);
    await p.mouse.up();
    await click("Undo ink");
  }
  assert.match(
    await hold([
      [370, 226],
      [440, 231],
      [510, 226],
    ]),
    /^M[^L]+ L[^L]+$/,
  );
  await p.mouse.move(510, 260);
  assert.match(await path(), /l\.01/);
  await p.mouse.up();
  await click("Undo ink");
  await p.mouse.move(370, 226);
  await p.mouse.down();
  await p.mouse.move(510, 226, { steps: 12 });
  await p.mouse.up();
  assert.match(await path(), /l\.01/);
  await click("Undo ink");
  const corrected = await hold([
    [370, 226],
    [440, 232],
    [510, 226],
  ]);
  await p.mouse.up();
  await shot("drawing");
  await click("Undo ink");
  await click("Redo ink");
  await p.reload();
  await p.locator("textarea").waitFor();
  assert.equal(await p.locator("textarea").inputValue(), "Hello Margin");
  assert.equal(await p.locator(".paper path").count(), 1);
  assert.equal(await path(), corrected);
  await click("Erase stroke");
  await p.mouse.move(400, 226);
  await p.mouse.down();
  await p.mouse.up();
  await p.waitForTimeout(100);
  assert.equal(await p.locator(".paper path").count(), 0);
  await click("Undo ink");
  await click("Type");
  await p.getByText("Settings").click();
  await shot("settings");
  const autosave = p.getByRole("switch", { name: "Save as you type" });
  await autosave.click();
  assert.equal(await autosave.isChecked(), false);
  await p.getByText("Drawing", { exact: true }).click();
  await shot("pen");
  // Simulate the desktop updater without launching an installer in CI.
  await p.evaluate(() => {
    let checks = 0;
    window.isTauri = true;
    window.__TAURI_INTERNALS__ = {
      transformCallback: () => 1,
      async invoke(command, args) {
        if (command === "plugin:app|version") return "0.1.1";
        if (command === "plugin:updater|check") {
          if (++checks === 1) throw new Error("Offline");
          if (checks === 2) return null;
          return { rid: 5, version: "0.1.2", currentVersion: "0.1.1" };
        }
        if (command === "plugin:updater|download_and_install") {
          window.installRequest = [args.rid, args.restartAfterInstall];
          throw new Error("Invalid signature");
        }
        if (command !== "plugin:resources|close") throw new Error(command);
      },
    };
  });
  await p.getByText("About", { exact: true }).click();
  await p.getByText("Version 0.1.1").waitFor();
  const check = p.getByRole("button", { name: "Check for updates" });
  await check.click();
  await p.getByText(/valid update feed/).waitFor();
  await check.click();
  await p.getByText("Margin is up to date.").waitFor();
  await check.click();
  await p.getByText(/Version 0.1.2 is available/).waitFor();
  assert.equal(await p.evaluate(() => window.installRequest), undefined);
  await p.getByText("Install and restart").click();
  await p.getByText(/verify or install/).waitFor();
  assert.deepEqual(await p.evaluate(() => window.installRequest), [5, true]);
  await p.evaluate(() => {
    delete window.isTauri;
    delete window.__TAURI_INTERNALS__;
  });
  await click("Close settings");
  await p.locator("textarea").fill("Manual save");
  await p.locator("footer").filter({ hasText: "Unsaved" }).waitFor();
  await p.waitForTimeout(150);
  await p.keyboard.press("Control+s");
  await p.locator("footer").filter({ hasText: "Saved" }).waitFor();
  await p.reload();
  await p.locator("textarea").waitFor();
  assert.equal(await p.locator("textarea").inputValue(), "Manual save");
  await click("Toggle notes (Ctrl+B)");
  await shot("collapsed");
  await click("Note actions");
  await p.locator(".menu .danger").click();
  await p.locator("dialog[open] .danger").click();
  await p.waitForTimeout(250);
  assert.equal(await p.locator(".item").count(), 1);
  console.log("Smoke test passed");
} finally {
  await browser.close();
  await server.close();
}
