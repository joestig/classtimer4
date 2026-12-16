
const KEY = "classTimer4Data";

const defaults = {
  version: 4,
  profile: "Joe",
  profiles: { Joe: { classes: {} } },
  bells: {
    "Regular Day": [
      { name: "Warning Bell", start: "08:19", end: "08:24" },
      { name: "Block 1", start: "08:24", end: "09:31" },
      { name: "Block 2", start: "09:36", end: "10:43" },
      { name: "Block 3", start: "10:48", end: "11:55" },
      { name: "Lunch", start: "12:00", end: "12:35" },
      { name: "Block 4", start: "12:41", end: "13:48" },
      { name: "Block 5", start: "13:53", end: "15:00" }
    ],
    "Partial Day": [
      { name: "Warning Bell", start: "08:19", end: "08:24" },
      { name: "Block 1", start: "08:24", end: "09:14" },
      { name: "Block 2", start: "09:19", end: "10:09" },
      { name: "Block 3", start: "10:14", end: "11:04" },
      { name: "Block 4", start: "11:09", end: "11:59" },
      { name: "Block 5", start: "12:04", end: "12:54" }
    ],
    "90 Minute Delayed Opening": [
      { name: "Warning Bell", start: "09:49", end: "09:54" },
      { name: "Block 1", start: "09:54", end: "10:44" },
      { name: "Block 2", start: "10:49", end: "11:39" },
      { name: "Block 3", start: "11:44", end: "12:34" },
      { name: "Lunch", start: "12:39", end: "13:09" },
      { name: "Block 4", start: "13:15", end: "14:05" },
      { name: "Block 5", start: "14:10", end: "15:00" }
    ]
  },
  activeBell: "Regular Day",
  rotation: ["A", "B", "C", "D", "E", "F", "G"],
  anchorDate: new Date().toISOString().slice(0, 10),
  anchorIndex: 0,
  rotationOverride: {},
  events: [],
  tasks: [],
  notes: [],
  theme: "dark",
  accent: "#8b9cff"
};

const legacyRegularPeriods = [
  { name: "Period 1", start: "08:00", end: "08:45" },
  { name: "Period 2", start: "08:49", end: "09:34" },
  { name: "Period 3", start: "09:38", end: "10:23" },
  { name: "Period 4", start: "10:27", end: "11:12" },
  { name: "Lunch", start: "11:12", end: "11:42" },
  { name: "Period 5", start: "11:46", end: "12:31" },
  { name: "Period 6", start: "12:35", end: "13:20" },
  { name: "Period 7", start: "13:24", end: "14:09" }
];

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (!saved) return clone(defaults);

    const merged = { ...clone(defaults), ...saved };
    merged.bells = { ...clone(defaults.bells), ...(saved.bells || {}) };

    // Replace only the untouched original sample schedule; keep user-customized schedules.
    if (Array.isArray(saved.bells?.Regular) &&
        JSON.stringify(saved.bells.Regular) === JSON.stringify(legacyRegularPeriods)) {
      merged.bells["Regular Day"] = clone(defaults.bells["Regular Day"]);
      if (merged.activeBell === "Regular") merged.activeBell = "Regular Day";
      delete merged.bells.Regular;
    }

    if (!merged.bells[merged.activeBell]) merged.activeBell = Object.keys(merged.bells)[0];
    if (!Array.isArray(merged.rotation) || !merged.rotation.length) {
      merged.rotation = clone(defaults.rotation);
    }
    if (!Number.isInteger(merged.anchorIndex) || merged.anchorIndex < 0 ||
        merged.anchorIndex >= merged.rotation.length) merged.anchorIndex = 0;
    if (!merged.rotationOverride || typeof merged.rotationOverride !== "object") {
      merged.rotationOverride = {};
    }
    return merged;
  } catch {
    return clone(defaults);
  }
}
function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return saved ? { ...clone(defaults), ...saved } : clone(defaults);
  } catch {
    return clone(defaults);
  }
}

