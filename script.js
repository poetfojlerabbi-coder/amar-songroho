"use strict";

/* =====================================
   আমার সংগ্রহ
   ব্যক্তিগত অফলাইন লেখা সংরক্ষণ অ্যাপ
===================================== */

const STORAGE_KEY = "amar-songroho-v1";

const DEFAULT_CATEGORIES = [
  "কবিতা",
  "গল্প",
  "ব্যক্তিগত",
  "ইসলামিক",
  "অন্যান্য",
  "সাইমুম গ্যালারি"
];

const PERMANENT_CATEGORIES = [
  "সাহিত্য ব্যক্তিত্ব",
  "সাইমুম গ্যালারি"
];

let data = loadData();
let currentPage = "home";
let activeCategory = "সব";
let editingId = null;
let readingId = null;
let undoData = null;
let toastTimer = null;

/* =====================================
   DOM
===================================== */

const $ = id => document.getElementById(id);

const list = $("list");
const search = $("search");
const chips = $("chips");
const editorWrap = $("editorWrap");
const readerWrap = $("readerWrap");
const settingsWrap = $("settingsWrap");
const drawer = $("drawer");
const drawerBackdrop = $("drawerBackdrop");

/* =====================================
   DATA
===================================== */

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));

    if (saved && Array.isArray(saved.notes)) {
      return {
        notes: saved.notes,
        cats: Array.isArray(saved.cats)
          ? saved.cats
          : [...DEFAULT_CATEGORIES],
        lastBackup: saved.lastBackup || null,
        theme: saved.theme || "light",
        readingMode: Boolean(saved.readingMode)
      };
    }
  } catch (error) {
    console.error("তথ্য পড়তে সমস্যা:", error);
  }

  return {
    notes: [],
    cats: [...DEFAULT_CATEGORIES],
    lastBackup: null,
    theme: "light",
    readingMode: false
  };
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    showToast("ফোনে জায়গা কম থাকতে পারে। ব্যাকআপ নিন।");
  }
}

function makeId() {
  return Date.now().toString(36) +
    Math.random().toString(36).slice(2, 8);
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("bn-BD", {
    year: "numeric",
    month: "short",
    day: "numeric"
  });
}

function sortNotes(notes) {
  return [...notes].sort((a, b) =>
    new Date(b.updated || b.created || 0) -
    new Date(a.updated || a.created || 0)
  );
}

/* =====================================
   THEME
===================================== */

function applyTheme() {
  const theme = data.theme || "light";

  document.body.classList.toggle("dark", theme === "dark");

  if (theme === "system") {
    const prefersDark = window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;

    document.body.classList.toggle("dark", prefersDark);
  }

  document.body.classList.toggle(
    "reading-mode",
    Boolean(data.readingMode)
  );

  $("themeSelect").value = theme;
  $("readingToggle").checked = Boolean(data.readingMode);
}

$("themeSelect").addEventListener("change", event => {
  data.theme = event.target.value;
  saveData();
  applyTheme();
});

$("readingToggle").addEventListener("change", event => {
  data.readingMode = event.target.checked;
  saveData();
  applyTheme();
});

if (window.matchMedia) {
  window.matchMedia("(prefers-color-scheme: dark)")
    .addEventListener?.("change", () => {
      if (data.theme === "system") applyTheme();
    });
}

/* =====================================
   TOAST AND UNDO
===================================== */

function showToast(message, undoCallback = null) {
  const toast = $("toast");
  const undoButton = $("undoBtn");

  $("toastText").textContent = message;
  undoButton.hidden = !undoCallback;

  undoButton.onclick = null;

  if (undoCallback) {
    undoButton.onclick = () => {
      undoCallback();
      undoData = null;
      toast.classList.remove("show");
    };
  }

  toast.classList.add("show");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 4000);
}

/* =====================================
   PAGE NAVIGATION
===================================== */

