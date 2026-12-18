// Học Tốt — Study hub: Sổ tay (notes), Đề kiểm tra (exams), Thú cưng (pets) and Báo cáo tuần (weekly report).
// Data lives per account in Firestore (users/{uid}/notes, exams, examAttempts, pets/main) with a local mirror
// so it keeps working offline. Task/XP/focus data is read from window.HocTotApp.getHubContext().
import { getApp, getApps, initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { getFirestore, collection, doc, setDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import firebaseConfig from "./firebase-config.js";
import { uploadNoteImage } from "./cloudinary.js";

const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = getFirestore(firebaseApp);

// ---------- helpers ----------
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
const uiLocale = () => (document.documentElement.lang === "en" ? "en-GB" : "vi-VN");
const pad = value => String(value).padStart(2, "0");
const dateKey = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const ctx = () => (window.HocTotApp && window.HocTotApp.getHubContext ? window.HocTotApp.getHubContext() : null);
const toast = (message, type) => { if (window.HocTotApp && window.HocTotApp.showToast) window.HocTotApp.showToast(message, type); };
const fmtDate = ms => new Intl.DateTimeFormat(uiLocale(), { dateStyle: "medium" }).format(new Date(ms));
const fmtDateTime = ms => new Intl.DateTimeFormat(uiLocale(), { dateStyle: "medium", timeStyle: "short" }).format(new Date(ms));
const stable = value => JSON.stringify(value, (key, item) => (item && typeof item === "object" && !Array.isArray(item)
  ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b))) : item));
const fold = text => String(text || "").replace(/đ/g, "d").replace(/Đ/g, "D").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function highlight(text, tokens) {
  const source = String(text || "");
  if (!tokens.length) return esc(source);
  let folded = "";
  const map = [];
  Array.from(source).forEach((char, index) => {
    const part = fold(char);
    for (const piece of part) { folded += piece; map.push(index); }
  });
  const chars = Array.from(source);
  const marked = new Set();
  tokens.forEach(token => {
    let at = folded.indexOf(token);
    while (at !== -1) {
      for (let i = at; i < at + token.length; i += 1) marked.add(map[i]);
      at = folded.indexOf(token, at + token.length);
    }
  });
  let html = "";
  let open = false;
  chars.forEach((char, index) => {
    const on = marked.has(index);
    if (on && !open) { html += "<mark>"; open = true; }
    if (!on && open) { html += "</mark>"; open = false; }
    html += esc(char);
  });
  return open ? `${html}</mark>` : html;
}

// ---------- local + cloud state ----------
const COLL = { notes: "notes", exams: "exams", attempts: "examAttempts" };
let uid = null;
let hub = emptyHub();
let unsubscribers = [];
let syncState = "idle";
let flushing = false;
let currentView = "dashboard";

function emptyPet() {
  return { schemaVersion: 1, owned: {}, decor: {}, placed: [], wallpaper: "cream", activePet: "", xpSpent: 0, updatedAt: 0 };
}
function emptyHub() {
  return { notes: {}, exams: {}, attempts: {}, pet: emptyPet(), pending: [], session: null, reportSeen: "", reportNotified: "" };
}
const storageKey = id => `hoctot.hub.v1.${id}`;

function loadHub(id) {
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey(id)) || "null");
    if (raw && typeof raw === "object") {
      const loaded = emptyHub();
      ["notes", "exams", "attempts"].forEach(key => { if (raw[key] && typeof raw[key] === "object") loaded[key] = raw[key]; });
      if (raw.pet && typeof raw.pet === "object") loaded.pet = { ...emptyPet(), ...raw.pet };
      if (Array.isArray(raw.pending)) loaded.pending = raw.pending.filter(item => typeof item === "string");
      if (raw.session && typeof raw.session === "object") loaded.session = raw.session;
      loaded.reportSeen = String(raw.reportSeen || "");
      loaded.reportNotified = String(raw.reportNotified || "");
      return loaded;
    }
  } catch (error) {
    console.error("Could not read study hub data:", error);
  }
  return emptyHub();
}

function persist() {
  if (!uid) return;
  try {
    localStorage.setItem(storageKey(uid), JSON.stringify(hub));
  } catch (error) {
    console.error("Could not save study hub data:", error);
    toast("Không thể lưu dữ liệu trên thiết bị này. Kiểm tra dung lượng trình duyệt nhé.", "error");
  }
}

function queue(key) {
  if (!hub.pending.includes(key)) hub.pending.push(key);
}

async function flush() {
  if (!uid || flushing) return;
  const owner = uid;
  flushing = true;
  syncState = hub.pending.length ? "saving" : syncState;
  renderSyncBadges();
  try {
    while (hub.pending.length && owner === uid) {
      const key = hub.pending[0];
      const [coll, id] = key.split("/");
      const data = coll === "pets" ? hub.pet : hub[coll === "examAttempts" ? "attempts" : coll][id];
      if (data) await setDoc(doc(db, "users", owner, coll, id), data);
      hub.pending = hub.pending.filter(item => item !== key);
    }
    syncState = "synced";
  } catch (error) {
    console.error("Study hub sync failed:", error);
    syncState = error && error.code === "permission-denied" ? "denied" : "error";
  } finally {
    flushing = false;
    persist();
    renderSyncBadges();
  }
}

function saveItem(kind, item) {
  item.updatedAt = Date.now();
  hub[kind][item.id] = item;
  queue(`${COLL[kind]}/${item.id}`);
  persist();
  flush();
}

function savePet() {
  hub.pet.updatedAt = Date.now();
  queue("pets/main");
  persist();
  flush();
  renderView(currentView);
}

function mergePet(a, b) {
  const left = { ...emptyPet(), ...a };
  const right = { ...emptyPet(), ...b };
  const newer = Number(left.updatedAt) >= Number(right.updatedAt) ? left : right;
  const older = newer === left ? right : left;
  const owned = { ...(older.owned || {}), ...(newer.owned || {}) };
  Object.keys(owned).forEach(id => {
    const first = Math.min(...[left.owned?.[id]?.at, right.owned?.[id]?.at].filter(Number.isFinite));
    if (Number.isFinite(first)) owned[id] = { ...owned[id], at: first };
  });
  const decor = { ...(older.decor || {}), ...(newer.decor || {}) };
  return {
    schemaVersion: 1,
    owned,
    decor,
    placed: (newer.placed || []).filter(id => decor[id]),
    wallpaper: newer.wallpaper || "cream",
    activePet: owned[newer.activePet] ? newer.activePet : (Object.keys(owned)[0] || ""),
    xpSpent: Math.max(Number(left.xpSpent) || 0, Number(right.xpSpent) || 0),
    updatedAt: Math.max(Number(left.updatedAt) || 0, Number(right.updatedAt) || 0)
  };
}

function startSync(newUid) {
  stopSync();
  uid = newUid;
  hub = loadHub(uid);
  [["notes", "notes"], ["exams", "exams"], ["examAttempts", "attempts"]].forEach(([coll, key]) => {
    unsubscribers.push(onSnapshot(collection(db, "users", uid, coll), snapshot => {
      let changed = false;
      snapshot.docs.forEach(item => {
        const remote = item.data();
        const local = hub[key][item.id];
        if (hub.pending.includes(`${coll}/${item.id}`)) return;
        if (!local || Number(remote.updatedAt || 0) > Number(local.updatedAt || 0)) {
          hub[key][item.id] = remote;
          changed = true;
        }
      });
      syncState = hub.pending.length ? "saving" : "synced";
      if (changed) persist();
      renderSyncBadges();
      if (changed) { renderView(currentView, true); decorateTaskRows(); }
    }, error => {
      console.error(`Study hub listener (${coll}) failed:`, error);
      syncState = error && error.code === "permission-denied" ? "denied" : "error";
      renderSyncBadges();
    }));
  });
  unsubscribers.push(onSnapshot(doc(db, "users", uid, "pets", "main"), snapshot => {
    if (snapshot.exists()) {
      const remote = { ...emptyPet(), ...snapshot.data() };
      const merged = mergePet(hub.pet, remote);
      const differs = stable(merged) !== stable(remote);
      hub.pet = merged;
      if (differs) queue("pets/main");
      persist();
      renderView(currentView, true);
      if (differs) flush();
    } else if (hub.pet.updatedAt > 0) {
      queue("pets/main");
      flush();
    }
  }, error => {
    console.error("Study hub pet listener failed:", error);
    syncState = error && error.code === "permission-denied" ? "denied" : "error";
    renderSyncBadges();
  }));
  flush();
  resumeSession();
  renderView(currentView);
  checkReportReminder();
}

function stopSync() {
  unsubscribers.forEach(unsubscribe => unsubscribe());
  unsubscribers = [];
  clearInterval(examTimer);
  uid = null;
  hub = emptyHub();
  syncState = "idle";
  examUi = { mode: "list" };
  noteUi.id = null;
  noteUi.editing = false;
}

function renderSyncBadges() {
  const labels = {
    idle: "", synced: "✓ Đã đồng bộ", saving: "Đang lưu trên thiết bị; chờ đồng bộ",
    denied: "Firestore từ chối thao tác. Hãy publish Firestore Rules mới theo hướng dẫn trong README.",
    error: "Không thể đồng bộ Firestore. Kiểm tra cấu hình và quyền truy cập rồi thử lại."
  };
  $$("[data-hub-sync]").forEach(element => {
    element.textContent = labels[syncState] || "";
    element.classList.toggle("hub-sync-error", syncState === "denied" || syncState === "error");
  });
}
const syncHtml = () => '<small class="hub-sync" data-hub-sync></small>';

