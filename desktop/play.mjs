import { createServer } from "node:http";
import {
  openSync,
  closeSync,
  unlinkSync,
  statSync,
  readFileSync,
  writeFileSync,
  renameSync,
  mkdirSync,
  existsSync,
  readdirSync,
} from "node:fs";
import { randomUUID } from "node:crypto";
import { homedir } from "node:os";
import { join, extname, resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
const base = fileURLToPath(new URL(".", import.meta.url));
const slotPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const empty = { career: null, revision: null };
const read = (f) =>
  existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : empty;
function atomic(path, data) {
  const tmp = path + "." + randomUUID() + ".tmp";
  writeFileSync(tmp, JSON.stringify(data), { mode: 0o600 });
  renameSync(tmp, path);
}
function summary(data) {
  const { career: s, savedAt } = data;
  if (!s?.teamId || !s.world) throw Error("Unreadable career");
  const info = s.careerIdentity?.setup,
    team = s.standings?.find((x) => x.id === s.teamId);
  return {
    savedAt,
    team: s.teamId,
    name: info?.name || team?.name || "Career",
    manager: info?.manager,
    year: s.year,
    round: s.round,
    phase: s.world.phase,
    record: team ? [team.wins, team.draws, team.losses] : null,
    live: !!s.activeMatch,
  };
}
export async function startServer({
  port = Number(process.env.RUGBY_PORT || 4173),
  dir = process.env.RUGBY_SAVE_DIR || join(homedir(), "RugbyManagerSaves"),
} = {}) {
  let host;
  const cache = new Map();
  function brief(file) {
    if (!existsSync(file)) return null;
    try {
      const { mtimeMs, size } = statSync(file),
        old = cache.get(file);
      if (old?.stamp === mtimeMs && old.size === size) return old.info;
      const info = summary(read(file));
      cache.set(file, { stamp: mtimeMs, size, info });
      return info;
    } catch {
      return { damaged: true };
    }
  }
  function files(id) {
    const folder = id === "legacy" ? dir : join(dir, id);
    return {
      folder,
      file: join(folder, "career.json"),
      backup: join(folder, "previous.json"),
      older: join(folder, "older.json"),
    };
  }

  const types = {
    ".html": "text/html",
    ".js": "text/javascript",
    ".css": "text/css",
    ".png": "image/png",
    ".webp": "image/webp",
    ".jpg": "image/jpeg",
    ".svg": "image/svg+xml",
  };
  mkdirSync(dir, { recursive: true });
  const server = createServer(async (req, res) => {
    const reply = (status, obj) => {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(obj));
    };
    try {
      if (
        req.headers.host !== host ||
        (req.headers.origin && req.headers.origin !== "http://" + host)
      )
        return reply(403, { error: "Local access only" });
      const url = new URL(req.url, "http://" + host);
      if (url.pathname === "/api/library" && req.method === "GET") {
        const ids = [
          "legacy",
          ...readdirSync(dir, { withFileTypes: true })
            .filter((x) => x.isDirectory() && slotPattern.test(x.name))
            .map((x) => x.name),
        ];
        const slots = [];
        for (const id of ids) {
          const { file, backup, older } = files(id),
            current = brief(file);
          const copies = ["previous", "older"].filter((_, i) =>
            existsSync([backup, older][i]),
          );
          if (current || copies.length)
            slots.push({ id, ...(current ?? { damaged: true }), copies });
        }
        return reply(
          200,
          slots.sort((a, b) =>
            (b.savedAt ?? "").localeCompare(a.savedAt ?? ""),
          ),
        );
      }
      if (url.pathname === "/api/preferences") {
        const path = join(dir, "display.json");
        if (req.method === "GET")
          return reply(200, existsSync(path) ? read(path) : {});
        if (
          req.method !== "PUT" ||
          req.headers["content-type"] !== "application/json"
        )
          return reply(405, {});
        let raw = "";
        for await (const c of req) {
          raw += c;
          if (raw.length > 1024) return reply(413, {});
        }
        const { scale, compact, motion, sounds } = JSON.parse(raw);
        if (
          ![90, 100, 110, 120].includes(scale) ||
          ![compact, motion, sounds].every((x) => typeof x === "boolean")
        )
          return reply(400, {});
        atomic(path, { scale, compact, motion, sounds });
        return reply(200, {});
      }
      if (url.pathname !== "/api/career") {
        const file = ["/", "/play"].includes(url.pathname)
          ? "index.html"
          : url.pathname.slice(1);
        if (
          !/^(index\.html|(?:assets|portraits)\/[\w./-]+)$/.test(file) ||
          file.includes("..") ||
          !types[extname(file)]
        )
          return reply(404, {});
        const bytes = readFileSync(join(base, file));
        res.writeHead(200, {
          "Content-Type": types[extname(file)],
          "Cache-Control": "no-cache",
        });
        return res.end(bytes);
      }
      const slot = url.searchParams.get("slot") ?? "legacy";
      if (slot !== "legacy" && !slotPattern.test(slot))
        return reply(400, { error: "Invalid career slot" });
      const { folder, file, backup, older } = files(slot);
      if (
        slot !== "legacy" &&
        existsSync(folder) &&
        !readdirSync(dir, { withFileTypes: true }).some(
          (x) => x.name === slot && x.isDirectory(),
        )
      )
        return reply(400, {});

      if (req.method === "GET") {
        const snapshot = url.searchParams.get("snapshot");
        const target =
          snapshot === "previous"
            ? backup
            : snapshot === "older"
              ? older
              : file;
        const data = read(target);
        if (url.searchParams.has("summary"))
          return reply(200, data.career ? summary(data) : null);
        return reply(
          200,
          url.searchParams.has("envelope") ? data : data.career,
        );
      }
      if (req.method !== "PUT") return reply(405, {});
      const chunks = [];
      let size = 0;
      for await (const c of req) {
        size += c.length;
        if (size > 64000000) return reply(413, { error: "Save too large" });
        chunks.push(c);
      }
      const payload = Buffer.concat(chunks),
        career = JSON.parse(
          req.headers["content-type"] === "application/gzip"
            ? gunzipSync(payload, { maxOutputLength: 128000000 })
            : payload,
        );
      if (
        career?.version !== 6 ||
        !career.world ||
        !career.teamId ||
        !career.fixtures
      )
        return reply(400, { error: "Unrecognised career" });
      mkdirSync(folder, { recursive: true });
      const lock = join(folder, "writing.lock");
      let fd;
      try {
        fd = openSync(lock, "wx");
      } catch (e) {
        if (e.code === "EEXIST")
          return reply(409, {
            error:
              "A save is in progress. If interrupted, close all game servers before removing writing.lock from " +
              folder,
          });
        throw e;
      }
      try {
        const old = read(file);
        if (
          old.revision
            ? req.headers["x-career-revision"] !== old.revision
            : req.headers["x-career-create"] !== "1"
        )
          return reply(409, {
            error:
              "Another tab saved this career. Review the conflict before replacing it.",
          });
        const revision = randomUUID(),
          savedAt = new Date().toISOString();

        if (old.career) {
          // Keep a second recovery point without copying a large file on every autosave.

          if (
            existsSync(backup) &&
            (!existsSync(older) ||
              Date.now() - statSync(older).mtimeMs > 600000)
          ) {
            try {
              const previous = read(backup);
              if (previous.career) atomic(older, previous);
            } catch (e) {
              if (!(e instanceof SyntaxError)) throw e;
            }
          }
          atomic(backup, old);
        }
        atomic(file, { career, revision, savedAt });
        reply(200, { revision, savedAt });
      } finally {
        closeSync(fd);
        unlinkSync(lock);
      }
    } catch (e) {
      reply(e.code === "ENOENT" ? 404 : 500, {
        error: "Could not read or write local game data. Check " + dir,
      });
    }
  });

  return new Promise((ok, fail) => {
    server.once("error", fail);
    server.listen(port, "127.0.0.1", () => {
      host = "127.0.0.1:" + server.address().port;
      ok({ server, url: "http://" + host + "/play", dir });
    });
  });
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  startServer().catch(e=>{
    if(e.code==="EADDRINUSE"&&!process.env.RUGBY_PORT)return startServer({port:0})
    throw e
  })
    .then(({ url, dir }) =>
      console.log(
        "Play at " +
          url +
          "\nSaves: " +
          dir +
          "\nKeep this window open. Ctrl+C stops the game.",
      ),
    )
    .catch((e) => {
      console.error(
        e.code === "EADDRINUSE"
          ? "Port " +
              (process.env.RUGBY_PORT || 4173) +
              " is already in use. Stop the previous game with Ctrl+C or launch the desktop edition."
          : "Unable to start Rugby Manager: " + e.message,
      );
      process.exitCode = 1;
    });
}