function setPage(page) {
  currentPage = page;
  activeCategory = "সব";

  document.querySelectorAll(".drawer-link").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === page
    );
  });

  document.querySelectorAll(".bottom-link").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === page
    );
  });

  search.value = "";
  chips.innerHTML = "";

  closeDrawer();
  closeAllSheets();

  if (page === "literary") {
    renderLiterary();
    $("addBtn").hidden = true;
    return;
  }

  if (page === "saimum") {
    renderSaimum();
    $("addBtn").hidden = false;
    return;
  }

  $("addBtn").hidden = page === "categories";

  if (page === "categories") {
    renderCategories();
  } else {
    renderNotes();
  }
}

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    setPage(button.dataset.page);
  });
});

/* =====================================
   DRAWER
===================================== */

function openDrawer() {
  drawer.classList.add("open");
  drawerBackdrop.hidden = false;
}

function closeDrawer() {
  drawer.classList.remove("open");
  drawerBackdrop.hidden = true;
}

$("menuBtn").addEventListener("click", openDrawer);
$("closeDrawer").addEventListener("click", closeDrawer);
drawerBackdrop.addEventListener("click", closeDrawer);

/* =====================================
   CATEGORY CHIPS
===================================== */

function renderChips() {
  const categories = ["সব", ...data.cats];

  chips.innerHTML = categories.map(cat => `
    <button class="chip ${activeCategory === cat ? "active" : ""}"
      data-category="${escapeHTML(cat)}">
      ${escapeHTML(cat)}
    </button>
  `).join("");

  chips.querySelectorAll("[data-category]").forEach(button => {
    button.addEventListener("click", () => {
      activeCategory = button.dataset.category;
      renderChips();
      renderNotes();
    });
  });
}

/* =====================================
   NOTES
===================================== */

function getFilteredNotes() {
  let notes = sortNotes(data.notes);

  if (currentPage === "favorites") {
    notes = notes.filter(note => note.fav);
  }

  if (currentPage === "saimum") {
    notes = notes.filter(note =>
      note.cat === "সাইমুম গ্যালারি"
    );
  } else if (activeCategory !== "সব") {
    notes = notes.filter(note =>
      note.cat === activeCategory
    );
  }

  const term = search.value.trim().toLowerCase();

  if (term) {
    notes = notes.filter(note =>
      `${note.title} ${note.body} ${note.cat}`
        .toLowerCase()
        .includes(term)
    );
  }

  return notes;
}

function renderNotes() {
  if (currentPage !== "favorites" &&
      currentPage !== "saimum") {
    renderChips();
  }

  const notes = getFilteredNotes();

  let heading = "আপনার সংগ্রহ";

  if (currentPage === "favorites") {
    heading = "পছন্দের লেখা";
  }

  if (currentPage === "saimum") {
    heading = "সাইমুম গ্যালারি";
  }

  list.innerHTML = `
    <div class="section-heading">
      <h2>${heading}</h2>
      <p>মোট ${notes.length.toLocaleString("bn-BD")}টি লেখা</p>
    </div>

    ${notes.length
      ? notes.map(note => noteCard(note)).join("")
      : emptyState(
          currentPage === "favorites"
            ? "এখনো কোনো পছন্দের লেখা নেই"
            : currentPage === "saimum"
              ? "এখনো কোনো গান যোগ করা হয়নি"
              : "এখনো কোনো লেখা সংরক্ষণ করা হয়নি"
        )
    }
  `;

  attachNoteEvents();
}

function noteCard(note) {
  const preview = String(note.body || "").slice(0, 150);

  return `
    <article class="note-card" data-open-note="${escapeHTML(note.id)}">
      <button class="more-btn"
        data-menu="${escapeHTML(note.id)}"
        aria-label="আরও অপশন">⋮</button>

      <h3>${escapeHTML(note.title || "শিরোনামহীন")}</h3>

      <div class="note-preview">${escapeHTML(preview)}${note.body && note.body.length > 150 ? "…" : ""}</div>

      <div class="note-meta">
        <span class="note-category">${escapeHTML(note.cat || "অন্যান্য")}</span>
        <span>${formatDate(note.updated || note.created)}</span>
      </div>

      <div class="note-menu" data-note-menu="${escapeHTML(note.id)}" hidden>
        <button data-edit="${escapeHTML(note.id)}">✎ সম্পাদনা</button>
        <button data-fav="${escapeHTML(note.id)}">
          ${note.fav ? "♡ পছন্দ থেকে সরান" : "♡ পছন্দে রাখুন"}
        </button>
        <button class="delete-action" data-delete="${escapeHTML(note.id)}">
          🗑 মুছে ফেলুন
        </button>
      </div>
    </article>
  `;
}

