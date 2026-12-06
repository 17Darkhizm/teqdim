// Commons şəkillərini endirir: node dl.js <qovluq> <siyahı.json>  ([[key, "Fayl adı", "təsvir"], ...])
const fs = require("fs"), path = require("path");
const { imageKey, allowedLicense, wikimediaFile } = require("../safe");
const UA = { "User-Agent": "Teqdim/0.1 (https://github.com/17Darkhizm/teqdim)" };
const MAX_BYTES = 2 * 1024 * 1024;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function readLimited(response) {
  const reader = response.body && response.body.getReader();
  if (!reader) return null;
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) return null;
      chunks.push(Buffer.from(value));
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  return Buffer.concat(chunks);
}

(async () => {
  const [dir, listFile] = process.argv.slice(2);
  const list = JSON.parse(fs.readFileSync(listFile, "utf8"));
  const metaFile = path.join(dir, "images.json");
  const meta = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, "utf8")) : {};
  for (const [rawKey, title, desc] of list) {
    const key = imageKey(rawKey);
    if (!key) { console.log("AÇAR:", rawKey); continue; }
    if (meta[key] && fs.existsSync(path.join(dir, meta[key].file || ""))) continue;
    let page;
    for (let i = 0; i < 5; i++) {
      const response = await fetch("https://commons.wikimedia.org/w/api.php?" + new URLSearchParams({ action: "query", titles: "File:" + title, prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: "1280", format: "json" }), { headers: UA, signal: AbortSignal.timeout(8000) });
      const text = await response.text();
      if (text[0] === "{") { page = JSON.parse(text); break; }
      await sleep(8000);
    }
    const info = page && page.query && page.query.pages && Object.values(page.query.pages)[0];
    if (!info || !info.imageinfo) { console.log("YOX:", key, title); continue; }
    const image = info.imageinfo[0];
    const extra = image.extmetadata || {};
    const license = extra.LicenseShortName && extra.LicenseShortName.value || "";
    if (!allowedLicense(license)) { console.log("LİSENZİYA:", key, license || "yoxdur"); continue; }
    const remote = image.thumburl || image.url;
    if (!wikimediaFile(remote)) { console.log("ÜNVAN:", key); continue; }
    const ext = /\.png(\?|$)/i.test(remote) ? ".png" : /\.jpe?g(\?|$)/i.test(remote) ? ".jpg" : "";
    if (!ext) { console.log("FORMAT:", key); continue; }
    let buf;
    for (let i = 0; i < 5; i++) {
      const response = await fetch(remote, { headers: UA, signal: AbortSignal.timeout(8000) });
      if (response.ok) buf = await readLimited(response);
      else await response.body?.cancel().catch(() => {});
      if (buf) break;
      await sleep(15000);
    }
    if (!buf) { console.log("ENDİRİLMƏDİ:", key); continue; }
    const file = key + ext;
    fs.writeFileSync(path.join(dir, file), buf);
    const artist = String(extra.Artist && extra.Artist.value || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim().slice(0, 40);
    meta[key] = {
      file,
      desc: String(desc || "").replace(/\s+/g, " ").trim().slice(0, 140),
      credit: `Foto: ${artist ? artist + ", " : ""}Wikimedia Commons, ${String(license).slice(0, 40)}`,
      page: "https://commons.wikimedia.org/wiki/File:" + String(title).replace(/ /g, "_"),
    };
    console.log("ok", key, buf.length, license);
    fs.writeFileSync(metaFile, JSON.stringify(meta, null, 1));
    await sleep(5000);
  }
  fs.writeFileSync(path.join(dir, "list.md"), "# Mövcud şəkillər (image sahəsinə yalnız bu açarlar)\n\n" + Object.entries(meta).map(([k, v]) => `- \`${k}\` — ${v.desc}`).join("\n") + "\n");
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
