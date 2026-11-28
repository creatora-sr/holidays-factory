/* TC-20: structural accessibility + keyboard operation smoke check.
   Run: playwright-cli run-code --filename=tests/a11y-check.js */
async page => {
  const base = "http://127.0.0.1:4173/";
  await page.goto(base + "contact.html");
  const structure = await page.evaluate(() => ({
    lang: document.documentElement.lang,
    labelledControls: [...document.querySelectorAll("#enquiryForm input, #enquiryForm select, #enquiryForm textarea")].every(el => (el.labels && el.labels.length) || el.closest("label")),
    newsletterLabelled: Boolean(document.querySelector('#newsletterForm label[for="newsletterEmail"]')),
    liveRegions: document.querySelectorAll("[aria-live]").length,
    imagesWithAlt: [...document.images].every(img => img.hasAttribute("alt")),
    h1Count: document.querySelectorAll("h1").length
  }));

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base);
  await page.locator("#navToggle").focus();
  await page.keyboard.press("Enter");
  const menuOpen = await page.locator("#primaryNav").isVisible();
  await page.keyboard.press("Enter");
  const menuClosed = !(await page.locator("#primaryNav").isVisible());

  await page.goto(base + "packages.html");
  await page.locator("#packageGrid .details-btn").first().focus();
  await page.keyboard.press("Enter");
  const dialogOpen = await page.evaluate(() => document.querySelector("#packageDialog").open);
  await page.keyboard.press("Escape");
  const dialogClosed = await page.evaluate(() => !document.querySelector("#packageDialog").open);

  const pass = structure.lang === "en" && structure.labelledControls && structure.newsletterLabelled &&
    structure.liveRegions >= 2 && structure.imagesWithAlt && structure.h1Count === 1 &&
    menuOpen && menuClosed && dialogOpen && dialogClosed;
  return { ...structure, menuOpen, menuClosed, dialogOpen, dialogClosed, pass };
}