let data = loadData();
let calDate = new Date();
let selectedDate = today();
let focusEnd = 0;
let focusRemaining = 1500;
let focusRunning = false;

function $(id) {
  return document.getElementById(id);
}

function save() {
  localStorage.setItem(KEY, JSON.stringify(data));

  const status = $("storageStatus");
  if (status) status.textContent = "All changes saved locally.";
}

function id() {
  return crypto.randomUUID
    ? crypto.randomUUID()
    : Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function esc(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);
}

function today() {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0")
  ].join("-");
}

function timeMinutes(t) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function fmtTime(t) {
  const [h, m] = t.split(":").map(Number);
  return new Date(2000, 0, 1, h, m)
    .toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit"
    });
}

function activePeriods() {
  return data.bells[data.activeBell] || [];
}

function profileClasses() {
  return data.profiles[data.profile]?.classes || {};
}

const morningClassesByDay = {
  A: [1, 2, 3],
  B: [4, 1, 2],
  C: [3, 4, 1],
  D: [2, 3, 4],
  E: [1, 2, 3],
  F: [4, 1, 2],
  G: [3, 4, 7]
};

const afternoonClassesByDay = {
  A: [5, 6],
  B: [7, 5],
  C: [6, 7],
  D: [5, 6],
  E: [7, 5],
  F: [6, 7],
  G: [5, 6]
};

function periodLabel(period, date = today()) {
  const match = /^Block\s*([1-5])$/i.exec(period.name || "");
  if (!match) return profileClasses()[period.name] || period.name;

  const block = Number(match[1]);
  const day = rotationFor(date);
  const classNumber = block <= 3
    ? morningClassesByDay[day]?.[block - 1]
    : afternoonClassesByDay[day]?.[block - 4];

  if (!classNumber) return period.name;
  const classKey = `Period ${classNumber}`;
  return profileClasses()[classKey] || classKey;
}

/* NAVIGATION */

function showPage(name) {
  document.querySelectorAll(".page").forEach(page => {
    page.classList.toggle("active", page.id === name);
  });

  document.querySelectorAll(".nav button").forEach(button => {
    button.classList.toggle("active", button.dataset.page === name);
  });

  const titles = {
    dashboard: ["Dashboard", "Your school day, at a glance."],
    calendar: ["Calendar", "Keep track of what's coming up."],
    schedule: ["Schedule", "Manage your classes and bell times."],
    assignments: ["Assignments", "Keep your work organized."],
    notes: ["Notes", "Your personal notes."],
    focus: ["Focus", "A little focused time goes a long way."],
    settings: ["Settings", "Make Class Timer yours."]
  };

  if (titles[name]) {
    $("pageTitle").textContent = titles[name][0];
    $("pageSubtitle").textContent = titles[name][1];
  }

  renderAll();
}

document.querySelectorAll(".nav button").forEach(button => {
  button.addEventListener("click", () => showPage(button.dataset.page));
});

/* ROTATION */

function dateKey(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
}

function rotationFor(date) {
  if (data.rotationOverride[date]) {
    return data.rotationOverride[date];
  }

  const start = new Date(data.anchorDate + "T12:00:00");
  const end = new Date(date + "T12:00:00");

  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    return data.rotation[data.anchorIndex] || data.rotation[0];
  }

  let schoolDaysFromAnchor = 0;
  const step = start <= end ? 1 : -1;
  const current = new Date(start);

  while (dateKey(current) !== date && Math.abs(schoolDaysFromAnchor) < 5000) {
    current.setDate(current.getDate() + step);
    if (current.getDay() !== 0 && current.getDay() !== 6) {
      schoolDaysFromAnchor += step;
    }
  }

  const index = (
    (data.anchorIndex + schoolDaysFromAnchor) % data.rotation.length +
    data.rotation.length
  ) % data.rotation.length;

  return data.rotation[index];
}
function setRotation(value) {
  data.rotationOverride[today()] = value;
  save();
  renderAll();
}