// ---------- Markdown + math ----------
let katexState = "idle";
function ensureKatex() {
  if (katexState !== "idle") return;
  katexState = "loading";
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = "https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.11/katex.min.css";
  document.head.append(link);
  const script = document.createElement("script");
  script.src = "https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.11/katex.min.js";
  script.onload = () => { katexState = "ready"; renderView(currentView, true); updateNotePreview(); };
  script.onerror = () => { katexState = "failed"; };
  document.head.append(script);
}

function renderMath(tex, display) {
  if (window.katex) {
    try {
      return window.katex.renderToString(tex, { displayMode: display, throwOnError: false, output: "htmlAndMathml" });
    } catch (error) {
      console.error("KaTeX failed:", error);
    }
  } else {
    ensureKatex();
  }
  return `<code class="math-fallback">${esc(tex)}</code>`;
}

function renderMarkdown(source) {
  const math = [];
  const text = String(source || "")
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => { math.push([tex.trim(), true]); return `\u0000${math.length - 1}\u0000`; })
    .replace(/\$([^\n$]+?)\$/g, (_, tex) => { math.push([tex.trim(), false]); return `\u0000${math.length - 1}\u0000`; });
  const inline = line => esc(line)
    .replace(/!\[([^\]]*)\]\((https:\/\/[^\s)]+)\)/g, '<img src="$2" alt="$1" loading="lazy">')
    .replace(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
  const out = [];
  let list = null;
  const closeList = () => { if (list) { out.push(`</${list}>`); list = null; } };
  text.split("\n").forEach(raw => {
    const line = raw.trimEnd();
    let match;
    if (!line.trim()) { closeList(); return; }
    if ((match = line.match(/^(#{1,3})\s+(.+)$/))) {
      closeList();
      out.push(`<h${match[1].length + 2}>${inline(match[2])}</h${match[1].length + 2}>`);
    } else if ((match = line.match(/^\s*[-*]\s+(.+)$/))) {
      if (list !== "ul") { closeList(); out.push("<ul>"); list = "ul"; }
      out.push(`<li>${inline(match[1])}</li>`);
    } else if ((match = line.match(/^\s*\d+[.)]\s+(.+)$/))) {
      if (list !== "ol") { closeList(); out.push("<ol>"); list = "ol"; }
      out.push(`<li>${inline(match[1])}</li>`);
    } else if (/^\u0000\d+\u0000$/.test(line.trim())) {
      closeList();
      out.push(line.trim());
    } else {
      closeList();
      out.push(`<p>${inline(line)}</p>`);
    }
  });
  closeList();
  return out.join("").replace(/\u0000(\d+)\u0000/g, (_, index) => renderMath(...math[Number(index)]));
}

const plainText = markdown => String(markdown || "")
  .replace(/!\[[^\]]*\]\([^)]*\)/g, "[ảnh]").replace(/\$\$?([^$]+)\$\$?/g, "$1")
  .replace(/[#*`>\-]/g, " ").replace(/\s+/g, " ").trim();

// ====================================================================
// SỔ TAY
// ====================================================================
const noteUi = { id: null, editing: false, query: "", subject: "", taskId: "" };
const FORMULAS = [
  ["Phân số", "$\\frac{a}{b}$"], ["Căn bậc hai", "$\\sqrt{x}$"], ["Lũy thừa", "$x^{2}$"], ["Chỉ số dưới", "$a_{n}$"],
  ["Tổng", "$\\sum_{i=1}^{n} i$"], ["Tích phân", "$\\int_{a}^{b} f(x)\\,dx$"], ["Giới hạn", "$\\lim_{x \\to 0} \\frac{\\sin x}{x}$"],
  ["Phương trình bậc hai", "$$x = \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}$$"], ["Pi, ≤, ≥, ≠", "$\\pi \\le \\ge \\ne$"], ["Vectơ", "$\\vec{v}$"]
];

const liveNotes = () => Object.values(hub.notes).filter(note => !note.deletedAt);
const taskTitle = id => { const c = ctx(); const task = c && c.tasks.find(item => item.id === id); return task ? task.title : ""; };

function filteredNotes() {
  const tokens = fold(noteUi.query).split(/\s+/).filter(Boolean);
  return liveNotes()
    .filter(note => (!noteUi.subject || note.subject === noteUi.subject) && (!noteUi.taskId || note.taskId === noteUi.taskId))
    .filter(note => {
      const haystack = fold(`${note.title} ${note.subject} ${note.body} ${taskTitle(note.taskId)}`);
      return tokens.every(token => haystack.includes(token));
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

function snippetFor(note, tokens) {
  const text = plainText(note.body);
  if (!text) return "";
  const at = tokens.length ? fold(text).indexOf(tokens.find(token => fold(text).includes(token)) || "\u0001") : -1;
  const start = at > 40 ? at - 40 : 0;
  return `${start > 0 ? "…" : ""}${text.slice(start, start + 110)}${text.length > start + 110 ? "…" : ""}`;
}

function renderNotebook(background = false) {
  const c = ctx();
  if (!c || !$("#noteList")) return;
  if (background && noteUi.editing && $("#noteForm")) { renderNoteList(); return; }
  const subjectFilter = $("#noteSubjectFilter");
  subjectFilter.innerHTML = `<option value="">Tất cả môn</option>${c.subjects.map(subject => `<option value="${esc(subject)}"${noteUi.subject === subject ? " selected" : ""}>${esc(subject)}</option>`).join("")}`;
  const chip = $("#noteTaskFilter");
  chip.hidden = !noteUi.taskId;
  chip.innerHTML = noteUi.taskId ? `<span>Bài tập: ${esc(taskTitle(noteUi.taskId) || "…")}</span><button type="button" data-note-action="clear-task" aria-label="Bỏ lọc">×</button>` : "";
  renderNoteList();
  renderNoteMain();
}

function renderNoteList() {
  const list = $("#noteList");
  if (!list) return;
  const tokens = fold(noteUi.query).split(/\s+/).filter(Boolean);
  const notes = filteredNotes();
  $("#emptyNotes").hidden = notes.length > 0;
  $("#emptyNotes").querySelector("strong").textContent = liveNotes().length ? "Không tìm thấy ghi chú" : "Chưa có ghi chú";
  list.innerHTML = notes.map(note => `
    <button type="button" class="note-item${note.id === noteUi.id ? " active" : ""}" data-note-action="open" data-id="${esc(note.id)}">
      <strong>${highlight(note.title || "Không có tiêu đề", tokens)}</strong>
      <span class="note-item-meta"><span class="subject-tag">${esc(note.subject || "Khác")}</span><small>${esc(fmtDate(note.updatedAt))}</small>${note.taskId ? "<small>📎</small>" : ""}</span>
      <small class="note-snippet">${highlight(snippetFor(note, tokens), tokens)}</small>
    </button>`).join("");
}

function renderNoteMain() {
  const main = $("#noteMain");
  if (!main) return;
  const note = noteUi.id ? hub.notes[noteUi.id] : null;
  if (noteUi.editing) { main.innerHTML = noteFormHtml(note); updateNotePreview(); return; }
  if (!note || note.deletedAt) {
    main.innerHTML = `<div class="dashboard-empty"><span>✍️</span><strong>Chọn hoặc tạo ghi chú</strong><small>Hỗ trợ công thức ($x^2$), hình ảnh và gắn với bài tập.</small></div>${syncHtml()}`;
    renderSyncBadges();
    return;
  }
  main.innerHTML = `
    <div class="note-view-head">
      <div><h2>${esc(note.title || "Không có tiêu đề")}</h2>
        <div class="note-item-meta"><span class="subject-tag">${esc(note.subject || "Khác")}</span><small>Cập nhật ${esc(fmtDateTime(note.updatedAt))}</small>
        ${note.taskId ? `<button type="button" class="note-task-chip" data-note-action="goto-task">📎 ${esc(taskTitle(note.taskId) || "Bài tập đã xóa")}</button>` : ""}</div></div>
      <div class="note-view-actions"><button class="button button-soft" type="button" data-note-action="edit">Sửa</button><button class="button button-ghost" type="button" data-note-action="delete">Xóa</button></div>
    </div>
    <div class="note-body">${renderMarkdown(note.body) || "<p class=\"muted\">Ghi chú trống.</p>"}</div>${syncHtml()}`;
  renderSyncBadges();
}

function noteFormHtml(note) {
  const c = ctx();
  const draft = note || { title: "", subject: noteUi.subject || (c.subjects[0] || "Khác"), body: "", taskId: noteUi.taskId || "" };
  const tasks = c.tasks.slice().sort((a, b) => Number(a.done) - Number(b.done) || a.title.localeCompare(b.title));
  return `
    <form id="noteForm" autocomplete="off">
      <input class="text-input" id="noteTitle" maxlength="120" placeholder="Tiêu đề ghi chú" aria-label="Tiêu đề ghi chú" value="${esc(draft.title)}" required>
      <div class="note-meta-row">
        <label><span class="field-label">Môn học</span><select class="text-input" id="noteSubject">${c.subjects.map(subject => `<option value="${esc(subject)}"${subject === draft.subject ? " selected" : ""}>${esc(subject)}</option>`).join("")}</select></label>
        <label><span class="field-label">Gắn với bài tập</span><select class="text-input" id="noteTask"><option value="">Không gắn bài tập</option>${tasks.map(task => `<option value="${esc(task.id)}"${task.id === draft.taskId ? " selected" : ""}>${esc(task.title)}${task.done ? " ✓" : ""}</option>`).join("")}</select></label>
      </div>
      <div class="note-toolbar" role="toolbar" aria-label="Định dạng">
        <button type="button" data-md="bold" title="In đậm"><b>B</b></button>
        <button type="button" data-md="italic" title="In nghiêng"><i>I</i></button>
        <button type="button" data-md="heading" title="Tiêu đề">H</button>
        <button type="button" data-md="list" title="Danh sách">• Danh sách</button>
        <button type="button" data-md="inline" title="Công thức trong dòng">$ x $</button>
        <button type="button" data-md="block" title="Công thức riêng dòng">$$ x $$</button>
        <select id="noteFormula" aria-label="Công thức mẫu"><option value="">Σ Công thức mẫu</option>${FORMULAS.map(([label, tex]) => `<option value="${esc(tex)}">${esc(label)}</option>`).join("")}</select>
        <button type="button" data-md="image" title="Chèn hình ảnh">🖼 Chèn ảnh</button>
        <input type="file" id="noteImageInput" accept="image/jpeg,image/png,image/webp,image/gif" hidden>
        <small id="noteImageStatus" role="status"></small>
      </div>
      <div class="note-editor-grid">
        <textarea class="text-input textarea note-textarea" id="noteBody" maxlength="8000" rows="14" placeholder="Viết ghi chú... Dùng $x^2$ cho công thức, # cho tiêu đề, - cho danh sách." aria-label="Nội dung ghi chú">${esc(draft.body)}</textarea>
        <div class="note-preview"><span class="field-label">Xem trước</span><div class="note-body" id="notePreview"></div></div>
      </div>
      <div class="note-form-actions"><button class="button button-primary" type="submit">Lưu ghi chú</button><button class="button button-ghost" type="button" data-note-action="cancel">Hủy</button>${syncHtml()}</div>
    </form>`;
}

let previewFrame = 0;
function updateNotePreview() {
  cancelAnimationFrame(previewFrame);
  previewFrame = requestAnimationFrame(() => {
    const body = $("#noteBody");
    const preview = $("#notePreview");
    if (body && preview) preview.innerHTML = renderMarkdown(body.value);
  });
}

function insertAtCursor(textarea, before, after = "", placeholder = "") {
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const selected = textarea.value.slice(start, end) || placeholder;
  textarea.setRangeText(`${before}${selected}${after}`, start, end, "select");
  textarea.focus();
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
}

function saveNote(form) {
  const title = $("#noteTitle", form).value.trim().slice(0, 120);
  const body = $("#noteBody", form).value.slice(0, 8000);
  if (!title && !body.trim()) { toast("Hãy nhập tiêu đề hoặc nội dung ghi chú.", "error"); return; }
  const existing = noteUi.id ? hub.notes[noteUi.id] : null;
  const taskId = $("#noteTask", form).value;
  const note = {
    id: existing ? existing.id : newId(),
    title: title || "Không có tiêu đề",
    subject: $("#noteSubject", form).value || "Khác",
    body,
    createdAt: existing ? existing.createdAt : Date.now(),
    updatedAt: Date.now()
  };
  if (taskId) note.taskId = taskId;
  saveItem("notes", note);
  noteUi.id = note.id;
  noteUi.editing = false;
  toast("Đã lưu ghi chú.");
  renderNotebook();
}

function startNewNote(taskId = "") {
  const c = ctx();
  if (!c) return;
  noteUi.id = null;
  noteUi.editing = true;
  if (taskId) noteUi.taskId = taskId;
  const mainPane = $("#noteMain");
  if (mainPane) mainPane.innerHTML = "";
  const task = taskId && c.tasks.find(item => item.id === taskId);
  renderNotebook();
  if (task) {
    $("#noteTitle").value = task.title;
    if (c.subjects.includes(task.subject)) $("#noteSubject").value = task.subject;
    $("#noteTask").value = task.id;
  }
  $("#noteTitle") && $("#noteTitle").focus();
}

function initNotebook() {
  $("#newNoteButton").addEventListener("click", () => startNewNote(noteUi.taskId));
  $("#noteSearch").addEventListener("input", event => { noteUi.query = event.target.value; renderNoteList(); });
  $("#noteSubjectFilter").addEventListener("change", event => { noteUi.subject = event.target.value; renderNoteList(); });
  $("#notebookPage").addEventListener("click", event => {
    const button = event.target.closest("[data-note-action], [data-md]");
    if (!button) return;
    if (button.dataset.md) {
      const area = $("#noteBody");
      if (!area) return;
      const kind = button.dataset.md;
      if (kind === "bold") insertAtCursor(area, "**", "**", "in đậm");
      else if (kind === "italic") insertAtCursor(area, "*", "*", "in nghiêng");
      else if (kind === "heading") insertAtCursor(area, "\n# ", "", "Tiêu đề");
      else if (kind === "list") insertAtCursor(area, "\n- ", "", "mục");
      else if (kind === "inline") insertAtCursor(area, "$", "$", "x^2");
      else if (kind === "block") insertAtCursor(area, "\n$$\n", "\n$$\n", "E = mc^2");
      else if (kind === "image") $("#noteImageInput").click();
      return;
    }
    const action = button.dataset.noteAction;
    if (action === "open") { noteUi.id = button.dataset.id; noteUi.editing = false; renderNoteList(); renderNoteMain(); }
    else if (action === "edit") { noteUi.editing = true; renderNoteMain(); }
    else if (action === "cancel") { noteUi.editing = false; renderNoteMain(); }
    else if (action === "clear-task") { noteUi.taskId = ""; renderNotebook(); }
    else if (action === "goto-task") { if (window.HocTotApp) window.HocTotApp.navigate("assignments"); }
    else if (action === "delete") {
      const note = hub.notes[noteUi.id];
      if (!note || !window.confirm(`Xóa ghi chú “${note.title}”?`)) return;
      saveItem("notes", { ...note, deletedAt: Date.now() });
      noteUi.id = null;
      toast("Đã xóa ghi chú.");
      renderNotebook();
    }
  });
  $("#notebookPage").addEventListener("submit", event => {
    if (event.target.id === "noteForm") { event.preventDefault(); saveNote(event.target); }
  });
  $("#notebookPage").addEventListener("input", event => { if (event.target.id === "noteBody") updateNotePreview(); });
  $("#notebookPage").addEventListener("change", event => {
    if (event.target.id === "noteFormula" && event.target.value) {
      insertAtCursor($("#noteBody"), `\n${event.target.value}\n`);
      event.target.value = "";
    } else if (event.target.id === "noteImageInput") {
      const file = event.target.files && event.target.files[0];
      event.target.value = "";
      if (!file || !uid) return;
      const status = $("#noteImageStatus");
      status.textContent = "Đang tải lên: 0%";
      uploadNoteImage(file, { uid, onProgress: percent => { status.textContent = `Đang tải lên: ${percent}%`; } })
        .then(result => {
          const area = $("#noteBody");
          if (area) insertAtCursor(area, `\n![ảnh](${result.url})\n`);
          status.textContent = "";
        })
        .catch(error => { status.textContent = ""; toast(error.message || "Chưa đăng ảnh lên được", "error"); });
    }
  });
}

// task rows get a 📝 shortcut
let decorateFrame = 0;
function decorateTaskRows() {
  cancelAnimationFrame(decorateFrame);
  decorateFrame = requestAnimationFrame(() => {
    if (!uid) return;
    const counts = {};
    liveNotes().forEach(note => { if (note.taskId) counts[note.taskId] = (counts[note.taskId] || 0) + 1; });
    $$(".task-row").forEach(row => {
      const actions = row.querySelector(".task-actions");
      const source = row.querySelector("[data-id]");
      if (!actions || !source || actions.querySelector(".task-note-btn")) return;
      const id = source.dataset.id;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "task-action task-note-btn";
      button.dataset.taskNote = id;
      button.title = "Ghi chú";
      button.setAttribute("aria-label", "Ghi chú của bài tập");
      button.textContent = counts[id] ? `📝${counts[id]}` : "📝";
      actions.prepend(button);
    });
  });
}

document.addEventListener("click", event => {
  const button = event.target instanceof Element ? event.target.closest("[data-task-note]") : null;
  if (!button || !window.HocTotApp) return;
  const id = button.dataset.taskNote;
  window.HocTotApp.navigate("notebook");
  noteUi.query = "";
  if (liveNotes().some(note => note.taskId === id)) {
    noteUi.taskId = id;
    noteUi.editing = false;
    noteUi.id = null;
    renderNotebook();
  } else {
    noteUi.taskId = id;
    startNewNote(id);
  }
});

// ====================================================================
// ĐỀ KIỂM TRA
// ====================================================================
let examUi = { mode: "list" };
let examTimer = 0;
const liveExams = () => Object.values(hub.exams).filter(exam => !exam.deletedAt).sort((a, b) => b.updatedAt - a.updatedAt);
const liveAttempts = () => Object.values(hub.attempts).filter(attempt => !attempt.deletedAt).sort((a, b) => b.submittedAt - a.submittedAt);
const formatClock = seconds => `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;

function blankQuestion(type) {
  return type === "essay"
    ? { id: newId(), type: "essay", text: "", sample: "", points: 2 }
    : { id: newId(), type: "mcq", text: "", options: ["", "", "", ""], correct: 0, explanation: "", points: 1 };
}

function renderExams(background = false) {
  const c = ctx();
  const root = $("#examContent");
  if (!c || !root) return;
  if (background && (examUi.mode === "take" || examUi.mode === "edit") && root.querySelector("#examForm, #examTakeForm")) return;
  $("#newExamButton").hidden = examUi.mode !== "list";
  clearInterval(examTimer);
  if (examUi.mode === "edit") root.innerHTML = examEditorHtml(c);
  else if (examUi.mode === "take") { root.innerHTML = examTakeHtml(); startExamTimer(); }
  else if (examUi.mode === "result") root.innerHTML = examResultHtml();
  else root.innerHTML = examListHtml();
  renderSyncBadges();
}

function examStatsHtml() {
  const attempts = liveAttempts();
  if (!attempts.length) return "";
  const scores = attempts.map(attempt => attempt.scorePercent);
  const average = Math.round((scores.reduce((sum, value) => sum + value, 0) / scores.length) * 10) / 10;
  const recent = attempts.slice(0, 12).reverse();
  const width = 520;
  const height = 130;
  const x = index => (recent.length === 1 ? width / 2 : 20 + (index * (width - 40)) / (recent.length - 1));
  const y = value => height - 18 - (value / 100) * (height - 36);
  const points = recent.map((attempt, index) => `${x(index)},${y(attempt.scorePercent)}`).join(" ");
  const bySubject = new Map();
  attempts.forEach(attempt => {
    const entry = bySubject.get(attempt.subject) || { sum: 0, count: 0 };
    entry.sum += attempt.scorePercent;
    entry.count += 1;
    bySubject.set(attempt.subject, entry);
  });
  return `
    <section class="panel exam-stats">
      <div class="panel-heading"><div><h2>Thống kê điểm</h2><p>Dựa trên ${attempts.length} lần làm bài đã lưu.</p></div></div>
      <div class="class-stat-tiles">
        <div class="class-stat-tile"><strong>${attempts.length}</strong><span>Lần làm bài</span></div>
        <div class="class-stat-tile"><strong>${average}%</strong><span>Điểm trung bình</span></div>
        <div class="class-stat-tile"><strong>${Math.max(...scores)}%</strong><span>Điểm cao nhất</span></div>
        <div class="class-stat-tile"><strong>${attempts[0].scorePercent}%</strong><span>Lần gần nhất</span></div>
      </div>
      <svg class="exam-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Biểu đồ điểm các lần làm bài gần nhất">
        <line x1="20" y1="${y(50)}" x2="${width - 20}" y2="${y(50)}" class="exam-chart-grid"/>
        <polyline points="${points}" class="exam-chart-line"/>
        ${recent.map((attempt, index) => `<circle cx="${x(index)}" cy="${y(attempt.scorePercent)}" r="4" class="exam-chart-dot"><title>${esc(attempt.examTitle)}: ${attempt.scorePercent}%</title></circle>`).join("")}
      </svg>
      <div class="exam-subject-bars">${Array.from(bySubject.entries()).map(([subject, entry]) => {
        const value = Math.round((entry.sum / entry.count) * 10) / 10;
        return `<div class="class-stat-row"><strong>${esc(subject)}</strong><div class="class-stat-track"><span style="width:${value}%"></span></div><span>${value}% · ${entry.count} lần</span></div>`;
      }).join("")}</div>
    </section>`;
}

function examListHtml() {
  const exams = liveExams();
  const attempts = liveAttempts();
  const examCards = exams.map(exam => {
    const mine = attempts.filter(attempt => attempt.examId === exam.id);
    const mcq = exam.questions.filter(question => question.type === "mcq").length;
    const essay = exam.questions.length - mcq;
    const best = mine.length ? `${Math.max(...mine.map(attempt => attempt.scorePercent))}%` : "—";
    return `<article class="exam-card">
      <div><strong>${esc(exam.title)}</strong>
        <div class="note-item-meta"><span class="subject-tag">${esc(exam.subject)}</span><small>${exam.questions.length} câu (${mcq} trắc nghiệm · ${essay} tự luận)</small><small>⏱ ${exam.durationMinutes} phút</small></div>
        <small class="muted">${mine.length} lần làm · Cao nhất ${best}</small></div>
      <div class="exam-card-actions"><button class="button button-primary" type="button" data-exam-action="start" data-id="${esc(exam.id)}">Làm bài</button><button class="button button-soft" type="button" data-exam-action="edit" data-id="${esc(exam.id)}">Sửa</button><button class="button button-ghost" type="button" data-exam-action="delete" data-id="${esc(exam.id)}">Xóa</button></div>
    </article>`;
  }).join("");
  const history = attempts.slice(0, 30).map(attempt => `<tr>
      <td>${esc(fmtDateTime(attempt.submittedAt))}</td><td>${esc(attempt.examTitle)}</td><td>${esc(attempt.subject)}</td>
      <td><strong>${attempt.scorePercent}%</strong>${attempt.essayTotal && !Object.keys(attempt.essayScores || {}).length ? " <small>(chưa chấm tự luận)</small>" : ""}</td>
      <td>${formatClock(attempt.durationSeconds || 0)}</td>
      <td><button class="button button-ghost" type="button" data-exam-action="review" data-id="${esc(attempt.id)}">Xem</button><button class="button button-ghost" type="button" data-exam-action="delete-attempt" data-id="${esc(attempt.id)}">Xóa</button></td></tr>`).join("");
  return `
    <section class="panel"><div class="panel-heading"><div><h2>Đề của bạn</h2><p>Tạo đề, làm bài trong thời gian giới hạn và xem lại kết quả.</p></div>${syncHtml()}</div>
      <div class="exam-list">${examCards || `<div class="dashboard-empty compact-empty"><span>📝</span><strong>Chưa có đề kiểm tra</strong><small>Nhấn “Tạo đề mới” để soạn câu hỏi trắc nghiệm và tự luận.</small></div>`}</div></section>
    ${examStatsHtml()}
    <section class="panel"><div class="panel-heading"><div><h2>Lịch sử làm bài</h2><p>Các lần làm bài gần nhất.</p></div></div>
      ${history ? `<div class="table-scroll"><table class="admin-table exam-history"><thead><tr><th>Thời gian</th><th>Đề</th><th>Môn</th><th>Điểm</th><th>Thời gian làm</th><th></th></tr></thead><tbody>${history}</tbody></table></div>`
        : `<div class="dashboard-empty compact-empty"><span>📈</span><strong>Chưa có lần làm bài nào</strong><small>Điểm và thống kê sẽ xuất hiện sau khi bạn nộp bài.</small></div>`}</section>`;
}

function examEditorHtml(c) {
  const d = examUi.draft;
  return `
    <form class="panel exam-editor" id="examForm" autocomplete="off">
      <div class="panel-heading"><div><h2>${examUi.examId ? "Sửa đề kiểm tra" : "Tạo đề kiểm tra"}</h2><p>Câu trắc nghiệm được chấm tự động; câu tự luận bạn tự chấm sau khi nộp.</p></div></div>
      <div class="note-meta-row exam-meta-row">
        <label><span class="field-label">Tên đề</span><input class="text-input" data-f="title" maxlength="120" value="${esc(d.title)}" placeholder="Ví dụ: Kiểm tra 15 phút - Hàm số" required></label>
        <label><span class="field-label">Môn học</span><select class="text-input" data-f="subject">${c.subjects.map(subject => `<option value="${esc(subject)}"${subject === d.subject ? " selected" : ""}>${esc(subject)}</option>`).join("")}</select></label>
        <label><span class="field-label">Thời gian (phút)</span><input class="text-input" type="number" min="1" max="300" data-f="durationMinutes" value="${esc(d.durationMinutes)}"></label>
      </div>
      <div class="exam-questions">${d.questions.map((question, qi) => `
        <fieldset class="exam-question">
          <legend>Câu ${qi + 1} · ${question.type === "mcq" ? "Trắc nghiệm" : "Tự luận"}</legend>
          <textarea class="text-input textarea" rows="2" maxlength="1000" data-qi="${qi}" data-f="text" placeholder="Nội dung câu hỏi (hỗ trợ công thức $x^2$)">${esc(question.text)}</textarea>
          ${question.type === "mcq" ? `
            <div class="exam-options">${question.options.map((option, oi) => `
              <label class="exam-option"><input type="radio" name="correct-${qi}" value="${oi}" data-qi="${qi}" data-f="correct"${question.correct === oi ? " checked" : ""} aria-label="Đáp án đúng">
              <input class="text-input" maxlength="300" data-qi="${qi}" data-oi="${oi}" value="${esc(option)}" placeholder="Đáp án ${String.fromCharCode(65 + oi)}">
              ${question.options.length > 2 ? `<button type="button" class="task-action" data-exam-action="remove-option" data-qi="${qi}" data-oi="${oi}" aria-label="Xóa đáp án">×</button>` : ""}</label>`).join("")}
              ${question.options.length < 6 ? `<button type="button" class="button button-ghost" data-exam-action="add-option" data-qi="${qi}">＋ Thêm đáp án</button>` : ""}</div>
            <input class="text-input" maxlength="500" data-qi="${qi}" data-f="explanation" value="${esc(question.explanation)}" placeholder="Giải thích đáp án (không bắt buộc)">`
          : `<textarea class="text-input textarea" rows="2" maxlength="1000" data-qi="${qi}" data-f="sample" placeholder="Đáp án mẫu / thang điểm để đối chiếu khi tự chấm">${esc(question.sample)}</textarea>`}
          <div class="exam-question-foot"><label><span class="field-label">Điểm</span><input class="text-input exam-points" type="number" min="1" max="10" data-qi="${qi}" data-f="points" value="${esc(question.points)}"></label>
            <button type="button" class="button button-ghost" data-exam-action="remove-question" data-qi="${qi}">Xóa câu</button></div>
        </fieldset>`).join("")}</div>
      <div class="exam-editor-actions">
        <button type="button" class="button button-soft" data-exam-action="add-mcq">＋ Câu trắc nghiệm</button>
        <button type="button" class="button button-soft" data-exam-action="add-essay">＋ Câu tự luận</button>
        <span class="spacer"></span>
        <button type="button" class="button button-ghost" data-exam-action="cancel">Hủy</button>
        <button type="submit" class="button button-primary">Lưu đề</button>
      </div>
    </form>`;
}

function onExamDraftInput(event) {
  const target = event.target;
  const d = examUi.mode === "edit" && examUi.draft;
  if (!d || !target.dataset) return;
  const qi = target.dataset.qi === undefined ? null : Number(target.dataset.qi);
  if (qi === null) {
    const field = target.dataset.f;
    if (field === "durationMinutes") d.durationMinutes = Math.min(300, Math.max(1, Math.floor(Number(target.value)) || 1));
    else if (field) d[field] = target.value;
    return;
  }
  const question = d.questions[qi];
  if (!question) return;
  if (target.dataset.oi !== undefined) question.options[Number(target.dataset.oi)] = target.value;
  else if (target.dataset.f === "correct") question.correct = Number(target.value);
  else if (target.dataset.f === "points") question.points = Math.min(10, Math.max(1, Math.floor(Number(target.value)) || 1));
  else if (target.dataset.f) question[target.dataset.f] = target.value;
}

function saveExam() {
  const d = examUi.draft;
  const title = d.title.trim();
  if (!title) { toast("Hãy nhập tên đề.", "error"); return; }
  if (!d.questions.length) { toast("Đề cần ít nhất 1 câu hỏi.", "error"); return; }
  if (d.questions.length > 100) { toast("Mỗi đề tối đa 100 câu hỏi.", "error"); return; }
  for (let i = 0; i < d.questions.length; i += 1) {
    const question = d.questions[i];
    if (!question.text.trim()) { toast(`Câu ${i + 1} chưa có nội dung.`, "error"); return; }
    if (question.type === "mcq") {
      const filled = question.options.map(option => option.trim());
      if (filled.some(option => !option)) { toast(`Câu ${i + 1}: hãy điền hết các đáp án (hoặc xóa đáp án thừa).`, "error"); return; }
      if (new Set(filled).size !== filled.length) { toast(`Câu ${i + 1}: các đáp án không được trùng nhau.`, "error"); return; }
    }
  }
  const existing = examUi.examId ? hub.exams[examUi.examId] : null;
  const exam = {
    id: existing ? existing.id : newId(),
    title: title.slice(0, 120),
    subject: d.subject,
    durationMinutes: d.durationMinutes,
    questions: d.questions.map(question => question.type === "mcq"
      ? { id: question.id, type: "mcq", text: question.text.trim(), options: question.options.map(option => option.trim()), correct: question.correct, explanation: (question.explanation || "").trim(), points: question.points }
      : { id: question.id, type: "essay", text: question.text.trim(), sample: (question.sample || "").trim(), points: question.points }),
    createdAt: existing ? existing.createdAt : Date.now(),
    updatedAt: Date.now()
  };
  saveItem("exams", exam);
  examUi = { mode: "list" };
  toast("Đã lưu đề kiểm tra.");
  renderExams();
}

function examTakeHtml() {
  const session = hub.session;
  const exam = session && hub.exams[session.examId];
  if (!exam) return "";
  return `
    <form class="panel exam-take" id="examTakeForm">
      <div class="exam-take-head"><div><h2>${esc(exam.title)}</h2><small class="muted">${esc(exam.subject)} · ${exam.questions.length} câu</small></div>
        <div class="exam-timer" id="examTimer" role="timer" aria-live="off">--:--</div></div>
      ${exam.questions.map((question, index) => `
        <fieldset class="exam-question">
          <legend>Câu ${index + 1} <small>(${question.points} điểm)</small></legend>
          <div class="note-body">${renderMarkdown(question.text)}</div>
          ${question.type === "mcq" ? question.options.map((option, oi) => `<label class="exam-choice"><input type="radio" name="q-${esc(question.id)}" value="${oi}" data-answer="${esc(question.id)}"${session.answers[question.id] === oi ? " checked" : ""}><span>${String.fromCharCode(65 + oi)}. ${esc(option)}</span></label>`).join("")
            : `<textarea class="text-input textarea" rows="4" maxlength="3000" data-answer="${esc(question.id)}" placeholder="Viết câu trả lời của bạn...">${esc(session.answers[question.id] || "")}</textarea>`}
        </fieldset>`).join("")}
      <div class="exam-editor-actions"><button type="button" class="button button-ghost" data-exam-action="abandon">Hủy làm bài</button><span class="spacer"></span><button type="submit" class="button button-primary">Nộp bài</button></div>
    </form>`;
}

function startExamTimer() {
  const tick = () => {
    const session = hub.session;
    const element = $("#examTimer");
    if (!session || !element) { clearInterval(examTimer); return; }
    const left = Math.max(0, Math.ceil((session.endAt - Date.now()) / 1000));
    element.textContent = formatClock(left);
    element.classList.toggle("warning", left <= 60);
    if (left <= 0) { clearInterval(examTimer); finishExam(true); }
  };
  tick();
  examTimer = setInterval(tick, 1000);
}

function startExam(id) {
  const exam = hub.exams[id];
  if (!exam || exam.deletedAt) return;
  if (hub.session && hub.session.examId !== id && !window.confirm("Bạn đang có một bài làm dở. Bắt đầu đề mới sẽ hủy bài đó. Tiếp tục?")) return;
  if (!hub.session || hub.session.examId !== id) {
    hub.session = { examId: id, startedAt: Date.now(), endAt: Date.now() + exam.durationMinutes * 60000, answers: {} };
    persist();
  }
  examUi = { mode: "take" };
  renderExams();
}

function resumeSession() {
  if (!hub.session) return;
  if (!hub.exams[hub.session.examId]) { hub.session = null; persist(); return; }
  examUi = { mode: "take" };
}

function gradeAttempt(exam, answers, essayScores) {
  let max = 0;
  let earned = 0;
  let mcqCorrect = 0;
  let mcqTotal = 0;
  let essayTotal = 0;
  exam.questions.forEach(question => {
    max += question.points;
    if (question.type === "mcq") {
      mcqTotal += 1;
      if (answers[question.id] === question.correct) { mcqCorrect += 1; earned += question.points; }
    } else {
      essayTotal += 1;
      earned += question.points * (Number(essayScores[question.id]) || 0);
    }
  });
  return { max, earned, mcqCorrect, mcqTotal, essayTotal, percent: max ? Math.round((earned / max) * 1000) / 10 : 0 };
}

function finishExam(auto) {
  const session = hub.session;
  const exam = session && hub.exams[session.examId];
  if (!exam) return;
  clearInterval(examTimer);
  const now = Date.now();
  const answers = {};
  Object.entries(session.answers).forEach(([id, value]) => { if (value !== undefined && value !== "") answers[id] = typeof value === "string" ? value.slice(0, 3000) : value; });
  const result = gradeAttempt(exam, answers, {});
  const attempt = {
    id: newId(), examId: exam.id, examTitle: exam.title, subject: exam.subject,
    startedAt: session.startedAt, submittedAt: now,
    durationSeconds: Math.min(Math.round((now - session.startedAt) / 1000), exam.durationMinutes * 60),
    timeLimitSeconds: exam.durationMinutes * 60,
    mcqCorrect: result.mcqCorrect, mcqTotal: result.mcqTotal, essayTotal: result.essayTotal,
    maxPoints: result.max, earnedPoints: result.earned, scorePercent: result.percent,
    answers, essayScores: {}, updatedAt: now
  };
  hub.session = null;
  saveItem("attempts", attempt);
  examUi = { mode: "result", attemptId: attempt.id };
  toast(auto ? "Hết giờ! Bài làm đã được nộp tự động." : "Đã nộp bài.");
  renderExams();
}

function examResultHtml() {
  const attempt = hub.attempts[examUi.attemptId];
  const exam = attempt && hub.exams[attempt.examId];
  if (!attempt) return "";
  const pendingEssay = attempt.essayTotal > 0 && !Object.keys(attempt.essayScores || {}).length;
  const review = exam ? exam.questions.map((question, index) => {
    const answer = attempt.answers[question.id];
    if (question.type === "mcq") {
      const ok = answer === question.correct;
      return `<article class="exam-review ${ok ? "ok" : "wrong"}">
        <strong>Câu ${index + 1} · ${ok ? "Đúng" : answer === undefined ? "Chưa trả lời" : "Sai"}</strong>
        <div class="note-body">${renderMarkdown(question.text)}</div>
        <p>Bạn chọn: ${answer === undefined ? "—" : `${String.fromCharCode(65 + answer)}. ${esc(question.options[answer])}`}</p>
        <p>Đáp án đúng: <strong>${String.fromCharCode(65 + question.correct)}. ${esc(question.options[question.correct])}</strong></p>
        ${question.explanation ? `<p class="muted">💡 ${esc(question.explanation)}</p>` : ""}</article>`;
    }
    const score = attempt.essayScores ? attempt.essayScores[question.id] : undefined;
    return `<article class="exam-review essay">
      <strong>Câu ${index + 1} · Tự luận (${question.points} điểm)</strong>
      <div class="note-body">${renderMarkdown(question.text)}</div>
      <p>Bài làm của bạn:</p><blockquote>${answer ? esc(answer) : "—"}</blockquote>
      ${question.sample ? `<p>Đáp án mẫu:</p><blockquote>${esc(question.sample)}</blockquote>` : ""}
      <div class="essay-grade" role="group" aria-label="Tự chấm điểm"><span class="field-label">Tự chấm</span>
        ${[[0, "Chưa đạt"], [0.5, "Một phần"], [1, "Đạt"]].map(([value, label]) => `<button type="button" class="button ${score === value ? "button-primary" : "button-soft"}" data-exam-action="grade" data-qid="${esc(question.id)}" data-value="${value}">${label}</button>`).join("")}</div></article>`;
  }).join("") : `<div class="dashboard-empty compact-empty"><strong>Đề này đã bị xóa nên không xem lại chi tiết được.</strong></div>`;
  return `
    <section class="panel exam-result">
      <div class="exam-score ${attempt.scorePercent >= 80 ? "great" : attempt.scorePercent >= 50 ? "ok" : "low"}"><strong>${attempt.scorePercent}%</strong><span>${esc(attempt.examTitle)}</span></div>
      <div class="class-stat-tiles">
        <div class="class-stat-tile"><strong>${attempt.mcqCorrect}/${attempt.mcqTotal}</strong><span>Trắc nghiệm đúng</span></div>
        <div class="class-stat-tile"><strong>${attempt.earnedPoints}/${attempt.maxPoints}</strong><span>Điểm</span></div>
        <div class="class-stat-tile"><strong>${formatClock(attempt.durationSeconds || 0)}</strong><span>Thời gian làm</span></div>
      </div>
      ${pendingEssay ? `<p class="exam-note">Điểm đang tạm tính: câu tự luận chưa được chấm. Hãy tự chấm bên dưới.</p>` : ""}
      <div class="exam-reviews">${review}</div>
      <div class="exam-editor-actions"><button class="button button-primary" type="button" data-exam-action="back">Về danh sách đề</button>${exam ? `<button class="button button-soft" type="button" data-exam-action="start" data-id="${esc(exam.id)}">Làm lại</button>` : ""}</div>
    </section>`;
}

function initExams() {
  $("#newExamButton").addEventListener("click", () => {
    const c = ctx();
    examUi = { mode: "edit", examId: null, draft: { title: "", subject: (c && c.subjects[0]) || "Toán", durationMinutes: 15, questions: [blankQuestion("mcq")] } };
    renderExams();
  });
  const root = $("#examContent");
  root.addEventListener("input", onExamDraftInput);
  root.addEventListener("change", event => {
    onExamDraftInput(event);
    if (event.target.dataset && event.target.dataset.answer && hub.session) {
      hub.session.answers[event.target.dataset.answer] = event.target.type === "radio" ? Number(event.target.value) : event.target.value;
      persist();
    }
  });
  root.addEventListener("input", event => {
    if (event.target.dataset && event.target.dataset.answer && hub.session && event.target.tagName === "TEXTAREA") {
      hub.session.answers[event.target.dataset.answer] = event.target.value;
      persist();
    }
  });
  root.addEventListener("submit", event => {
    event.preventDefault();
    if (event.target.id === "examForm") saveExam();
    else if (event.target.id === "examTakeForm") {
      const exam = hub.exams[hub.session && hub.session.examId];
      const unanswered = exam ? exam.questions.filter(question => hub.session.answers[question.id] === undefined || hub.session.answers[question.id] === "").length : 0;
      if (unanswered && !window.confirm(`Bạn còn ${unanswered} câu chưa trả lời. Vẫn nộp bài?`)) return;
      finishExam(false);
    }
  });
  root.addEventListener("click", event => {
    const button = event.target.closest("[data-exam-action]");
    if (!button) return;
    const action = button.dataset.examAction;
    const qi = Number(button.dataset.qi);
    const d = examUi.draft;
    if (action === "start") startExam(button.dataset.id);
    else if (action === "edit") {
      const exam = hub.exams[button.dataset.id];
      if (exam) { examUi = { mode: "edit", examId: exam.id, draft: JSON.parse(JSON.stringify({ title: exam.title, subject: exam.subject, durationMinutes: exam.durationMinutes, questions: exam.questions.map(question => ({ explanation: "", sample: "", ...question })) })) }; renderExams(); }
    } else if (action === "delete") {
      const exam = hub.exams[button.dataset.id];
      if (exam && window.confirm(`Xóa đề “${exam.title}”? Lịch sử điểm vẫn được giữ lại.`)) { saveItem("exams", { ...exam, deletedAt: Date.now() }); renderExams(); }
    } else if (action === "delete-attempt") {
      const attempt = hub.attempts[button.dataset.id];
      if (attempt && window.confirm("Xóa lần làm bài này khỏi lịch sử?")) { saveItem("attempts", { ...attempt, deletedAt: Date.now() }); renderExams(); }
    } else if (action === "review") { examUi = { mode: "result", attemptId: button.dataset.id }; renderExams(); }
    else if (action === "back" || action === "cancel") { examUi = { mode: "list" }; renderExams(); }
    else if (action === "abandon") {
      if (window.confirm("Hủy bài làm này? Câu trả lời sẽ không được lưu.")) { hub.session = null; persist(); examUi = { mode: "list" }; renderExams(); }
    } else if (action === "add-mcq" && d) { d.questions.push(blankQuestion("mcq")); renderExams(); }
    else if (action === "add-essay" && d) { d.questions.push(blankQuestion("essay")); renderExams(); }
    else if (action === "remove-question" && d) { d.questions.splice(qi, 1); renderExams(); }
    else if (action === "add-option" && d) { d.questions[qi].options.push(""); renderExams(); }
    else if (action === "remove-option" && d) {
      const question = d.questions[qi];
      const oi = Number(button.dataset.oi);
      question.options.splice(oi, 1);
      if (question.correct === oi) question.correct = 0;
      else if (question.correct > oi) question.correct -= 1;
      renderExams();
    } else if (action === "grade") {
      const attempt = hub.attempts[examUi.attemptId];
      const exam = attempt && hub.exams[attempt.examId];
      if (!attempt || !exam) return;
      const essayScores = { ...(attempt.essayScores || {}), [button.dataset.qid]: Number(button.dataset.value) };
      const result = gradeAttempt(exam, attempt.answers, essayScores);
      saveItem("attempts", { ...attempt, essayScores, earnedPoints: result.earned, scorePercent: result.percent });
      renderExams();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && hub.session && hub.session.endAt <= Date.now() && examUi.mode === "take") finishExam(true);
  });
}

// ====================================================================
// THÚ CƯNG
// ====================================================================
const RARITIES = { common: "Phổ thông", rare: "Hiếm", epic: "Sử thi", legendary: "Huyền thoại" };
const PETS = [
  { id: "chick", icon: "🐥", name: "Gà con", rarity: "common", cost: 30 },
  { id: "cat", icon: "🐱", name: "Mèo", rarity: "common", cost: 80 },
  { id: "dog", icon: "🐶", name: "Cún", rarity: "common", cost: 80 },
  { id: "rabbit", icon: "🐰", name: "Thỏ", rarity: "common", cost: 120 },
  { id: "fox", icon: "🦊", name: "Cáo", rarity: "rare", cost: 250 },
  { id: "panda", icon: "🐼", name: "Gấu trúc", rarity: "rare", cost: 350 },
  { id: "penguin", icon: "🐧", name: "Cánh cụt", rarity: "rare", cost: 350 },
  { id: "owl", icon: "🦉", name: "Cú thông thái", rarity: "epic", cost: 700 },
  { id: "dragonling", icon: "🐲", name: "Rồng con", rarity: "epic", cost: 900 },
  { id: "unicorn", icon: "🦄", name: "Kỳ lân", rarity: "epic", cost: 1200 },
  { id: "dragon", icon: "🐉", name: "Rồng vàng", rarity: "legendary", cost: 2500 },
  { id: "phoenix", icon: "🦚", name: "Phượng hoàng", rarity: "legendary", cost: 3000 }
];
const DECOR = [
  { id: "plant", icon: "🪴", name: "Chậu cây", cost: 40, x: 8, y: 52, size: 40 },
  { id: "shelf", icon: "📚", name: "Giá sách", cost: 60, x: 82, y: 30, size: 44 },
  { id: "frame", icon: "🖼️", name: "Tranh treo tường", cost: 50, x: 30, y: 12, size: 36 },
  { id: "lamp", icon: "💡", name: "Đèn học", cost: 50, x: 88, y: 56, size: 34 },
  { id: "clock", icon: "🕰️", name: "Đồng hồ", cost: 50, x: 52, y: 8, size: 34 },
  { id: "window", icon: "🪟", name: "Cửa sổ", cost: 70, x: 66, y: 14, size: 46 },
  { id: "bed", icon: "🛏️", name: "Giường thú cưng", cost: 80, x: 20, y: 66, size: 48 },
  { id: "toy", icon: "🧸", name: "Gấu bông", cost: 40, x: 72, y: 68, size: 34 },
  { id: "yarn", icon: "🧶", name: "Cuộn len", cost: 30, x: 44, y: 78, size: 28 }
];
const WALLPAPERS = [
  { id: "cream", name: "Kem sữa", cost: 0 }, { id: "sakura", name: "Hoa anh đào", cost: 100 },
  { id: "sky", name: "Bầu trời", cost: 120 }, { id: "forest", name: "Rừng xanh", cost: 120 }, { id: "night", name: "Đêm sao", cost: 180 }
];
const STAGES = [
  { days: 0, name: "Mới đến", scale: 0.55 }, { days: 3, name: "Nhỏ", scale: 0.7 }, { days: 7, name: "Lớn lên", scale: 0.85 },
  { days: 14, name: "Trưởng thành", scale: 1 }, { days: 30, name: "Thần thú", scale: 1.15 }
];

function availableXp() {
  const c = ctx();
  return Math.max(0, (c ? c.totalXp : 0) - (hub.pet.xpSpent || 0));
}

function petGrowth(petId) {
  const c = ctx();
  const owned = hub.pet.owned[petId];
  if (!c || !owned) return { days: 0, stage: 0, next: null };
  const since = dateKey(new Date(owned.at));
  const days = c.studyDays.filter(day => day >= since).length;
  let stage = 0;
  STAGES.forEach((item, index) => { if (days >= item.days) stage = index; });
  return { days, stage, next: STAGES[stage + 1] || null };
}

function spendXp(cost) {
  if (availableXp() < cost) { toast("Chưa đủ XP. Hoàn thành bài tập và phiên tập trung để kiếm thêm nhé!", "error"); return false; }
  hub.pet.xpSpent = (hub.pet.xpSpent || 0) + cost;
  return true;
}

function renderPets() {
  const c = ctx();
  const root = $("#petContent");
  if (!c || !root) return;
  $("#petXpBadge").textContent = `${availableXp().toLocaleString(uiLocale())} XP khả dụng`;
  const pet = PETS.find(item => item.id === hub.pet.activePet);
  const owned = hub.pet.owned[hub.pet.activePet];
  const growth = pet ? petGrowth(pet.id) : null;
  const studiedToday = c.studyDays.includes(dateKey(new Date()));
  const placed = hub.pet.placed.map(id => DECOR.find(item => item.id === id)).filter(Boolean);
  const room = `
    <div class="pet-room room-wp-${esc(hub.pet.wallpaper)}">
      ${placed.map(item => `<span class="room-item" style="left:${item.x}%;top:${item.y}%;font-size:${item.size}px" title="${esc(item.name)}">${item.icon}</span>`).join("")}
      ${pet ? `<div class="room-pet rarity-${pet.rarity} ${studiedToday ? "happy" : "sleepy"}" style="font-size:${Math.round(88 * STAGES[growth.stage].scale)}px">${pet.icon}${growth.stage >= 3 ? '<span class="pet-crown">👑</span>' : ""}</div>`
        : `<div class="room-empty">Mở khóa thú cưng đầu tiên bên dưới 🐣</div>`}
      <div class="room-floor"></div>
    </div>`;
  const info = pet ? `
    <div class="pet-info">
      <div class="pet-name-row"><input class="text-input" id="petName" maxlength="20" value="${esc(owned.name || pet.name)}" aria-label="Tên thú cưng"><span class="rarity-tag rarity-${pet.rarity}">${esc(RARITIES[pet.rarity])}</span></div>
      <p><strong>${esc(STAGES[growth.stage].name)}</strong> · đã học ${growth.days} ngày kể từ khi nhận nuôi</p>
      <div class="class-stat-track"><span style="width:${growth.next ? Math.min(100, Math.round(((growth.days - STAGES[growth.stage].days) / (growth.next.days - STAGES[growth.stage].days)) * 100)) : 100}%"></span></div>
      <small class="muted">${growth.next ? `Học thêm ${growth.next.days - growth.days} ngày nữa để lên “${esc(growth.next.name)}”` : "Thú cưng đã đạt cấp tối đa!"}</small>
      <p class="pet-mood">${studiedToday ? "😊 Hôm nay bạn đã học, thú cưng rất vui!" : "😴 Thú cưng đang chờ bạn học hôm nay."}</p>
    </div>` : "";
  const petCards = PETS.map(item => {
    const own = hub.pet.owned[item.id];
    const active = hub.pet.activePet === item.id;
    return `<article class="pet-card rarity-${item.rarity}${active ? " active" : ""}${own ? "" : " locked"}">
      <span class="pet-card-icon">${item.icon}</span><strong>${esc(item.name)}</strong><span class="rarity-tag rarity-${item.rarity}">${esc(RARITIES[item.rarity])}</span>
      ${own ? (active ? `<small class="muted">Đang nuôi</small>` : `<button class="button button-soft" type="button" data-pet-action="select" data-id="${item.id}">Chọn nuôi</button>`)
        : `<button class="button button-primary" type="button" data-pet-action="unlock" data-id="${item.id}"${availableXp() < item.cost ? " disabled" : ""}>Mở khóa · ${item.cost} XP</button>`}
    </article>`;
  }).join("");
  const decorCards = DECOR.map(item => {
    const own = hub.pet.decor[item.id];
    const on = hub.pet.placed.includes(item.id);
    return `<article class="pet-card decor-card${own ? "" : " locked"}"><span class="pet-card-icon">${item.icon}</span><strong>${esc(item.name)}</strong>
      ${own ? `<button class="button ${on ? "button-ghost" : "button-soft"}" type="button" data-pet-action="toggle-decor" data-id="${item.id}">${on ? "Cất đi" : "Đặt vào phòng"}</button>`
        : `<button class="button button-primary" type="button" data-pet-action="buy-decor" data-id="${item.id}"${availableXp() < item.cost ? " disabled" : ""}>Mua · ${item.cost} XP</button>`}</article>`;
  }).join("");
  const wallpaperCards = WALLPAPERS.map(item => {
    const own = item.cost === 0 || hub.pet.decor[`wp-${item.id}`];
    const active = hub.pet.wallpaper === item.id;
    return `<article class="pet-card wallpaper-card"><span class="wallpaper-swatch room-wp-${item.id}"></span><strong>${esc(item.name)}</strong>
      ${own ? (active ? `<small class="muted">Đang dùng</small>` : `<button class="button button-soft" type="button" data-pet-action="apply-wp" data-id="${item.id}">Dùng</button>`)
        : `<button class="button button-primary" type="button" data-pet-action="buy-wp" data-id="${item.id}"${availableXp() < item.cost ? " disabled" : ""}>Mua · ${item.cost} XP</button>`}</article>`;
  }).join("");
  root.innerHTML = `
    <section class="panel pet-stage"><div class="panel-heading"><div><h2>Phòng của bạn</h2><p>Học mỗi ngày để thú cưng lớn lên. XP đã dùng không làm giảm thứ hạng thi đua.</p></div>${syncHtml()}</div>
      <div class="pet-stage-grid">${room}${info}</div></section>
    <section class="panel"><div class="panel-heading"><div><h2>Bộ sưu tập thú cưng</h2><p>${Object.keys(hub.pet.owned).length}/${PETS.length} đã mở khóa. Thú cưng hiếm cần nhiều XP hơn.</p></div></div><div class="pet-grid">${petCards}</div></section>
    <section class="panel"><div class="panel-heading"><div><h2>Trang trí phòng</h2><p>Mua đồ nội thất và hình nền bằng XP.</p></div></div><div class="pet-grid">${wallpaperCards}${decorCards}</div></section>`;
  renderSyncBadges();
}

function initPets() {
  $("#petContent").addEventListener("click", event => {
    const button = event.target.closest("[data-pet-action]");
    if (!button) return;
    const id = button.dataset.id;
    const action = button.dataset.petAction;
    if (action === "unlock") {
      const pet = PETS.find(item => item.id === id);
      if (!pet || hub.pet.owned[id] || !spendXp(pet.cost)) return;
      hub.pet.owned[id] = { at: Date.now(), name: pet.name };
      if (!hub.pet.activePet) hub.pet.activePet = id;
      toast(`Bạn đã mở khóa ${pet.name} ${pet.icon}!`);
    } else if (action === "select" && hub.pet.owned[id]) hub.pet.activePet = id;
    else if (action === "buy-decor") {
      const item = DECOR.find(entry => entry.id === id);
      if (!item || hub.pet.decor[id] || !spendXp(item.cost)) return;
      hub.pet.decor[id] = Date.now();
      hub.pet.placed = [...hub.pet.placed, id];
      toast(`Đã mua ${item.name}.`);
    } else if (action === "toggle-decor" && hub.pet.decor[id]) {
      hub.pet.placed = hub.pet.placed.includes(id) ? hub.pet.placed.filter(item => item !== id) : [...hub.pet.placed, id];
    } else if (action === "buy-wp") {
      const item = WALLPAPERS.find(entry => entry.id === id);
      if (!item || hub.pet.decor[`wp-${id}`] || !spendXp(item.cost)) return;
      hub.pet.decor[`wp-${id}`] = Date.now();
      hub.pet.wallpaper = id;
    } else if (action === "apply-wp") hub.pet.wallpaper = id;
    else return;
    savePet();
  });
  $("#petContent").addEventListener("change", event => {
    if (event.target.id !== "petName" || !hub.pet.activePet) return;
    const owned = hub.pet.owned[hub.pet.activePet];
    owned.name = event.target.value.trim().slice(0, 20) || (PETS.find(item => item.id === hub.pet.activePet) || {}).name || "";
    savePet();
  });
}

// ====================================================================
// BÁO CÁO TUẦN
// ====================================================================
let reportWeek = null;

function weekStartOf(date) {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}
const addDays = (date, amount) => { const next = new Date(date); next.setDate(next.getDate() + amount); return next; };

// Sunday → report for the running week; any other day → report for the week that just ended.
function reportTargetWeek() {
  const today = new Date();
  const current = weekStartOf(today);
  return today.getDay() === 0 ? current : addDays(current, -7);
}

function computeReport(start) {
  const c = ctx();
  const end = addDays(start, 7);
  const prevStart = addDays(start, -7);
  const within = (time, from, to) => Number.isFinite(time) && time >= from.getTime() && time < to.getTime();
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(start, index);
    return { date, label: new Intl.DateTimeFormat(uiLocale(), { weekday: "short" }).format(date), minutes: 0, tasks: 0 };
  });
  const dayIndex = time => (new Date(time).getDay() + 6) % 7;
  let minutes = 0;
  let prevMinutes = 0;
  c.focusSessions.forEach(session => {
    if (within(session.completedAt, start, end)) { minutes += session.minutes; days[dayIndex(session.completedAt)].minutes += session.minutes; }
    else if (within(session.completedAt, prevStart, start)) prevMinutes += session.minutes;
  });
  const current = new Map();
  const previous = new Map();
  let tasksDone = 0;
  let prevTasks = 0;
  c.tasks.forEach(task => {
    if (!task.done || !Number.isFinite(task.doneAt)) return;
    if (within(task.doneAt, start, end)) { tasksDone += 1; days[dayIndex(task.doneAt)].tasks += 1; current.set(task.subject, (current.get(task.subject) || 0) + 1); }
    else if (within(task.doneAt, prevStart, start)) { prevTasks += 1; previous.set(task.subject, (previous.get(task.subject) || 0) + 1); }
  });
  const ranked = Array.from(current.entries())
    .map(([subject, count]) => ({ subject, count, delta: count - (previous.get(subject) || 0) }))
    .sort((a, b) => b.delta - a.delta || b.count - a.count);
  const bestSubject = ranked[0] ? { ...ranked[0], improved: ranked[0].delta > 0 } : null;
  const scored = days.map(day => ({ ...day, score: day.tasks * 10 + Math.floor(day.minutes / 5) })).sort((a, b) => b.score - a.score);
  const bestDay = scored[0] && scored[0].score > 0 ? scored[0] : null;
  const activeDays = days.filter(day => day.tasks > 0 || day.minutes > 0).length;
  const todayKey = dateKey(new Date());
  const open = c.tasks.filter(task => !task.done);
  const overdue = open.filter(task => task.dueDate && task.dueDate < todayKey);
  const nextWeekKey = dateKey(end);
  const nextWeekEnd = dateKey(addDays(end, 7));
  const dueNext = open.filter(task => task.dueDate && task.dueDate >= nextWeekKey && task.dueDate < nextWeekEnd);
  const idleSubjects = Array.from(new Set(open.map(task => task.subject))).filter(subject => !current.has(subject));

  const tips = [];
  if (overdue.length) tips.push(["overdue", overdue.length]);
  if (minutes === 0) tips.push(["nofocus"]);
  else if (minutes < prevMinutes) tips.push(["focusdown", prevMinutes - minutes]);
  else if (minutes < 150) tips.push(["focuslow", minutes]);
  if (activeDays < 5) tips.push(["fewdays", activeDays]);
  if (bestDay) tips.push(["bestday", bestDay.date]);
  if (dueNext.length) tips.push(["duenext", dueNext.length]);
  if (idleSubjects.length) tips.push(["idle", idleSubjects.slice(0, 2).join(", ")]);
  if (!tips.length) tips.push(["great"]);
  return { start, end, days, minutes, prevMinutes, tasksDone, prevTasks, bestSubject, bestDay, activeDays, tips: tips.slice(0, 5) };
}

function tipText(tip) {
  const [kind, value] = tip;
  const weekday = kind === "bestday" ? new Intl.DateTimeFormat(uiLocale(), { weekday: "long" }).format(value) : "";
  return {
    overdue: `Còn ${value} bài tập quá hạn. Hãy xử lý chúng trước vào đầu tuần sau.`,
    nofocus: "Tuần này bạn chưa dùng Pomodoro. Thử một phiên 25 phút mỗi ngày để lấy lại nhịp.",
    focusdown: `Thời gian tập trung giảm ${value} phút so với tuần trước. Hãy đặt lịch học cố định mỗi ngày.`,
    focuslow: `Bạn tập trung ${value} phút trong tuần. Đặt mục tiêu 150 phút (khoảng 25 phút mỗi ngày) cho tuần sau.`,
    fewdays: `Bạn chỉ học ${value}/7 ngày. Thử học ít nhất 5 ngày để giữ chuỗi và giúp thú cưng lớn nhanh hơn.`,
    bestday: `${weekday} là ngày bạn học hiệu quả nhất. Hãy xếp những việc khó vào ngày này.`,
    duenext: `Tuần sau có ${value} bài đến hạn. Chia nhỏ ra từng ngày để không bị dồn.`,
    idle: `Môn ${value} còn bài chưa xong nhưng tuần này chưa được làm. Dành một buổi cho môn này.`,
    great: "Tuần học rất ổn! Hãy giữ nhịp này và thử thêm một mục tiêu mới."
  }[kind];
}

function renderReport() {
  const c = ctx();
  const root = $("#reportContent");
  if (!c || !root) return;
  const target = reportTargetWeek();
  if (!reportWeek) reportWeek = target;
  const start = reportWeek;
  const report = computeReport(start);
  const range = `${fmtDate(start.getTime())} – ${fmtDate(addDays(start, 6).getTime())}`;
  const isLatest = start.getTime() >= target.getTime();
  const delta = (now, before, unit) => {
    const diff = now - before;
    return diff === 0 ? `<small class="muted">Bằng tuần trước</small>` : `<small class="${diff > 0 ? "up" : "down"}">${diff > 0 ? "▲" : "▼"} ${Math.abs(diff)} ${unit} so với tuần trước</small>`;
  };
  const maxMinutes = Math.max(1, ...report.days.map(day => day.minutes));
  const hours = Math.floor(report.minutes / 60);
  root.innerHTML = `
    <section class="panel report-head">
      <div class="report-nav"><button class="button button-soft" type="button" data-report-action="prev" aria-label="Tuần trước">←</button>
        <div><strong>${esc(range)}</strong><small class="muted">${isLatest ? (new Date().getDay() === 0 ? "Báo cáo tuần này" : "Báo cáo tuần vừa qua") : "Báo cáo cũ"}</small></div>
        <button class="button button-soft" type="button" data-report-action="next"${isLatest ? " disabled" : ""} aria-label="Tuần sau">→</button></div>
    </section>
    <div class="report-grid">
      <section class="panel report-card"><span class="field-label">⏱ Tổng thời gian học</span><strong class="report-big">${hours ? `${hours} giờ ` : ""}${report.minutes % 60} phút</strong>${delta(report.minutes, report.prevMinutes, "phút")}
        <div class="report-bars" aria-label="Phút tập trung mỗi ngày">${report.days.map(day => `<div class="report-bar" title="${esc(day.label)}: ${day.minutes} phút"><span style="height:${Math.round((day.minutes / maxMinutes) * 100)}%"></span><small>${esc(day.label)}</small></div>`).join("")}</div></section>
      <section class="panel report-card"><span class="field-label">✅ Số bài đã hoàn thành</span><strong class="report-big">${report.tasksDone} bài</strong>${delta(report.tasksDone, report.prevTasks, "bài")}
        <small class="muted">Học ${report.activeDays}/7 ngày trong tuần</small></section>
      <section class="panel report-card"><span class="field-label">📈 Môn học tiến bộ nhất</span>
        ${report.bestSubject ? `<strong class="report-big">${esc(report.bestSubject.subject)}</strong><small class="${report.bestSubject.improved ? "up" : "muted"}">${report.bestSubject.improved ? `▲ Hoàn thành thêm ${report.bestSubject.delta} bài so với tuần trước` : `Làm nhiều nhất: ${report.bestSubject.count} bài`}</small>`
          : `<strong class="report-big">—</strong><small class="muted">Chưa có bài hoàn thành trong tuần này</small>`}</section>
      <section class="panel report-card"><span class="field-label">🌟 Ngày học hiệu quả nhất</span>
        ${report.bestDay ? `<strong class="report-big">${esc(new Intl.DateTimeFormat(uiLocale(), { weekday: "long" }).format(report.bestDay.date))}</strong><small class="muted">${report.bestDay.tasks} bài hoàn thành · ${report.bestDay.minutes} phút tập trung</small>`
          : `<strong class="report-big">—</strong><small class="muted">Chưa có hoạt động học tập</small>`}</section>
    </div>
    <section class="panel"><div class="panel-heading"><div><h2>Gợi ý cải thiện tuần sau</h2><p>Dựa trên dữ liệu học tập của bạn.</p></div></div>
      <ul class="report-tips">${report.tips.map(tip => `<li>${esc(tipText(tip))}</li>`).join("")}</ul></section>`;
  if (isLatest) { hub.reportSeen = dateKey(target); persist(); updateReportDot(); }
}

function updateReportDot() {
  const dot = $("#reportNavDot");
  if (!dot) return;
  dot.hidden = !uid || hub.reportSeen === dateKey(reportTargetWeek());
}

function checkReportReminder() {
  const c = ctx();
  if (!uid || !c) return;
  updateReportDot();
  const key = dateKey(reportTargetWeek());
  if (hub.reportNotified === key || hub.reportSeen === key) return;
  hub.reportNotified = key;
  persist();
  const isSunday = new Date().getDay() === 0;
  toast(isSunday ? "📊 Báo cáo học tập tuần này đã sẵn sàng!" : "📊 Báo cáo học tập tuần vừa qua đã sẵn sàng!");
  if ("Notification" in window && Notification.permission === "granted") {
    try { new Notification("Học Tốt · Báo cáo tuần", { body: "Xem lại một tuần học và nhận gợi ý cho tuần sau." }); } catch (error) { console.error("Report notification failed:", error); }
  }
}

function initReport() {
  $("#reportContent").addEventListener("click", event => {
    const button = event.target.closest("[data-report-action]");
    if (!button) return;
    reportWeek = addDays(reportWeek, button.dataset.reportAction === "prev" ? -7 : 7);
    renderReport();
  });
}

// ====================================================================
// wiring
// ====================================================================
function renderView(view, background = false) {
  if (!uid) return;
  if (view === "notebook") renderNotebook(background);
  else if (view === "exams") renderExams(background);
  else if (view === "pets") renderPets();
  else if (view === "report") renderReport();
}

window.addEventListener("hoctot:navigate", event => {
  currentView = event.detail.view;
  if (currentView === "report") reportWeek = null;
  renderView(currentView);
  decorateTaskRows();
  checkReportReminder();
});
window.addEventListener("hoctot:data-changed", () => {
  if (currentView === "pets" || currentView === "report") renderView(currentView, true);
  decorateTaskRows();
  checkReportReminder();
});
window.addEventListener("hoctot:language-changed", () => { if (uid) renderView(currentView, true); });
window.addEventListener("online", flush);

initNotebook();
initExams();
initPets();
initReport();
new MutationObserver(decorateTaskRows).observe(document.body, { childList: true, subtree: true });

onAuthStateChanged(auth, user => {
  if (user) startSync(user.uid);
  else { stopSync(); updateReportDot(); }
});
setInterval(() => { if (uid) checkReportReminder(); }, 60000);
