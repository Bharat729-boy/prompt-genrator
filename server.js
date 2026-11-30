/**
 * Minimal static server for local preview: bun server.js
 * Serves only the files this app needs, from this directory.
 */
const ROOT = import.meta.dir;
const requestedPort = Number(process.env.PORT);
const PORT = Number.isInteger(requestedPort) && requestedPort > 0 && requestedPort < 65536 ? requestedPort : 4173;
const HOST = "127.0.0.1";

const MIME = {
  html: "text/html; charset=utf-8",
  css: "text/css; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  json: "application/json; charset=utf-8",
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  ico: "image/x-icon",
  woff2: "font/woff2",
};

function notFound() {
  return new Response("Not found", {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}

Bun.serve({
  hostname: HOST,
  port: PORT,
  async fetch(request) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405 });
    }

    let pathname;
    try {
      pathname = decodeURIComponent(new URL(request.url).pathname);
    } catch {
      return notFound();
    }

    if (pathname === "/" || pathname === "") pathname = "/index.html";
    if (pathname.includes("\0") || pathname.includes("..")) return notFound();

    const extension = pathname.split(".").pop()?.toLowerCase() ?? "";
    if (!MIME[extension]) return notFound();

    const file = Bun.file(`${ROOT}${pathname}`);
    if (!(await file.exists())) return notFound();

    return new Response(request.method === "HEAD" ? null : file, {
      headers: {
        "content-type": MIME[extension],
        "cache-control": "no-store",
      },
    });
  },
});

console.log(`Prompt Forge running at http://${HOST}:${PORT}`);