function saveRotation() {
  const sequence = $("rotationSequence").value
    .split(",")
    .map(x => x.trim())
    .filter(Boolean);

  if (!sequence.length) {
    alert("Enter at least one rotation day.");
    return;
  }

  const anchorDay = $("anchorDay").value;
  const anchorIndex = sequence.indexOf(anchorDay);
  if (anchorIndex < 0) {
    alert("Choose an anchor day that appears in the rotation sequence.");
    return;
  }

  data.rotation = sequence;
  data.anchorDate = $("anchorDate").value || today();
  data.anchorIndex = anchorIndex;

  save();
  renderAll();
}

/* CLOCK AND CLASS COUNTDOWN */

function updateClock() {
  const now = new Date();
  const minutes = now.getHours() * 60 + now.getMinutes();
  const periods = activePeriods();

  $("clockText").textContent = now.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit"
  });

  $("dateText").textContent = now.toLocaleDateString([], {
    weekday: "long",
    month: "long",
    day: "numeric"
  });

  $("todayDate").textContent = now.toLocaleDateString([], {
    month: "short",
    day: "numeric"
  });

  $("todayDay").textContent = now.toLocaleDateString([], {
    weekday: "long",
    year: "numeric"
  });

  $("rotationToday").textContent = rotationFor(today());

  const current = periods.find(p =>
    minutes >= timeMinutes(p.start) &&
    minutes < timeMinutes(p.end)
  );

  const next = periods.find(p => timeMinutes(p.start) > minutes);

  if (current) {
    const remaining =
      timeMinutes(current.end) * 60 -
      (now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds());

    $("timerStatus").textContent = "CURRENT PERIOD";
    $("currentClass").textContent = periodLabel(current);

    $("nextClass").textContent = next
      ? "Next: " + periodLabel(next) +
        " at " + fmtTime(next.start)
      : "This is your last scheduled block.";

    $("countdown").textContent = formatTime(remaining);
    $("timerCaption").textContent = "TIME REMAINING";

    const duration =
      (timeMinutes(current.end) - timeMinutes(current.start)) * 60;

    const elapsed = duration - remaining;

    $("progressBar").style.width =
      Math.max(0, Math.min(100, elapsed / duration * 100)) + "%";

  } else if (next) {
    const remaining =
      timeMinutes(next.start) * 60 -
      (now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds());

    $("timerStatus").textContent = "UP NEXT";
    $("currentClass").textContent = "Passing time";

    $("nextClass").textContent =
      periodLabel(next) + " begins at " + fmtTime(next.start);

    $("countdown").textContent = formatTime(remaining);
    $("timerCaption").textContent = "UNTIL NEXT PERIOD";
    $("progressBar").style.width = "0%";

  } else {
    $("timerStatus").textContent = "SCHOOL DAY";
    $("currentClass").textContent = "You're all done.";
    $("nextClass").textContent = "No more scheduled periods today.";
    $("countdown").textContent = "00:00";
    $("timerCaption").textContent = "HAVE A GOOD DAY";
    $("progressBar").style.width = "100%";
  }

  $("dayPill").textContent = data.activeBell.toUpperCase();
  $("profileLabel").textContent = data.profile;
}

