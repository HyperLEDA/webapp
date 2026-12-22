import crypto from "node:crypto";
import fsSync from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const ALADIN_SCRIPT_UPSTREAM =
  "https://aladin.cds.unistra.fr/AladinLite/api/v3/latest/aladin.js";
const ALADIN_LOGGER_URL =
  "https://alasky.unistra.fr/cgi/AladinLiteLogger/log.py";
const CACHE_DIR =
  process.env.ALADIN_CACHE_DIR || path.join(os.tmpdir(), "leda-aladin-cache");
const CACHE_MAX_BYTES = 512 * 1024 * 1024;
const UPSTREAM_TIMEOUT_MS = 30_000;

const HIPS_ROOTS = {
  "desi-legacy":
    "https://alasky.cds.unistra.fr/DESI-legacy-surveys/DR10/CDS_P_DESI-Legacy-Surveys_DR10_color",
  sdss9: "https://alasky.cds.unistra.fr/SDSS/DR9/color",
  panstarrs: "https://alasky.cds.unistra.fr/Pan-STARRS/DR1/color-i-r-g",
  dss2: "https://alasky.cds.unistra.fr/DSS/DSSColor",
  galex: "https://alasky.cds.unistra.fr/GALEX/GR6-03-2014/AIS-Color",
  "2mass": "https://alasky.cds.unistra.fr/2MASS/Color",
  unwise: "https://alasky.cds.unistra.fr/unWISE/color-W2-W1W2-W1",
};

const HIPS_PATH_RE = /^\/hips\/([a-z0-9-]+)(\/.*)?$/;
const SAFE_HIPS_SUFFIX_RE = /^\/[A-Za-z0-9._/-]*$/;

function cacheKey(url) {
  return crypto.createHash("sha256").update(url).digest("hex");
}

function cachePaths(url) {
  const key = cacheKey(url);
  return {
    body: path.join(CACHE_DIR, `${key}.body`),
    meta: path.join(CACHE_DIR, `${key}.json`),
  };
}

async function readCache(url) {
  const files = cachePaths(url);
  try {
    const [metaRaw, body] = await Promise.all([
      fs.readFile(files.meta, "utf8"),
      fs.readFile(files.body),
    ]);
    const meta = JSON.parse(metaRaw);
    return { meta, body };
  } catch {
    return null;
  }
}

function trimCache() {
  if (!fsSync.existsSync(CACHE_DIR)) {
    return;
  }
  const entries = fsSync.readdirSync(CACHE_DIR);

  const files = [];
  let total = 0;
  for (const name of entries) {
    if (!name.endsWith(".body") && !name.endsWith(".json")) {
      continue;
    }
    const filePath = path.join(CACHE_DIR, name);
    try {
      const stat = fsSync.statSync(filePath);
      files.push({ filePath, mtimeMs: stat.mtimeMs, size: stat.size });
      total += stat.size;
    } catch {
      continue;
    }
  }

  if (total <= CACHE_MAX_BYTES) {
    return;
  }

  files.sort((a, b) => a.mtimeMs - b.mtimeMs);
  for (const file of files) {
    if (total <= CACHE_MAX_BYTES) {
      break;
    }
    try {
      fsSync.unlinkSync(file.filePath);
      total -= file.size;
    } catch {
      continue;
    }
  }
}

async function writeCache(url, meta, body) {
  await fs.mkdir(CACHE_DIR, { recursive: true });
  const files = cachePaths(url);
  const tmpBody = `${files.body}.${process.pid}.tmp`;
  const tmpMeta = `${files.meta}.${process.pid}.tmp`;
  await fs.writeFile(tmpBody, body);
  await fs.writeFile(tmpMeta, JSON.stringify(meta));
  await fs.rename(tmpBody, files.body);
  await fs.rename(tmpMeta, files.meta);
  trimCache();
}

function hasUnsafePath(raw) {
  const pathOnly = (raw || "/").split("?")[0];
  if (pathOnly.includes("..")) {
    return true;
  }
  const lowered = pathOnly.toLowerCase();
  if (
    lowered.includes("%2e") ||
    lowered.includes("%2f") ||
    lowered.includes("%5c")
  ) {
    return true;
  }
  try {
    return decodeURIComponent(pathOnly).includes("..");
  } catch {
    return true;
  }
}

function requestPath(req) {
  const raw = req.url || "/";
  try {
    return decodeURIComponent(new URL(raw, "http://aladin.local").pathname);
  } catch {
    return "/";
  }
}

