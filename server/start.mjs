// Production entry: the Astro server with security headers on every response.
//
// Start with `npm start`. The previous command, `node ./dist/server/entry.mjs`,
// still works but sends no security headers, so switching back is the rollback.
import http from "node:http";
import { securityHeaders } from "./security-headers.mjs";

process.env.ASTRO_NODE_AUTOSTART = "disabled";
const { handler, options } = await import("../dist/server/entry.mjs");

const port = Number(process.env.PORT) || options.port || 8080;
const host =
  process.env.HOST ??
  (typeof options.host === "boolean" ? (options.host ? "0.0.0.0" : "localhost") : options.host);

const server = http.createServer((req, res) => {
  const protocol = req.headers["x-forwarded-proto"]?.split(",")[0].trim();
  for (const [name, value] of Object.entries(securityHeaders(req.url, protocol))) {
    res.setHeader(name, value);
  }
  handler(req, res);
});

server.listen(port, host, () => console.log(`Stödlinjer lyssnar på ${host}:${port}`));
