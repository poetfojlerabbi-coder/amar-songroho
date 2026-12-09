"use strict";

/* =====================================================
   আমার সংগ্রহ — ব্যক্তিগত অফলাইন লেখা সংরক্ষণ অ্যাপ
   Storage Key: amar-songroho-v1 (অপরিবর্তিত)
===================================================== */
(() => {
  const STORAGE_KEY = "amar-songroho-v1";
  const ALL = "সব";
  const LITERARY = "সাহিত্য ব্যক্তিত্ব";
  const SAIMUM = "সাইমুম গ্যালারি";
  const FALLBACK_CAT = "অন্যান্য";
  const PERMANENT = [LITERARY, SAIMUM];
  const DEFAULT_CATS = ["কবিতা", "গল্প", "ব্যক্তিগত", "ইসলামিক", FALLBACK_CAT, LITERARY, SAIMUM];
  const THEMES = ["light", "dark", "system"];

  /* ---------- DOM ---------- */
  const $ = id => document.getElementById(id);
  const list = $("list"), search = $("search"), chips = $("chips");
  const editorWrap = $("editorWrap"), readerWrap = $("readerWrap"), settingsWrap = $("settingsWrap");
  const drawer = $("drawer"), drawerBackdrop = $("drawerBackdrop");
  const toastEl = $("toast"), undoBtn = $("undoBtn");
  const sheets = [editorWrap, readerWrap, settingsWrap];

  /* ---------- Helpers ---------- */
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nowISO = () => new Date().toISOString();
  const makeId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const validDate = v => v != null && v !== "" && !Number.isNaN(new Date(v).getTime());
  const stamp = v => (validDate(v) ? new Date(v).getTime() : 0);
  const bn = n => Number(n).toLocaleString("bn-BD");
  const fmtDate = v => validDate(v)
    ? new Date(v).toLocaleDateString("bn-BD", { year: "numeric", month: "short", day: "numeric" }) : "";
  const fmtDateTime = v => validDate(v)
    ? new Date(v).toLocaleString("bn-BD", { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";
  const shorten = (s, n = 28) => {
    const t = String(s || "").trim() || "শিরোনামহীন";
    return t.length > n ? t.slice(0, n) + "…" : t;
  };
  const sortNotes = notes => [...notes].sort((a, b) => stamp(b.updated) - stamp(a.updated));

  /* ---------- Data ---------- */
  function cleanCats(arr) {
    const out = [];
    (Array.isArray(arr) ? arr : []).forEach(c => {
      const name = typeof c === "string" ? c.trim().replace(/\s+/g, " ") : "";
      if (name && name !== ALL && !out.includes(name)) out.push(name);
    });
    return out;
  }

  function normalizeNote(n) {
    if (!n || typeof n !== "object") return null;
    const created = validDate(n.created) ? n.created : (validDate(n.updated) ? n.updated : nowISO());
    const updated = validDate(n.updated) ? n.updated : created;
    const cat = typeof n.cat === "string" && n.cat.trim() ? n.cat.trim() : FALLBACK_CAT;
    return {
      id: n.id != null && String(n.id) ? String(n.id) : makeId(),
      title: String(n.title ?? ""),
      body: String(n.body ?? ""),
      cat,
      fav: Boolean(n.fav),
      created,
      updated
    };
  }

  function ensureCategories(d) {
    PERMANENT.concat(d.notes.map(n => n.cat)).forEach(c => {
      if (c && !d.cats.includes(c)) d.cats.push(c);
    });
  }

  function normalizeData(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const notes = [], seen = new Set();
    (Array.isArray(src.notes) ? src.notes : []).forEach(r => {
      const n = normalizeNote(r);
      if (!n) return;
      if (seen.has(n.id)) n.id = makeId();
      seen.add(n.id);
      notes.push(n);
    });
    const cats = cleanCats(Array.isArray(src.cats) && src.cats.length ? src.cats : DEFAULT_CATS);
    const d = {
      notes,
      cats,
      lastBackup: validDate(src.lastBackup) ? src.lastBackup : null,
      theme: THEMES.includes(src.theme) ? src.theme : "light",
      readingMode: Boolean(src.readingMode)
    };
    ensureCategories(d);
    return d;
  }

  function loadData() {
    let text = null, raw = null;
    try {
      text = localStorage.getItem(STORAGE_KEY);
      raw = text ? JSON.parse(text) : null;
    } catch (error) {
      console.error("সংরক্ষিত তথ্য পড়তে সমস্যা:", error);
      try { if (text) localStorage.setItem(STORAGE_KEY + "-corrupt", text); } catch (e) { /* ignore */ }
    }
    return normalizeData(raw);
  }

  function saveData() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch (error) {
      showToast("সংরক্ষণ করা যায়নি। ফোনের স্টোরেজ ভর্তি হতে পারে — ব্যাকআপ নিন।");
      return false;
    }
  }

  /* ---------- State ---------- */
  let data = loadData();
  let currentPage = "home";
  let activeCategory = ALL;
  let editingId = null;
  let readingId = null;
  let toastTimer = null;

  /* ---------- Toast and Undo ---------- */
  function hideToast() {
    clearTimeout(toastTimer);
    toastEl.classList.remove("show");
  }

  function showToast(message, undoCallback) {
    $("toastText").textContent = message;
    undoBtn.hidden = !undoCallback;
    undoBtn.onclick = undoCallback ? () => { hideToast(); undoCallback(); } : null;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, undoCallback ? 7000 : 3000);
  }

  /* ---------- Sheets and Drawer ---------- */
  function syncLock() {
    const any = sheets.some(s => !s.hidden) || drawer.classList.contains("open");
    document.body.style.overflow = any ? "hidden" : "";
  }
  function showSheet(s) { s.hidden = false; syncLock(); }
  function hideSheet(s) { s.hidden = true; syncLock(); }
  function closeSheets() { sheets.forEach(s => { s.hidden = true; }); syncLock(); }
  function openDrawer() { drawer.classList.add("open"); drawerBackdrop.hidden = false; syncLock(); }
  function closeDrawer() { drawer.classList.remove("open"); drawerBackdrop.hidden = true; syncLock(); }

  /* ---------- Theme ---------- */
  function applyTheme() {
    const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    const dark = data.theme === "dark" || (data.theme === "system" && prefersDark);
    document.body.classList.toggle("dark", dark);
    document.body.classList.toggle("reading-mode", data.readingMode);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? "#153c32" : "#174b3d");
    $("themeSelect").value = data.theme;
    $("readingToggle").checked = data.readingMode;
  }

  /* ---------- Navigation ---------- */
  function syncNav() {
    document.querySelectorAll(".drawer-link, .bottom-link").forEach(b =>
      b.classList.toggle("active", b.dataset.page === currentPage));
  }

  function setPage(page, category) {
    currentPage = page;
    activeCategory = category || ALL;
    search.value = "";
    syncNav();
    closeDrawer();
    closeSheets();
    renderCurrentPage();
    window.scrollTo(0, 0);
  }

  function renderCurrentPage() {
    if (currentPage === "categories") {
      chips.innerHTML = "";
      renderCategories();
    } else {
      renderChips();
      renderNotes();
    }
  }

  /* ---------- Chips ---------- */
  function renderChips() {
    if (currentPage !== "home") { chips.innerHTML = ""; return; }
    chips.innerHTML = [ALL, ...data.cats].map(cat =>
      `<button class="chip${activeCategory === cat ? " active" : ""}" data-category="${esc(cat)}">${esc(cat)}</button>`
    ).join("");
  }

  /* ---------- Notes list ---------- */
  function getVisibleNotes() {
    let notes = sortNotes(data.notes);
    if (currentPage === "favorites") notes = notes.filter(n => n.fav);
    else if (currentPage === "literary") notes = notes.filter(n => n.cat === LITERARY);
    else if (currentPage === "saimum") notes = notes.filter(n => n.cat === SAIMUM);
    else if (activeCategory !== ALL) notes = notes.filter(n => n.cat === activeCategory);

    const term = search.value.trim().toLowerCase();
    if (term) notes = notes.filter(n => `${n.title} ${n.body} ${n.cat}`.toLowerCase().includes(term));
    return notes;
  }

  function emptyState(message, hint) {
    return `
      <div class="empty-state">
        <div class="empty-icon">✧</div>
        <strong>${esc(message)}</strong>
        <p>${esc(hint || "নতুন লেখা যোগ করতে নিচের + বাটনে চাপ দিন।")}</p>
      </div>`;
  }

  function noteCard(n) {
    const body = String(n.body || "");
    const preview = body.slice(0, 150) + (body.length > 150 ? "…" : "");
    const id = esc(n.id);
    return `
      <article class="note-card" data-open-note="${id}">
        <button class="more-btn" data-menu="${id}" aria-label="আরও অপশন">⋮</button>
        <h3>${esc(n.title || "শিরোনামহীন")}</h3>
        <div class="note-preview">${esc(preview)}</div>
        <div class="note-meta">
          <span class="note-category">${esc(n.cat)}</span>
          <span>${esc(fmtDate(n.updated || n.created))}</span>
        </div>
        <div class="note-menu" hidden>
          <button data-edit="${id}">✎ সম্পাদনা</button>
          <button data-fav="${id}">${n.fav ? "♥ পছন্দ থেকে সরান" : "♡ পছন্দে রাখুন"}</button>
          <button class="delete-action" data-delete="${id}">🗑 মুছে ফেলুন</button>
        </div>
      </article>`;
  }

  function renderNotes() {
    const notes = getVisibleNotes();
    const searching = search.value.trim() !== "";
    let heading = "আপনার সংগ্রহ", empty = "এখনো কোনো লেখা সংরক্ষণ করা হয়নি", hint;

    if (currentPage === "favorites") { heading = "পছন্দের লেখা"; empty = "এখনো কোনো পছন্দের লেখা নেই"; hint = "লেখার তিন ডট মেনু থেকে ♡ পছন্দে রাখুন।"; }
    else if (currentPage === "literary") { heading = LITERARY; empty = "এখনো কোনো ব্যক্তিত্ব যোগ করা হয়নি"; hint = "ব্যক্তিত্বের নাম শিরোনামে এবং পরিচয় বা নির্বাচিত লেখা বিষয়বস্তুতে রাখুন। + বাটনে চাপ দিন।"; }
    else if (currentPage === "saimum") { heading = SAIMUM; empty = "এখনো কিছু যোগ করা হয়নি"; }
    else if (activeCategory !== ALL) { heading = activeCategory; }

    if (searching) { empty = "কিছু পাওয়া যায়নি"; hint = "অন্য শব্দ দিয়ে খুঁজে দেখুন।"; }

    list.innerHTML = `
      <div class="section-heading">
        <h2>${esc(heading)}</h2>
        <p>মোট ${bn(notes.length)}টি লেখা</p>
      </div>
      ${notes.length ? notes.map(noteCard).join("") : emptyState(empty, hint)}`;
  }

  function closeMenus() {
    list.querySelectorAll(".note-menu").forEach(m => { m.hidden = true; });
  }

  list.addEventListener("click", e => {
    const t = e.target;

    const menuBtn = t.closest("[data-menu]");
    if (menuBtn) {
      const menu = menuBtn.closest(".note-card").querySelector(".note-menu");
      const wasHidden = menu.hidden;
      closeMenus();
      menu.hidden = !wasHidden;
      return;
    }
    const edit = t.closest("[data-edit]");
    if (edit) { closeMenus(); openEditor(edit.dataset.edit); return; }
    const fav = t.closest("[data-fav]");
    if (fav) { closeMenus(); toggleFavorite(fav.dataset.fav); return; }
    const del = t.closest("[data-delete]");
    if (del) { closeMenus(); deleteNote(del.dataset.delete); return; }
    const view = t.closest("[data-view-category]");
    if (view) {
      const cat = view.dataset.viewCategory;
      if (cat === LITERARY) setPage("literary");
      else if (cat === SAIMUM) setPage("saimum");
      else setPage("home", cat);
      return;
    }
    const rm = t.closest("[data-remove-category]");
    if (rm) { removeCategory(rm.dataset.removeCategory); return; }
    if (t.closest(".note-menu")) return;

    const card = t.closest("[data-open-note]");
    if (card) { closeMenus(); openReader(card.dataset.openNote); }
  });

  document.addEventListener("click", e => {
    if (!e.target.closest(".note-menu, [data-menu]")) closeMenus();
  });

  chips.addEventListener("click", e => {
    const chip = e.target.closest("[data-category]");
    if (!chip) return;
    activeCategory = chip.dataset.category;
    renderCurrentPage();
  });

  search.addEventListener("input", renderCurrentPage);

  /* ---------- Editor ---------- */
  function defaultCategory() {
    if (currentPage === "literary") return LITERARY;
    if (currentPage === "saimum") return SAIMUM;
    if (currentPage === "home" && activeCategory !== ALL) return activeCategory;
    return data.cats.find(c => !PERMANENT.includes(c)) || data.cats[0];
  }

  function fillCategorySelect(selected) {
    const cats = data.cats.includes(selected) ? data.cats : [...data.cats, selected];
    $("fCat").innerHTML = cats.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
    $("fCat").value = selected;
  }

  function openEditor(id) {
    const note = id ? data.notes.find(n => n.id === id) : null;
    editingId = note ? note.id : null;
    $("editorTitle").textContent = note ? "লেখা সম্পাদনা" : "নতুন লেখা";
    $("fTitle").value = note ? note.title : "";
    $("fBody").value = note ? note.body : "";
    fillCategorySelect(note ? note.cat : defaultCategory());
    showSheet(editorWrap);
    if (!note) setTimeout(() => $("fTitle").focus(), 60);
  }

  function saveNote() {
    const title = $("fTitle").value.trim();
    const body = $("fBody").value.trim();
    const cat = $("fCat").value || FALLBACK_CAT;

    if (!title && !body) {
      showToast("শিরোনাম বা লেখা — অন্তত একটি লিখুন।");
      $("fTitle").focus();
      return;
    }

    const now = nowISO();
    const note = editingId ? data.notes.find(n => n.id === editingId) : null;
    const before = note ? { ...note } : null;

    if (note) Object.assign(note, { title, body, cat, updated: now });
    else data.notes.push({ id: makeId(), title, body, cat, fav: false, created: now, updated: now });
    ensureCategories(data);

    if (!saveData()) {
      if (note) Object.assign(note, before); else data.notes.pop();
      return;
    }

    hideSheet(editorWrap);
    editingId = null;
    renderCurrentPage();
    showToast(note ? "লেখা সম্পাদনা হয়েছে।" : "লেখা সংরক্ষণ হয়েছে।");
  }

  $("addBtn").addEventListener("click", () => openEditor());
  $("saveBtn").addEventListener("click", saveNote);
  $("cancelEdit").addEventListener("click", () => { hideSheet(editorWrap); editingId = null; });

  /* ---------- Reader ---------- */
  function updateReaderFav(note) {
    $("readerFav").textContent = note.fav ? "♥ পছন্দে আছে" : "♡ পছন্দ";
  }

  function openReader(id) {
    const note = data.notes.find(n => n.id === id);
    if (!note) return;
    readingId = id;
    $("readerTitle").textContent = note.title || "শিরোনামহীন";
    $("readerCat").textContent = note.cat || "সংগ্রহ";
    let dateText = "সংরক্ষণের তারিখ: " + fmtDate(note.created);
    if (fmtDate(note.updated) !== fmtDate(note.created)) dateText += "  •  সর্বশেষ সম্পাদনা: " + fmtDate(note.updated);
    $("readerDate").textContent = dateText;
    $("readerBody").textContent = note.body || "";
    updateReaderFav(note);
    showSheet(readerWrap);
    readerWrap.querySelector(".sheet").scrollTop = 0;
  }

  $("readerEdit").addEventListener("click", () => {
    const id = readingId;
    hideSheet(readerWrap);
    if (id) openEditor(id);
  });
  $("readerFav").addEventListener("click", () => { if (readingId) toggleFavorite(readingId); });
  $("readerDelete").addEventListener("click", () => {
    const id = readingId;
    hideSheet(readerWrap);
    if (id) deleteNote(id);
  });

  /* ---------- Favorite and Delete ---------- */
  function toggleFavorite(id) {
    const note = data.notes.find(n => n.id === id);
    if (!note) return;
    note.fav = !note.fav;
    if (!saveData()) { note.fav = !note.fav; return; }
    renderCurrentPage();
    if (!readerWrap.hidden && readingId === id) updateReaderFav(note);
    showToast(note.fav ? "পছন্দের তালিকায় যোগ হয়েছে।" : "পছন্দের তালিকা থেকে সরানো হয়েছে।");
  }

  function deleteNote(id) {
    const index = data.notes.findIndex(n => n.id === id);
    if (index < 0) return;
    const deleted = data.notes.splice(index, 1)[0];
    saveData();
    renderCurrentPage();
    showToast(`"${shorten(deleted.title)}" মুছে ফেলা হয়েছে।`, () => {
      data.notes.splice(Math.min(index, data.notes.length), 0, deleted);
      ensureCategories(data);
      saveData();
      renderCurrentPage();
      showToast("লেখাটি ফিরিয়ে আনা হয়েছে।");
    });
  }

  /* ---------- Categories ---------- */
  function renderCategories() {
    const term = search.value.trim().toLowerCase();
    const cats = data.cats.filter(c => c.toLowerCase().includes(term));

    list.innerHTML = `
      <div class="section-heading">
        <h2>ক্যাটাগরি</h2>
        <p>আপনার লেখাগুলো বিভাগ অনুযায়ী সাজানো</p>
      </div>
      ${cats.map(cat => {
        const count = data.notes.filter(n => n.cat === cat).length;
        const action = PERMANENT.includes(cat)
          ? `<span class="hint">স্থায়ী বিভাগ</span>`
          : `<button class="danger-btn" data-remove-category="${esc(cat)}">মুছুন</button>`;
        return `
          <div class="note-card">
            <h3>${esc(cat)}</h3>
            <div class="note-meta"><span class="note-category">${bn(count)}টি লেখা</span></div>
            <div class="row wrap">
              <button class="btn ghost" data-view-category="${esc(cat)}">লেখা দেখুন</button>
              ${action}
            </div>
          </div>`;
      }).join("")}
      ${cats.length ? "" : emptyState("কোনো ক্যাটাগরি পাওয়া যায়নি", "অন্য নাম দিয়ে খুঁজে দেখুন।")}`;
  }

  function renderSettingsCats() {
    $("catList").innerHTML = data.cats.map(cat => `
      <li>
        <span>${esc(cat)}</span>
        ${PERMANENT.includes(cat)
          ? `<small class="hint">স্থায়ী</small>`
          : `<button data-del-cat="${esc(cat)}" aria-label="${esc(cat)} মুছুন">✕</button>`}
      </li>`).join("");
  }

  function addCategory() {
    const name = $("newCat").value.trim().replace(/\s+/g, " ");
    if (!name) { showToast("ক্যাটাগরির নাম লিখুন।"); return; }
    if (name === ALL) { showToast(`"${ALL}" নামটি ব্যবহার করা যাবে না।`); return; }
    if (data.cats.some(c => c.toLowerCase() === name.toLowerCase())) { showToast("এই ক্যাটাগরি আগেই আছে।"); return; }

    const at = data.cats.findIndex(c => PERMANENT.includes(c));
    if (at < 0) data.cats.push(name); else data.cats.splice(at, 0, name);
    if (!saveData()) { data.cats = data.cats.filter(c => c !== name); return; }

    $("newCat").value = "";
    renderSettingsCats();
    renderCurrentPage();
    showToast("ক্যাটাগরি যোগ হয়েছে।");
  }

  function removeCategory(cat) {
    if (PERMANENT.includes(cat)) { showToast("এই বিভাগটি স্থায়ী, মুছে ফেলা যাবে না।"); return; }
    if (data.notes.some(n => n.cat === cat)) {
      showToast("এই বিভাগে লেখা আছে। আগে লেখাগুলো অন্য বিভাগে সরান বা মুছুন।");
      return;
    }
    const index = data.cats.indexOf(cat);
    if (index < 0) return;
    data.cats.splice(index, 1);
    if (activeCategory === cat) activeCategory = ALL;
    saveData();
    renderSettingsCats();
    renderCurrentPage();
    showToast(`"${cat}" ক্যাটাগরি মুছে ফেলা হয়েছে।`, () => {
      if (!data.cats.includes(cat)) data.cats.splice(Math.min(index, data.cats.length), 0, cat);
      saveData();
      renderSettingsCats();
      renderCurrentPage();
      showToast("ক্যাটাগরি ফিরিয়ে আনা হয়েছে।");
    });
  }

  $("addCat").addEventListener("click", addCategory);
  $("newCat").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); addCategory(); } });
  $("catList").addEventListener("click", e => {
    const b = e.target.closest("[data-del-cat]");
    if (b) removeCategory(b.dataset.delCat);
  });

  /* ---------- Backup and Restore ---------- */
  function renderBackupDate() {
    $("backupDate").textContent = "সর্বশেষ ব্যাকআপ: " +
      (data.lastBackup ? fmtDateTime(data.lastBackup) : "এখনো নেওয়া হয়নি");
  }

  function renderSettings() {
    $("themeSelect").value = data.theme;
    $("readingToggle").checked = data.readingMode;
    renderSettingsCats();
    renderBackupDate();
  }

  function buildBackup() {
    return JSON.stringify({
      app: "amar-songroho", version: 2, exportedAt: nowISO(),
      notes: data.notes, cats: data.cats
    }, null, 2);
  }

  function m
