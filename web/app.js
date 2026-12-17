const $ = (id) => document.getElementById(id),
  modal = $("modal"),
  card = $("card");
const icon = (name) => `<i data-lucide="${name}"></i>`;
const icons = () => lucide.createIcons();
const esc = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const pic = (i) => `<img alt="" src="images/${i}.jpg">`;
const button = (label, action, style = "secondary") =>
  `<button class="${style}" onclick="${action}">${label}</button>`;
const closeButton = (action) => button(icon("x"), action, "close");
let timer;
function toast(text) {
  const el = $("toast");
  (modal.open ? modal : document.body).append(el);
  el.textContent = text;
  el.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => (el.hidden = true), 4000);
}
function show(title, body) {
  document.body.append($("toast"));
  modal.innerHTML = `<div class="stack"><div class="between"><h2>${esc(title)}</h2>${closeButton("modal.close()")}</div>${body}</div>`;
  icons();
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
modal.onclick = (e) => {
  if (e.target === modal) modal.close();
};
modal.onclose = () => document.body.append($("toast"));
const empty = { users: [], runs: [], messages: [], teams: [], events: [] };
const native = location.hostname === "appassets.androidplatform.net";
let requestNumber = 0,
  applied = 0;
let db = empty,
  guest = JSON.parse(localStorage.guest || "[]"),
  tracking,
  watch,
  clock,
  positionMarker,
  trackLine,
  filter = "all";
const mine = () => (db.id ? db.runs.filter((r) => r.user === db.id) : guest);
const me = () =>
  db.users.find((u) => u.id === db.id) || { name: "Guest runner", photo: 3 };
const person = (id) => db.users.find((u) => u.id === id);
const total = (list, key) => list.reduce((sum, r) => sum + r[key], 0);
function time(sec) {
  const n = Math.round(sec);
  return [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
    .slice(n >= 3600 ? 0 : 1)
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}
const date = (n) =>
  new Date(n).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
const stats = (km, sec) =>
  `<div class="stats"><div><b>${km.toFixed(2)}</b> <span>km</span><small>Distance</small></div><div><b>${km ? time(sec / km) : "–:–"}</b> <span>/km</span><small>Pace</small></div><div><b>${time(sec)}</b><small>Time</small></div></div>`;
async function api(action, data = {}) {
  const sequence = ++requestNumber;
  const response = await fetch("/api", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + (localStorage.token || ""),
    },
    body: JSON.stringify({ action, ...data }),
  });
  const result = await response.json();
  if (result.error) throw Error(result.error);
  if (result.token) localStorage.token = result.token;
  if (result.users && sequence > applied) {
    applied = sequence;
    db = result;
    refresh();
  }
  return result;
}
window.onunhandledrejection = (e) =>
  toast(e.reason.message || "Connection failed");
