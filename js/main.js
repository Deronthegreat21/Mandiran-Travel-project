(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const money = n => "$" + n.toLocaleString("en-US");
  const destById = id => DESTINATIONS.find(d => d.id === id);

  // ---- Mobile nav ----
  const toggle = $(".nav-toggle");
  const links = $(".nav-links");
  toggle.addEventListener("click", () => {
    const open = links.classList.toggle("open");
    toggle.setAttribute("aria-expanded", open);
  });
  $$(".nav-links a").forEach(a => a.addEventListener("click", () => links.classList.remove("open")));

  // ---- Destinations ----
  const grid = $("#dest-grid");
  const empty = $("#dest-empty");
  let region = "all";
  let query = "";

  function renderDestinations() {
    const q = query.trim().toLowerCase();
    const list = DESTINATIONS.filter(d =>
      (region === "all" || d.region === region) &&
      (!q || [d.name, d.country, d.region, ...d.tags].join(" ").toLowerCase().includes(q))
    );
    grid.innerHTML = list.map(d => `
      <article class="dest-card" style="--g1:${d.gradient[0]};--g2:${d.gradient[1]}">
        <div class="dest-art"><span>${d.emoji}</span></div>
        <div class="dest-body">
          <h3>${d.name}</h3>
          <p class="muted">${d.country}</p>
          <div class="tags">${d.tags.map(t => `<span class="tag">${t}</span>`).join("")}</div>
          <div class="dest-foot">
            <span>from <strong>${money(d.from)}</strong></span>
            <button class="btn btn-small btn-ghost" data-book="${d.id}">Enquire</button>
          </div>
        </div>
      </article>`).join("");
    empty.hidden = list.length > 0;
    $("#search-note").hidden = !q || !list.length;
    $("#search-term").textContent = query.trim();
  }

  $$(".chip").forEach(chip => chip.addEventListener("click", () => {
    $$(".chip").forEach(c => c.classList.remove("active"));
    chip.classList.add("active");
    region = chip.dataset.region;
    renderDestinations();
  }));

  $("#dest-list").innerHTML = DESTINATIONS.map(d => `<option value="${d.name}">`).join("");

  $("#search-form").addEventListener("submit", e => {
    e.preventDefault();
    query = $("#search-dest").value;
    region = "all";
    $$(".chip").forEach(c => c.classList.toggle("active", c.dataset.region === "all"));
    renderDestinations();
    const month = $("#search-month").value;
    if (month) $("[name=start]").value = month + "-01";
    $("[name=people]").value = parseInt($("#search-people").value, 10);
    $("#destinations").scrollIntoView({ behavior: "smooth" });
  });

  $$("#clear-search, #clear-search-2").forEach(b => b.addEventListener("click", () => {
    query = "";
    $("#search-dest").value = "";
    renderDestinations();
  }));

  // ---- Packages ----
  $("#pkg-grid").innerHTML = PACKAGES.map(p => {
    const d = destById(p.dest);
    return `
      <article class="pkg-card${p.featured ? " featured" : ""}">
        ${p.featured ? '<span class="badge">Most popular</span>' : ""}
        <p class="eyebrow">${p.tier} · ${p.nights} nights</p>
        <h3>${p.name}</h3>
        <p class="muted">${d.emoji} ${d.name}, ${d.country}</p>
        <ul class="checks">${p.includes.map(i => `<li>${i}</li>`).join("")}</ul>
        <p class="price">${money(p.price)} <span>per person</span></p>
        <button class="btn btn-block${p.featured ? "" : " btn-ghost"}" data-book="${p.dest}" data-pkg="${p.id}">Book this trip</button>
      </article>`;
  }).join("");

  // ---- Booking form ----
  const form = $("#booking-form");
  const destSel = $("#book-dest");
  const pkgSel = $("#book-pkg");
  const estimate = $("#estimate");
  const err = $("#form-error");

  destSel.innerHTML += DESTINATIONS.map(d => `<option value="${d.id}">${d.name}, ${d.country}</option>`).join("");

  function fillPackages() {
    const options = PACKAGES.filter(p => p.dest === destSel.value);
    pkgSel.innerHTML = '<option value="">Custom trip</option>' +
      options.map(p => `<option value="${p.id}">${p.name} (${p.nights} nights)</option>`).join("");
  }

  function updateEstimate() {
    const people = Math.max(1, parseInt(form.people.value, 10) || 1);
    const pkg = PACKAGES.find(p => p.id === pkgSel.value);
    const d = destById(destSel.value);
    if (!d) { estimate.hidden = true; return; }
    const each = pkg ? pkg.price : d.from;
    estimate.hidden = false;
    estimate.innerHTML = `Estimated ${pkg ? "" : "starting "}price: <strong>${money(each * people)}</strong> for ${people} traveller${people > 1 ? "s" : ""}`;
  }

  destSel.addEventListener("change", () => { fillPackages(); updateEstimate(); });
  pkgSel.addEventListener("change", updateEstimate);
  form.people.addEventListener("input", updateEstimate);

  document.addEventListener("click", e => {
    const btn = e.target.closest("[data-book]");
    if (!btn) return;
    destSel.value = btn.dataset.book;
    fillPackages();
    if (btn.dataset.pkg) pkgSel.value = btn.dataset.pkg;
    updateEstimate();
    $("#book").scrollIntoView({ behavior: "smooth" });
    setTimeout(() => form.name.focus({ preventScroll: true }), 600);
  });

  const today = new Date().toISOString().slice(0, 10);
  form.start.min = today;
  form.end.min = today;
  form.start.addEventListener("change", () => { form.end.min = form.start.value || today; });

  form.addEventListener("submit", e => {
    e.preventDefault();
    err.textContent = "";
    $$(".invalid", form).forEach(el => el.classList.remove("invalid"));
    const bad = $$("input, select", form).filter(el => !el.checkValidity());
    if (bad.length) {
      bad.forEach(el => el.classList.add("invalid"));
      err.textContent = "Please fill in the highlighted fields.";
      bad[0].focus();
      return;
    }
    if (form.end.value < form.start.value) {
      form.end.classList.add("invalid");
      err.textContent = "Your return date must be after your departure date.";
      return;
    }
    const data = Object.fromEntries(new FormData(form));
    const requests = JSON.parse(localStorage.getItem("mandiran-requests") || "[]");
    requests.push({ ...data, sentAt: new Date().toISOString() });
    localStorage.setItem("mandiran-requests", JSON.stringify(requests));
    showToast(`Thanks ${data.name.split(" ")[0]}! We'll send your ${destById(data.destination).name} proposal to ${data.email}.`);
    form.reset();
    fillPackages();
    estimate.hidden = true;
  });

  // ---- Toast ----
  let toastTimer;
  function showToast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 5000);
  }

  $("#year").textContent = new Date().getFullYear();
  renderDestinations();
})();