function emptyState(message) {
  return `
    <div class="empty-state">
      <div class="empty-icon">✧</div>
      <strong>${escapeHTML(message)}</strong>
      <p>নতুন লেখা যোগ করতে নিচের + বাটনে চাপ দিন।</p>
    </div>
  `;
}

function attachNoteEvents() {
  list.querySelectorAll("[data-open-note]").forEach(card => {
    card.addEventListener("click", event => {
      if (event.target.closest("button") ||
          event.target.closest(".note-menu")) return;

      openReader(card.dataset.openNote);
    });
  });

  list.querySelectorAll("[data-menu]").forEach(button => {
    button.addEventListener("click", event => {
      event.stopPropagation();

      const id = button.dataset.menu;
      const menu = list.querySelector(
        `[data-note-menu="${CSS.escape(id)}"]`
      );

      list.querySelectorAll(".note-menu").forEach(item => {
        if (item !== menu) item.hidden = true;
      });

      menu.hidden = !menu.hidden;
    });
  });

  list.querySelectorAll("[data-edit]").forEach(button => {
    button.addEventListener("click", event => {
      event.stopPropagation();
      closeMenus();
      openEditor(button.dataset.edit);
    });
  });

  list.querySelectorAll("[data-delete]").forEach(button => {
    button.addEventListener("click", event => {
      event.stopPropagation();
      closeMenus();
      deleteNote(button.dataset.delete);
    });
  });

  list.querySelectorAll("[data-fav]").forEach(button => {
    button.addEventListener("click", event => {
      event.stopPropagation();
      closeMenus();
      toggleFavorite(button.dataset.fav);
    });
  });
}

function closeMenus() {
  document.querySelectorAll(".note-menu").forEach(menu => {
    menu.hidden = true;
  });
}

search.addEventListener("input", () => {
  if (currentPage === "literary") {
    renderLiterary();
  } else if (currentPage === "categories") {
    renderCategories();
  } else {
    renderNotes();
  }
});

/* =====================================
   ADD AND EDIT
===================================== */

function populateCategorySelect(selected = "") {
  const categories = [...new Set(data.cats)];

  $("fCat").innerHTML = categories.map(cat => `
    <option value="${escapeHTML(cat)}">${escapeHTML(cat)}</option>
  `).join("");

  if (selected && categories.includes(selected)) {
    $("fCat").value = selected;
  }
}

function openEditor(id = null) {
  editingId = id;

  const note = id
    ? data.notes.find(item => item.id === id)
    : null;

  $("editorTitle").textContent = note
    ? "লেখা সম্পাদনা"
    : "নতুন লেখা";

  $("fTitle").value = note?.title || "";
  $("fBody").value = note?.body || "";

  populateCategorySelect(
    note?.cat ||
    (currentPage === "saimum"
      ? "সাইমুম গ্যালারি"
      : data.cats[0])
  );

  editorWrap.hidden = false;
}

function closeAllSheets() {
  editorWrap.hidden = true;
  readerWrap.hidden = true;
  settingsWrap.hidden = true;
}

$("addBtn").addEventListener("click", () => {
  openEditor();
});

$("cancelEdit").addEventListener("click", () => {
  editorWrap.hidden = true;
});

document.querySelectorAll("[data-close]").forEach(button => {
  button.addEventListener("click", () => {
    $(button.dataset.close).hidden = true;
  });
});

