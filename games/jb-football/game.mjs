import { $, read, write, appearance, clamp } from "../arcade-studio.mjs";
import { voice, createAudio } from "../studio/audio.mjs";
import {
  teams,
  career,
  cap,
  slots,
  jobs,
  payroll,
  standings,
  rival,
  skills,
  finishWeek,
  nextSeason,
  sign,
  upgrades,
  validate,
  salary,
  rand,
} from "./league.mjs";
import {
  plays,
  challenges,
  lastDrive,
  game,
  endPlay,
  defend,
  heading,
  downLabel,
  schemes,
  stages,
  fieldGoal,
  kick,
  punt,
  snap,
  aim,
  leadPoint,
  trajectory,
  coverage,
  tick,
  lead,
  cut,
} from "./drive.mjs";
import {
  helmet,
  banner,
  field,
  routeColor,
  goalposts,
  defensiveSeries,
  kickFlight,
  celebrate,
} from "./art.mjs";

const theme = appearance(),
  key = "jonblocked.jb-football.v1",
  old = read(key, {});
const state = {
  career: validate(old.career) ? old.career : null,
  sound: old.sound !== false,
  bestDrives: challenges.map((_, i) => (Number.isInteger(old.bestDrives?.[i]) ? old.bestDrives[i] : null)),
  length: [45, 75, 120].includes(old.length) ? old.length : 75,
  difficulty: stages[old.difficulty] ? old.difficulty : 1,
};
let practice = false,
  film = [],
  filmTime = 0,
  replayFrom = "ready",
  celebrationTime = 0;
let club = state.career,
  tab = 0,
  choice = club?.team ?? 0,
  quick = false,
  g,
  session,
  phase = "menu",
  index = 0,
  play,
  sequence,
  timer,
  ctx,
  paused = false;
const page = $("page"),
  sheet = $("sheet"),
  pitch = $("pitch"),
  screen = pitch.getContext("2d");
const save = () => {
  state.career = club;
  write(key, state);
};
const clock = (n) => Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
const stage = (c) =>
  c.week <= 11 ? "Week " + c.week : c.week === 12 ? "Semifinal" : c.week === 13 ? "Crown final" : "Offseason";
const number = (v, n = 2) => String(v).padStart(n, "0");
const esc = (s) =>
  String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const metric = (k, v) => "<div><dt>" + k + "</dt><dd>" + v + "</dd></div>";
const metrics = (rows) => '<dl class="metrics">' + rows.map((row) => metric(...row)).join("") + "</dl>";
const button = (label, id, primary = false, disabled = false) =>
  '<button type="button" data-action="' +
  id +
  '" ' +
  (primary ? 'class="primary" ' : "") +
  (disabled ? "disabled" : "") +
  ">" +
  label +
  "</button>";
const badge = (id) =>
  '<canvas class="mini" data-club="' + id + '" width="29" height="24" aria-hidden="true"></canvas>';
