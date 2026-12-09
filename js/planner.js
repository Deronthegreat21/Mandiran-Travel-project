(() => {
  const $ = s => document.querySelector(s);
  const KEY = "mandiran-planner";
  const money = n => "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = () => Math.random().toString(36).slice(2, 10);

  const PRESETS = {
    essentials: ["Passport", "Phone charger", "Travel adapter", "Wallet & cards", "Medication", "Toiletries", "Travel insurance docs"],
    beach: ["Swimwear", "Sunscreen", "Sunglasses", "Sun hat", "Flip-flops", "Beach towel"],
    cold: ["Warm jacket", "Thermal layers", "Gloves", "Beanie", "Wool socks", "Lip balm"],
    hiking: ["Hiking boots", "Daypack", "Water bottle", "Rain jacket", "First-aid kit", "Snacks"],
  };

  const blank = () => ({ name: "", start: "", end: "", budget: 0, itinerary: [], expenses: [], packing: [] });
  let state;
  try { state = { ...blank(), ...JSON.parse(localStorage.getItem(KEY)) }; } catch { state = blank(); }

  const save = () => localStorage.setItem(KEY, JSON.stringify(state));

  // ---- Nav toggle ----
  const toggle = $(".nav-toggle"), links = $(".nav-links");
  toggle.addEventListener("click", () => toggle.setAttribute("aria-expanded", links.classList.toggle("open")));

  // ---- Trip meta ----
  const nameIn = $("#trip-name"), startIn = $("#trip-start"), endIn = $("#trip-end");
  function bindMeta() {
    nameIn.value = state.name; startIn.value = state.start; endIn.value = state.end;
    $("#budget-limit").value = state.budget || "";
  }
  nameIn.addEventListener("input", () => { state.name = nameIn.value; save(); });
  startIn.addEventListener("change", () => { state.start = startIn.value; endIn.min = startIn.value; save(); renderMeta(); });
  endIn.addEventListener("change", () => { state.end = endIn.value; save(); renderMeta(); });

  function renderMeta() {
    const cd = $("#countdown");
    if (!state.start) { cd.textContent = "Set your dates to start the countdown."; return; }
    const day = 86400000;
    const now = new Date(); now.setHours(0, 0, 0, 0);
    const start = new Date(state.start + "T00:00");
    const diff = Math.round((start - now) / day);
    const len = state.end ? Math.round((new Date(state.end + "T00:00") - start) / day) + 1 : null;
    const lenTxt = len && len > 0 ? ` · ${len} day${len > 1 ? "s" : ""}` : "";
    cd.textContent = diff > 0 ? `✈️ ${diff} day${diff > 1 ? "s" : ""} to go${lenTxt}`
      : diff === 0 ? `✈️ You leave today!${lenTxt}` : `🌍 Trip underway or complete${lenTxt}`;
  }

  // ---- Itinerary ----
  $("#itin-form").addEventListener("submit", e => {
    e.preventDefault();
    const f = e.target;
    state.itinerary.push({ id: uid(), date: f.date.value, time: f.time.value, title: f.title.value.trim(), place: f.place.value.trim() });
    const keepDate = f.date.value;
    f.reset(); f.date.value = keepDate; f.title.focus();
    save(); renderItinerary();
  });

  function renderItinerary() {
    const el = $("#itinerary");
    const items = [...state.itinerary].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    $("#itin-count").textContent = items.length ? `${items.length} plan${items.length > 1 ? "s" : ""}` : "";
    if (!items.length) { el.innerHTML = '<p class="empty">No plans yet. Add your first activity above.</p>'; return; }
    const byDay = items.reduce((acc, i) => ((acc[i.date] ||= []).push(i), acc), {});
    const startDate = state.start ? new Date(state.start + "T00:00") : null;
    el.innerHTML = Object.entries(byDay).map(([date, list]) => {
      const d = new Date(date + "T00:00");
      const dayNum = startDate ? Math.round((d - startDate) / 86400000) + 1 : null;
      const label = d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
      return `<div class="day">
        <h3>${dayNum && dayNum > 0 ? `<span class="day-num">Day ${dayNum}</span>` : ""}${label}</h3>
        <ul class="timeline">${list.map(i => `
          <li>
            <span class="time">${i.time || "—"}</span>
            <div><strong>${esc(i.title)}</strong>${i.place ? `<span class="muted"> · 📍 ${esc(i.place)}</span>` : ""}</div>
            <button class="icon-btn" data-del-itin="${i.id}" aria-label="Remove">✕</button>
          </li>`).join("")}</ul>
      </div>`;
    }).join("");
  }

  // ---- Budget ----
  $("#budget-limit").addEventListener("input", e => { state.budget = parseFloat(e.target.value) || 0; save(); renderBudget(); });
  $("#expense-form").addEventListener("submit", e => {
    e.preventDefault();
    const f = e.target;
    state.expenses.push({ id: uid(), label: f.label.value.trim(), cat: f.cat.value, amount: parseFloat(f.amount.value) || 0 });
    f.label.value = ""; f.amount.value = ""; f.label.focus();
    save(); renderBudget();
  });

  function renderBudget() {
    const spent = state.expenses.reduce((s, x) => s + x.amount, 0);
    const limit = state.budget;
    const pct = limit ? Math.min(100, (spent / limit) * 100) : 0;
    const fill = $("#meter-fill");
    fill.style.width = pct + "%";
    fill.classList.toggle("over", limit && spent > limit);
    fill.classList.toggle("warn", limit && spent <= limit && pct >= 80);
    $("#budget-summary").innerHTML = limit
      ? `<strong>${money(spent)}</strong> of ${money(limit)} · ${spent > limit ? `<span class="bad">${money(spent - limit)} over</span>` : `${money(limit - spent)} left`}`
      : `<strong>${money(spent)}</strong> planned. Set a total budget to track it.`;

    const cats = state.expenses.reduce((a, x) => ((a[x.cat] = (a[x.cat] || 0) + x.amount), a), {});
    $("#cat-bars").innerHTML = Object.entries(cats).sort((a, b) => b[1] - a[1]).map(([c, v]) => `
      <div class="cat-bar"><span>${c}</span><div class="bar"><i style="width:${spent ? (v / spent) * 100 : 0}%"></i></div><span>${money(v)}</span></div>`).join("");

    $("#expenses").innerHTML = state.expenses.length ? state.expenses.map(x => `
      <li><span>${esc(x.label)} <span class="tag">${x.cat}</span></span><span>${money(x.amount)} <button class="icon-btn" data-del-exp="${x.id}" aria-label="Remove">✕</button></span></li>`).join("")
      : '<li class="empty">No expenses yet.</li>';
  }

  // ---- Packing ----
  $("#pack-form").addEventListener("submit", e => {
    e.preventDefault();
    addItems([e.target.item.value.trim()]);
    e.target.reset(); e.target.item.focus();
  });
  document.querySelectorAll("[data-preset]").forEach(b => b.addEventListener("click", () => addItems(PRESETS[b.dataset.preset])));

  function addItems(names) {
    const have = new Set(state.packing.map(p => p.name.toLowerCase()));
    names.filter(n => n && !have.has(n.toLowerCase())).forEach(n => state.packing.push({ id: uid(), name: n, done: false }));
    save(); renderPacking();
  }

  function renderPacking() {
    const done = state.packing.filter(p => p.done).length;
    $("#pack-count").textContent = state.packing.length ? `${done}/${state.packing.length} packed` : "";
    $("#packing").innerHTML = state.packing.length ? state.packing.map(p => `
      <li class="${p.done ? "done" : ""}">
        <label><input type="checkbox" data-pack="${p.id}" ${p.done ? "checked" : ""}> ${esc(p.name)}</label>
        <button class="icon-btn" data-del-pack="${p.id}" aria-label="Remove">✕</button>
      </li>`).join("") : '<li class="empty">Nothing yet. Try a quick-add set.</li>';
  }

  // ---- Delegated actions ----
  document.addEventListener("click", e => {
    const t = e.target;
    const del = (key, list, render) => {
      if (t.dataset[key]) { state[list] = state[list].filter(x => x.id !== t.dataset[key]); save(); render(); }
    };
    del("delItin", "itinerary", renderItinerary);
    del("delExp", "expenses", renderBudget);
    del("delPack", "packing", renderPacking);
  });
  document.addEventListener("change", e => {
    const id = e.target.dataset.pack;
    if (!id) return;
    const item = state.packing.find(p => p.id === id);
    item.done = e.target.checked; save(); renderPacking();
  });

  // ---- Export / print / reset ----
  $("#export-btn").addEventListener("click", () => {
    const lines = [`${state.name || "My trip"}`, state.start ? `${state.start} → ${state.end || "?"}` : "", "", "ITINERARY"];
    [...state.itinerary].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
      .forEach(i => lines.push(`  ${i.date} ${i.time || "     "}  ${i.title}${i.place ? " @ " + i.place : ""}`));
    lines.push("", "BUDGET");
    state.expenses.forEach(x => lines.push(`  ${x.label} (${x.cat}): ${money(x.amount)}`));
    const spent = state.expenses.reduce((s, x) => s + x.amount, 0);
    lines.push(`  Total: ${money(spent)}${state.budget ? " of " + money(state.budget) : ""}`, "", "PACKING");
    state.packing.forEach(p => lines.push(`  [${p.done ? "x" : " "}] ${p.name}`));
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: (state.name || "trip-plan").replace(/\W+/g, "-").toLowerCase() + ".txt" });
    a.click();
    URL.revokeObjectURL(a.href);
  });
  $("#print-btn").addEventListener("click", () => window.print());
  $("#reset-btn").addEventListener("click", () => {
    if (!confirm("Clear your whole trip plan? This can't be undone.")) return;
    state = blank(); save(); renderAll();
    toast("Plan cleared.");
  });

  let tt;
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(tt); tt = setTimeout(() => t.classList.remove("show"), 3000);
  }

  function renderAll() { bindMeta(); renderMeta(); renderItinerary(); renderBudget(); renderPacking(); }
  renderAll();
})();