function hipsUpstreamUrl(pathname) {
  const match = HIPS_PATH_RE.exec(pathname);
  if (!match) {
    return null;
  }
  const root = HIPS_ROOTS[match[1]];
  if (!root) {
    return undefined;
  }
  const suffix = match[2] || "/";
  if (
    suffix.includes("..") ||
    suffix.includes("//") ||
    !SAFE_HIPS_SUFFIX_RE.test(suffix)
  ) {
    return undefined;
  }
  return `${root}${suffix === "/" ? "" : suffix}`;
}

function copyCacheHeaders(meta) {
  const headers = {
    "Content-Type": meta.contentType || "application/octet-stream",
    "Cache-Control": meta.cacheControl || "public, max-age=86400",
  };
  if (meta.etag) {
    headers.ETag = meta.etag;
  }
  if (meta.lastModified) {
    headers["Last-Modified"] = meta.lastModified;
  }
  return headers;
}

function send(res, status, headers, body, method) {
  res.writeHead(status, {
    ...headers,
    "Content-Length": Buffer.byteLength(body),
  });
  if (method === "HEAD") {
    res.end();
    return;
  }
  res.end(body);
}

async function fetchUpstream(url) {
  const cached = await readCache(url);
  if (cached) {
    return {
      status: 200,
      headers: copyCacheHeaders(cached.meta),
      body: cached.body,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
    });
    const body = Buffer.from(await response.arrayBuffer());
    const headers = {
      "Content-Type":
        response.headers.get("content-type") || "application/octet-stream",
      "Cache-Control":
        response.headers.get("cache-control") || "public, max-age=86400",
    };
    const etag = response.headers.get("etag");
    const lastModified = response.headers.get("last-modified");
    if (etag) {
      headers.ETag = etag;
    }
    if (lastModified) {
      headers["Last-Modified"] = lastModified;
    }
    if (response.ok) {
      await writeCache(
        url,
        {
          contentType: headers["Content-Type"],
          cacheControl: headers["Cache-Control"],
          etag,
          lastModified,
        },
        body,
      );
    }
    return { status: response.status, headers, body };
  } finally {
    clearTimeout(timer);
  }
}

async function proxyAladinScript(req, res) {
  const upstream = await fetchUpstream(ALADIN_SCRIPT_UPSTREAM);
  let body = upstream.body;
  if (upstream.status === 200) {
    body = Buffer.from(
      body
        .toString("utf8")
        .replaceAll(ALADIN_LOGGER_URL, "/aladin/log"),
    );
  }
  send(res, upstream.status, upstream.headers, body, req.method);
}

export async function handleAladinProxy(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return false;
  }

  const raw = req.url || "/";
  const pathname = requestPath(req);
  if (
    hasUnsafePath(raw) &&
    (pathname.startsWith("/aladin/") ||
      pathname.startsWith("/hips/") ||
      raw.includes("/hips/") ||
      raw.includes("/aladin/"))
  ) {
    send(
      res,
      404,
      { "Content-Type": "text/plain; charset=utf-8" },
      Buffer.from("Unknown HiPS survey"),
      req.method,
    );
    return true;
  }
  if (pathname === "/aladin/log") {
    send(res, 204, { "Cache-Control": "no-store" }, Buffer.alloc(0), req.method);
    return true;
  }
  if (pathname === "/aladin/aladin.js") {
    await proxyAladinScript(req, res);
    return true;
  }

  const upstreamUrl = hipsUpstreamUrl(pathname);
  if (upstreamUrl === null) {
    return false;
  }
  if (upstreamUrl === undefined) {
    send(
      res,
      404,
      { "Content-Type": "text/plain; charset=utf-8" },
      Buffer.from("Unknown HiPS survey"),
      req.method,
    );
    return true;
  }

  const upstream = await fetchUpstream(upstreamUrl);
  send(res, upstream.status, upstream.headers, upstream.body, req.method);
  return true;
}

export function aladinProxyPlugin() {
  function middleware(req, res, next) {
    void handleAladinProxy(req, res)
      .then((handled) => {
        if (!handled) {
          next();
        }
      })
      .catch(() => {
        if (!res.headersSent) {
          res.statusCode = 502;
          res.end("Aladin proxy failed");
          return;
        }
        res.end();
      });
  };

  return {
    name: "aladin-proxy",
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}