function formatTime(seconds) {
  seconds = Math.max(0, Math.floor(seconds));

  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;

  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/* SCHEDULE */

function renderSchedule() {
  const periods = activePeriods();

  $("scheduleList").innerHTML = periods.length
    ? periods.map((p, i) => `
      <div class="item">
        <div class="item-main">
          <div class="item-name">
            <span class="dot"></span>
            ${esc(periodLabel(p))}
          </div>
          <div class="item-sub">
            ${fmtTime(p.start)} – ${fmtTime(p.end)}
          </div>
        </div>
        <div class="actions">
          <button class="btn" onclick="openPeriod(${i})">Edit</button>
          <button class="btn danger" onclick="deletePeriod(${i})">×</button>
        </div>
      </div>
    `).join("")
    : '<div class="empty">No periods added yet.</div>';
}

function renderToday() {
  $("todaySchedule").innerHTML = activePeriods().map(p => `
    <div class="item">
      <div class="item-main">
        <div class="item-name">
          ${esc(periodLabel(p))}
        </div>
        <div class="item-sub">
          ${fmtTime(p.start)} – ${fmtTime(p.end)}
        </div>
      </div>
      <span class="tag">${p.start}</span>
    </div>
  `).join("") || '<div class="empty">Add periods in Schedule.</div>';

  $("profileSelect").innerHTML = Object.keys(data.profiles)
    .map(p => `<option value="${esc(p)}" ${p === data.profile ? "selected" : ""}>${esc(p)}</option>`)
    .join("");

  $("rotationSelect").innerHTML = data.rotation
    .map(r => `<option value="${esc(r)}" ${r === rotationFor(today()) ? "selected" : ""}>${esc(r)}</option>`)
    .join("");

  $("bellSelect").innerHTML = Object.keys(data.bells)
    .map(b => `<option value="${esc(b)}" ${b === data.activeBell ? "selected" : ""}>${esc(b)}</option>`)
    .join("");

  $("rotationSequence").value = data.rotation.join(", ");
  $("anchorDate").value = data.anchorDate;
  $("anchorDay").innerHTML = data.rotation
    .map((day, index) => `<option value="${esc(day)}" ${index === data.anchorIndex ? "selected" : ""}>${esc(day)} Day</option>`)
    .join("");
}

function setProfile(value) {
  data.profile = value;
  save();
  renderAll();
}

function setBell(value) {
  data.activeBell = value;
  save();
  renderAll();
}

function openPeriod(index) {
  const period = index === undefined
    ? { name: "", start: "08:00", end: "08:45" }
    : activePeriods()[index];

  modal(`
    <h2>${index === undefined ? "Add period" : "Edit period"}</h2>
    <form onsubmit="savePeriod(event, ${index === undefined ? "null" : index})">
      <div class="field">
        <label>Period name</label>
        <input name="name" required value="${esc(period.name)}">
      </div>
      <div class="form-grid">
        <div class="field">
          <label>Start</label>
          <input type="time" name="start" required value="${period.start}">
        </div>
        <div class="field">
          <label>End</label>
          <input type="time" name="end" required value="${period.end}">
        </div>
      </div>
      <button class="btn primary">Save period</button>
    </form>
  `);
}

function savePeriod(event, index) {
  event.preventDefault();

  const form = new FormData(event.target);

  const period = {
    name: form.get("name").trim(),
    start: form.get("start"),
    end: form.get("end")
  };

  if (timeMinutes(period.end) <= timeMinutes(period.start)) {
    alert("End time must be after start time.");
    return;
  }

  if (index === null) {
    activePeriods().push(period);
  } else {
    activePeriods()[index] = period;
  }

  activePeriods().sort((a, b) => a.start.localeCompare(b.start));

  save();
  closeModal();
  renderAll();
}

function deletePeriod(index) {
  if (!confirm("Delete this period?")) return;

  activePeriods().splice(index, 1);
  save();
  renderAll();
}

function openBell() {
  modal(`
    <h2>New bell schedule</h2>
    <form onsubmit="saveBell(event)">
      <div class="field">
        <label>Schedule name</label>
        <input name="name" required placeholder="Early dismissal">
      </div>
      <button class="btn primary">Create</button>
    </form>
  `);
}

function saveBell(event) {
  event.preventDefault();

  const name = new FormData(event.target).get("name").trim();

  if (data.bells[name]) {
    alert("That schedule already exists.");
    return;
  }

  data.bells[name] = [];
  data.activeBell = name;

  save();
  closeModal();
  renderAll();
}

function openProfile() {
  modal(`
    <h2>New profile</h2>
    <form onsubmit="saveProfile(event)">
      <div class="field">
        <label>Profile name</label>
        <input name="name" required>
      </div>
      <button class="btn primary">Create profile</button>
    </form>
  `);
}

function saveProfile(event) {
  event.preventDefault();

  const name = new FormData(event.target).get("name").trim();

  if (data.profiles[name]) {
    alert("Profile already exists.");
    return;
  }

  data.profiles[name] = { classes: {} };
  data.profile = name;

  save();
  closeModal();
  renderAll();
}

/* ASSIGNMENTS */

function renderTasks() {
  const filter = $("taskFilter")?.value || "all";

  const tasks = data.tasks.filter(t =>
    filter === "all" ||
    (filter === "active" && !t.done) ||
    (filter === "done" && t.done)
  ).sort((a, b) => (a.due || "").localeCompare(b.due || ""));

  $("taskList").innerHTML = tasks.length
    ? tasks.map(t => `
      <div class="item ${t.done ? "task-done" : ""}">
        <div class="item-main">
          <div class="item-name">${esc(t.title)}</div>
          <div class="item-sub">
            ${esc(t.subject || "General")} · ${t.due || "No due date"}
          </div>
        </div>
        <div class="actions">
          <button class="btn" onclick="toggleTask('${t.id}')">
            ${t.done ? "Undo" : "Complete"}
          </button>
          <button class="btn" onclick="openTask('${t.id}')">Edit</button>
          <button class="btn danger" onclick="deleteTask('${t.id}')">×</button>
        </div>
      </div>
    `).join("")
    : '<div class="empty">Nothing here yet.</div>';

  $("dashboardTasks").innerHTML = data.tasks
    .filter(t => !t.done)
    .slice(0, 3)
    .map(t => `
      <div class="item">
        <div class="item-name">${esc(t.title)}</div>
        <span class="tag">${t.due || "No date"}</span>
      </div>
    `).join("") || '<div class="empty">You\'re all caught up.</div>';
}

function openTask(taskId) {
  const task = data.tasks.find(t => t.id === taskId) || {
    title: "", subject: "", due: "", description: ""
  };

  modal(`
    <h2>${taskId ? "Edit assignment" : "New assignment"}</h2>
    <form onsubmit="saveTask(event, '${taskId || ""}')">
      <div class="field">
        <label>Title</label>
        <input name="title" required value="${esc(task.title)}">
      </div>
      <div class="form-grid">
        <div class="field">
          <label>Subject</label>
          <input name="subject" value="${esc(task.subject)}">
        </div>
        <div class="field">
          <label>Due date</label>
          <input type="date" name="due" value="${task.due || ""}">
        </div>
      </div>
      <div class="field">
        <label>Description</label>
        <textarea name="description">${esc(task.description || "")}</textarea>
      </div>
      <button class="btn primary">Save assignment</button>
    </form>
  `);
}

function saveTask(event, taskId) {
  event.preventDefault();

  const form = new FormData(event.target);
  const existing = data.tasks.find(t => t.id === taskId);

  const task = {
    id: taskId || id(),
    title: form.get("title"),
    subject: form.get("subject"),
    due: form.get("due"),
    description: form.get("description"),
    done: existing ? existing.done : false
  };

  if (existing) {
    Object.assign(existing, task);
  } else {
    data.tasks.push(task);
  }

  save();
  closeModal();
  renderAll();
}

function toggleTask(taskId) {
  const task = data.tasks.find(t => t.id === taskId);
  if (!task) return;

  task.done = !task.done;
  save();
  renderAll();
}

function deleteTask(taskId) {
  if (!confirm("Delete this assignment?")) return;

  data.tasks = data.tasks.filter(t => t.id !== taskId);
  save();
  renderAll();
}

/* NOTES */

function renderNotes() {
  $("notesList").innerHTML = data.notes.length
    ? data.notes.map(n => `
      <div class="item">
        <div class="item-main">
          <div class="item-name">${esc(n.title)}</div>
          <div class="item-sub">${esc(n.body.slice(0, 100))}</div>
        </div>
        <div class="actions">
          <button class="btn" onclick="openNote('${n.id}')">Edit</button>
          <button class="btn danger" onclick="deleteNote('${n.id}')">×</button>
        </div>
      </div>
    `).join("")
    : '<div class="empty">No notes yet.</div>';

  $("dashboardNotes").innerHTML = data.notes.slice(0, 2)
    .map(n => `<div class="item"><div class="item-name">${esc(n.title)}</div></div>`)
    .join("") || '<div class="empty">Your notes will appear here.</div>';
}

function openNote(noteId) {
  const note = data.notes.find(n => n.id === noteId) || {
    title: "", body: ""
  };

  modal(`
    <h2>${noteId ? "Edit note" : "New note"}</h2>
    <form onsubmit="saveNote(event, '${noteId || ""}')">
      <div class="field">
        <label>Title</label>
        <input name="title" required value="${esc(note.title)}">
      </div>
      <div class="field">
        <label>Note</label>
        <textarea name="body" style="min-height:180px">${esc(note.body)}</textarea>
      </div>
      <button class="btn primary">Save note</button>
    </form>
  `);
}

function saveNote(event, noteId) {
  event.preventDefault();

  const form = new FormData(event.target);
  const note = {
    id: noteId || id(),
    title: form.get("title"),
    body: form.get("body")
  };

  const index = data.notes.findIndex(n => n.id === noteId);

  if (index >= 0) data.notes[index] = note;
  else data.notes.unshift(note);

  save();
  closeModal();
  renderAll();
}

function deleteNote(noteId) {
  if (!confirm("Delete this note?")) return;

  data.notes = data.notes.filter(n => n.id !== noteId);
  save();
  renderAll();
}

/* EVENTS AND CALENDAR */

function renderEvents() {
  const upcoming = data.events
    .filter(e => e.date >= today())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 4);

  $("upcomingEvents").innerHTML = upcoming.length
    ? upcoming.map(e => `
      <div class="item">
        <div class="item-main">
          <div class="item-name">${esc(e.title)}</div>
          <div class="item-sub">${e.date} ${e.time || ""}</div>
        </div>
        <span class="tag">${esc(e.category || "Event")}</span>
      </div>
    `).join("")
    : '<div class="empty">No upcoming events.</div>';

  renderCalendar();
}