const center = [0.332, 32.59];
const mobile = () => innerWidth <= 700;
const map = L.map("map", {
  zoomControl: false,
  attributionControl: true,
  zoomSnap: 0.25,
}).setView(center, 13);
map.attributionControl.setPrefix(false);
baseMap().addTo(map);
const routes = L.layerGroup().addTo(map);
const colors = [
  "#bcff39",
  "#ff7246",
  "#48bcff",
  "#b193ff",
  "#ff62ac",
  "#ffc13e",
];
const samples = [
  [
    "Kololo Loop",
    "Maya K.",
    0,
    5.24,
    1588,
    [
      [0, 0],
      [25, -23],
      [44, -19],
      [64, -38],
      [87, -43],
      [103, -32],
      [133, -37],
      [156, -19],
      [175, -25],
      [193, 0],
      [184, 35],
      [162, 36],
      [151, 75],
      [127, 87],
      [113, 106],
      [87, 101],
      [64, 118],
      [44, 94],
      [21, 87],
      [27, 61],
      [8, 48],
      [-7, 20],
      [0, 0],
    ],
  ],
  [
    "Makerere Hills",
    "Eli M.",
    2,
    4.81,
    1540,
    [
      [-321, -110],
      [-300, -135],
      [-269, -115],
      [-245, -127],
      [-217, -110],
      [-213, -86],
      [-192, -73],
      [-180, -38],
      [-209, -27],
      [-219, -10],
      [-257, -24],
      [-256, -53],
      [-294, -65],
      [-321, -110],
    ],
  ],
  [
    "Naguru Rise",
    "Leah T.",
    1,
    6.12,
    1920,
    [
      [326, -105],
      [359, -122],
      [381, -112],
      [405, -136],
      [443, -128],
      [460, -92],
      [438, -56],
      [441, -33],
      [403, -13],
      [376, -25],
      [381, -49],
      [350, -66],
      [326, -105],
    ],
  ],
  [
    "City Run",
    "Sam N.",
    5,
    3.65,
    1190,
    [
      [-132, 171],
      [-109, 151],
      [-97, 125],
      [-58, 129],
      [-42, 149],
      [-19, 153],
      [-31, 178],
      [-52, 181],
      [-76, 216],
      [-97, 202],
      [-132, 171],
    ],
  ],
  [
    "Bugolobi Run",
    "Ivy A.",
    6,
    4.36,
    1320,
    [
      [359, 180],
      [400, 153],
      [432, 164],
      [443, 141],
      [467, 159],
      [497, 152],
      [515, 176],
      [490, 191],
      [475, 224],
      [449, 232],
      [425, 199],
      [399, 216],
      [359, 180],
    ],
  ],
  [
    "Northern Loop",
    "Ben O.",
    7,
    3.26,
    1050,
    [
      [16, -207],
      [54, -207],
      [67, -223],
      [105, -234],
      [121, -205],
      [110, -174],
      [82, -166],
      [53, -179],
      [25, -173],
      [16, -207],
    ],
  ],
].map(([title, name, photo, km, sec, offsets], i) => ({
  title,
  name,
  photo,
  km,
  sec,
  sample: true,
  color: colors[i],
  points: offsets.map((pt) => {
    const p = map.unproject(map.project(center, 13).add(pt), 13);
    return [p.lat, p.lng];
  }),
}));
let list = [],
  selected = samples[0];
