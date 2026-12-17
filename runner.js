import { randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import nodemailer from "nodemailer";
const derive = promisify(scrypt);
export function newState() {
  return {
    users: [],
    runs: [],
    teams: [],
    events: [],
    messages: [],
    sessions: {},
  };
}
const uid = () => randomBytes(24).toString("hex");
const mail =
  process.env.SMTP_URL && nodemailer.createTransport(process.env.SMTP_URL);
export function check(ok, message = "Invalid input") {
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
export function createApi(state, onSave) {
  const codes = new Map(state.codes || []);
  function save() {
    state.codes = [...codes].filter(([, c]) => Date.now() - c.time < 600000);
    onSave();
  }
  function snapshot(id) {
    const { users, runs, teams, events, messages } = state;
    return {
      id,
      emailEnabled: !!mail || !process.env.VERCEL,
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
  return async function api(p, token) {
    check(p && typeof p.action === "string");

    const { users, runs, teams, events, messages, sessions } = state;
    const now = Date.now();
    const session = sessions[token];
    let id = session?.until > now ? session.id : null;
    const user = users.find((u) => u.id === id);
    const email = String(p.email || "")
      .toLowerCase()
      .trim();
    const code = codes.get(email);
    if (p.action === "register" || p.action === "password") {
      const name = str(p.name, 22).toLowerCase();
      const account = users.find((u) => u.name.toLowerCase() === name);
      check(
        typeof p.password === "string" &&
          p.password.length >= 12 &&
          p.password.length <= 128,
        "Use a password of 12–128 characters",
      );
      const salt = account?.salt || uid();
      const hash = await derive(p.password, salt, 64);
      let runner = account;
      if (p.action === "register") {
        check(!account, "Username taken");
        runner = {
          ...profile(p),
          id: uid(),
          edits: [],
          salt,
          hash: hash.toString("hex"),
        };
        users.push(runner);
      } else {
        check(
          account?.hash &&
            timingSafeEqual(hash, Buffer.from(account.hash, "hex")),
          "Incorrect username or password",
        );
      }
      token = uid();
      sessions[token] = { id: runner.id, until: now + 2592000000 };
      save();
      return { token, ...snapshot(runner.id) };
    }

    if (p.action === "code") {
      check(mail || !process.env.VERCEL, "Email delivery is unavailable");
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
      save();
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
      if (code) save();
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
            (u) =>
              u !== user && u.name.toLowerCase() === data.name.toLowerCase(),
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
        messages.push({
          from: id,
          to: p.to,
          text: str(p.text, 1000),
          date: now,
        });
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
  };
}