function renderCalendar() {
  const year = calDate.getFullYear();
  const month = calDate.getMonth();
  const first = new Date(year, month, 1);
  const days = new Date(year, month + 1, 0).getDate();

  $("monthTitle").textContent = calDate.toLocaleDateString([], {
    month: "long",
    year: "numeric"
  });

  const labels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  let html = labels.map(label =>
    `<div class="muted" style="text-align:center;padding:8px">${label}</div>`
  ).join("");

  for (let i = 0; i < first.getDay(); i++) {
    html += "<div></div>";
  }

  for (let day = 1; day <= days; day++) {
    const date = [
      year,
      String(month + 1).padStart(2, "0"),
      String(day).padStart(2, "0")
    ].join("-");

    const events = data.events.filter(e => e.date === date);

    html += `
      <div class="cal-day ${date === today() ? "today" : ""} ${date === selectedDate ? "selected" : ""}"
        onclick="selectDate('${date}')">
        ${day}
        ${events.length
          ? `<small>${events.length} event${events.length > 1 ? "s" : ""}</small>`
          : ""}
      </div>
    `;
  }

  $("calendarGrid").innerHTML = html;

  $("selectedDateTitle").textContent =
    new Date(selectedDate + "T12:00:00").toLocaleDateString([], {
      weekday: "long",
      month: "long",
      day: "numeric"
    });

  const events = data.events.filter(e => e.date === selectedDate);

  $("selectedEvents").innerHTML = events.length
    ? events.map(e => `
      <div class="item">
        <div class="item-main">
          <div class="item-name">${esc(e.title)}</div>
          <div class="item-sub">${e.time || "All day"} · ${esc(e.category)}</div>
        </div>
        <div class="actions">
          <button class="btn" onclick="openEvent('${e.id}')">Edit</button>
          <button class="btn danger" onclick="deleteEvent('${e.id}')">×</button>
        </div>
      </div>
    `).join("")
    : '<div class="empty">No events on this date.</div>';
}

