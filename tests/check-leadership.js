async page => {
  await page.goto("https://creatora-sr.github.io/holidays-factory/about.html");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(600);
  return await page.evaluate(() => {
    const el = document.querySelector("#leadership");
    return { exists: !!el, hasReveal: el ? el.classList.contains("reveal") : null, inView: el ? el.classList.contains("in-view") : null, opacity: el ? getComputedStyle(el).opacity : null };
  });
}