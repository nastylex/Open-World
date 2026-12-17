import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { createApi, check, newState } from "./runner.js";
import { readFile } from "node:fs/promises";

const db = new DatabaseSync(process.env.DB || "world.sqlite");
db.exec("CREATE TABLE IF NOT EXISTS world (id INTEGER PRIMARY KEY, data TEXT)");
const state =
  JSON.parse(
    db.prepare("SELECT data FROM world WHERE id=1").get()?.data || "null",
  ) || newState();
const save = () =>
  db
    .prepare("INSERT OR REPLACE INTO world VALUES(1,?)")
    .run(JSON.stringify(state));
const api = createApi(state, save);
const types = {
  html: "text/html",
  js: "text/javascript",
  css: "text/css",
  jpg: "image/jpeg",
  woff2: "font/woff2",
  png: "image/png",
  webmanifest: "application/manifest+json",
};
createServer(async (req, res) => {
  try {
    if (req.url === "/api" && req.method === "POST") {
      check(req.headers["content-type"] === "application/json");
      let size = 0,
        chunks = [];
      for await (const chunk of req) {
        size += chunk.length;
        check(size < 4000000);
        chunks.push(chunk);
      }
      const result = await api(
        JSON.parse(Buffer.concat(chunks)),
        req.headers.authorization?.slice(7),
      );
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(result));
    } else {
      const path =
        req.url === "/" ? "index.html" : req.url.slice(1).split("?")[0];
      check(
        /^[\w.\/-]+$/.test(path) &&
          !path.includes("..") &&
          !path.startsWith("/"),
      );
      const data = await readFile("web/" + path);
      res.writeHead(200, {
        "Content-Type":
          types[path.split(".").pop()] || "application/octet-stream",
      });
      res.end(data);
    }
  } catch (err) {
    res.writeHead(400);
    res.end(
      JSON.stringify({ error: err.code ? "Service unavailable" : err.message }),
    );
  }
}).listen(process.env.PORT || 3000, process.env.HOST || "127.0.0.1");