function selectDate(date) {
  selectedDate = date;
  renderCalendar();
}

function changeMonth(amount) {
  calDate.setMonth(calDate.getMonth() + amount);
  renderCalendar();
}

function openEvent(eventId) {
  const event = data.events.find(e => e.id === eventId) || {
    title: "",
    date: selectedDate,
    time: "",
    category: "School",
    description: ""
  };

  modal(`
    <h2>${eventId ? "Edit event" : "New event"}</h2>
    <form onsubmit="saveEvent(event, '${eventId || ""}')">
      <div class="field">
        <label>Event title</label>
        <input name="title" required value="${esc(event.title)}">
      </div>
      <div class="form-grid">
        <div class="field">
          <label>Date</label>
          <input type="date" name="date" required value="${event.date}">
        </div>
        <div class="field">
          <label>Time (optional)</label>
          <input type="time" name="time" value="${event.time || ""}">
        </div>
      </div>
      <div class="field">
        <label>Category</label>
        <select name="category">
          ${["School", "Sports", "Clubs", "Personal", "Appointments", "Other"]
            .map(c => `<option ${c === event.category ? "selected" : ""}>${c}</option>`)
            .join("")}
        </select>
      </div>
      <div class="field">
        <label>Description</label>
        <textarea name="description">${esc(event.description || "")}</textarea>
      </div>
      <button class="btn primary">Save event</button>
    </form>
  `);
}

