/* One-time asset downloader for the nine destination photos.
   Sources: Wikimedia Commons (descriptive, place-specific images).
   Run: node scripts/download-images.js */
const fs = require("node:fs");
const path = require("node:path");

const images = {
  "singapore.jpg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b0/Singapore_Marina_Bay_Dusk_2018-02-27.jpg/960px-Singapore_Marina_Bay_Dusk_2018-02-27.jpg",
  "malaysia.jpg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/85/Petronas_Panorama_II.jpg/960px-Petronas_Panorama_II.jpg",
  "dubai.jpg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cc/Dubai_Skyline_mit_Burj_Khalifa_%2818241030269%29.jpg/960px-Dubai_Skyline_mit_Burj_Khalifa_%2818241030269%29.jpg",
  "thailand.jpg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fb/Templo_Wat_Arun%2C_Bangkok%2C_Tailandia%2C_2013-08-22%2C_DD_05.jpg/960px-Templo_Wat_Arun%2C_Bangkok%2C_Tailandia%2C_2013-08-22%2C_DD_05.jpg",
  "manali-kasol.jpg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c5/Manali_%28Himachal_Pradesh%29.jpg/960px-Manali_%28Himachal_Pradesh%29.jpg",
  "dharamshala.jpg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1e/Namgyal_Monastery_in_Dharamshala.jpg/960px-Namgyal_Monastery_in_Dharamshala.jpg",
  "shimla.jpg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/83/Shimla%2C_India%2C_Panoramic_view_of_Shimla_hills.jpg/960px-Shimla%2C_India%2C_Panoramic_view_of_Shimla_hills.jpg",
  "tungnath.jpg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a5/Tungnath_temple%2C_Himalayas.jpg/960px-Tungnath_temple%2C_Himalayas.jpg",
  "kashmir.jpg": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/17/Dal_Lake%2C_Srinagar%2C_Jammu_and_Kashmir.jpg/960px-Dal_Lake%2C_Srinagar%2C_Jammu_and_Kashmir.jpg"
};

(async () => {
  const dir = path.join(__dirname, "..", "assets", "images");
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, url] of Object.entries(images)) {
    const response = await fetch(url, { headers: { "User-Agent": "HolidaysFactoryDemo/1.0" } });
    if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
    const buffer = Buffer.from(await response.arrayBuffer());
    fs.writeFileSync(path.join(dir, name), buffer);
    console.log(`${name}: ${buffer.length} bytes`);
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
