// Outbound lookup for an AI plan. Wikipedia supplies short extracts.
// Wikimedia Commons supplies freely licensed images. No API key is stored.
const USER_AGENT = 'Teqdim/0.1 (https://github.com/17Darkhizm/teqdim)';
const WIKIS = ['https://az.wikipedia.org', 'https://en.wikipedia.org'];
const COMMONS = 'https://commons.wikimedia.org/w/api.php';

function clean(value, max) {
  return String(value || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

export function searchQuery(topic, material = '') {
  const head = clean(topic, 120);
  const note = clean(material, 160);
  return [head, note].filter(Boolean).join(' ').slice(0, 240);
}

function allowedLicense(name) {
  const value = clean(name, 80).toLowerCase();
  if (!value || /non-?commercial|\bnc\b|all rights reserved/.test(value)) return false;
  return /public domain|^cc0|^cc[- ]by(?!-nc)/.test(value);
}

function imageSize(bytes) {
  if (bytes.length >= 24 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    const width = bytes.readUInt32BE(16);
    const height = bytes.readUInt32BE(20);
    if (width > 0 && height > 0 && width <= 1280 && height <= 1280) return { mime: 'image/png', width, height };
    return null;
  }
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let pos = 2;
  while (pos + 8 < bytes.length) {
    if (bytes[pos] !== 0xff) return null;
    while (bytes[pos] === 0xff) pos += 1;
    const marker = bytes[pos++];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) continue;
    const size = bytes.readUInt16BE(pos);
    if (size < 2 || pos + size > bytes.length) return null;
    if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
      const height = bytes.readUInt16BE(pos + 3);
      const width = bytes.readUInt16BE(pos + 5);
      if (width > 0 && height > 0 && width <= 1280 && height <= 1280) return { mime: 'image/jpeg', width, height };
      return null;
    }
    pos += size;
  }
  return null;
}

async function readJson(response, limit = 1024 * 1024) {
  const reader = response.body?.getReader();
  if (!reader) return null;
  let size = 0;
  const chunks = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) return null;
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  try {
    return JSON.parse(Buffer.concat(chunks.map(chunk => Buffer.from(chunk))).toString('utf8'));
  } catch {
    return null;
  }
}

async function getJson(fetchImpl, url, signal) {
  const response = await fetchImpl(url, {
    signal,
    headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
  });
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    return null;
  }
  return readJson(response);
}

async function wikiHits(fetchImpl, origin, query, signal) {
  const url = `${origin}/w/api.php?action=query&list=search&srlimit=2&format=json&srsearch=${encodeURIComponent(query)}`;
  const payload = await getJson(fetchImpl, url, signal);
  const hits = payload?.query?.search;
  return Array.isArray(hits) ? hits.filter(hit => hit && hit.pageid && hit.title).slice(0, 2) : [];
}

async function wikiExtract(fetchImpl, origin, pageid, signal) {
  const url = `${origin}/w/api.php?action=query&prop=extracts|info&inprop=url&exintro=1&explaintext=1&exchars=700&format=json&pageids=${pageid}`;
  const payload = await getJson(fetchImpl, url, signal);
  const page = payload?.query?.pages?.[String(pageid)];
  const text = clean(page?.extract, 700);
  const title = clean(page?.title, 160);
  const pageUrl = typeof page?.fullurl === 'string' && page.fullurl.startsWith(`${origin}/wiki/`) ? page.fullurl : '';
  if (!text || !title || !pageUrl) return null;
  return { title, url: pageUrl, text };
}

async function downloadThumb(fetchImpl, url, signal) {
  if (!url.startsWith('https://upload.wikimedia.org/')) return null;
  const response = await fetchImpl(url, { signal, headers: { Accept: 'image/avif,image/webp,image/png,image/jpeg', 'User-Agent': USER_AGENT } });
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    return null;
  }
  const reader = response.body?.getReader();
  if (!reader) return null;
  let size = 0;
  const chunks = [];
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 180000) return null;
      chunks.push(Buffer.from(value));
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  const bytes = Buffer.concat(chunks);
  const info = imageSize(bytes);
  if (!info) return null;
  const data = `data:${info.mime};base64,${bytes.toString('base64')}`;
  if (data.length > 290000) return null;
  return { ...info, data };
}

async function commonsImages(fetchImpl, query, signal) {
  const url = `${COMMONS}?action=query&generator=search&gsrnamespace=6&gsrlimit=6&prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=800&format=json&gsrsearch=${encodeURIComponent(query)}`;
  const payload = await getJson(fetchImpl, url, signal);
  const pages = Object.values(payload?.query?.pages || {});
  const images = [];
  for (const page of pages) {
    if (images.length >= 2) break;
    const info = page?.imageinfo?.[0];
    const license = info?.extmetadata?.LicenseShortName?.value;
    const thumb = info?.thumburl;
    if (!info || !allowedLicense(license) || typeof thumb !== 'string') continue;
    if (info.mime !== 'image/jpeg' && info.mime !== 'image/png') continue;
    const file = await downloadThumb(fetchImpl, thumb, signal);
    if (!file) continue;
    const artist = clean(info.extmetadata?.Artist?.value, 80) || 'Naməlum müəllif';
    const description = clean(info.extmetadata?.ImageDescription?.value || page.title, 140).replace(/^File:/, '');
    images.push({
      data: file.data,
      width: file.width,
      height: file.height,
      alt: description || 'Mövzuya uyğun şəkil',
      credit: `${artist} · ${clean(license, 40)} · Wikimedia Commons`.slice(0, 200),
    });
  }
  return images;
}

/** Topic and a short slice of the material leave the computer. Failure returns an empty result. */
export async function gatherOutside(input, signal, fetchImpl = fetch) {
  const query = searchQuery(input?.topic, input?.material);
  if (!query) return { extracts: [], images: [] };
  const limited = AbortSignal.any([signal, AbortSignal.timeout(8000)].filter(Boolean));
  try {
    let extracts = [];
    for (const origin of WIKIS) {
      const hits = await wikiHits(fetchImpl, origin, query, limited);
      const pages = await Promise.all(hits.map(hit => wikiExtract(fetchImpl, origin, hit.pageid, limited)));
      extracts = pages.filter(Boolean);
      if (extracts.length) break;
    }
    const images = await commonsImages(fetchImpl, query, limited);
    return { extracts: extracts.slice(0, 2), images };
  } catch (error) {
    if (signal?.aborted) throw error;
    return { extracts: [], images: [] };
  }
}
