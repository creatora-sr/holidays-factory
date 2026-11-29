/* Capture each service detail dialog and report image load state.
   Run: playwright-cli run-code --filename=tests/capture-services.js */
async page => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("http://127.0.0.1:4173/?poster=0");
  const ids = ["flights", "bus", "car", "hotels", "multi-city", "packages", "offers", "bookings"];
  const report = [];
  for (const id of ids) {
    await page.click('.service-card[data-service="' + id + '"]');
    await page.waitForFunction(() => {
      const imgs = [...document.querySelectorAll(".service-shot img")];
      return imgs.length > 0 && imgs.every(i => i.complete && i.naturalWidth > 0);
    }, null, { timeout: 8000 });
    const info = await page.evaluate(() => {
      const imgs = [...document.querySelectorAll(".service-shot img")];
      return {
        title: document.querySelector("#serviceDialogTitle").textContent,
        shots: imgs.length,
        loaded: imgs.filter(i => i.complete && i.naturalWidth > 0).length,
        sources: imgs.map(i => i.getAttribute("src").split("/").pop() + " " + i.naturalWidth + "x" + i.naturalHeight)
      };
    });
    await page.screenshot({ path: "evidence/dialog-" + id + ".png" });
    report.push({ id, ...info });
    await page.click("#serviceDialogClose");
  }
  return report;
}
