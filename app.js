(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const DOW = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
  const DOW_S = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
  const today = () => ymd(new Date());
  const mondayOf = (s) => addDays(s, -((parse(s).getDay() + 6) % 7));
  const DEFAULT_HOUR = "08:00";
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  // ---------- storage (this device, works offline) ----------
  const KEY = "so-viec-tasks-v1";
  const SET_KEY = "so-viec-settings-v1";
  const FIRED_KEY = "so-viec-fired-v1";
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { showToast("Không lưu được. Máy có thể đã hết chỗ trống."); } };
  let tasks = new Map(Object.entries(read(KEY, {})));
  let settings = Object.assign({ remindDefault: true }, read(SET_KEY, {}));
  let fired = read(FIRED_KEY, {});
  const save = () => write(KEY, Object.fromEntries(tasks));
  const put = (id, t) => { tasks.set(id, { ...t, updatedAt: Date.now() }); save(); render(); };
  const remove = (id) => { tasks.delete(id); save(); render(); };
  const newId = () => "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  let view = read("so-viec-view", "day");
  let selected = today();
  let editing = null;

  // ---------- helpers ----------
  function forDay(day) {
    return [...tasks.entries()].map(([id, t]) => ({ id, ...t })).filter((t) => t.date === day)
      .sort((a, b) => (b.star ? 1 : 0) - (a.star ? 1 : 0) || (a.time || "99").localeCompare(b.time || "99") || (a.createdAt || 0) - (b.createdAt || 0));
  }
  function dayLabel(day) {
    const t = today();
    if (day === t) return "Hôm nay";
    if (day === addDays(t, -1)) return "Hôm qua";
    if (day === addDays(t, 1)) return "Ngày mai";
    return DOW[parse(day).getDay()];
  }
  const longDate = (s) => { const d = parse(s); return DOW[d.getDay()] + ", ngày " + d.getDate() + " tháng " + (d.getMonth() + 1) + " năm " + d.getFullYear(); };
  const shortDate = (s) => { const d = parse(s); return d.getDate() + "/" + (d.getMonth() + 1); };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  function dueAt(t) {
    const d = parse(t.date); const [h, m] = (t.time || DEFAULT_HOUR).split(":").map(Number); d.setHours(h, m, 0, 0); return d;
  }

  // ---------- render ----------
  function render() {
    for (const v of ["day", "week", "month"]) {
      $("view" + v[0].toUpperCase() + v.slice(1)).hidden = view !== v;
      $("tab" + v[0].toUpperCase() + v.slice(1)).setAttribute("aria-selected", String(view === v));
    }
    const t = today();
    if (view === "day") {
      $("headTitle").textContent = dayLabel(selected);
      $("headSub").textContent = longDate(selected);
      $("todayBtn").classList.toggle("on", selected === t);
      renderDay();
    } else if (view === "week") {
      const mon = mondayOf(selected), sun = addDays(mon, 6);
      $("headTitle").textContent = mon === mondayOf(t) ? "Tuần này" : "Tuần " + shortDate(mon) + " – " + shortDate(sun);
      $("headSub").textContent = "Từ " + shortDate(mon) + " đến " + shortDate(sun) + "/" + parse(sun).getFullYear();
      $("todayBtn").classList.toggle("on", mon === mondayOf(t));
      renderWeek(mon);
    } else {
      const d = parse(selected);
      $("headTitle").textContent = "Tháng " + (d.getMonth() + 1);
      $("headSub").textContent = "Năm " + d.getFullYear();
      const n = new Date();
      $("todayBtn").classList.toggle("on", d.getMonth() === n.getMonth() && d.getFullYear() === n.getFullYear());
      renderMonth(d);
    }
  }

  function renderDay() {
    const t = today();
    const mon = mondayOf(selected);
    const strip = $("strip"); strip.textContent = "";
    for (let i = 0; i < 7; i++) {
      const day = addDays(mon, i), list = forDay(day), d = parse(day);
      const b = el("button", "wd" + (day === t ? " today" : "") + (day === selected ? " sel" : ""));
      if (day === selected) b.setAttribute("aria-current", "date");
      b.setAttribute("aria-label", DOW[d.getDay()] + " " + d.getDate() + ", " + list.length + " việc");
      const dots = el("span", "dots");
      if (list.length) dots.appendChild(el("i", "dot" + (list.every((x) => x.done) ? " all" : "")));
      b.append(el("span", "l", DOW_S[d.getDay()]), el("span", "n", d.getDate()), dots);
      b.onclick = () => { selected = day; render(); };
      strip.appendChild(b);
    }
    const items = forDay(selected);
    const open = items.filter((x) => !x.done), done = items.filter((x) => x.done);
    fill($("list"), open); fill($("doneList"), done);
    $("doneTitle").hidden = !done.length;
    $("empty").hidden = items.length > 0;
    $("ptext").textContent = done.length + "/" + items.length + " việc xong";
    $("barfill").style.width = items.length ? (done.length / items.length * 100) + "%" : "0";
    const old = [...tasks.values()].filter((x) => !x.done && x.date < t);
    $("carry").hidden = !(selected === t && old.length);
    $("carryText").textContent = "Còn " + old.length + " việc chưa xong từ những ngày trước.";
  }

  const CHECK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent-ink)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const STAR = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/></svg>';
  const STAR_O = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/></svg>';
  const BELL = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
  const strip = (t) => { const { id, ...rest } = t; return rest; };

  function fill(ul, items) {
    ul.textContent = "";
    for (const t of items) {
      const li = el("li", "task" + (t.done ? " done" : ""));
      const c = el("button", "check"); c.innerHTML = CHECK;
      c.setAttribute("aria-label", t.done ? "Bỏ đánh dấu xong" : "Đánh dấu đã xong");
      c.onclick = () => put(t.id, strip({ ...t, done: !t.done }));
      const body = el("button", "body"); body.setAttribute("aria-label", "Sửa: " + t.title);
      body.appendChild(el("span", "title", t.title));
      const r = [t.r1d && "1 ngày", t.r1h && "1 giờ"].filter(Boolean);
      if (t.time || t.note || (r.length && !t.done)) {
        const meta = el("span", "meta");
        if (t.time) meta.appendChild(el("span", "time", t.time));
        if (r.length && !t.done) {
          const inCal = t.calKey === calKey(t);
          const b = el("span", "bellmini" + (inCal ? " ok" : " todo")); b.innerHTML = BELL;
          b.append(inCal ? " Đã gửi sang Lịch, nhắc trước " + r.join(", ") : " Chưa vào Lịch, chưa có chuông");
          meta.appendChild(b);
        }
        if (t.note) meta.appendChild(el("span", "note", t.note.length > 80 ? t.note.slice(0, 80) + "…" : t.note));
        body.appendChild(meta);
      }
      body.onclick = () => openEdit(t.id);
      const st = el("button", "star" + (t.star ? " on" : "")); st.innerHTML = t.star ? STAR : STAR_O;
      st.setAttribute("aria-label", t.star ? "Bỏ đánh dấu quan trọng" : "Đánh dấu quan trọng");
      st.onclick = () => put(t.id, strip({ ...t, star: !t.star }));
      li.append(c, body, st);
      ul.appendChild(li);
    }
  }

  function renderWeek(mon) {
    const box = $("viewWeek"); box.textContent = "";
    const t = today();
    for (let i = 0; i < 7; i++) {
      const day = addDays(mon, i), d = parse(day), list = forDay(day);
      const row = el("button", "wrow" + (day === t ? " today" : ""));
      row.setAttribute("aria-label", "Xem " + longDate(day) + ", " + list.length + " việc");
      const dd = el("span", "d"); dd.append(el("span", "l", DOW_S[d.getDay()]), el("span", "n", d.getDate()));
      const ul = el("ul");
      if (!list.length) ul.appendChild(el("li", "none", "Chưa có việc"));
      for (const x of list.slice(0, 5)) {
        const li = el("li", x.done ? "dn" : "");
        li.append(el("span", "tm", x.time || "·"), el("span", "tx", x.title));
        ul.appendChild(li);
      }
      if (list.length > 5) ul.appendChild(el("li", "none", "và " + (list.length - 5) + " việc nữa"));
      row.append(dd, ul);
      row.onclick = () => { selected = day; setView("day"); };
      box.appendChild(row);
    }
  }

  function renderMonth(d) {
    const g = $("mgrid"); g.textContent = "";
    ["T2", "T3", "T4", "T5", "T6", "T7", "CN"].forEach((h) => g.appendChild(el("div", "mh", h)));
    const first = ymd(new Date(d.getFullYear(), d.getMonth(), 1));
    let day = mondayOf(first);
    const t = today();
    for (let i = 0; i < 42; i++) {
      const dd = parse(day);
      if (i === 35 && dd.getMonth() !== d.getMonth()) break;
      const list = forDay(day), done = list.filter((x) => x.done).length;
      const c = el("button", "mc" + (dd.getMonth() !== d.getMonth() ? " out" : "") + (day === t ? " today" : "") + (day === selected ? " sel" : ""));
      c.setAttribute("aria-label", longDate(day) + ", " + list.length + " việc, " + done + " đã xong");
      c.appendChild(el("span", "n", dd.getDate()));
      if (list.length) {
        const cls = done === list.length ? " all" : (day < t ? " left" : "");
        c.appendChild(el("span", "c" + cls, done + "/" + list.length));
      }
      const thisDay = day;
      c.onclick = () => { selected = thisDay; setView("day"); };
      g.appendChild(c);
      day = addDays(day, 1);
    }
  }

  function setView(v) { view = v; write("so-viec-view", v); render(); window.scrollTo(0, 0); }
  document.querySelectorAll(".tab").forEach((b) => (b.onclick = () => setView(b.dataset.view)));

  $("prev").onclick = () => step(-1);
  $("next").onclick = () => step(1);
  function step(n) {
    if (view === "day") selected = addDays(selected, n);
    else if (view === "week") selected = addDays(selected, 7 * n);
    else { const d = parse(selected); selected = ymd(new Date(d.getFullYear(), d.getMonth() + n, 1)); }
    render();
  }
  $("todayBtn").onclick = () => { selected = today(); render(); };

  // ---------- add / edit ----------
  $("addForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const v = $("addInput").value.trim();
    if (!v) return;
    const time = $("addTime").value;
    const date = view === "day" ? selected : (view === "week" && mondayOf(selected) !== mondayOf(today()) ? selected : today());
    const id = newId();
    put(id, { title: v, date, time, note: "", done: false, star: false, r1d: settings.remindDefault, r1h: settings.remindDefault, createdAt: Date.now() });
    $("addInput").value = ""; $("addTime").value = "";
    const nt = tasks.get(id);
    if ((nt.r1d || nt.r1h) && dueAt(nt) > new Date()) {
      showToast((view !== "day" ? "Đã thêm vào ngày " + shortDate(date) + ". " : "") + "Bấm để có chuông nhắc:", () => downloadIcs([{ id, ...tasks.get(id) }], "viec-" + date + ".ics"), "Thêm vào Lịch", 9000);
    } else if (view !== "day") showToast("Đã thêm vào ngày " + shortDate(date));
  });
  $("carryBtn").onclick = () => {
    const t = today();
    for (const [id, x] of tasks) if (!x.done && x.date < t) tasks.set(id, { ...x, date: t });
    save(); render(); showToast("Đã chuyển sang hôm nay");
  };

  function openEdit(id) {
    const t = tasks.get(id); if (!t) return;
    editing = id;
    $("eTitle").value = t.title; $("eDate").value = t.date; $("eTime").value = t.time || "";
    $("eNote").value = t.note || ""; $("eStar").checked = !!t.star;
    $("eR1d").checked = !!t.r1d; $("eR1h").checked = !!t.r1h;
    updateHint();
    $("editScrim").hidden = false; $("eTitle").focus();
  }
  function updateHint() { $("eRemindHint").hidden = !!$("eTime").value; }
  $("eTime").addEventListener("input", updateHint);
  function closeEdit() { $("editScrim").hidden = true; editing = null; }
  function formTask() {
    const t = tasks.get(editing);
    return { ...t, title: $("eTitle").value.trim() || t.title, date: $("eDate").value || t.date, time: $("eTime").value,
      note: $("eNote").value.trim(), star: $("eStar").checked, r1d: $("eR1d").checked, r1h: $("eR1h").checked };
  }
  $("eCancel").onclick = closeEdit;
  $("editForm").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!tasks.get(editing)) return closeEdit();
    const nt = formTask(), old = tasks.get(editing);
    put(editing, nt); closeEdit();
    if (nt.date !== old.date) showToast("Đã chuyển việc sang ngày " + shortDate(nt.date));
  });
  $("eDelete").onclick = () => {
    const id = editing, t = tasks.get(id); closeEdit();
    if (!t) return;
    remove(id);
    showToast("Đã xoá “" + (t.title.length > 30 ? t.title.slice(0, 30) + "…" : t.title) + "”", () => put(id, t));
  };
  $("eCal").onclick = () => {
    const nt = formTask();
    put(editing, nt);
    if (!nt.r1d && !nt.r1h) { showToast("Hãy bật ít nhất một lần nhắc."); return; }
    if (dueAt(nt) <= new Date()) { showToast("Giờ của việc này đã qua nên không nhắc được nữa."); return; }
    downloadIcs([{ id: editing, ...nt }], "viec-" + nt.date + ".ics");
  };

  for (const s of ["editScrim", "menuScrim"]) $(s).addEventListener("click", (e) => { if (e.target === $(s)) $(s).hidden = true; });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { $("editScrim").hidden = true; $("menuScrim").hidden = true; } });

  // ---------- calendar file (.ics) with alarms 1 day and 1 hour before ----------
  const icsEsc = (s) => String(s).replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");
  const utc = (d) => d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + "T" + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + "00Z";
  function fold(line) {
    const out = []; let cur = "";
    for (const ch of line) { if (new TextEncoder().encode(cur + ch).length > 73) { out.push(cur); cur = " " + ch; } else cur += ch; }
    out.push(cur); return out.join("\r\n");
  }
  function buildIcs(list) {
    const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//So viec moi ngay//VI", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
    const stamp = utc(new Date());
    for (const t of list) {
      const start = dueAt(t), end = new Date(start.getTime() + 30 * 60000);
      L.push("BEGIN:VEVENT", "UID:" + t.id + "@so-viec", "DTSTAMP:" + stamp, "DTSTART:" + utc(start), "DTEND:" + utc(end),
        fold("SUMMARY:" + icsEsc(t.title)));
      if (t.note) L.push(fold("DESCRIPTION:" + icsEsc(t.note)));
      if (t.r1d) L.push("BEGIN:VALARM", "ACTION:DISPLAY", fold("DESCRIPTION:" + icsEsc("Ngày mai: " + t.title)), "TRIGGER:-P1D", "END:VALARM");
      if (t.r1h) L.push("BEGIN:VALARM", "ACTION:DISPLAY", fold("DESCRIPTION:" + icsEsc("1 giờ nữa: " + t.title)), "TRIGGER:-PT1H", "END:VALARM");
      L.push("END:VEVENT");
    }
    L.push("END:VCALENDAR");
    return L.join("\r\n") + "\r\n";
  }
  const calKey = (t) => [t.date, t.time || "", t.title, t.r1d ? 1 : 0, t.r1h ? 1 : 0].join("|");
  function markInCal(list) {
    for (const t of list) { const cur = tasks.get(t.id); if (cur) tasks.set(t.id, { ...cur, calKey: calKey(cur) }); }
    save(); render();
  }
  const b64url = (str) => { const bytes = new TextEncoder().encode(str); let bin = ""; bytes.forEach((b) => (bin += String.fromCharCode(b))); return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  async function downloadIcs(list, name) {
    const ics = buildIcs(list);
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const file = new File([blob], name, { type: "text/calendar" });
    if (isIOS) {
      // App mở từ màn hình chính không tự mở được file lịch, nên mở một trang trong Safari để iPhone hỏi "Thêm tất cả" vào app Lịch.
      // Nội dung nằm sau dấu #, không gửi lên máy chủ nào.
      const a = el("a"); a.href = "lich.html#" + b64url(ics); a.target = "_blank"; a.rel = "noopener";
      document.body.appendChild(a); a.click(); a.remove();
      markInCal(list);
      return;
    }
    if (navigator.canShare && /Android/.test(navigator.userAgent) && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: "Thêm vào lịch" }); markInCal(list); return; } catch (e) { if (e && e.name === "AbortError") return; }
    }
    const a = el("a"); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    markInCal(list);
    showToast("Đã tải file lịch. Mở file đó để thêm vào lịch.");
  }
  $("mCalAll").onclick = () => {
    const now = new Date();
    const list = [...tasks.entries()].map(([id, t]) => ({ id, ...t })).filter((t) => !t.done && (t.r1d || t.r1h) && dueAt(t) > now);
    if (!list.length) { showToast("Chưa có việc sắp tới nào bật nhắc."); return; }
    downloadIcs(list, "so-viec-sap-toi.ics");
  };

  // ---------- notifications while the app is open or in the background ----------
  function notifSupported() { return "Notification" in window; }
  function updateNotifUI() {
    if (!notifSupported()) { $("notifState").textContent = "Máy này không hỗ trợ thông báo từ app. Hãy dùng lịch điện thoại ở trên."; $("mNotif").hidden = true; return; }
    const p = Notification.permission;
    $("mNotif").hidden = p !== "default";
    $("notifState").textContent = p === "granted" ? "Thông báo đã bật: khi app đang mở hoặc chạy nền, app cũng nhắc bạn."
      : p === "denied" ? "Thông báo đang bị chặn. Bạn có thể bật lại trong cài đặt trình duyệt." : "Khi app đang mở hoặc chạy nền, app cũng có thể hiện thông báo.";
  }
  $("mNotif").onclick = async () => { try { await Notification.requestPermission(); } catch {} updateNotifUI(); checkReminders(); };
  async function notify(title, body, tag) {
    try {
      const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
      if (reg) await reg.showNotification(title, { body, tag, icon: "icon-192.png", badge: "icon-192.png" });
      else new Notification(title, { body, tag });
    } catch {}
  }
  function checkReminders() {
    if (!notifSupported() || Notification.permission !== "granted") return;
    const now = Date.now();
    let changed = false;
    for (const [id, t] of tasks) {
      if (t.done) continue;
      const due = dueAt(t).getTime();
      const checks = [[t.r1d, due - 864e5, "Ngày mai", "1d"], [t.r1h, due - 36e5, "1 giờ nữa", "1h"], [true, due, "Đến giờ", "0"]];
      if (!t.time) checks.pop();
      for (const [on, at, word, k] of checks) {
        const key = id + "|" + t.date + "|" + (t.time || "") + "|" + k;
        if (!on || fired[key] || now < at || now - at > 2 * 36e5) continue;
        fired[key] = now; changed = true;
        notify(word + ": " + t.title, (t.time ? t.time + ", " : "") + longDate(t.date), key);
      }
    }
    if (changed) {
      for (const k of Object.keys(fired)) if (now - fired[k] > 30 * 864e5) delete fired[k];
      write(FIRED_KEY, fired);
    }
  }
  setInterval(checkReminders, 30000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { checkReminders(); render(); } });

  // ---------- menu, backup ----------
  $("menuBtn").onclick = () => { updateNotifUI(); $("mDefault").checked = settings.remindDefault; $("menuScrim").hidden = false; };
  $("mClose").onclick = () => ($("menuScrim").hidden = true);
  $("mDefault").onchange = () => { settings.remindDefault = $("mDefault").checked; write(SET_KEY, settings); };
  $("mExport").onclick = () => {
    const data = JSON.stringify({ app: "so-viec", version: 1, exportedAt: new Date().toISOString(), tasks: Object.fromEntries(tasks) }, null, 1);
    const blob = new Blob([data], { type: "application/json" });
    const a = el("a"); a.href = URL.createObjectURL(blob); a.download = "so-viec-sao-luu-" + today() + ".json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    showToast("Đã lưu file sao lưu");
  };
  $("mImport").onclick = () => $("importFile").click();
  $("importFile").onchange = async () => {
    const f = $("importFile").files[0]; $("importFile").value = "";
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (!j || j.app !== "so-viec" || typeof j.tasks !== "object") throw 0;
      let n = 0;
      for (const [id, t] of Object.entries(j.tasks)) {
        if (!t || typeof t.title !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(t.date)) continue;
        const cur = tasks.get(id);
        if (!cur || (t.updatedAt || t.createdAt || 0) >= (cur.updatedAt || cur.createdAt || 0)) { tasks.set(id, t); n++; }
      }
      save(); render(); $("menuScrim").hidden = true;
      showToast("Đã mở " + n + " việc từ file");
    } catch { showToast("File này không phải file sao lưu của Sổ việc."); }
  };

  // ---------- toast ----------
  let toastTimer;
  function showToast(text, undo, label, ms) {
    $("toastText").textContent = text;
    const u = $("toastUndo"); u.hidden = !undo; u.textContent = label || "Hoàn tác";
    u.onclick = () => { undo && undo(); $("toast").hidden = true; };
    $("toast").hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { $("toast").hidden = true; }, ms || 5000);
  }

  // ---------- install + offline ----------
  let deferred = null;
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; if (!standalone) { $("installBanner").hidden = false; $("installBtn").hidden = false; } });
  $("installBtn").onclick = async () => { if (!deferred) return; deferred.prompt(); try { await deferred.userChoice; } catch {} deferred = null; $("installBanner").hidden = true; };
  window.addEventListener("appinstalled", () => { $("installBanner").hidden = true; showToast("Đã cài app"); });
  if (isIOS && !standalone && !read("so-viec-ios-hint-off", false)) {
    $("installBanner").hidden = false;
    $("installText").textContent = "Để cài app: bấm nút Chia sẻ của Safari, rồi chọn \"Thêm vào MH chính\".";
    $("installBtn").textContent = "Đã hiểu";
    $("installBtn").onclick = () => { write("so-viec-ios-hint-off", true); $("installBanner").hidden = true; };
  }
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }

  // roll over at midnight
  let lastToday = today();
  setInterval(() => { const t = today(); if (t !== lastToday) { if (selected === lastToday) selected = t; lastToday = t; render(); } }, 60000);

  render();
  checkReminders();
})();
