/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);
const esc = t => { const d = document.createElement("div"); d.textContent = t; return d.innerHTML; };  // blocks HTML injection

function toast(msg, err) {
  const t = $("toast");
  t.textContent = msg;
  t.className = "show" + (err ? " err" : "");
  setTimeout(() => t.className = "", 2200);
}

// one function for every call to the Flask API
async function api(url, method = "GET", body) {
  try {
    const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
    const data = await r.json();
    if (!r.ok) { toast(data.error || "Something went wrong", true); return null; }
    return data;
  } catch (e) {
    toast("Cannot reach the server. Start it with: python app.py", true);
    return null;
  }
}

// call the API, then refresh the list
async function act(url, method, reload, body) { if (await api(url, method, body)) reload(); }
function del(url, reload) { if (confirm("Delete this?")) act(url, "DELETE", reload); }
async function add(what, url, body, ids, reload) {
  if (await api(url, "POST", body)) { ids.forEach(i => $(i).value = ""); toast(what + " added"); reload(); }
}

const row = (title, sub, right, cls = "", lead = "") =>
  `<div class="row ${cls}">${lead}<div class="grow"><b>${esc(title)}</b><div class="sub">${sub}</div></div><div class="act">${right}</div></div>`;
const empty = html => `<p class="empty">${html}</p>`;
const CAT = { food: ["#ef8354", "🍔"], travel: ["#2f5bea", "🚌"], books: ["#1f9d55", "📖"], fun: ["#9b5de5", "🎮"], other: ["#8d99ae", "📦"] };
const cat = k => CAT[String(k).toLowerCase()] || CAT.other;
const plural = (n, word, many = word + "s") => n + " " + (n === 1 ? word : many);

/* ---------- light / dark mode ---------- */
function setMode(dark) {
  document.body.classList.toggle("dark", dark);
  $("mode").textContent = dark ? "☀️" : "🌙";
}
function toggleMode() {
  const dark = !document.body.classList.contains("dark");
  setMode(dark);
  try { localStorage.setItem("mode", dark ? "dark" : "light"); } catch (e) {}
}
(function () {
  let saved = null;
  try { saved = localStorage.getItem("mode"); } catch (e) {}
  setMode(saved ? saved === "dark" : matchMedia("(prefers-color-scheme: dark)").matches);
})();