const teamName = (id) => teams[id].city + " " + teams[id].name;
const row = (...items) => '<div class="row">' + items.join("") + "</div>";
function badges() {
  document.querySelectorAll(".mini").forEach((el) => {
    const id = +el.dataset.club;
    helmet(
      el.getContext("2d"),
      2,
      1,
      1,
      id === (g?.team ?? club?.team ?? choice) ? theme.accent : teams[id].color,
      1,
      id,
    );
  });
}
function modal(title, body, action = "Close") {
  $("title").textContent = title;
  $("body").innerHTML = body;
  $("close").textContent = action;
  badges();
  if (!sheet.open) sheet.showModal();
}
function sound(pitch, delay = 0, length = 0.08, type = "triangle") {
  if (!state.sound) return;
  try {
    ctx ??= createAudio();
    if (ctx.state === "suspended") ctx.resume();
    voice(ctx, ctx.destination, {
      time: ctx.currentTime + delay,
      pitch,
      length,
      volume: 0.064,
      release: 0.11,
      type,
    });
  } catch {}
}
// Short filtered noise swells for the stands and pad contact.
let crowdNoise;
function crowd(duration, volume) {
  if (!state.sound || !ctx || ctx.state !== "running") return;
  if (!crowdNoise) {
    crowdNoise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const samples = crowdNoise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    gain = ctx.createGain();
  src.buffer = crowdNoise;
  filter.type = "bandpass";
  filter.frequency.value = duration < 0.25 ? 230 : 720;
  filter.Q.value = 0.65;
  const now = ctx.currentTime;
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(volume, now + duration * 0.15);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(now);
  src.stop(now + duration);
}
function fanfare() {
  crowd(1.7, 0.15);
  [55, 62, 67, 71, 74, 79].forEach((n, i) => sound(n, i * 0.087, 0.17));
}
function message(text) {
  clearTimeout(timer);
  $("notice").textContent = text;
  $("notice").hidden = false;
  timer = setTimeout(() => ($("notice").hidden = true), 2400);
}
const tabs = ["Home", "Roster", "Office", "League", "Records"];
function table(c, brief = false) {
  const ranked = standings(c);
  return (
    '<table class="stand"><thead><tr><th>Club</th><th>W</th><th>L</th><th>PF</th><th>PA</th></tr></thead><tbody>' +
    ranked
      .slice(0, brief ? 4 : 12)
      .map(
        (t, i) =>
          '<tr class="' +
          (t.id === c.team ? "us" : "") +
          '"><td>' +
          (i + 1) +
          "　" +
          teams[t.id].name +
          "</td><td>" +
          t.w +
          "</td><td>" +
          t.l +
          "</td><td>" +
          t.pts +
          "</td><td>" +
          t.against +
          "</td></tr>",
      )
      .join("") +
    "</tbody></table>"
  );
}
function rosterCard(p, i, action) {
  return (
    '<button class="person" data-action="' +
    action +
    '"><span class="badge">' +
    slots[i] +
    "</span><span><strong>" +
    esc(p?.name ?? "Practice squad") +
    "</strong><small>" +
    (p
      ? (p.injury ? "Out " + p.injury + " games" : p.fitness + "% fit") + " · $" + p.pay + "M"
      : "Replacement · $0") +
    '</small></span><span class="num">' +
    (p?.rating ?? 51) +
    "</span></button>"
  );
}
function challengesCard() {
  return (
    '<section class="card challenge-card"><div><span class="tag">Last drive</span><h3>One possession. Win it.</h3></div>' +
    challenges
      .map((level, i) => {
        const best = state.bestDrives[i];
        return (
          '<button data-action="challenge-' +
          i +
          '"><span><strong>' +
          level.name +
          "</strong><small>" +
          (100 - level.spot) +
          " yd · " +
          clock(level.clock) +
          (best != null ? " · Best " + best + "s" : "") +
          "</small></span><b>›</b></button>"
        );
      })
      .join("") +
    "</section>"
  );
}
function challengeIntro(i) {
  const level = challenges[i];
  modal(
    "Last drive · " + level.name,
    metrics([
      ["Down by", level.lead + " pts"],
      ["Time left", clock(level.clock)],
      ["Distance", 100 - level.spot + " yd"],
      ["Weather", level.weather === 4 ? "Rain" : "Clear"],
    ]) +
      "<p>Score a touchdown before time runs out. A turnover ends the challenge. You have one timeout to change the defensive look. The clock only runs during plays.</p><p>Each challenge uses a separate team. Your career stays saved.</p>" +
      button("Start drive", "startdrive-" + i, true),
  );
}
function recap() {
  const events = g.events || [];
  if (!events.length) return "";
  return (
    '<section class="card recap"><h3>Play by play</h3><div class="entries">' +
    [...events]
      .reverse()
      .map((e) => {
        const title = e.actor == null ? e.action : slots[e.actor] + " " + g.names[e.actor] + " · " + e.action;
        const result =
          e.gain == null
            ? e.result
            : String(e.result).replace(/(?: · )?[+-]?\d+ yd$/, "") || e.finish || "Tackled";
        const text = [
          result,
          e.yac > 0 ? e.yac + " after catch" : "",
          e.broken > 0 ? e.broken + " broken tackle" + (e.broken === 1 ? "" : "s") : "",
        ]
          .filter(Boolean)
          .join(" · ");
        return (
          '<div class="entry"><small>' +
          esc(e.quarter > 4 ? "OT" : "Q" + e.quarter) +
          " " +
          esc(clock(e.clock)) +
          "</small><div><strong>" +
          esc(title) +
          "</strong><small>" +
          esc(text) +
          "</small></div><b>" +
          (e.gain == null ? "" : (e.gain > 0 ? "+" : "") + esc(e.gain) + " yd") +
          "</b></div>"
        );
      })
      .join("") +
    "</div></section>"
  );
}
function home() {
  phase = "menu";
  g = null;
  play = null;
  quick = practice = false;
  film = [];
  paused = false;
  controls("");
  sheet.close();
  $("match").hidden = true;
  $("club").hidden = false;
  document.body.classList.remove("playing");
  $("tabs").hidden = !club;
  $("tabs").innerHTML = tabs
    .map(
      (name, i) =>
        '<button data-action="tab-' + i + '" aria-current="' + (i === tab) + '">' + name + "</button>",
    )
    .join("");
  const id = club?.team ?? choice,
    opp = club && club.week < 14 ? rival(club) : null;
  const t = teams[id],
    rec = club?.table[id];
  const hero = (eyebrow, title, sub, actions) =>
    '<div class="banner"><canvas id="sky" width="500" height="182" aria-hidden="true"></canvas><div><span class="eyebrow">' +
    eyebrow +
    "</span><h1>" +
    title +
    "</h1><p>" +
    sub +
    "</p>" +
    row(...actions) +
    "</div></div>";
  const picker =
    '<div class="flex"><div><h3>Pick your club</h3><p>12 cities · 11 games · One championship</p></div>' +
    row(button("‹ Prev", "prev"), button("Next ›", "next")) +
    "</div>";
  if (!club) {
    page.innerHTML =
      hero(
        "Gridiron League  /  Franchise",
        t.city + "<br><span>" + t.name + "</span>",
        "Call plays. Run the front office. Win the Crown.",
        [
          button("Start career →", "create", true),
          button("Quick game", "quick"),
          button("Practice", "practice"),
        ],
      ) +
      challengesCard() +
      '<section class="card">' +
      picker +
      '<div class="grid">' +
      teams
        .map(
          (team) =>
            '<button class="choice" data-action="choose-' +
            team.id +
            '" aria-pressed="' +
            (team.id === choice) +
            '">' +
            badge(team.id) +
            "<span><strong>" +
            team.name +
            "</strong><small>" +
            team.city +
            "</small></span>" +
            (team.id === choice ? '<b class="num">✓</b>' : "") +
            "</button>",
        )
        .join("") +
      "</div></section>";
  } else if (tab === 0) {
    const r = skills(club),
      champ = club.week === 14,
      won = club.history.at(-1)?.champion === id;
    const title = champ
      ? won
        ? "Crown<br><span>Champions!</span>"
        : "Build for<br><span>next year</span>"
      : t.name + "<br><span>vs " + teams[opp].name + "</span>";
    page.innerHTML =
      hero(
        "Season " + number(club.season) + "  /  " + stage(club),
        title,
        champ
          ? teamName(club.history.at(-1).champion) + " won the Crown."
          : t.code +
              " " +
              rec.w +
              "–" +
              rec.l +
              "　·　" +
              teams[opp].code +
              " " +
              club.table[opp].w +
              "–" +
              club.table[opp].l +
              "　·　" +
              stages[club.difficulty],
        [
          button(
            champ ? "Draft class →" : club.game ? "Resume game →" : "Play game →",
            champ ? "draft" : "play",
            true,
          ),
          button(champ ? "Next year" : "Quick game", champ ? "advance" : "quick"),
          button("Practice", "practice"),
        ],
      ) +
      metrics([
        ["Offense", r.off],
        ["Defense", r.def],
        ["Fans", club.fans + "%"],
        ["Credits", club.credits],
      ]) +
      challengesCard() +
      '<div class="split"><section class="card"><div class="spread"><h3>Playoff race</h3>' +
      button("League →", "tab-3") +
      "</div>" +
      table(club, true) +
      '</section><section class="card"><h3>Inside the club</h3><p>' +
      (champ
        ? "Review expiring contracts and select two rookies before advancing."
        : teams[opp].name + " bring a " + teams[opp].off + " offense and a " + teams[opp].def + " defense.") +
      "</p><p>" +
      club.roster.filter((p) => p?.injury).length +
      " injured · $" +
      (cap - payroll(club)) +
      "M cap space</p>" +
      row(button("Manage roster", "tab-1"), button("Facilities", "tab-2")) +
      "</section></div>";
  } else if (tab === 1) {
    page.innerHTML =
      '<div class="flex"><h2>Depth chart</h2><b>$' +
      payroll(club) +
      "M / $" +
      cap +
      "M cap</b></div><p>Select a position to train, extend a contract or sign a replacement." +
      (club.game ? " Roster changes unlock after this game." : "") +
      '</p><div class="grid">' +
      slots.map((_, i) => rosterCard(club.roster[i], i, "player-" + i)).join("") +
      "</div>" +
      row(button("Free agents", "market"), club.draft ? button("Draft class", "draft") : "");
  } else if (tab === 2) {
    page.innerHTML =
      '<div class="spread"><h2>Front office</h2><b>' +
      club.credits +
      ' credits</b></div><div class="split">' +
      upgrades
        .map(([name, effect], i) => {
          const level = club.buildings[i],
            cost = 18 + level * 13;
          return (
            '<section class="card"><span class="tag">Level ' +
            level +
            " / 3</span><h3>" +
            name +
            "</h3><p>" +
            effect +
            "</p>" +
            button(
              level === 3 ? "Max level" : "Upgrade · " + cost + " credits",
              "upgrade-" + i,
              false,
              level === 3 || cost > club.credits || !!club.game,
            ) +
            "</section>"
          );
        })
        .join("") +
      '</div><section class="card"><h3>Player market</h3><p>Scout new signings each week. The signing fee comes out of your club credits. Annual salaries count toward your cap.</p>' +
      row(button("Free agents", "market"), club.draft ? button("Draft class", "draft", true) : "") +
      "</section>";
  } else if (tab === 3) {
    const results = club.log.filter((r) => [r[1], r[2]].includes(id) || r[0] > 11);
    page.innerHTML =
      '<div class="split"><section class="card"><h3>Season ' +
      club.season +
      " standings</h3><p>Top four advance. Point differential breaks ties.</p>" +
      table(club) +
      '</section><section class="card"><h3>Schedule & results</h3>' +
      results
        .map(
          ([wk, a, b, x, y]) =>
            '<div class="spread"><small>' +
            stage({ week: wk }) +
            "</small><span>" +
            teams[a].code +
            " " +
            x +
            " – " +
            y +
            " " +
            teams[b].code +
            "</span></div>",
        )
        .join("") +
      Array.from(
        { length: Math.max(0, 12 - club.week) },
        (_, i) =>
          '<div class="spread"><small>Week ' +
          (club.week + i) +
          "</small><span>vs " +
          teams[rival({ ...club, week: club.week + i })].name +
          "</span></div>",
      ).join("") +
      (club.week > 11 && club.week < 14
        ? club.bracket.map(([a, b]) => "<b>" + teams[a].name + " vs " + teams[b].name + "</b>").join("")
        : "") +
      "</section></div>";
  } else {
    page.innerHTML =
      "<h2>Trophy room</h2>" +
      metrics([
        ["Crowns", club.cups],
        ["Seasons", club.history.length],
        ["Wins", club.history.reduce((n, h) => n + h.w, 0) + (club.week < 14 ? rec.w : 0)],
        ["Best wins", Math.max(0, ...club.history.map((h) => h.w), rec.w)],
      ]) +
      '<section class="card"><h3>Club history</h3>' +
      (club.history.length
        ? [...club.history]
            .reverse()
            .map(
              (h) =>
                '<div class="spread"><small>Year ' +
                h.season +
                " · " +
                h.w +
                "–" +
                h.l +
                "</small><b>" +
                teams[h.champion].name +
                " won</b></div>",
            )
            .join("")
        : "<p>Finish your first season to record a champion.</p>") +
      '</section><section class="card"><h3>Career leaders</h3>' +
      club.roster
        .filter(Boolean)
        .sort((a, b) => b.stats.td - a.stats.td)
        .map(
          (p) =>
            '<div class="spread"><span>' +
            esc(p.name) +
            "</span><small>" +
            p.stats.yards +
            " yd · " +
            p.stats.td +
            " TD · " +
            p.stats.stops +
            " stops</small></div>",
        )
        .join("") +
      "</section>";
  }
  badges();
  if ($("sky")) banner($("sky").getContext("2d"), theme, 0, id, opp);
}
function playerInfo(i) {
  const p = club.roster[i];
  const nextPay = p ? salary(p.rating) : 0;
  modal(
    p?.name ?? slots[i] + " vacancy",
    "<p>" +
      slots[i] +
      " · " +
      jobs[slots[i]] +
      "</p>" +
      (p
        ? metrics([
            ["OVR / ceiling", p.rating + " / " + p.potential],
            ["Age", p.age],
            ["Contract", p.years + " yr · $" + p.pay + "M"],
            ["Condition", p.injury ? "Out " + p.injury : p.fitness + "%"],
          ]) +
          "<p>" +
          p.stats.yards +
          " yards · " +
          p.stats.td +
          " touchdowns · " +
          p.stats.stops +
          " stops</p><p>Development " +
          Math.min(60, p.xp) +
          " / 60 XP</p>" +
          button(
            "Train +1 OVR · 6 credits",
            "train-" + i,
            false,
            club.game || club.credits < 6 || p.rating >= p.potential || p.injury,
          ) +
          button(
            "Recover fitness · 3 credits",
            "recover-" + i,
            false,
            club.game || club.credits < 3 || (p.fitness === 100 && !p.injury),
          ) +
          button(
            "Extend to 3 years · $" + nextPay + "M / yr",
            "extend-" + i,
            false,
            club.game || p.years === 3 || payroll(club) - p.pay + nextPay > cap,
          )
        : "") +
      button("Find replacement", "market-" + i, false, !!club.game) +
      (p ? button("Release player", "release-" + i, false, !!club.game) : ""),
  );
}
function market(draft, slot) {
  const list = draft ? club.draft : club.market;
  const html = list
    .flatMap((p) =>
      slots.map((pos, i) => {
        if (pos !== p.pos || (slot != null && slot !== i)) return "";
        const fee = draft ? 0 : Math.max(4, p.pay - 5);
        const cost = payroll(club) - (club.roster[i]?.pay || 0) + p.pay;
        return (
          '<section class="card"><h3>' +
          p.pos +
          " · " +
          esc(p.name) +
          "</h3><p>" +
          p.rating +
          " OVR · " +
          p.potential +
          " potential · Age " +
          p.age +
          "<br>$" +
          p.pay +
          "M / yr · " +
          p.years +
          " years · " +
          fee +
          " credits</p>" +
          button(
            "Replace " + esc(club.roster[i]?.name || "vacancy") + " · $" + cost + "M cap",
            "offer-" + i + "-" + p.id + "-" + (draft ? 1 : 0),
            false,
            club.game || cost > cap || fee > club.credits || (draft && !club.picks),
          ) +
          "</section>"
        );
      }),
    )
    .join("");
  modal(
    draft ? "Draft · " + club.picks + " picks" : "Free agents",
    "<p>$" +
      (cap - payroll(club)) +
      "M in cap space · " +
      club.credits +
      " credits</p>" +
      (html || "<p>No available players for this position.</p>"),
  );
}
function options() {
  const select = (id, values, current) =>
    '<select id="' +
    id +
    '">' +
    values
      .map(([k, v]) => '<option value="' + k + '" ' + (k === current ? "selected" : "") + ">" + v + "</option>")
      .join("") +
    "</select>";
  modal(
    "Game settings",
    "<label>Difficulty" +
      select(
        "difficulty",
        stages.map((s, i) => [i, s]),
        state.difficulty,
      ) +
      "</label><label>Quarter length" +
      select(
        "length",
        [
          [45, "45 seconds"],
          [75, "75 seconds"],
          [120, "2 minutes"],
        ],
        state.length,
      ) +
      "</label><p>Difficulty and quarter length apply to new games. Colors follow your Jonblocked theme.</p>" +
      button(state.sound ? "Sound on" : "Sound off", "sound") +
      (club ? button("Start a new franchise", "reset") : ""),
  );
  for (const k of ["length", "difficulty"])
    $(k).onchange = () => {
      state[k] = +$(k).value;
      save();
    };
}
function guide() {
  modal(
    "Field guide",
    "<p>Return the kick or take a touchback at the 25. You have four downs to reach the gold line. The blue line marks where the play starts.</p><p>Choose a play and press F or Flip to mirror it. Snap with Space. Hold the field to slow time briefly, drag the dotted arc, then release to throw. A tap throws immediately. Use L to switch from a fast zip to a high lob over defenders.</p><p>Tap a receiver or press 1, 2 or 3 to lead them automatically. Open, Window and Tight show how close a defender is to the projected catch. Space lets your quarterback scramble.</p><p>Steer with ↑ / ↓, W / S or drag on the field. Shift sprints, Space cuts, D dives and R replays the previous snap. Start a cut just before contact to break a tackle.</p><p>Kick when the meter hits green. Timeouts force a new defensive look. On defense read the scout report and call a counter. The defense plays out automatically. In overtime each team gets a chance from the 25.</p><p>Career saves after each play. Win credits to train players and improve facilities. Finish in the top four to reach the playoffs.</p>",
  );
}
$("settings").onclick = options;
$("help").onclick = guide;
$("close").onclick = () => sheet.close();
sheet.addEventListener("close", () => {
  paused = false;
  last = performance.now();
  if (phase === "menu") home();
});
let keys = new Set(),
  steer = 0,
  drag = null,
  aiming = null,
  flipped = false,
  diving = false,
  scrambling = false,
  needle = 0,
  kickTime = 0,
  zone = 0.25,
  last = 0,
  elapsed = 0,
  routeTime = 0,
  transition = 0,
  prev = "";
function openGame(exhibition = false, opponent = 0, drill = false, challenge = null) {
  practice = drill;
  film = [];
  $("notice").hidden = true;
  prev = "";
  quick = exhibition;
  session = quick ? career(choice, Date.now(), state.difficulty) : club;
  if (challenge != null) session.game = lastDrive(session, challenge);
  if (!session.game) {
    session.difficulty = state.difficulty;
    session.game = game(session, quick ? opponent : rival(session), state.length);
  }
  g = session.game;
  // Older in-progress seasons predate the play log.
  g.names ??= slots.map((_, i) => rosterName(i));
  save();
  if (practice) {
    g.mode = "play";
    g.spot = 50;
    g.line = 60;
    g.last = "Practice · Free play";
    g.weather = 0;
  }
  $("club").hidden = true;
  page.replaceChildren();
  $("match").hidden = false;
  document.body.classList.add("playing");
  window.scrollTo(0, 0);
  index = 0;
  flipped = false;
  sheet.close();
  setup();
}
function scoreboard() {
  const text = [...g.score, g.q, g.ot, g.clock, g.mode, g.down, g.line, g.spot, g.team, g.opp, g.outs].join(
    "-",
  );
  if (text === prev) {
    if ($("gameClock") && g.q < 5) $("gameClock").textContent = clock(g.clock);
    return;
  }
  prev = text;
  const [a, b] = g.score;
  const summary = practice
    ? "Practice"
    : g.mode === "play"
      ? (g.challenge != null ? "Last drive · " : "") +
        downLabel(g) +
        " · " +
        (g.spot > 50 ? "Opp " + (100 - g.spot) : "Own " + g.spot)
      : { kickoff: "Kick return", convert: "Conversion", defend: "Defense", final: "Final" }[g.mode];
  $("scoreboard").innerHTML =
    row(badge(g.team), teams[g.team].code, "<strong>" + a + "</strong>") +
    "<center>" +
    heading(g) +
    '　<span id="gameClock">' +
    (g.q === 5 ? "RD " + g.ot : clock(g.clock)) +
    "</span>" +
    "<small>" +
    summary +
    "</small></center>" +
    row("<strong>" + b + "</strong>", teams[g.opp].code, badge(g.opp));
  badges();
  $("weather").textContent =
    (g.weather === 4 ? "Rain" : "Clear") + " · " + (g.wind >= 0 ? "→ " : "← ") + Math.abs(g.wind) + " mph";
}
const controls = (html, live = false) => {
  $("controls").classList.toggle("live", live);
  $("controls").innerHTML = html;
};
const call = (text) => ($("call").textContent = text);
function clear() {
  keys.clear();
  held.clear();
  steer = 0;
  drag = null;
  aiming = null;
  diving = scrambling = false;
}
function setup() {
  transition = 0;
  clear();
  scoreboard();
  $("toast").hidden = true;
  if (g.mode === "final") return result();
  play = snap(g, session, index, flipped);
  phase = "ready";
  call(g.last);
  $("replay").hidden = !film.length;
  if (g.mode === "kickoff") {
    controls(
      "<p>Bring it out for a chance at better field position or start safely on the 25.</p>" +
        row(button("Return kick", "snap", true), button("Touchback", "knee")),
    );
  } else if (g.mode === "defend") {
    const reports = [
      "Heavy personnel up front. Expect a run.",
      "Wide splits. Watch the outside pass.",
      "Slow dropback. Pressure could get home.",
    ];
    controls(
      '<div class="spread"><h3>Call defense</h3><b>DEF ' +
        skills(session).def +
        " / OFF " +
        teams[g.opp].off +
        "</b></div><p>" +
        reports[g.defense] +
        "</p>" +
        row(...["Stack box", "Cover deep", "Blitz"].map((v, i) => button(v, "def-" + i))),
    );
  } else {
    const extra = g.mode === "convert";
    controls(
      '<div class="spread"><span class="tag">' +
        (extra ? "Two-point try" : "Playbook") +
        "</span><small>" +
        schemes[g.defense] +
        ' coverage</small><button class="flip" data-action="flip" aria-pressed="' +
        flipped +
        '">⇄ Flip</button></div><div class="playbook">' +
        plays
          .map(
            (p, i) =>
              '<button aria-pressed="' +
              (i === index) +
              '" data-action="route-' +
              i +
              '"><span><small>' +
              (i + 1) +
              " · " +
              p.type +
              "</small>" +
              p.name +
              "</span>" +
              diagram(p) +
              "</button>",
          )
          .join("") +
        "</div>" +
        row(
          button(extra ? "Try for two" : "Snap ball", "snap", true),
          practice
            ? button("Red zone", "redzone")
            : g.challenge != null
              ? button("Retry", "retry")
              : extra
                ? button("Kick +1", "kick")
                : button(
                    "FG · " + (117 - g.spot) + " yd",
                    "kick",
                    false,
                    !fieldGoal(g, skills(session).rank[9]),
                  ),
          practice ? button("Midfield", "mid") : extra || g.challenge != null ? "" : button("Punt", "punt"),
          practice
            ? button("Exit", "home")
            : extra || g.q === 5
              ? ""
              : button("Timeout · " + g.outs, "timeout", false, !g.outs),
        ),
    );
  }
  if (g.mode === "defend") defensiveSeries(screen, g, theme, null, 0);
  else field(screen, play, g, theme, elapsed, true);
}
// Match each play card to the route shown on the field.
function diagram(p) {
  const paths = (p.routes || [[11, p.lane]])
    .map(([depth, veer], i) => {
      const y = p.routes ? [5, 29, 19][i] : 17;
      const color = p.routes ? routeColor(flipped && i < 2 ? 1 - i : i) : routeColor(1);
      const x = 6 + depth * 2,
        end = y + veer;
      return (
        '<path stroke="' +
        color +
        '" d="M5 ' +
        y +
        " H" +
        x * 0.5 +
        " L" +
        x +
        " " +
        end +
        '"/><circle fill="' +
        color +
        '" cx="' +
        x +
        '" cy="' +
        end +
        '" r="2.5"/>'
      );
    })
    .join("");
  return (
    '<svg aria-hidden="true" viewBox="0 0 53 34" fill="none" stroke-width="1.8" stroke-linecap="round"><path stroke="currentColor" opacity=".38" d="M5 1v32"/>' +
    paths +
    "</svg>"
  );
}
function rosterName(id) {
  const who = session.roster[id];
  return who && !who.injury ? who.name.split(" ").at(-1) : slots[id];
}
function passHint() {
  const available = play.focus > 0;
  const text = aiming
    ? available
      ? "Focus · Release to throw"
      : "At full speed · Release to throw"
    : "Hold and drag to aim · Release to throw";
  if ($("call").textContent !== text) call(text);
  const bar = $("focus");
  if (!bar) return;
  bar.style.transform = "scaleX(" + play.focus + ")";
  for (let i = 0; i < 3; i++) {
    const el = $("read" + i),
      read = coverage(play, g, i);
    if (el && el.textContent !== read) {
      el.textContent = read;
      el.dataset.read = read;
    }
  }
}
function activeControls() {
  const pass = play.phase === "pass";
  if (pass) {
    controls(
      '<div class="meter"><div id="focus"></div></div><div class="receivers">' +
        play.targets
          .map((a, i) =>
            button(
              '<span><i style="--route:' +
                routeColor(i) +
                '">' +
                (i + 1) +
                "</i>" +
                esc(rosterName(a.id)) +
                '</span><small id="read' +
                i +
                '"></small>',
              "target-" + i,
            ),
          )
          .join("") +
        button(play.loft ? "Lob ↑" : "Zip →", "arc") +
        button("Scramble", "scramble") +
        "</div><p>1–3 pass to a receiver · L switches zip and lob · Space scrambles</p>",
      true,
    );
    passHint();
  } else {
    call(
      play.phase === "air"
        ? (play.loft ? "Lob" : "Zip") + " · Ball in flight"
        : rosterName(play.runner.id) + " · Drag to steer",
    );
    controls(
      '<div class="meter"><div id="energy"></div></div>' +
        row(
          button("↑", "up"),
          button("↓", "down"),
          button("Sprint", "sprint"),
          button("Cut", "cut", true),
          button("Dive", "dive"),
        ) +
        "<p>Steer with ↑ / ↓ or W / S · Shift sprints · Space cuts · D dives</p>",
      true,
    );
  }
}
function watch() {
  if (!film.length || !["ready", "break"].includes(phase)) return;
  replayFrom = phase;
  phase = "replay";
  filmTime = 0;
  clear();
  $("toast").hidden = true;
  $("replay").hidden = true;
  call("Replay · ½ speed");
  controls(row(button("Back to game", "exitfilm", true)));
}
function stopFilm() {
  if (replayFrom === "break" && g.mode === "final") return result();
  setup();
}
function filmFrame() {
  // Store only the visible positions at 18 fps. No video capture or remote upload.
  const { runner, offense, defense, qb, flight, spot, returning, phase: kind, weather } = play;
  const copy = (p) => ({ x: p.x, y: p.y, id: p.id, delay: p.delay, beaten: p.beaten });
  const players = offense.map(copy);
  film.push({
    scroll: play.scroll,
    seconds: play.seconds,
    catchTime: play.catchTime,
    lastBreak: play.lastBreak,
    sprinting: play.sprinting,
    boost: play.boost,
    ended: play.ended,
    spot,
    phase: kind,
    weather,
    returning,
    qb: copy(qb),
    offense: players,
    runner: players[offense.indexOf(runner)],
    defense: defense.map(copy),
    flight: flight && { ...flight },
    g: { team: g.team, opp: g.opp, line: g.line, spot: g.spot },
  });
}
$("replay").onclick = watch;
function snapBall() {
  $("replay").hidden = true;
  film = [];
  filmFrame();
  clear();
  phase = "live";
  routeTime = 0;
  last = performance.now();
  sound(47);
  sound(60, 0.09);
  activeControls();
}
function stopPlay(r) {
  const oldScore = g.score[0];
  if (practice) {
    const gain = Math.floor(r.x + 0.4) - g.spot;
    g.last =
      r.turnover ||
      (r.incomplete
        ? "Incomplete pass"
        : r.x >= 100
          ? "Touchdown!"
          : (gain >= 0 ? "+" : "") + gain + " yd · Practice");
    g.defense = rand(0, 2);
    between();
    return;
  }
  endPlay(g, r);
  if (oldScore < g.score[0]) {
    fanfare();
    if ((g.mode === "convert" || g.challenge != null) && !theme.reduced) {
      phase = "celebrating";
      celebrationTime = 0;
      save();
      scoreboard();
      controls(row(button("Continue", "continue", true)));
      call(rosterName(r.id) + " · Touchdown · +6");
      return;
    }
  } else sound(42, 0, 0.19, "sawtooth");
  between();
}
function between() {
  $("replay").hidden = !film.length;
  clear();
  save();
  scoreboard();
  $("toast").hidden = false;
  const lastEvent = g.events?.at(-1);
  const playNote =
    film.length && !practice && lastEvent
      ? [
          rosterName(lastEvent.actor),
          lastEvent.action,
          lastEvent.yac ? lastEvent.yac + " after catch" : "",
          lastEvent.broken ? lastEvent.broken + " broken tackle" + (lastEvent.broken === 1 ? "" : "s") : "",
        ]
          .filter(Boolean)
          .join(" · ")
      : "";
  $("toast").textContent = g.last.split(" · ")[0];
  if (playNote) {
    const info = document.createElement("small");
    info.textContent = playNote;
    $("toast").append(info);
  }
  phase = "break";
  transition = theme.reduced ? 0.3 : 1.14;
  controls(row(button(g.mode === "final" ? "Box score" : "Next play", "continue", true)));
  call(g.last);
}
function series(i) {
  film = [];
  $("replay").hidden = true;
  const start = g.theirSpot,
    score = defend(g, session, i);
  sequence = {
    start,
    end: score === 7 ? 100 : Math.max(start, score ? 78 : Math.min(74, start + rand(2, 22))),
    score,
    call: ["Stack box", "Cover deep", "Blitz"][i],
  };
  animateResult("defense", 1.5);
}
function animateResult(kind, seconds) {
  save();
  if (theme.reduced) {
    between();
    return;
  }
  transition = seconds;
  phase = kind;
  call(kind === "defense" ? "Defense on the field" : "Kick in flight");
  controls(row(button("Skip animation", "skip")));
}
function attempt() {
  film = [];
  $("replay").hidden = true;
  phase = "kick";
  kickTime = 0;
  needle = -1;
  const dist = g.mode === "convert" ? 24 : 117 - g.spot;
  zone = clamp(0.45 + skills(session).rank[9] * 0.0025 - dist * 0.006 - session.difficulty * 0.04, 0.14, 0.56);
  call("Time the kick · " + dist + " yards");
  controls(row(button("Kick!", "lock", true)));
}
function lock() {
  const good = Math.abs(needle + g.wind * 0.036) < zone;
  kick(g, good);
  if (good) fanfare();
  else sound(38);
  sequence = { good, dir: Math.sign(needle + g.wind * 0.036) || 1 };
  animateResult("flight", 0.8);
}
function result() {
  if (phase === "final") return;
  phase = "final";
  controls("");
  const won = g.score[0] > g.score[1];
  if (won) fanfare();
  const reward = quick ? null : finishWeek(club, g);
  if (!quick) save();
  const challenge = g.challenge != null ? challenges[g.challenge] : null;
  const elapsedClock = challenge ? challenge.clock - g.clock : 0;
  if (challenge && won) {
    state.bestDrives[g.challenge] = Math.min(elapsedClock, state.bestDrives[g.challenge] ?? Infinity);
    save();
  }
  const title = challenge
    ? won
      ? "Drive won!"
      : "Drive over"
    : won
      ? !quick && club.week === 14 && club.history.at(-1).champion === club.team
        ? "Crown won!"
        : "Victory"
      : "Defeat";
  const notes = challenge
    ? "<p>" +
      challenge.name +
      " · " +
      g.events.length +
      " plays · " +
      elapsedClock +
      "s used · " +
      (won ? "Best " + state.bestDrives[g.challenge] + "s" : esc(g.last)) +
      "</p>"
    : reward
      ? "<p>+" +
        reward.reward +
        " club credits · " +
        club.fans +
        "% fans</p>" +
        reward.notes.map((n) => "<p>" + esc(n) + "</p>").join("")
      : "<p>Exhibition complete. Career records are unchanged.</p>";
  const summary = metrics([
    ["Passing", g.stats[0] + " / " + g.stats[1]],
    ["Yards", g.stats[2]],
    ["Stops", g.stats[3]],
    ["Touchdowns", g.touchdowns],
  ]);
  $("match").hidden = true;
  $("club").hidden = false;
  $("tabs").hidden = true;
  document.body.classList.remove("playing");
  page.innerHTML =
    '<div class="banner"><canvas id="sky" width="500" height="182"></canvas><div><span class="eyebrow">Final · ' +
    teams[g.team].code +
    " v " +
    teams[g.opp].code +
    "</span><h1>" +
    title +
    "<br><span>" +
    g.score[0] +
    " – " +
    g.score[1] +
    "</span></h1>" +
    row(
      button(quick ? "Back home" : "Club home", "home", !challenge),
      challenge ? button("Retry", "retry", true) : "",
      button("Game stats", "box"),
    ) +
    "</div></div>" +
    summary +
    '<section class="card"><h3>Postgame</h3>' +
    notes +
    "</section>" +
    recap();
  banner($("sky").getContext("2d"), theme, 0, won ? g.team : g.opp);
  window.scrollTo(0, 0);
}
function pause() {
  if (!g || phase === "final" || phase === "menu" || sheet.open) return;
  clear();
  paused = true;
  modal(
    "Time out",
    "<p>" +
      teams[g.team].name +
      " " +
      g.score[0] +
      " – " +
      g.score[1] +
      " " +
      teams[g.opp].name +
      "</p><p>" +
      (g.challenge != null
        ? "Leaving ends this drive."
        : quick
          ? "Leaving ends this exhibition."
          : "Your franchise is saved through the last completed play.") +
      "</p>" +
      button("Resume", "resume", true) +
      button("Field guide", "instructions") +
      button(g.challenge != null ? "End drive" : quick ? "End exhibition" : "Save and leave", "home") +
      recap(),
    "Resume",
  );
}
$("pause").onclick = pause;
window.addEventListener("blur", () => {
  clear();
  if (["live", "kick"].includes(phase)) pause();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
function startQuick() {
  modal(
    "Exhibition",
    "<p>" +
      teamName(choice) +
      " · Select an opponent. Exhibition games have a separate roster and don’t affect your season.</p>" +
      teams
        .filter((t) => t.id !== choice)
        .map((t) => button(teamName(t.id), "exhibit-" + t.id))
        .join(""),
  );
}
function action(id) {
  const [name, a, b, d] = id.split("-"),
    i = Number(a);
  const p = club?.roster?.[i];
  switch (name) {
    case "tab":
      tab = i;
      home();
      return;
    case "prev":
    case "next":
    case "choose":
      choice = name === "choose" ? i : (choice + (name === "next" ? 1 : 11)) % 12;
      home();
      return;
    case "create":
      club = career(choice, Date.now(), state.difficulty);
      tab = 0;
      save();
      home();
      fanfare();
      return;
    case "quick":
      startQuick();
      return;
    case "challenge":
      challengeIntro(i);
      return;
    case "startdrive":
      openGame(true, 0, false, i);
      return;
    case "retry":
      openGame(true, 0, false, g.challenge);
      return;
    case "practice":
      openGame(true, (choice + 1) % teams.length, true);
      return;
    case "redzone":
    case "mid":
      g.spot = name === "mid" ? 50 : 88;
      g.line = g.spot + 10;
      setup();
      return;
    case "exitfilm":
      stopFilm();
      return;
    case "exhibit":
      openGame(true, i);
      return;
    case "sound":
      state.sound = !state.sound;
      save();
      sound(60);
      options();
      return;
    case "reset":
      modal(
        "New franchise?",
        "<p>Starting over erases this club’s roster, results and trophies. Close to keep playing.</p>" +
          button("Erase career and pick team", "erase"),
      );
      return;
    case "erase":
      club = null;
      tab = 0;
      save();
      home();
      return;
    case "home":
      tab = 0;
      home();
      return;
    case "player":
      playerInfo(i);
      return;
    case "market":
      market(false, a == null ? null : i);
      return;
    case "draft":
      market(true, null);
      return;
    case "offer": {
      const draft = d === "1",
        candidate = (draft ? club.draft : club.market).find((n) => n.id === +b);
      modal(
        "Confirm signing",
        "<p>" +
          esc(candidate.name) +
          " replaces " +
          esc(p?.name ?? "a practice squad player") +
          ". This releases the current player.</p>" +
          button("Sign " + esc(candidate.name), id.replace("offer", "sign"), true),
      );
      return;
    }
    case "sign": {
      const draft = d === "1",
        candidate = (draft ? club.draft : club.market).find((n) => n.id === +b);
      if (sign(club, i, candidate)) message(candidate.name + " joined the club.");
      break;
    }
    case "advance":
      if (club.picks) {
        modal(
          "Skip remaining picks?",
          "<p>You have " +
            club.picks +
            " draft picks left. Undrafted players will leave the market.</p>" +
            button("Skip and advance", "year"),
        );
        return;
      }
      nextSeason(club);
      tab = 0;
      break;
    case "year":
      nextSeason(club);
      tab = 0;
      break;
    case "release":
      modal(
        "Release " + p.name + "?",
        "<p>A practice squad substitute with 51 OVR will fill this position.</p>" +
          button("Confirm release", "remove-" + i),
      );
      return;
    case "remove":
      club.roster[i] = null;
      break;
    case "train":
      p.rating++;
      club.credits -= 6;
      message("Training complete · " + p.rating + " OVR");
      break;
    case "recover":
      p.fitness = 100;
      p.injury = 0;
      club.credits -= 3;
      break;
    case "extend":
      p.years = 3;
      p.pay = salary(p.rating);
      break;
    case "upgrade":
      club.credits -= 18 + club.buildings[i] * 13;
      club.buildings[i]++;
      message(upgrades[i][0] + " upgraded");
      break;
    case "play":
      openGame();
      return;
    case "resume":
      sheet.close();
      return;
    case "instructions":
      guide();
      return;
    case "flip":
      flipped = !flipped;
      setup();
      return;
    case "arc":
      if (play.phase === "pass") {
        play.loft = !play.loft;
        activeControls();
      }
      return;
    case "route":
      index = i;
      setup();
      return;
    case "snap":
      snapBall();
      return;
    case "knee":
      endPlay(g, { knee: true, x: 25, id: 1 });
      save();
      setup();
      return;
    case "def":
      series(i);
      return;
    case "skip":
      between();
      return;
    case "continue":
      setup();
      return;
    case "kick":
      attempt();
      return;
    case "lock":
      lock();
      return;
    case "punt":
      film = [];
      punt(g);
      between();
      return;
    case "timeout":
      g.outs--;
      g.defense = (g.defense + 1 + rand(0, 1)) % 3;
      g.last = "Timeout · New defensive look";
      save();
      setup();
      return;
    case "target":
      aiming = null;
      lead(play, g, i);
      activeControls();
      return;
    case "scramble":
      aiming = null;
      scrambling = true;
      return;
    case "cut":
      if (phase === "live") cut(play, direction());
      return;
    case "dive":
      if (phase === "live") diving = true;
      return;
    case "box":
      modal(
        "Game stats",
        slots
          .map(
            (pos, i) =>
              '<div class="spread"><b>' +
              pos +
              " " +
              esc(g.names[i]) +
              "</b><span>" +
              g.players[i].yards +
              " yards · " +
              g.players[i].td +
              " TD · " +
              g.players[i].stops +
              " stops</span></div>",
          )
          .join(""),
      );
      return;
    default:
      return;
  }
  save();
  home();
}
document.addEventListener("click", (e) => {
  const button = e.target.closest("[data-action]");
  if (!button || button.disabled) return;
  sound(53, 0, 0.035);
  action(button.dataset.action);
});
const held = new Map();
function direction() {
  const up = keys.has("ArrowUp") || keys.has("KeyW") || [...held.values()].includes("up");
  const down = keys.has("ArrowDown") || keys.has("KeyS") || [...held.values()].includes("down");
  return Number(down) - Number(up) || steer;
}
document.addEventListener("pointerdown", (e) => {
  const btn = e.target.closest("[data-action]");
  if (!btn || !["up", "down", "sprint"].includes(btn.dataset.action)) return;
  btn.setPointerCapture(e.pointerId);
  held.set(e.pointerId, btn.dataset.action);
});
for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
  document.addEventListener(event, (e) => held.delete(e.pointerId));
function targetAt(pointer) {
  const rect = pitch.getBoundingClientRect();
  const x = (pointer.clientX - rect.left) / rect.width,
    y = (pointer.clientY - rect.top) / rect.height;
  return { x: play.scroll + 56 * x, y: (((y - 0.5) * 222) / 178) * 36 };
}
function throwPoint() {
  if (!aiming || play.phase !== "pass") return null;
  const pt = targetAt(aiming);
  const i = play.targets.findIndex((t) => Math.abs(t.x - pt.x) < 2.15 && Math.abs(pt.y - t.y + 1.6) < 2.65);
  return i < 0 ? pt : leadPoint(play, g, i);
}
function steerAt(e) {
  steer = clamp((targetAt(e).y - play.runner.y) / 3, -1, 1);
}
pitch.onpointerdown = (e) => {
  if (phase !== "live" || paused || e.button !== 0 || aiming || drag !== null) return;
  pitch.setPointerCapture(e.pointerId);
  if (play.phase === "pass") aiming = e;
  else {
    drag = e.pointerId;
    steerAt(e);
  }
};
pitch.onpointermove = (e) => {
  if (phase !== "live" || paused) return;
  if (aiming?.pointerId === e.pointerId) aiming = e;
  else if (drag === e.pointerId) steerAt(e);
};
pitch.onpointerup = (e) => {
  if (phase !== "live" || paused || aiming?.pointerId !== e.pointerId) return;
  aiming = e;
  const point = throwPoint();
  aiming = null;
  if (!point) return;
  aim(play, g, point.x, point.y);
  sound(65, 0.01, 0.1);
  activeControls();
};
pitch.onpointercancel = pitch.onlostpointercapture = (e) => {
  if (aiming?.pointerId === e.pointerId) aiming = null;
  if (drag === e.pointerId) {
    drag = null;
    steer = 0;
  }
};
document.addEventListener("keydown", (e) => {
  if (sheet.open || !g || phase === "final" || e.ctrlKey || e.metaKey || e.altKey) return;
  if (["ArrowUp", "ArrowDown", "Space", "Enter"].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === "Escape" || e.code === "KeyP") {
    pause();
    return;
  }
  if (e.code === "KeyR") {
    watch();
    return;
  }
  if (phase === "ready") {
    if (e.code === "KeyF" && ["play", "convert"].includes(g.mode)) action("flip");
    if (e.code === "Enter" || e.code === "Space") action(g.mode === "defend" ? "def-1" : "snap");
    if (/^[1-6]$/.test(e.key)) {
      if (g.mode === "defend") {
        if (+e.key <= 3) action("def-" + (+e.key - 1));
      } else action("route-" + (+e.key - 1));
    }
  } else if (phase === "kick" && ["Space", "Enter"].includes(e.code)) lock();
  else if (phase === "live") {
    if (play.phase === "pass" && e.code === "KeyL") action("arc");
    if (play.phase === "pass" && /^[1-3]$/.test(e.key)) action("target-" + (+e.key - 1));
    if (e.code === "Space") {
      if (play.phase === "pass") action("scramble");
      else cut(play, direction());
    }
    if (e.code === "KeyD" && play.phase !== "pass") diving = true;
  } else if (["break", "celebrating"].includes(phase) && e.code === "Enter") setup();
});
document.addEventListener("keyup", (e) => keys.delete(e.code));
let painted = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - (last || now)) / 1000, 0, 0.066);
  last = now;
  if (paused || document.hidden) return;
  elapsed += dt;
  if (phase === "menu" || phase === "final") {
    const sky = $("sky");
    if (!theme.reduced && sky && now - painted > 85) {
      const id = phase === "final" ? (g.score[0] > g.score[1] ? g.team : g.opp) : choice;
      banner(
        sky.getContext("2d"),
        theme,
        elapsed,
        id,
        phase === "menu" && club && club.week < 14 ? rival(club) : null,
      );
      painted = now;
    }
    return;
  }
  if (phase === "ready") {
    if (g.mode !== "defend" && !theme.reduced && now - painted > 55) {
      field(screen, play, g, theme, elapsed, true);
      painted = now;
    }
    return;
  }
  if (phase === "replay") {
    filmTime += dt * 0.5;
    const frame = film[Math.floor(filmTime * 18)];
    if (!frame) {
      stopFilm();
      return;
    }
    field(
      screen,
      frame,
      frame.g,
      theme,
      filmTime,
      false,
      null,
      frame.ended?.dive || frame.ended?.contact != null ? 1 : 0,
    );
  } else if (phase === "celebrating") {
    celebrationTime += dt;
    celebrate(screen, theme, celebrationTime, g.team);
    if (celebrationTime >= 2.2) setup();
  } else if (phase === "defense" || phase === "flight") {
    transition = Math.max(0, transition - dt);
    if (phase === "defense") defensiveSeries(screen, g, theme, sequence, 1 - transition / 1.5);
    else kickFlight(screen, theme, 1 - transition / 0.8, sequence.good, sequence.dir);
    if (!transition) between();
  } else if (phase === "break") {
    transition -= dt;
    if (transition <= 0) setup();
  } else if (phase === "kick") {
    kickTime += dt;
    needle = -Math.cos(kickTime * (2.68 + 0.42 * session.difficulty));
    goalposts(screen, theme, needle, g.wind, zone);
  } else if (phase === "impact") {
    transition = Math.max(0, transition - dt);
    const progress = 1 - transition / 0.24;
    field(screen, play, g, theme, elapsed, false, null, Math.min(1, progress * 1.5));
    if (!transition) stopPlay(play.ended);
  } else if (phase === "live") {
    const was = play.phase;
    const broken = play.evaded;
    const focusing = !!aiming && play.focus > 0;
    const input = {
      axis: direction(),
      sprint: keys.has("ShiftLeft") || keys.has("ShiftRight") || [...held.values()].includes("sprint"),
      scramble: scrambling,
      dive: diving,
      focus: focusing,
    };
    routeTime += dt * (focusing ? 0.37 : 1);
    while (routeTime >= 1 / 90 && !play.ended) {
      tick(play, 1 / 90, input);
      if (play.seconds * 18 >= film.length) filmFrame();
      routeTime -= 1 / 90;
    }
    if (!practice && g.q <= 4 && g.mode !== "convert") {
      const left = Math.max(0, g.clock - Math.floor(play.seconds));
      if ($("gameClock").textContent !== clock(left)) $("gameClock").textContent = clock(left);
    }
    const target = throwPoint();
    field(screen, play, g, theme, play.seconds, false, target && trajectory(play, g, target.x, target.y));
    if (play.phase !== was) {
      aiming = null;
      if (was === "air") {
        sound(58, 0, 0.05);
        sound(70, 0.05, 0.07);
        crowd(0.3, 0.038);
        // Keep a held sprint or direction active through the catch.
        call(rosterName(play.runner.id) + " · Catch!");
      } else activeControls();
    }
    if (broken < play.evaded) {
      sound(48, 0, 0.055, "square");
      sound(72, 0.055, 0.08);
      crowd(0.4, 0.065);
      call(rosterName(play.runner.id) + " breaks a tackle!");
    }
    if (play.phase === "pass") passHint();
    if ($("energy")) $("energy").style.width = play.energy * 100 + "%";
    if (play.ended) {
      clear();
      if (play.ended.contact != null || play.ended.dive) {
        sound(32, 0, 0.13, "triangle");
        crowd(0.18, 0.1);
        if (!theme.reduced) {
          phase = "impact";
          transition = 0.24;
          controls("");
          filmFrame();
          return;
        }
      }
      stopPlay(play.ended);
    }
  }
}
document.documentElement.toggleAttribute("data-quiet", theme.reduced);
window.addEventListener("storage", () => {
  document.documentElement.toggleAttribute("data-quiet", theme.reduced);
  if (phase === "menu") home();
  if (phase === "ready") {
    prev = "";
    setup();
  }
});
home();
requestAnimationFrame(frame);