$("saveBtn").addEventListener("click", () => {
  const title = $("fTitle").value.trim();
  const body = $("fBody").value.trim();
  const cat = $("fCat").value;

  if (!title) {
    showToast("লেখার শিরোনাম লিখুন।");
    $("fTitle").focus();
    return;
  }

  if (!body) {
    showToast("লেখার বিষয়বস্তু লিখুন।");
    $("fBody").focus();
    return;
  }

  const now = new Date().toISOString();

  if (editingId) {
    const note = data.notes.find(item =>
      item.id === editingId
    );

    if (note) {
      note.title = title;
      note.body = body;
      note.cat = cat;
      note.updated = now;
    }
  } else {
    data.notes.push({
      id: makeId(),
      title,
      body,
      cat,
      fav: false,
      created: now,
      updated: now
    });
  }

  saveData();
  editorWrap.hidden = true;

  if (currentPage === "literary") {
    renderLiterary();
  } else if (currentPage === "categories") {
    renderCategories();
  } else {
    renderNotes();
  }

  showToast(editingId ? "লেখা সম্পাদনা হয়েছে।" : "লেখা সংরক্ষণ হয়েছে।");
  editingId = null;
});

/* =====================================
   READ VIEW
===================================== */

function openReader(id) {
  const note = data.notes.find(item => item.id === id);
  if (!note) return;

  readingId = id;

  $("readerTitle").textContent = note.title || "শিরোনামহীন";
  $("readerCat").textContent = note.cat || "সংগ্রহ";
  $("readerDate").textContent =
    "সংরক্ষণের তারিখ: " +
    formatDate(note.created || note.updated);

  $("readerBody").textContent = note.body || "";

  $("readerFav").textContent = note.fav
    ? "♥ পছন্দে আছে"
    : "♡ পছন্দ";

  readerWrap.hidden = false;
}

$("readerEdit").addEventListener("click", () => {
  const id = readingId;
  readerWrap.hidden = true;
  openEditor(id);
});

$("readerDelete").addEventListener("click", () => {
  if (!readingId) return;
  const id = readingId;
  readerWrap.hidden = true;
  deleteNote(id);
});

$("readerFav").addEventListener("click", () => {
  if (!readingId) return;

  toggleFavorite(readingId);

  const note = data.notes.find(item => item.id === readingId);

  if (note) {
    $("readerFav").textContent = note.fav
      ? "♥ পছন্দে আছে"
      : "♡ পছন্দ";
  }
});

/* =====================================
   FAVORITE
===================================== */

function toggleFavorite(id) {
  const note = data.notes.find(item => item.id === id);
  if (!note) return;

  note.fav = !note.fav;
  saveData();

  if (currentPage === "literary") {
    renderLiterary();
  } else if (currentPage === "categories") {
    renderCategories();
  } else {
    renderNotes();
  }

  showToast(note.fav
    ? "পছন্দের তালিকায় যোগ হয়েছে।"
    : "পছন্দের তালিকা থেকে সরানো হয়েছে।"
  );
}

/* =====================================
   DELETE AND UNDO
===================================== */

function deleteNote(id) {
  const index = data.notes.findIndex(item => item.id === id);
  if (index < 0) return;

  const deleted = data.notes[index];

  if (!confirm(`"${deleted.title}" লেখাটি মুছে ফেলতে চান?`)) {
    return;
  }

  data.notes.splice(index, 1);
  saveData();

  if (currentPage === "literary") {
    renderLiterary();
  } else if (currentPage === "categories") {
    renderCategories();
  } else {
    renderNotes();
  }

  showToast("লেখাটি মুছে ফেলা হয়েছে।", () => {
    data.notes.push(deleted);
    saveData();
    renderCurrentPage();
    showToast("লেখাটি ফিরিয়ে আনা হয়েছে।");
  });
}

/* =====================================
   CATEGORIES
===================================== */