/* ---------- navigation (the URL #hash makes the browser Back button work too) ---------- */
function show() {
  let id = location.hash.slice(1);
  if (!$(id)) id = "home";
  document.querySelectorAll("main section").forEach(s => s.classList.toggle("on", s.id === id));
  document.querySelectorAll(".tabs a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + id));
  const on = document.querySelector(".tabs a.on");
  if (on) on.scrollIntoView({ inline: "center", block: "nearest" });   // keeps the active tab visible on phones
  window.scrollTo(0, 0);
}
addEventListener("hashchange", show);

/* ---------- home screen ---------- */
let tasks = [], subjects = [], courses = { sgpa: 0, courses: [] }, expenses = { total: 0, expenses: [] }, filter = "all";

function dash() {
  const now = new Date();
  const today = now.toLocaleDateString("en-CA");                     // YYYY-MM-DD
  const hour = now.getHours();
  const pending = tasks.filter(t => !t.done);
  const overdue = pending.filter(t => t.deadline && t.deadline < today);
  let held = 0, attended = 0, credits = 0;
  subjects.forEach(s => { held += s.held; attended += s.attended; });
  courses.courses.forEach(c => credits += c.credits);

  $("hello").textContent = (hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening") +
    ". Today is " + now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }) + ".";

  // the banner says the one thing most useful to a student today
  const low = subjects.filter(s => s.held && s.percentage < 75).sort((a, b) => b.must_attend - a.must_attend)[0];
  const best = subjects.filter(s => s.held && s.can_skip).sort((a, b) => b.can_skip - a.can_skip)[0];
  $("headline").textContent = !subjects.length ? "Add your subjects to track attendance."
    : low ? `Attend ${plural(low.must_attend, "class", "classes")} of ${low.name} in a row to get back to 75%.`
    : best ? `You can skip ${plural(best.can_skip, "class", "classes")} of ${best.name} and stay above 75%.`
    : "Your attendance is on track.";
  $("subline").textContent = pending.length
    ? plural(pending.length, "task") + " pending" + (overdue.length ? `, ${overdue.length} overdue.` : ".")
    : "No tasks pending.";

  $("d-tasks").textContent = pending.length;
  $("d-tasks-sub").textContent = overdue.length ? overdue.length + " overdue" : "Nothing overdue";
  $("d-att").textContent = (held ? Math.round(attended / held * 100) : 0) + "%";
  $("d-att-sub").textContent = plural(subjects.length, "subject");
  $("d-sgpa").textContent = courses.sgpa.toFixed(2);
  $("d-sgpa-sub").textContent = credits + " credits";
  $("d-exp").textContent = "₹" + expenses.total;
  $("d-exp-sub").textContent = plural(expenses.expenses.length, "expense");

  let html = "";
  pending.forEach(t => {
    if (t.deadline && t.deadline < today) html += `<div class="alert r">Overdue: <b>${esc(t.title)}</b></div>`;
    else if (t.deadline === today) html += `<div class="alert a">Due today: <b>${esc(t.title)}</b></div>`;
  });
  subjects.forEach(s => {
    if (s.held && s.percentage < 75) html += `<div class="alert r"><b>${esc(s.name)}</b> is at ${s.percentage}%. Attend ${s.must_attend} in a row.</div>`;
  });
  $("alerts").innerHTML = html || empty("✅ Nothing needs attention.");

  const next = [...pending].sort((a, b) => (a.deadline || "9999").localeCompare(b.deadline || "9999")).slice(0, 3);
  $("next").innerHTML = next.length
    ? next.map(t => row(t.title, t.deadline ? "Due " + esc(t.deadline) : "No deadline", "")).join("")
    : empty('Nothing pending. <a href="#tasks">Add a task</a>');
}

/* ---------- tasks ---------- */
function setFilter(f) {
  filter = f;
  document.querySelectorAll(".chip").forEach(c => c.classList.toggle("on", c.dataset.f === f));
  renderTasks();
}
function renderTasks() {
  const today = new Date().toLocaleDateString("en-CA");
  const doneCount = tasks.filter(t => t.done).length;
  const pct = tasks.length ? Math.round(doneCount / tasks.length * 100) : 0;
  $("task-count").textContent = tasks.length ? `${doneCount} of ${tasks.length} done (${pct}%)` : "";
  $("task-bar").style.width = pct + "%";

  const list = tasks.map((t, i) => ({ t, n: i + 1 })).filter(({ t }) => filter === "all" || (filter === "done") === t.done);
  $("task-list").innerHTML = !tasks.length ? empty("No tasks yet. Add your first one above.")
    : !list.length ? empty("No " + filter + " tasks.")
    : list.map(({ t, n }) => {
        const late = !t.done && t.deadline && t.deadline < today;
        const soon = !t.done && t.deadline === today;
        return row(t.title, t.deadline ? "Due " + esc(t.deadline) : "No deadline",
          (late ? '<span class="tag r">Overdue</span>' : soon ? '<span class="tag a">Due today</span>' : "") +
          `<button class="b r" onclick="del('/tasks/${n}',loadTasks)">Delete</button>`,
          t.done ? "done" : "",
          t.done ? '<span class="chk on">✓</span>'
                 : `<button class="chk" title="Mark done" aria-label="Mark done" onclick="act('/tasks/${n}/done','PUT',loadTasks)"></button>`);
      }).join("");
}
async function loadTasks() {
  const data = await api("/tasks");
  if (!data) return;
  tasks = data;
  renderTasks();
  dash();
}
function addTask() {
  const title = $("t-title").value.trim();
  if (title) add("Task", "/tasks", { title, deadline: $("t-date").value }, ["t-title", "t-date"], loadTasks);
}

