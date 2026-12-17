import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, randomInt } from "node:crypto";
import { readFile } from "node:fs/promises";
import nodemailer from "nodemailer";

const db = new DatabaseSync(process.env.DB || "world.sqlite");
db.exec("CREATE TABLE IF NOT EXISTS world (id INTEGER PRIMARY KEY, data TEXT)");
const state = JSON.parse(
  db.prepare("SELECT data FROM world WHERE id=1").get()?.data || "null",
) || { users: [], runs: [], teams: [], events: [], messages: [], sessions: {} };
const save = () =>
  db
    .prepare("INSERT OR REPLACE INTO world VALUES(1,?)")
    .run(JSON.stringify(state));
const codes = new Map();
const uid = () => randomBytes(24).toString("hex");
const mail =
  process.env.SMTP_URL && nodemailer.createTransport(process.env.SMTP_URL);
function check(ok, message = "Invalid input") {
  if (!ok) throw Error(message);
}
function str(value, len = 60) {
  check(typeof value === "string" && value.trim() && value.length <= len);
  return value.trim();
}
function profile(p) {
  const name = str(p.name, 22);
  check(
    /^[a-z0-9_.-]{2,22}$/i.test(name),
    "Use 2–22 letters, digits, dots, hyphens or underscores",
  );
  check(
    Number.isInteger(p.age) && p.age >= 1 && p.age <= 120,
    "Enter your age",
  );
  check(Number.isInteger(p.photo) && p.photo >= 0 && p.photo < 12);
  return { name, age: p.age, photo: p.photo };
}
function snapshot(id) {
  const { users, runs, teams, events, messages } = state;
  return {
    id,
    users: users.map(({ id: user, name, photo }) => ({
      id: user,
      name,
      photo,
    })),
    age: users.find((u) => u.id === id)?.age,
    runs: runs.map((r) =>
      r.public || r.user === id
        ? r
        : { user: r.user, km: r.km, sec: r.sec, date: r.date },
    ),
    teams: teams.map((t) => ({
      ...t,
      invites:
        t.members[0] === id ? t.invites : t.invites.filter((i) => i === id),
    })),
    events: events.filter(
      (e) => e.global || e.invites.includes(id) || e.host === id,
    ),
    messages: messages.filter((m) => m.from === id || m.to === id),
  };
}
async function api(p, token) {
  const { users, runs, teams, events, messages, sessions } = state;
  const now = Date.now();
  const session = sessions[token];
  let id = session?.until > now ? session.id : null;
  const user = users.find((u) => u.id === id);
  const email = String(p.email || "")
    .toLowerCase()
    .trim();
  const code = codes.get(email);
  if (p.action === "code") {
    check(
      /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) &&
        email.length < 200,
      "Invalid email",
    );
    check(
      !code || now - code.time >= 60000,
      "Wait one minute before resending",
    );
    const value = String(randomInt(100000, 1000000));
    codes.set(email, { value, time: now, tries: 0 });
    if (mail)
      await mail.sendMail({
        from: process.env.MAIL_FROM,
        to: email,
        subject: "Open World sign-in",
        text: "Your 10-minute code is " + value,
      });
    else console.log("Local sign-in code for", email, value);
    return { local: !mail, exists: users.some((u) => u.email === email) };
  }
  if (p.action === "verify") {
    check(
      code &&
        now - code.time < 600000 &&
        ++code.tries <= 5 &&
        code.value === p.code,
      "Invalid or expired code",
    );
    let account = users.find((u) => u.email === email);
    if (!account) {
      const data = profile(p);
      check(
        !users.some((u) => u.name.toLowerCase() === data.name.toLowerCase()),
        "Username taken",
      );
      account = { ...data, email, id: uid(), edits: [] };
      users.push(account);
    }
    codes.delete(email);
    token = uid();
    sessions[token] = { id: account.id, until: now + 2592000000 };
    save();
    return { token, ...snapshot(account.id) };
  }
  if (p.action === "load") {
    if (user) {
      const next = new Date(now);
      next.setUTCHours(6, 0, 0, 0);
      if (next.getTime() + 3600000 <= now)
        next.setUTCDate(next.getUTCDate() + 1);
      const key = "daily-" + next.getTime();
      if (!events.some((e) => e.id === key)) {
        events.push({
          id: key,
          global: true,
          start: next.getTime(),
          km: 5,
          limit: 60,
          race: true,
          location: "Worldwide · choose a safe route",
          joined: [],
          invites: [],
          progress: {},
        });
        save();
      }
    }
    return snapshot(id);
  }
  check(user, "Sign in again");
  const team = teams.find((t) => t.id === p.team);
  const leader = team?.members[0] === id;
  const event = events.find((e) => e.id === p.event);
  const validTarget = (target) =>
    target !== id && users.some((u) => u.id === target);
  switch (p.action) {
    case "logout":
      delete sessions[token];
      id = null;
      break;
    case "edit": {
      const data = profile(p);
      check(
        !users.some(
          (u) => u !== user && u.name.toLowerCase() === data.name.toLowerCase(),
        ),
        "Username taken",
      );
      if (data.name !== user.name || data.age !== user.age) {
        user.edits = user.edits.filter((time) => time > now - 365 * 86400000);
        check(user.edits.length < 2, "Two changes allowed per year");
        user.edits.push(now);
      }
      Object.assign(user, data);
      break;
    }
    case "run": {
      const { km, sec, points } = p;
      check(
        Number.isFinite(km) &&
          km > 0 &&
          km < 1000 &&
          Number.isFinite(sec) &&
          sec > 0 &&
          km / sec < 0.013,
        "Check distance and elapsed time",
      );
      check(
        Array.isArray(points) &&
          points.every(
            (a) =>
              Array.isArray(a) && a.length === 2 && a.every(Number.isFinite),
          ),
      );
      const key = str(p.key);
      if (!runs.some((r) => r.user === id && r.id === key))
        runs.unshift({
          id: key,
          user: id,
          km,
          sec,
          points,
          date: now,
          title: str(p.title),
          public: p.public === true,
        });
      break;
    }
    case "share": {
      const run = runs.find((r) => r.id === p.key && r.user === id);
      check(run);
      run.public = p.public === true;
      break;
    }
    case "message": {
      check(validTarget(p.to));
      const thread = messages.filter(
        (m) => [id, p.to].includes(m.from) && [id, p.to].includes(m.to),
      );
      check(
        thread.length < 3 || thread.some((m) => m.from === p.to),
        "Wait for a reply before sending more requests",
      );
      messages.push({ from: id, to: p.to, text: str(p.text, 1000), date: now });
      break;
    }
    case "team": {
      const mine = runs.filter((r) => r.user === id);
      check(
        mine.length && mine.reduce((s, r) => s + r.km, 0) / mine.length >= 7,
        "Average 7 km per run to create a team",
      );
      teams.push({
        name: str(p.name, 30),
        members: [id],
        invites: [],
        id: uid(),
      });
      break;
    }
    case "invite":
      check(
        leader &&
          validTarget(p.to) &&
          !team.members.includes(p.to) &&
          !team.invites.includes(p.to),
        "Check invitation",
      );
      team.invites.push(p.to);
      break;
    case "join":
      check(
        team?.invites.includes(id) && team.members.length < 15,
        "Team full or invitation expired",
      );
      team.members.push(id);
      team.invites.splice(team.invites.indexOf(id), 1);
      break;
    case "schedule": {
      const { start, km, race } = p;
      check(
        Number.isFinite(start) &&
          start > now &&
          Number.isFinite(km) &&
          km > 0 &&
          km <= 500,
        "Choose a future time and distance",
      );
      if (p.team)
        check(leader && team.members.length >= 3, "Team needs three members");
      const invites = team ? team.members.slice(1) : [...new Set(p.invites)];
      check(invites.every(validTarget));
      if (race)
        check(
          invites.length >= 3 && invites.length <= 10,
          "Invite 3–10 runners",
        );
      events.push({
        id: uid(),
        host: id,
        start,
        km,
        race: !!race,
        location: str(p.location),
        team: team?.id,
        invites,
        joined: [id],
        progress: {},
        limit: p.limit > 0 && Number.isFinite(p.limit) ? p.limit : 60,
      });
      break;
    }
    case "accept":
      check(
        (event?.global || event?.invites.includes(id)) &&
          !event.stopped &&
          !event.winner &&
          (!event.race || now <= event.start + event.limit * 60000),
      );
      if (!event.joined.includes(id)) event.joined.push(id);
      break;
    case "stop":
      check(event?.host === id);
      event.stopped = true;
      break;
    case "progress":
      check(
        event?.joined.includes(id) &&
          now >= event.start &&
          !event.stopped &&
          !event.winner &&
          (!event.race || now <= event.start + event.limit * 60000),
        "Event closed",
      );
      check(
        Number.isFinite(p.km) &&
          p.km >= 0 &&
          p.km * 1000 <= ((now - event.start) / 1000) * 13 + 15,
      );
      event.progress[id] = Math.max(event.progress[id] || 0, p.km);
      if (event.race && p.km >= event.km) event.winner = id;
      break;
    default:
      check(false);
  }
  save();
  return snapshot(id);
}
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