function renderCategories() {
  const term = search.value.trim().toLowerCase();

  const categories = data.cats.filter(cat =>
    cat.toLowerCase().includes(term)
  );

  list.innerHTML = `
    <div class="section-heading">
      <h2>ক্যাটাগরি</h2>
      <p>আপনার লেখাগুলো বিভাগ অনুযায়ী সাজানো</p>
    </div>

    ${categories.map(cat => {
      const count = data.notes.filter(note =>
        note.cat === cat
      ).length;

      const permanent = PERMANENT_CATEGORIES.includes(cat);

      return `
        <div class="note-card">
          <div class="note-meta" style="margin-top:0">
            <strong style="font-size:17px;color:var(--text)">
              ${escapeHTML(cat)}
            </strong>
            <span>${count.toLocaleString("bn-BD")}টি লেখা</span>
          </div>

          <div class="row">
            <button class="btn ghost" data-view-category="${escapeHTML(cat)}">
              লেখা দেখুন
            </button>

            ${permanent
              ? `<span class="hint">স্থায়ী বিভাগ</span>`
              : `<button class="danger-btn" data-remove-category="${escapeHTML(cat)}">মুছুন</button>`
            }
          </div>
        </div>
      `;
    }).join("")}

    ${categories.length ? "" : emptyState("কোনো ক্যাটাগরি পাওয়া যায়নি")}
  `;

  list.querySelectorAll("[data-view-category]").forEach(button => {
    button.addEventListener("click", () => {
      const cat = button.dataset.viewCategory;
      activeCategory = cat;
      currentPage = "home";
      $("addBtn").hidden = false;
      renderNotes();
    });
  });

  list.querySelectorAll("[data-remove-category]").forEach(button => {
    button.addEventListener("click", () => {
      removeCategory(button.dataset.removeCategory);
    });
  });
}

function removeCategory(cat) {
  if (PERMANENT_CATEGORIES.includes(cat)) {
    showToast("এই বিভাগটি স্থায়ী, মুছে ফেলা যাবে না।");
    return;
  }

  const used = data.notes.some(note => note.cat === cat);

  if (used) {
    showToast("এই বিভাগে লেখা আছে। আগে লেখাগুলো অন্য বিভাগে সরান।");
    return;
  }

  if (!confirm(`"${cat}" ক্যাটাগরি মুছে ফেলবেন?`)) return;

  data.cats = data.cats.filter(item => item !== cat);
  saveData();
  renderCategories();
  showToast("ক্যাটাগরি মুছে ফেলা হয়েছে।");
}