function saveEvent(event, eventId) {
  event.preventDefault();

  const form = new FormData(event.target);

  const item = {
    id: eventId || id(),
    title: form.get("title"),
    date: form.get("date"),
    time: form.get("time"),
    category: form.get("category"),
    description: form.get("description")
  };

  const index = data.events.findIndex(e => e.id === eventId);

  if (index >= 0) data.events[index] = item;
  else data.events.push(item);

  selectedDate = item.date;

  save();
  closeModal();
  renderAll();
}

function deleteEvent(eventId) {
  if (!confirm("Delete this event?")) return;

  data.events = data.events.filter(e => e.id !== eventId);
  save();
  renderAll();
}

/* MODALS */

function modal(content) {
  $("modalContent").innerHTML = content;
  $("modalBg").classList.add("open");
}

function closeModal() {
  $("modalBg").classList.remove("open");
}

document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeModal();
});

/* THEMES */

function setTheme(theme) {
  data.theme = theme;

  const light = theme === "light";

  const values = {
    "--bg": light ? "#f2f4f8" : "#10131b",
    "--panel": light ? "#ffffff" : "#191e29",
    "--panel2": light ? "#e9edf4" : "#202735",
    "--text": light ? "#202431" : "#f1f3f8",
    "--muted": light ? "#737d90" : "#929bad"
  };

  Object.entries(values).forEach(([key, value]) => {
    document.documentElement.style.setProperty(key, value);
  });

  if ($("themeSelect")) $("themeSelect").value = theme;

  save();
}

function setAccent(color) {
  data.accent = color;
  document.documentElement.style.setProperty("--accent", color);
  save();
}

/* DATA EXPORT AND IMPORT */