function home() {
  modal.close();
  map.setView(mobile() ? [0.32, 32.606] : center, 13);
  selected = tracking ? null : samples[0];
  filter = "all";
  refresh();
}
function selectRun(i, zoom = true) {
  filter = "all";
  modal.close();
  selected = list[i];
  if (zoom && selected.points.length)
    map.fitBounds(selected.points, {
      paddingTopLeft: [45, 105],
      paddingBottomRight: [45, mobile() ? 295 : 155],
      maxZoom: 15,
    });
  refresh();
}
function refresh() {
  $("avatar").innerHTML = pic(me().photo);
  const runs = mine(),
    km = total(
      runs.filter(
        (r) => new Date(r.date).toDateString() === new Date().toDateString(),
      ),
      "km",
    );
  const goal = Math.max(
    1,
    Math.round(runs.length ? total(runs, "km") / runs.length : 5),
  );
  $("challenge").innerHTML =
    `<span class="ring" style="--progress:${Math.min(100, (km / goal) * 100)}%"><b>${icon("zap")}</b></span><span>Today’s challenge<small>${km.toFixed(1)} / ${goal} km</small></span>`;
  list = [
    ...samples,
    ...db.runs
      .filter((r) => r.public || r.user === db.id)
      .map((r) => ({ ...r, ...runnerInfo(r) })),
    ...(db.id ? [] : guest),
  ];
  routes.clearLayers();
  list.forEach((r, i) => {
    if (
      !r.points.length ||
      (filter === "mine" && (r.sample || r.user != db.id)) ||
      (filter === "public" && !r.public) ||
      (filter === "long" && r.km < 5)
    )
      return;
    const color = r.color || colors[i % 6],
      active = r === selected || (r.id && r.id === selected?.id);
    L.polyline(r.points, { color: "#101316", weight: 8, opacity: 0.68 }).addTo(
      routes,
    );
    L.polyline(r.points, { color, weight: active ? 5 : 4 })
      .on("click", () => selectRun(i))
      .addTo(routes);
    L.marker(r.points[0], {
      icon: L.divIcon({
        className: "",
        iconSize: [46, 46],
        html: `<div class="pin ${active ? "selected" : ""}" style="--route:${color}">${pic(r.photo ?? 3)}<span>${r.km.toFixed(2)} km</span></div>`,
      }),
    })
      .on("click", () => selectRun(i))
      .addTo(routes);
  });
  const r = selected;
  if (!tracking)
    card.innerHTML = r
      ? `<div class="between"><div class="flex">${pic(r.photo ?? 3)}<div><h3>${esc(r.title)}</h3><small>${esc(r.name || me().name)} · ${r.sample ? "Sample run" : date(r.date)}</small></div></div>${closeButton("selected=null;refresh()")}</div>${stats(r.km, r.sec)}${!r.sample && r.user === db.id && db.id ? button(r.public ? "Make private" : "Share publicly", "share()", "bare accent") : ""}`
      : "";
  icons();
}
function runnerInfo(r) {
  const { name, photo } = person(r.user);
  return { name, photo };
}
function filters() {
  show(
    "Map filters",
    [
      ["all", "All runs"],
      ["public", "Shared by runners"],
      ["mine", "My runs"],
      ["long", "5 km and above"],
    ]
      .map(([key, label]) =>
        button(
          label + (key === filter ? icon("check") : ""),
          `filter='${key}';selected=null;refresh();modal.close()`,
        ),
      )
      .join("") + button("Teams", "teams()"),
  );
}
function searchPage() {
  show(
    "Explore",
    `<input id="query" placeholder="Route or username" oninput="results()" autofocus><div id="results" class="stack"></div>`,
  );
  results();
}
function results() {
  const q = $("query").value.toLowerCase();
  $("results").innerHTML =
    list
      .map((r, i) => [r, i])
      .filter(([r]) =>
        (r.title + " " + (r.name || "")).toLowerCase().includes(q),
      )
      .map(([r, i]) =>
        button(
          pic(r.photo ?? 3) +
            `<span>${esc(r.title)}<small>${esc(r.name || me().name)} · ${r.km.toFixed(2)} km</small></span>`,
          `selectRun(${i})`,
          "row",
        ),
      )
      .join("") + people(q) || "No matches";
}
function challengePage() {
  show(
    "Today’s challenge",
    `<h2>${$("challenge").querySelector("small").textContent}</h2><p>Complete your daily distance by midnight. Your goal adjusts to your average run length.</p>` +
      button("Start a run", "startPage()", "primary") +
      button("Scheduled events", "eventsPage()"),
  );
}
function historyPage() {
  const runs = mine();
  show(
    "My Runs",
    stats(total(runs, "km"), total(runs, "sec")) +
      (runs.length
        ? `<p>${runs.length} runs · ${(total(runs, "km") / runs.length).toFixed(2)} km average · ${time(total(runs, "sec") / runs.length)} average time</p>` +
          ["Distance", "Pace", "Time"]
            .map((title, i) => {
              const values = runs
                .slice(0, 14)
                .reverse()
                .map((r) => [r.km, r.sec / r.km, r.sec][i]);
              return `<div>${title}<div class="chart">${values.map((v) => `<div title="${i ? time(v) : v.toFixed(2) + " km"}" style="height:${(100 * v) / Math.max(...values)}%"></div>`).join("")}</div></div>`;
            })
            .join("") +
          runs
            .map((r) =>
              button(
                `<span>${esc(r.title)}<small>${date(r.date)} · ${time(r.sec)} · ${r.public ? "Public" : "Private"}</small></span>${r.km.toFixed(2)} km`,
                `selectRun(${list.findIndex((a) => a.id === r.id)})`,
                "row",
              ),
            )
            .join("")
        : "<p>Your first saved run will appear here.</p>") +
      button("Start", "startPage()", "primary"),
  );
}
async function share() {
  if (!db.id) return login();
  await api("share", { key: selected.id, public: !selected.public });
  selectRun(
    list.findIndex((r) => r.id === selected.id),
    false,
  );
}
function locate() {
  navigator.geolocation.getCurrentPosition(
    (p) => mark([p.coords.latitude, p.coords.longitude]),
    () => toast("Allow precise location to find yourself"),
    { enableHighAccuracy: true, timeout: 15000 },
  );
}
function mark(point) {
  positionMarker?.remove();
  positionMarker = L.circleMarker(point, {
    radius: 9,
    color: "white",
    weight: 3,
    fillColor: "#268cff",
    fillOpacity: 1,
  }).addTo(map);
  map.setView(point, 16);
}
function startPage() {
  if (tracking) {
    modal.close();
    return;
  }
  show(
    "Start a run",
    "<p>Choose a safe route. Keep this screen open for GPS tracking.</p>" +
      button(icon("play") + " Start now", "begin()", "primary") +
      button("Schedule run or race", "schedule()") +
      button("My events", "eventsPage()") +
      button("Teams", "teams()"),
  );
}
function begin(event) {
  if (tracking) return;
  modal.close();
  selected = null;
  tracking = {
    km: 0,
    sec: 0,
    points: [],
    event,
    key: crypto.randomUUID(),
    date: Date.now(),
    user: db.id,
  };
  trackLine = L.polyline([], { color: colors[0], weight: 6 }).addTo(map);
  resume();
}
function resume() {
  const r = tracking;
  r.started = Date.now();
  r.last = null;
  r.status = "Finding GPS…";
  r.paused = false;
  watch = navigator.geolocation.watchPosition(
    ({ coords, timestamp }) => {
      if (r !== tracking || r.paused) return;
      if (coords.accuracy > 40) {
        r.status = "Weak GPS signal";
        return;
      }
      const point = [coords.latitude, coords.longitude];
      if (r.last) {
        const d = map.distance(r.last.point, point);
        if (
          d < Math.max(4, coords.accuracy * 0.4) ||
          d > (13 * (timestamp - r.last.timestamp)) / 1000 + 5
        )
          return;
        r.km += d / 1000;
      }
      r.status = "GPS connected";
      r.points.push(point);
      r.last = { point, timestamp };
      trackLine.addLatLng(point);
      mark(point);
      if (r.event)
        api("progress", { event: r.event, km: r.km })
          .then(() => {
            const e = db.events.find((e) => e.id === r.event);
            if (e?.winner || e?.stopped) {
              r.event = null;
              if (tracking === r) pause();
              toast(
                e.winner
                  ? person(e.winner).name + " won the race"
                  : "Event stopped",
              );
            }
          })
          .catch((err) => {
            r.event = null;
            toast(err.message);
          });
    },
    () => {
      r.status = "GPS unavailable · check permissions";
    },
    { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 },
  );
  navigator.wakeLock
    ?.request("screen")
    .then((lock) => {
      if (r.paused) lock.release();
      else r.lock = lock;
    })
    .catch(() => {});
  clock = setInterval(tick, 1000);
  tick();
}
function tick() {
  const r = tracking;
  const race = db.events.find((e) => e.id === r.event);
  const progress = race
    ? race.joined
        .map(
          (id) =>
            esc(person(id).name) +
            " " +
            (race.progress[id] || 0).toFixed(2) +
            " km",
        )
        .join(" · ")
    : "";
  card.innerHTML = `<small>${progress}</small><div class="eyebrow">${r.paused ? "Paused" : r.status}</div>${stats(r.km, r.sec + (r.paused ? 0 : (Date.now() - r.started) / 1000))}<br><div class="between">${r.paused ? button("Resume", "resume()") : button("Pause", "pause()")}${button("Finish", "finish()", "primary")}</div>`;
}
function pause() {
  const r = tracking;
  if (r.paused) return;
  navigator.geolocation.clearWatch(watch);
  clearInterval(clock);
  r.lock?.release();
  r.lock = null;
  r.sec += (Date.now() - r.started) / 1000;
  r.paused = true;
  tick();
}
function routeName(points) {
  const names = [points[0], points.at(-1)]
    .filter(Boolean)
    .map(placeName)
    .filter(Boolean);
  return [...new Set(names)].join(" – ").slice(0, 60) || "Outdoor run";
}
function finish() {
  pause();
  show(
    "Finish run",
    stats(tracking.km, tracking.sec) +
      (tracking.km
        ? `<form onsubmit="saveRun(event)"><input required name="title" maxlength="60" value="${esc(routeName(tracking.points))}">${db.id ? '<label><input type="checkbox" name="publish"> Show my route on the public map</label>' : "<p>Guest runs stay on this device.</p>"}<button class="primary">Save run</button></form>`
        : "<p>Move with GPS enabled to save a run.</p>") +
      button("Keep running", "modal.close();resume()") +
      button("Discard", "discard()"),
  );
}
function discard() {
  trackLine.remove();
  tracking = null;
  modal.close();
  refresh();
}
async function saveRun(e) {
  e.preventDefault();
  const { km, sec, points, key, date, user } = tracking;
  const run = {
    km,
    sec,
    points,
    key,
    date,
    id: key,
    title: e.target.elements.title.value,
    public: !!e.target.elements.publish?.checked,
  };
  if (user) await api("run", run);
  else {
    const next = [run, ...guest];
    localStorage.guest = JSON.stringify(next);
    guest = next;
  }
  discard();
  historyPage();
}
function settings() {
  show(
    "Settings",
    `<label><input type="checkbox" onchange="theme(this.checked)" ${localStorage.light === "true" ? "checked" : ""}> Light theme</label><label><input type="checkbox" onchange="localStorage.sound=this.checked" ${localStorage.sound === "true" ? "checked" : ""}> Reminder sound</label>` +
      button(
        db.id ? "Edit profile" : "Sign in or register",
        db.id ? "edit()" : "login()",
      ) +
      (db.id ? button("Sign out", "logout()") : "") +
      "<small>Open World 1.0 · nastylex</small>",
  );
}
function theme(light) {
  document.body.classList.toggle("light", light);
  localStorage.light = light;
}
function fields(name, age, photo) {
  return `<label>Username<input name="name" maxlength="22" value="${esc(name)}" required></label><label>Age<input type="number" min="1" max="120" name="age" required value="${age}"></label>Choose your avatar<div class="pics">${Array.from({ length: 12 }, (_, i) => `<label><input type="radio" name="photo" value="${i}" ${i === photo ? "checked" : ""}>${pic(i)}</label>`).join("")}</div>`;
}
function login() {
  if (tracking) return toast("Finish your run first");
  if (native)
    return show(
      "Connect to Open World",
      `<p>Guest tracking works offline. Enter your hosted Open World HTTPS address for shared features.</p><form onsubmit="connect(event)"><input required type="url" placeholder="https://your-server.example" name="url"><button class="primary">Connect</button></form>`,
    );
  if (db.emailEnabled === false) return passwordForm(false);
  show(
    "Sign in or register",
    `<form onsubmit="sendCode(event)"><label>Email<input required type="email" name="email" autocomplete="email"></label><button class="primary">Send code</button></form>` +
      button("Use a password", "passwordForm(false)"),
  );
}
function passwordForm(register) {
  const action = register ? "register" : "password";
  const title = register ? "Create account" : "Sign in";
  show(
    title,
    `<form onsubmit="verify(event,'${action}')">${register ? fields("", "", 0) : '<label>Username<input required name="name" autocomplete="username"></label>'}<label>Password<input name="password" type="password" required minlength="12" maxlength="128" autocomplete="${register ? "new-password" : "current-password"}" placeholder="At least 12 characters"></label><button class="primary">${title}</button></form>` +
      button(
        register ? "Already registered? Sign in" : "Create account",
        "passwordForm(" + !register + ")",
      ),
  );
}
function connect(e) {
  e.preventDefault();
  const url = new URL(e.target.url.value);
  if (url.protocol !== "https:") return toast("HTTPS required");
  location.href = url.origin;
}
let email;
async function sendCode(e) {
  e.preventDefault();
  email = e.target.email.value;
  const result = await api("code", { email });
  show(
    "Verify email",
    `<p>${result.local ? "Development mode · read the code in your server terminal." : "Check your inbox for a six-digit code."}</p><form onsubmit="verify(event)"><input name="code" required placeholder="Verification code" inputmode="numeric" autocomplete="one-time-code">${result.exists ? "" : fields(email.split("@")[0], "", 0)}<button class="primary">Continue</button></form>`,
  );
}
async function verify(e, action = "verify") {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  await api(action, { ...data, email, age: +data.age, photo: +data.photo });
  await api("load");
  selected = null;
  refresh();
  profile();
}
function edit() {
  show(
    "Edit profile",
    `<form onsubmit="verify(event,'edit')">${fields(me().name, db.age, me().photo)}<small>Username and age can change twice per year.</small><button class="primary">Save</button></form>`,
  );
}
async function logout() {
  if (tracking) return toast("Finish your run first");
  selected = null;
  await api("logout");
  localStorage.removeItem("token");
  home();
}
function summary(runs) {
  const km = total(runs, "km"),
    sec = total(runs, "sec");
  return (km && sec / km <= 390 ? " ✓" : "") + stats(km, sec);
}
function profile(id = db.id) {
  const own = id === db.id,
    u = own ? me() : person(id);
  const runs = own ? mine() : db.runs.filter((r) => r.user === id);
  const days = new Set(runs.map((r) => new Date(r.date).toDateString()));
  const today = new Date();
  if (!days.has(today.toDateString())) today.setDate(today.getDate() - 1);
  let streak = 0;
  while (days.has(today.toDateString())) {
    streak++;
    today.setDate(today.getDate() - 1);
  }
  show(
    u.name,
    `<div>${pic(u.photo)} &nbsp; ${runs.length} runs · ${streak} day streak ${summary(runs)}</div>` +
      (own
        ? button(
            db.id ? "Edit profile" : "Sign in or register",
            db.id ? "edit()" : "login()",
            "primary",
          ) +
          button("My Runs", "historyPage()") +
          button("Teams", "teams()") +
          button("Rankings", "rank()")
        : button("Message", `chat('${id}')`)) +
      list
        .map((r, i) =>
          r.public && r.user === id
            ? button(esc(r.title), `selectRun(${i})`)
            : "",
        )
        .join(""),
  );
}
function rank(team = false) {
  const entries = team
    ? db.teams.filter((t) => t.members.length >= 3)
    : db.users;
  const ranked = entries
    .map((u) => ({
      ...u,
      runs: db.runs.filter((r) =>
        team ? u.members.includes(r.user) : r.user === u.id,
      ),
    }))
    .sort((a, b) => total(b.runs, "km") - total(a.runs, "km"));
  show(
    "Global rankings",
    button(team ? "Show solo" : "Show teams", `rank(${!team})`) +
      "<p>Ranked by total distance · ✓ average pace of 6:30/km or faster</p>" +
      (ranked
        .map((u, i) =>
          button(
            `<span>${i + 1}. ${esc(u.name)}${summary(u.runs)}</span>`,
            team ? "teams()" : `profile('${u.id}')`,
            "row",
          ),
        )
        .join("") || "<p>No entries yet.</p>") +
      button("My teams", "teams()"),
  );
}
function people(q = "", mode = "profile", team = "") {
  return db.users
    .filter((u) => u.id !== db.id && u.name.toLowerCase().includes(q))
    .map((u) =>
      button(pic(u.photo) + esc(u.name), `${mode}('${u.id}','${team}')`, "row"),
    )
    .join("");
}
async function messages() {
  if (!db.id) return login();
  await api("load");
  show(
    "Messages",
    `<input placeholder="Find a runner" oninput="$('people').innerHTML=people(this.value.toLowerCase(),'chat')"><div class="stack" id="people">${people("", "chat") || "No other runners yet."}</div>`,
  );
}
function thread(id) {
  return db.messages
    .filter((m) => m.from === id || m.to === id)
    .map(
      (m) =>
        `<div class="box" style="overflow-wrap:anywhere"><small>${esc(person(m.from).name)} · ${date(m.date)}</small>${esc(m.text)}</div>`,
    )
    .join("");
}
function chat(id) {
  if (!db.id) return login();
  show(
    person(id).name,
    `<div id="thread" data-id="${id}" class="stack" style="max-height:42vh;overflow:auto">${thread(id)}</div><form onsubmit="sendMessage(event,'${id}')"><input maxlength="1000" name="text" required placeholder="Write a message"><button class="primary">Send</button></form>` +
      button("View profile", `profile('${id}')`),
  );
  $("thread").scrollTop = 1e6;
}
async function sendMessage(e, to) {
  e.preventDefault();
  await api("message", { to, text: e.target.text.value });
  chat(to);
}
async function act(action, data) {
  await api(action, data);
  if (["accept", "stop", "schedule"].includes(action)) eventsPage();
  else teams();
}
function teams() {
  if (!db.id) return login();
  show(
    "Teams",
    db.teams
      .filter((t) => t.members.includes(db.id) || t.invites.includes(db.id))
      .map(
        (t) =>
          `<div class="box stack"><h3>${esc(t.name)} · ${t.members.length}/15</h3>${t.invites.includes(db.id) ? button("Join team", `act('join',{team:'${t.id}'})`) : t.members.map((id) => button(esc(person(id).name), `activity('${id}')`)).join("")}${t.members[0] === db.id ? button("Invite runner", `invitePage('${t.id}')`) + button("Team run", `schedule('${t.id}')`) : ""}</div>`,
      )
      .join("") +
      `<p>Average 7 km per run to start a team. Recruit at least three members to compete.</p><form onsubmit="event.preventDefault();act('team',{name:this.elements.name.value})"><input required name="name" placeholder="Team name"><button class="primary">Create team</button></form>`,
  );
}
function activity(id) {
  show(
    person(id).name,
    [1, 7, 30]
      .map(
        (days) =>
          `<div>Last ${days} days${summary(db.runs.filter((r) => r.user === id && r.date > Date.now() - days * 86400000))}</div>`,
      )
      .join("") + button("Back", "teams()"),
  );
}
function invitePage(team) {
  show(
    "Invite a runner",
    `<input placeholder="Username" oninput="$('matches').innerHTML=people(this.value.toLowerCase(),'invite','${team}')"><div id="matches" class="stack">${people("", "invite", team)}</div>`,
  );
}
function invite(to, team) {
  act("invite", { to, team });
}
function schedule(team = "") {
  if (!db.id) return login();
  show(
    "Schedule",
    `<p>Choose a safe location suitable for all runners.</p><form onsubmit="plan(event,'${team}')">${team ? "Team run" : '<select name="type"><option>Run</option><option>Race</option></select>'}<label>Start time<input type="datetime-local" required name="start"></label><input name="location" placeholder="Meeting point" required maxlength="60"><label>Distance (km)<input name="km" type="number" min=".1" step=".1" value="5" required></label>${
      team
        ? ""
        : `<label>Race limit (minutes)<input type="number" min="1" value="60" name="limit"></label>Invite runners (3–10 for races)${db.users
            .filter((u) => u.id !== db.id)
            .map(
              (u) =>
                `<label><input name="invite" value="${u.id}" type="checkbox"> ${esc(u.name)}</label>`,
            )
            .join("")}`
    }<button class="primary">Schedule</button></form>`,
  );
}
function plan(e, team) {
  e.preventDefault();
  const form = new FormData(e.target);
  act("schedule", {
    team,
    location: form.get("location"),
    km: +form.get("km"),
    start: new Date(form.get("start")).getTime(),
    race: form.get("type") === "Race",
    limit: +form.get("limit"),
    invites: form.getAll("invite"),
  });
}
function eventList() {
  return (
    db.events
      .filter(
        (e) =>
          !e.global ||
          e.joined.includes(db.id) ||
          Date.now() < e.start + 3600000,
      )
      .slice()
      .reverse()
      .map((e) => {
        const done =
          e.winner ||
          e.stopped ||
          (e.race && Date.now() > e.start + e.limit * 60000);
        return `<div class="box stack"><h3>${e.km} km ${e.race ? "race · " + e.limit + " min" : "run"}</h3><p>${date(e.start)} · ${esc(e.location)}</p><small>Check that the route is safe before starting.</small>${e.joined.map((id) => esc(person(id).name) + " · " + (e.progress[id] || 0).toFixed(2) + " km").join("<br>")}${done ? (e.winner ? "Winner · " + esc(person(e.winner).name) : "Closed") : (!e.joined.includes(db.id) ? button(e.global ? "Join daily race" : "Accept", `act('accept',{event:'${e.id}'})`) : Date.now() >= e.start ? button("Start tracking", `begin('${e.id}')`, "primary") : "Scheduled") + (e.host === db.id ? button("End event", `act('stop',{event:'${e.id}'})`) : "")}</div>`;
      })
      .join("") || "No events scheduled."
  );
}
function eventsPage() {
  if (!db.id) return login();
  show(
    "Events",
    button("Schedule run or race", "schedule()", "primary") +
      '<div id="events" class="stack">' +
      eventList() +
      "</div><small>Keep the app open for 30-minute reminders.</small>",
  );
}
function remind() {
  for (const e of db.events) {
    const minutes = (e.start - Date.now()) / 60000;
    if (
      minutes <= 30 &&
      minutes > 0 &&
      !e.stopped &&
      e.joined.includes(db.id) &&
      !localStorage[e.id]
    ) {
      localStorage[e.id] = "sent";
      toast(e.location + " starts in " + Math.ceil(minutes) + " minutes");
      if (localStorage.sound === "true") {
        const context = new AudioContext(),
          osc = context.createOscillator();
        osc.connect(context.destination);
        osc.start();
        osc.stop(context.currentTime + 0.2);
      }
    }
  }
}
theme(localStorage.light === "true");
home();
if (!native) {
  api("load").catch(() => toast("Offline · guest mode"));
  setInterval(async () => {
    if (!db.id || document.hidden) return;
    try {
      await api("load");
      const live =
        tracking?.event && db.events.find((e) => e.id === tracking.event);
      if (
        live &&
        (live.stopped ||
          live.winner ||
          (live.race && Date.now() > live.start + live.limit * 60000))
      ) {
        tracking.event = null;
        pause();
        toast(
          live.winner
            ? person(live.winner).name + " won the race"
            : "Event ended",
        );
      }
      if (modal.open && $("events")) $("events").innerHTML = eventList();
      if (modal.open && $("thread")) {
        const el = $("thread"),
          html = thread(el.dataset.id);
        if (el.innerHTML !== html) {
          el.innerHTML = html;
          el.scrollTop = 1e6;
        }
      }
      remind();
    } catch {}
  }, 6000);
}
