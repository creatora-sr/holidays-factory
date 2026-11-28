/* Refresh the screenshot evidence pack after catalogue/content changes.
   Run: playwright-cli run-code --filename=tests/capture-evidence.js */
async page => {
  const base = "http://127.0.0.1:4173/";
  const dir = "evidence/screenshots/";
  const shot = (name, fullPage = false) => page.screenshot({ path: dir + name, fullPage });
  const go = async name => { await page.goto(base + name); await page.waitForTimeout(150); };

  await page.setViewportSize({ width: 1440, height: 900 });
  await go("index.html"); await shot("home-desktop.png");
  await go("destinations.html"); await shot("destinations-desktop.png", true);
  await go("packages.html"); await shot("packages-desktop.png", true);

  await page.selectOption("#filterDestination", "Kashmir");
  await shot("packages-filtered.png");
  await page.click("#resetFilters");
  await page.click("#packageGrid .package-card:first-child .details-btn");
  await shot("package-dialog.png");
  await page.click("#dialogClose");

  await go("about.html"); await shot("about-desktop.png");
  await go("contact.html"); await shot("contact-desktop.png");

  await page.setViewportSize({ width: 820, height: 1180 });
  await go("index.html"); await shot("home-tablet.png");

  await page.setViewportSize({ width: 390, height: 844 });
  await go("index.html"); await shot("home-mobile.png");
  await page.click("#navToggle"); await shot("mobile-menu-open.png");
  await go("packages.html"); await shot("packages-mobile.png", true);

  await page.setViewportSize({ width: 1440, height: 900 });
  await go("destinations.html");
  await page.evaluate(() => document.querySelectorAll(".dest-card img").forEach(img => { img.loading = "eager"; }));
  await page.waitForFunction(() => [...document.querySelectorAll(".dest-card img")].every(img => img.complete && img.naturalWidth > 0), null, { timeout: 5000 }).catch(() => {});
  await shot("destinations-local-images.png");

  await go("contact.html");
  const email = `screenshot.${Date.now()}@example.com`;
  await page.fill("#enquiryName", "Screenshot Traveller");
  await page.fill("#enquiryEmail", email);
  await page.fill("#enquiryPhone", "9000000001");
  await page.selectOption("#enquiryDestination", "Singapore");
  await page.selectOption("#enquiryMonth", "December");
  await page.fill("#enquiryTravelers", "2");
  await page.fill("#enquiryMessage", "Please send the Singapore itinerary.");
  await page.check("#enquiryConsent");
  await page.click('#enquiryForm button[type="submit"]');
  await page.waitForSelector('#formStatus[data-source="api"]');
  await shot("contact-success.png");

  await go("admin.html");
  const adminToken = await page.evaluate(() => sessionStorage.getItem("hf_admin_token") || "");
  if (await page.locator("#adminGate").isVisible()) {
    await page.fill("#adminToken", adminToken);
    await page.click("#unlockAdmin");
    await page.waitForTimeout(300);
  }
  await shot("admin-dashboard.png");

  return { captured: 14, email };
}