function download(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportBackup() {
  download(
    "class-timer-backup.json",
    JSON.stringify(data, null, 2),
    "application/json"
  );
}

function exportDataJS() {
  const source =
    "window.CLASS_TIMER_DATA = " +
    JSON.stringify(data, null, 2) +
    ";\n";

  download("data.js", source, "text/javascript");
}

function importBackup(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();

  reader.onload = () => {
    try {
      let parsed;

      if (file.name.endsWith(".js")) {
        const match = reader.result.match(
          /window\.CLASS_TIMER_DATA\s*=\s*([\s\S]*);?\s*$/
        );

        if (!match) throw Error("Invalid data.js file.");

        parsed = JSON.parse(match[1]);
      } else {
        parsed = JSON.parse(reader.result);
      }

      if (
        !parsed ||
        !parsed.bells ||
        !parsed.profiles ||
        !Array.isArray(parsed.tasks) ||
        !Array.isArray(parsed.events) ||
        !Array.isArray(parsed.notes)
      ) {
        throw Error("Invalid Class Timer backup.");
      }

      if (!confirm("Replace your current data with this backup?")) return;

      data = { ...clone(defaults), ...parsed };
      save();
      location.reload();

    } catch (error) {
      alert("Import failed: " + error.message);
    }
  };

  reader.readAsText(file);
  event.target.value = "";
}

function resetData() {
  if (!confirm("This permanently clears your local Class Timer data. Continue?")) {
    return;
  }

  localStorage.removeItem(KEY);
  location.reload();
}

/* FOCUS TIMER */

function toggleFocus() {
  if (focusRunning) {
    focusRemaining = Math.max(
      0,
      Math.ceil((focusEnd - Date.now()) / 1000)
    );

    focusRunning = false;
    $("focusStart").textContent = "Resume";

  } else {
    if (focusRemaining <= 0) {
      focusRemaining = Number($("focusMinutes").value) * 60;
    }

    focusEnd = Date.now() + focusRemaining * 1000;
    focusRunning = true;
    $("focusStart").textContent = "Pause";
  }

  renderFocus();
}

function resetFocus() {
  focusRunning = false;
  focusRemaining = Math.max(1, Number($("focusMinutes").value)) * 60;

  $("focusStart").textContent = "Start";
  $("focusStatus").textContent = "Ready when you are.";

  renderFocus();
}

function renderFocus() {
  if (focusRunning) {
    focusRemaining = Math.max(
      0,
      Math.ceil((focusEnd - Date.now()) / 1000)
    );

    if (focusRemaining === 0) {
      focusRunning = false;
      $("focusStart").textContent = "Start";
      $("focusStatus").textContent = "Session complete.";
    }
  }

  $("focusClock").textContent = formatTime(focusRemaining);

  if (focusRunning) {
    $("focusStatus").textContent = "Stay focused. You've got this.";
  }
}

/* MAIN RENDER */

function renderAll() {
  renderToday();
  renderSchedule();
  renderTasks();
  renderNotes();
  renderEvents();
  updateClock();

  $("themeSelect").value = data.theme;
  $("accentInput").value = data.accent;
}

/* INITIALIZATION */

function init() {
  // Restore the saved theme.
  setTheme(data.theme);
  setAccent(data.accent);

  // Connect controls.
  $("bellSelect").addEventListener("change", e => {
    setBell(e.target.value);
  });

  $("profileSelect").addEventListener("change", e => {
    setProfile(e.target.value);
  });

  $("rotationSelect").addEventListener("change", e => {
    setRotation(e.target.value);
  });

  $("rotationSequence").addEventListener("input", () => {
    const sequence = $("rotationSequence").value
      .split(",")
      .map(day => day.trim())
      .filter(Boolean);
    const selected = $("anchorDay").value;
    $("anchorDay").innerHTML = sequence
      .map(day => `<option value="${esc(day)}" ${day === selected ? "selected" : ""}>${esc(day)} Day</option>`)
      .join("");
    if (!sequence.includes(selected) && sequence.length) {
      $("anchorDay").value = sequence[0];
    }
  });

  $("taskFilter").addEventListener("change", renderTasks);

  $("focusMinutes").addEventListener("change", resetFocus);

  // Initial render.
  renderAll();
  renderFocus();

  // Update the school countdown and clock.
  setInterval(() => {
    updateClock();
    renderFocus();
  }, 250);
}

document.addEventListener("DOMContentLoaded", init);
