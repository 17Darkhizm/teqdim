const path = require("path");

function inside(root, file) {
  const base = path.resolve(root);
  const target = path.resolve(file);
  const rel = path.relative(base, target);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

function imageFile(name) {
  const text = String(name || "");
  if (text !== path.basename(text)) return "";
  return /^[A-Za-z0-9][A-Za-z0-9_-]{0,40}\.(png|jpe?g)$/i.test(text) ? text : "";
}

function imageKey(name) {
  const text = String(name || "");
  return /^[A-Za-z][A-Za-z0-9_-]{0,31}$/.test(text) ? text : "";
}

function deckOutput(dir, name) {
  const text = String(name || "");
  if (text !== path.basename(text) || !/^[^<>:"/\\|?*\u0000-\u001F]{1,80}\.pptx$/i.test(text)) return "";
  const full = path.resolve(dir, text);
  return inside(dir, full) ? full : "";
}

function allowedLicense(name) {
  const value = String(name || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  if (!value || /non-?commercial|\bnc\b|all rights reserved/.test(value)) return false;
  return /public domain|^cc0|^cc[- ]by(?!-nc)/.test(value);
}

function wikimediaFile(url) {
  try {
    const parsed = new URL(String(url || ""));
    return parsed.protocol === "https:" && parsed.hostname === "upload.wikimedia.org";
  } catch {
    return false;
  }
}

module.exports = { inside, imageFile, imageKey, deckOutput, allowedLicense, wikimediaFile };
