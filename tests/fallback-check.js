/* TC-23: verify the nine local, destination-specific images load correctly.
   Run: playwright-cli run-code --filename=tests/fallback-check.js */
async page => {
  const response = await page.goto("http://127.0.0.1:4173/destinations.html");
  await page.evaluate(() => document.querySelectorAll(".dest-card img").forEach(img => { img.loading = "eager"; }));
  await page.waitForFunction(() => [...document.querySelectorAll(".dest-card img")].every(img => img.complete && img.naturalWidth > 0), null, { timeout: 5000 }).catch(() => {});
  const info = await page.evaluate(() => {
    const imgs = [...document.querySelectorAll(".dest-card img")];
    return {
      images: imgs.length,
      loaded: imgs.filter(img => img.complete && img.naturalWidth > 0).length,
      local: imgs.every(img => img.getAttribute("src").startsWith("assets/images/")),
      cards: document.querySelectorAll(".dest-card").length,
      overflow: document.documentElement.scrollWidth > window.innerWidth
    };
  });
  return {
    status: response.status(),
    ...info,
    pass: response.status() === 200 && info.images === 9 && info.loaded === 9 && info.local && info.cards === 9 && !info.overflow
  };
}