/* ---------- attendance ---------- */
async function loadSubjects() {
  const data = await api("/subjects");
  if (!data) return;
  subjects = data;
  $("subject-list").innerHTML = data.length ? data.map(s => {
    const ok = s.percentage >= 75;
    const color = ok ? "var(--green)" : s.percentage >= 65 ? "var(--amber)" : "var(--red)";
    const tip = !s.held ? "No classes recorded yet"
      : ok ? `You can skip <b>${s.can_skip}</b> more`
           : `Attend <b>${s.must_attend}</b> in a row to reach 75%`;
    return `<div class="subj">
      <div class="ring" style="--v:${Math.min(s.percentage, 100)};--c:${color}"><span>${s.percentage}%</span></div>
      <div class="info">
        <b>${esc(s.name)}</b>
        <div class="sub">${s.attended} of ${s.held} classes attended. ${tip}</div>
        <div class="act">
          <button class="b g" onclick="act('/subjects/${s.number}/present','PUT',loadSubjects)">Present</button>
          <button class="b r" onclick="act('/subjects/${s.number}/absent','PUT',loadSubjects)">Absent</button>
          <button class="b" onclick="editSubject(${s.number},${s.held},${s.attended})">Edit</button>
          <button class="b" onclick="del('/subjects/${s.number}',loadSubjects)">Delete</button>
        </div>
      </div></div>`;
  }).join("") : empty("No subjects yet. Add your first one above.");
  dash();
}
function addSubject() {
  const name = $("s-name").value.trim();
  if (name) add("Subject", "/subjects", { name }, ["s-name"], loadSubjects);
}
function editSubject(n, h, a) {
  const held = prompt("Total classes held:", h);
  if (held === null) return;
  const attended = prompt("Classes you attended:", a);
  if (attended !== null) act("/subjects/" + n, "PUT", loadSubjects, { held, attended });
}

/* ---------- sgpa ---------- */
async function loadCourses() {
  const data = await api("/courses");
  if (!data) return;
  courses = data;
  let credits = 0;
  data.courses.forEach(c => credits += c.credits);
  $("sgpa-val").textContent = data.sgpa.toFixed(2);
  $("sgpa-sub").textContent = data.courses.length
    ? `${plural(data.courses.length, "course")}, ${credits} credits`
    : "Add your courses to see your SGPA.";
  $("course-list").innerHTML = data.courses.length ? data.courses.map((c, i) => row(
    c.name, c.credits + " credits",
    `<span class="tag">Grade point ${c.grade_point}</span><button class="b r" onclick="del('/courses/${i + 1}',loadCourses)">Delete</button>`
  )).join("") : empty("No courses yet. Add your first one above.");
  dash();
}
function addCourse() {
  const name = $("c-name").value.trim();
  if (name) add("Course", "/courses", { name, credits: $("c-cr").value, grade_point: $("c-gp").value }, ["c-name", "c-cr", "c-gp"], loadCourses);
}

/* ---------- expenses ---------- */
async function loadExpenses() {
  const data = await api("/expenses");
  if (!data) return;
  expenses = data;
  const parts = Object.entries(data.by_category);
  $("exp-total").textContent = "₹" + data.total;
  $("split").innerHTML = parts.map(([k, v]) => `<i style="width:${v / data.total * 100}%;background:${cat(k)[0]}" title="${esc(k)}"></i>`).join("");
  $("legend").innerHTML = parts.map(([k, v]) => `<span><span class="dot" style="background:${cat(k)[0]}"></span>${esc(k)} ₹${v}</span>`).join("");
  $("expense-list").innerHTML = data.expenses.length ? data.expenses.map((e, i) => row(
    e.description, cat(e.category)[1] + " " + esc(e.category),
    `<b>₹${e.amount}</b><button class="b r" onclick="del('/expenses/${i + 1}',loadExpenses)">Delete</button>`
  )).reverse().join("") : empty("No expenses yet. Add your first one above.");     // newest first
  dash();
}
function addExpense() {
  const description = $("e-desc").value.trim();
  if (description) add("Expense", "/expenses", { description, amount: $("e-amt").value, category: $("e-cat").value }, ["e-desc", "e-amt"], loadExpenses);
}

/* ---------- start ---------- */
show();
loadTasks(); loadSubjects(); loadCourses(); loadExpenses();
