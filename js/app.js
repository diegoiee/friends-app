/* Friends — offline contact keeper. State lives in localStorage. */
(() => {
  "use strict";

  const KEY = "friends-app:v1";
  const AVATAR_COLORS = ["#6366f1", "#ec4899", "#14b8a6", "#f59e0b", "#8b5cf6", "#ef4444", "#0ea5e9", "#22c55e"];

  // ---- State ----------------------------------------------------------------
  let friends = load();
  let filter = "all";
  let query = "";

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }
  function save() {
    localStorage.setItem(KEY, JSON.stringify(friends));
  }
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  // ---- Date helpers ---------------------------------------------------------
  const DAY = 86400000;
  const today = () => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  };
  function daysSince(iso) {
    if (!iso) return null;
    return Math.floor((today() - new Date(iso)) / DAY);
  }
  function parseLocalDate(s) {
    // Parse a date-only "YYYY-MM-DD" string in LOCAL time, not UTC,
    // so birthdays don't shift a day in western timezones.
    const [y, m, d] = s.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  function daysUntilBirthday(bday) {
    if (!bday) return null;
    const t = today();
    const b = parseLocalDate(bday);
    let next = new Date(t.getFullYear(), b.getMonth(), b.getDate());
    if (next < t) next.setFullYear(t.getFullYear() + 1);
    return Math.round((next - t) / DAY);
  }
  function fmtRelative(days) {
    if (days === null) return "Never contacted";
    if (days === 0) return "Contacted today";
    if (days === 1) return "Contacted yesterday";
    if (days < 30) return `Contacted ${days} days ago`;
    const m = Math.round(days / 30);
    return `Contacted ${m} month${m > 1 ? "s" : ""} ago`;
  }

  function status(f) {
    // returns {kind, label} for the most relevant badge
    const bday = daysUntilBirthday(f.birthday);
    if (bday !== null && bday <= 14) {
      return { kind: "bday", label: bday === 0 ? "🎂 Today!" : `🎂 ${bday}d` };
    }
    const cad = Number(f.cadence) || 0;
    if (cad > 0) {
      const since = daysSince(f.lastContacted);
      const overBy = since === null ? Infinity : since - cad;
      if (overBy >= 0) return { kind: "overdue", label: "Reach out" };
      if (overBy >= -3) return { kind: "soon", label: "Soon" };
    }
    return null;
  }

  // ---- Rendering ------------------------------------------------------------
  const $ = (sel) => document.querySelector(sel);
  const listEl = $("#list");
  const emptyEl = $("#empty");

  function initials(name) {
    return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
  }
  function colorFor(id) {
    let h = 0;
    for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return AVATAR_COLORS[h % AVATAR_COLORS.length];
  }

  function visible() {
    let out = friends.slice();
    if (query) {
      const q = query.toLowerCase();
      out = out.filter((f) => f.name.toLowerCase().includes(q) || (f.notes || "").toLowerCase().includes(q));
    }
    if (filter === "overdue") {
      out = out.filter((f) => {
        const s = status(f);
        return s && (s.kind === "overdue" || s.kind === "soon");
      });
    } else if (filter === "birthdays") {
      out = out.filter((f) => f.birthday);
      out.sort((a, b) => daysUntilBirthday(a.birthday) - daysUntilBirthday(b.birthday));
      return out;
    }
    out.sort((a, b) => a.name.localeCompare(b.name));
    return out;
  }

  function render() {
    const rows = visible();
    listEl.innerHTML = "";
    emptyEl.classList.toggle("hidden", friends.length > 0 || query !== "" || filter !== "all");

    for (const f of rows) {
      const s = status(f);
      const card = document.createElement("div");
      card.className = "friend";
      card.dataset.id = f.id;

      const sub =
        filter === "birthdays" && f.birthday
          ? birthdayLine(f.birthday)
          : fmtRelative(daysSince(f.lastContacted));

      card.innerHTML = `
        <div class="avatar" style="background:${colorFor(f.id)}">${initials(f.name) || "?"}</div>
        <div class="friend-main">
          <div class="friend-name">${esc(f.name)}</div>
          <div class="friend-sub">${esc(sub)}</div>
        </div>
        ${s ? `<span class="badge ${s.kind}">${s.label}</span>` : ""}
        <button class="contact-btn" data-contact="${f.id}">Hi 👋</button>
      `;
      listEl.appendChild(card);
    }
  }

  function birthdayLine(bday) {
    const d = daysUntilBirthday(bday);
    if (d === 0) return "Birthday is today! 🎉";
    if (d === 1) return "Birthday tomorrow";
    return `Birthday in ${d} days`;
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  // ---- Editor sheet ---------------------------------------------------------
  const sheet = $("#sheet");
  const form = $("#form");
  const sheetTitle = $("#sheetTitle");
  const deleteBtn = $("#deleteBtn");

  function openSheet(f) {
    form.reset();
    const editing = !!f;
    sheetTitle.textContent = editing ? "Edit friend" : "New friend";
    deleteBtn.classList.toggle("hidden", !editing);
    form.id.value = editing ? f.id : "";
    if (editing) {
      form.name.value = f.name || "";
      form.phone.value = f.phone || "";
      form.birthday.value = f.birthday || "";
      form.cadence.value = String(f.cadence ?? 30);
      form.notes.value = f.notes || "";
    }
    sheet.classList.remove("hidden");
    setTimeout(() => form.name.focus(), 50);
  }
  function closeSheet() {
    sheet.classList.add("hidden");
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const id = form.id.value;
    const data = {
      name: form.name.value.trim(),
      phone: form.phone.value.trim(),
      birthday: form.birthday.value,
      cadence: Number(form.cadence.value),
      notes: form.notes.value.trim(),
    };
    if (!data.name) return;
    if (id) {
      const i = friends.findIndex((x) => x.id === id);
      if (i >= 0) friends[i] = { ...friends[i], ...data };
    } else {
      friends.push({ id: uid(), lastContacted: null, ...data });
    }
    save();
    render();
    closeSheet();
  });

  deleteBtn.addEventListener("click", () => {
    const id = form.id.value;
    if (id && confirm("Delete this friend?")) {
      friends = friends.filter((x) => x.id !== id);
      save();
      render();
      closeSheet();
    }
  });

  // ---- Events ---------------------------------------------------------------
  $("#addBtn").addEventListener("click", () => openSheet(null));

  sheet.addEventListener("click", (e) => {
    if (e.target.hasAttribute("data-close")) closeSheet();
  });

  listEl.addEventListener("click", (e) => {
    const contactId = e.target.getAttribute("data-contact");
    if (contactId) {
      e.stopPropagation();
      const f = friends.find((x) => x.id === contactId);
      if (f) {
        f.lastContacted = today().toISOString();
        save();
        render();
      }
      return;
    }
    const card = e.target.closest(".friend");
    if (card) openSheet(friends.find((x) => x.id === card.dataset.id));
  });

  $("#search").addEventListener("input", (e) => {
    query = e.target.value;
    render();
  });

  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((t) => t.classList.remove("is-active"));
      tab.classList.add("is-active");
      filter = tab.dataset.filter;
      render();
    });
  });

  // ---- Export / Import ------------------------------------------------------
  $("#exportBtn").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(friends, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "friends.json";
    a.click();
    URL.revokeObjectURL(url);
  });

  $("#importBtn").addEventListener("click", () => $("#importFile").click());
  $("#importFile").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!Array.isArray(data)) throw new Error("bad format");
        const byId = new Map(friends.map((f) => [f.id, f]));
        for (const f of data) if (f && f.id && f.name) byId.set(f.id, f);
        friends = [...byId.values()];
        save();
        render();
        alert(`Imported. You now have ${friends.length} friends.`);
      } catch {
        alert("Could not read that file.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  });

  // ---- iOS install hint -----------------------------------------------------
  const isStandalone = window.navigator.standalone || window.matchMedia("(display-mode: standalone)").matches;
  const isiOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (isiOS && !isStandalone) $("#installHint").classList.remove("hidden");

  // ---- Service worker -------------------------------------------------------
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  render();
})();