$("addCat").addEventListener("click", () => {
  const name = $("newCat").value.trim();

  if (!name) {
    showToast("ক্যাটাগরির নাম লিখুন।");
    return;
  }

  if (data.cats.includes(name) ||
      PERMANENT_CATEGORIES.includes(name)) {
    
/* =====================================
   সাহিত্য ব্যক্তিত্ব
===================================== */

const literaryPeople = [
  {
    id: "self",
    name: "আমার পরিচয়",
    subtitle: "নিজের কথা ও নিজের লেখা",
    icon: "✒",
    description: "এখানে নিজের পরিচয়, জীবনী এবং নির্বাচিত লেখাগুলো সাজিয়ে রাখতে পারবেন।"
  },
  {
    id: "nazrul",
    name: "কাজী নজরুল ইসলাম",
    subtitle: "বিদ্রোহী কবি",
    icon: "📖",
    description: "বাংলা সাহিত্যের অন্যতম প্রধান কবি, সংগীতজ্ঞ ও সাহিত্যিক।"
  },
  {
    id: "hadi",
    name: "শহীদ শরীফ ওসমান হাদি",
    subtitle: "স্মৃতি ও নির্বাচিত লেখা",
    icon: "🖋",
    description: "তাঁর সম্পর্কে তথ্য, স্মৃতিচারণ ও সংরক্ষিত লেখা এখানে সাজিয়ে রাখতে পারবেন।"
  }
];

function renderLiterary() {
  const term = search.value.trim().toLowerCase();

  const people = literaryPeople.filter(person =>
    `${person.name} ${person.subtitle} ${person.description}`
      .toLowerCase().includes(term)
  );

  list.innerHTML = `
    <div class="section-heading">
      <h2>সাহিত্য ব্যক্তিত্ব</h2>
      <p>পরিচয়, স্মৃতি ও নির্বাচিত লেখার সংগ্রহ</p>
    </div>

    ${people.map(person => `
      <article class="note-card person-card"
        data-person="${person.id}">
        <div class="row" style="margin-top:0">
          <strong style="font-size:25px">${person.icon}</strong>
          <div>
            <h3>${escapeHTML(person.name)}</h3>
            <span class="hint">${escapeHTML(person.subtitle)}</span>
          </div>
        </div>
        <p>${escapeHTML(person.description)}</p>
        <span class="hint">বিস্তারিত দেখতে চাপ দিন →</span>
      </article>
    `).join("")}

    ${people.length ? "" : emptyState("কোনো তথ্য পাওয়া যায়নি")}
  `;

  list.querySelectorAll("[data-person]").forEach(card => {
    card.addEventListener("click", () => {
      openPerson(card.dataset.person);
    });
  });
}

function openPerson(id) {
  const person = literaryPeople.find(item => item.id === id);
  if (!person) return;

  const notes = data.notes.filter(note =>
    note.cat === "সাহিত্য ব্যক্তিত্ব" &&
    (note.title || "").startsWith(`[${id}]`)
  );

  list.innerHTML = `
    <button class="btn ghost" id="backPeople">← ফিরে যান</button>

    <div class="note-card">
      <div style="font-size:32px">${person.icon}</div>
      <h2>${escapeHTML(person.name)}</h2>
      <p>${escapeHTML(person.subtitle)}</p>
      <p>${escapeHTML(person.description)}</p>
      <button class="btn" id="addPersonNote">+ নতুন লেখা যোগ করুন</button>
    </div>

    <div class="section-heading">
      <h3>সংরক্ষিত লেখা</h3>
    </div>

    ${notes.length
      ? notes.map(note => noteCard(note)).join("")
      : emptyState("এখনো কোনো লেখা যোগ করা হয়নি")
    }
  `;

  $("backPeople").addEventListener("click", renderLiterary);

  $("addPersonNote").addEventListener("click", () => {
    openEditor();
    $("fTitle").value = `[${id}] `;
    $("fCat").value = "সাহিত্য ব্যক্তিত্ব";
  });

  attachNoteEvents();
}

/* =====================================
   সাইমুম গ্যালারি
===================================== */

function renderSaimum() {
  renderNotes();
}

/* =====================================
   বর্তমান পেজ
===================================== */

function renderCurrentPage() {
  if (currentPage === "literary") {
    renderLiterary();
  } else if (currentPage === "categories") {
    renderCategories();
  } else {
    renderNotes();
  }
}

/* =====================================
   সেটিংস
===================================== */

$("openSettings").addEventListener("click", () => {
  closeAllSheets();
  renderSettingsCategories();
  $("backupDate").textContent = data.lastBackup
    ? "সর্বশেষ ব্যাকআপ: " + formatDate(data.lastBackup)
    : "সর্বশেষ ব্যাকআপ: এখনো নেওয়া হয়নি";
  settingsWrap.hidden = false;
});

function renderSettingsCategories() {
  $("catList").innerHTML = data.cats.map(cat => {
    const permanent = PERMANENT_CATEGORIES.includes(cat);

    return `
      <li>
        <span>${escapeHTML(cat)}</span>
        ${permanent
          ? `<small>স্থায়ী</small>`
          : `<button class="danger-btn"
              data-setting-remove="${escapeHTML(cat)}">মুছুন</button>`
        }
      </li>
    `;
  }).join("");

  $("catList").querySelectorAll("[data-setting-remove]")
    .forEach(button => {
      button.addEventListener("click", () => {
        removeCategory(button.dataset.settingRemove);
        renderSettingsCategories();
      });
    });
}

/* =====================================
   থিম ও পড়ার মোড
===================================== */

$("themeSelect").addEventListener("change", () => {
  data.theme = $("themeSelect").value;
  saveData();
  applyTheme();
});

$("readingToggle").addEventListener("change", () => {
  data.readingMode = $("readingToggle").checked;
  saveData();
  applyTheme();
});

/* =====================================
   ব্যাকআপ
===================================== */

function makeBackup() {
  return {
    app: "আমার সংগ্রহ",
    version: 1,
    exportedAt: new Date().toISOString(),
    data
  };
}

function downloadBackup() {
  data.lastBackup = new Date().toISOString();
  saveData();

  const json = JSON.stringify(makeBackup(), null, 2);
  const blob = new Blob([json], {
    type: "application/json"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "amar-songroho-backup.json";
  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);

  $("backupDate").textContent =
    "সর্বশেষ ব্যাকআপ: " + formatDate(data.lastBackup);

  showToast("ব্যাকআপ তৈরি হয়েছে।");
}

$("backupBtn").addEventListener("click", downloadBackup);

$("copyBtn").addEventListener("click", async () => {
  const json = JSON.stringify(makeBackup(), null, 2);

  try {
    await navigator.clipboard.writeText(json);
    showToast("ব্যাকআপ কপি হয়েছে।");
  } catch (error) {
    $("pasteBox").value = json;
    $("pasteBox").focus();
    showToast("ব্যাকআপটি নিচের ঘরে দেওয়া হয়েছে।");
  }
});

/* =====================================
   রিস্টোর
===================================== */

function restoreBackup(jsonText) {
  let parsed;

  try {
    parsed = JSON.parse(jsonText);
  } catch (error) {
    showToast("ব্যাকআপ ফাইলটি সঠিক JSON নয়।");
    return;
  }

  const restored = parsed.data || parsed;

  if (!restored || !Array.isArray(restored.notes)) {
    showToast("ব্যাকআপে প্রয়োজনীয় তথ্য পাওয়া যায়নি।");
    return;
  }

  if (!confirm("ব্যাকআপ থেকে তথ্য ফিরিয়ে আনতে চান?")) {
    return;
  }

  if ($("restoreMode").value === "merge") {
    const existingIds = new Set(data.notes.map(note => note.id));

    restored.notes.forEach(note => {
      if (!existingIds.has(note.id)) {
        data.notes.push(note);
      }
    });

    const categories = Array.isArray(restored.cats)
      ? restored.cats
      : [];

    data.cats = [...new Set([...data.cats, ...categories])];
  } else {
    data.notes = restored.notes;
    data.cats = Array.isArray(restored.cats)
      ? restored.cats
      : [...DEFAULT_CATEGORIES];
  }

  PERMANENT_CATEGORIES.forEach(cat => {
    if (!data.cats.includes(cat)) {
      data.cats.push(cat);
    }
  });

  saveData();
  populateCategorySelect();
  renderCurrentPage();
  renderSettingsCategories();

  showToast("ব্যাকআপ সফলভাবে ফিরিয়ে আনা হয়েছে।");
}

$("restoreBtn").addEventListener("click", () => {
  $("restoreFile").click();
});

$("restoreFile").addEventListener("change", async event => {
  const file = event.target.files[0];
  if (!file) return;

  try {
    const text = await file.text();
    restoreBackup(text);
  } catch (error) {
    showToast("ফাইল পড়তে সমস্যা হয়েছে।");
  }

  event.target.value = "";
});

$("pasteRestore").addEventListener("click", () => {
  const text = $("pasteBox").value.trim();

  if (!text) {
    showToast("আগে JSON ব্যাকআপ পেস্ট করুন।");
    return;
  }

  restoreBackup(text);
});

/* =====================================
   অ্যাপ চালু
===================================== */

function initializeApp() {
  PERMANENT_CATEGORIES.forEach(cat => {
    if (!data.cats.includes(cat)) {
      data.cats.push(cat);
    }
  });

  saveData();

  applyTheme();
  populateCategorySelect();
  renderNotes();

  $("addBtn").hidden = false;
  closeAllSheets();
}

initializeApp();
   
