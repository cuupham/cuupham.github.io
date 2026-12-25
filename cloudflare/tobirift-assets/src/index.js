// Tobirift image worker: serves images from a private R2 bucket.
// Only GET/HEAD under assets/images/ are allowed; everything else is 404.

const KEY_PREFIX = "assets/images/";
const CACHE_CONTROL = "public, max-age=2592000, stale-while-revalidate=86400";

const CONTENT_TYPES = {
  webp: "image/webp",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  svg: "image/svg+xml",
  avif: "image/avif",
};

export function parseKey(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const key = decoded.replace(/^\/+/, "");
  if (!key.startsWith(KEY_PREFIX)) return null;
  if (key.includes("..") || key.includes("\\") || key.endsWith("/")) return null;
  return key;
}

export function refererAllowed(referer, allowedHosts) {
  if (!referer) return true; // direct open, social crawlers
  let host;
  try {
    host = new URL(referer).hostname;
  } catch {
    return false;
  }
  return allowedHosts.some(
    (allowed) => host === allowed || host.endsWith(`.${allowed}`),
  );
}

function contentTypeFor(key, metadataType) {
  if (metadataType) return metadataType;
  const ext = key.split(".").pop()?.toLowerCase();
  return CONTENT_TYPES[ext] ?? "application/octet-stream";
}

export async function handleRequest(request, env, cache) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  const url = new URL(request.url);
  const key = parseKey(url.pathname);
  if (!key) return new Response("Not Found", { status: 404 });

  const allowedHosts = (env.ALLOWED_REFERER_HOSTS ?? "cuupham.github.io")
    .split(",")
    .map((h) => h.trim())
    .filter(Boolean);
  if (!refererAllowed(request.headers.get("Referer"), allowedHosts)) {
    return new Response("Forbidden", { status: 403 });
  }

  const cacheKey = new Request(url.toString(), { method: "GET" });
  if (cache && request.method === "GET") {
    const cached = await cache.match(cacheKey);
    if (cached) return cached;
  }

  const object =
    request.method === "HEAD"
      ? await env.BUCKET.head(key)
      : await env.BUCKET.get(key);
  if (!object) return new Response("Not Found", { status: 404 });

  const headers = new Headers();
  headers.set("Content-Type", contentTypeFor(key, object.httpMetadata?.contentType));
  headers.set("Cache-Control", CACHE_CONTROL);
  headers.set("ETag", object.httpEtag);
  if (object.size != null) headers.set("Content-Length", String(object.size));

  const response = new Response(
    request.method === "HEAD" ? null : object.body,
    { status: 200, headers },
  );

  if (cache && request.method === "GET") {
    await cache.put(cacheKey, response.clone());
  }
  return response;
}

export default {
  async fetch(request, env, ctx) {
    return handleRequest(request, env, caches.default);
  },
};
