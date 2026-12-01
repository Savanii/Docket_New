(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const people = q => fetch("/api/employees?q=" + encodeURIComponent(q)).then(r => r.ok ? r.json() : []);

  // Dropdowns: app switcher, notifications, account menu
  const toggles = [[$("#appsBtn"), $("#switcher")], ...$$(".topbar .menu").map(m => [$("button", m), m])];
  toggles.forEach(([btn, panel]) => btn && btn.addEventListener("click", e => {
    e.stopPropagation();
    const open = !panel.classList.contains("open");
    toggles.forEach(([b, p]) => { p.classList.remove("open"); b && b.setAttribute("aria-expanded", false); });
    panel.classList.toggle("open", open);
    btn.setAttribute("aria-expanded", open);
  }));
  toggles.forEach(([, panel]) => panel && panel.addEventListener("click", e => e.stopPropagation()));
  document.addEventListener("click", () => toggles.forEach(([b, p]) => { if (p) { p.classList.remove("open"); b && b.setAttribute("aria-expanded", false); } }));
  document.addEventListener("keydown", e => { if (e.key === "Escape") document.body.click(); });

  // Org chart: drag a person from the side list onto a level.
  $$("[data-drag-emp]").forEach(card => card.addEventListener("dragstart", e => {
    e.dataTransfer.setData("text/plain", card.dataset.dragEmp);
    e.dataTransfer.effectAllowed = "copy";
  }));
  $$("[data-drop-node]").forEach(zone => {
    zone.addEventListener("dragover", e => { e.preventDefault(); zone.classList.add("drop-on"); });
    zone.addEventListener("dragleave", () => zone.classList.remove("drop-on"));
    zone.addEventListener("drop", async e => {
      e.preventDefault(); zone.classList.remove("drop-on");
      const body = new URLSearchParams({ action: "add_member", node_id: zone.dataset.dropNode,
        employee_id: e.dataTransfer.getData("text/plain"), _csrf: $("meta[name=csrf-token]").content });
      await fetch(location.href, { method: "POST", body });
      location.reload();
    });
  });
  // Filter the side list
  const empFilter = $("#empFilter");
  empFilter && empFilter.addEventListener("input", () => {
    const q = empFilter.value.toLowerCase();
    $$("[data-drag-emp]").forEach(c => c.hidden = q && !c.textContent.toLowerCase().includes(q));
  });

  // Org chart: scroll (left/right + synced top bar), drag-to-pan, and +/- zoom controls.
  const orgScroll = $("#orgScroll"), orgStage = $("#orgStage"), orgCanvas = $("#orgCanvas");
  if (orgScroll && orgStage && orgCanvas) {
    const MIN_ZOOM = 0.3, MAX_ZOOM = 1.6, STEP_ZOOM = 0.1;
    const zoomKey = "orgZoom:" + location.pathname;
    const scrollKey = "orgScroll:" + location.pathname;
    const btnOut = $("#orgZoomOut"), btnIn = $("#orgZoomIn"), btnReset = $("#orgZoomReset"), btnFit = $("#orgZoomFit");
    const btnLeft = $("#orgScrollLeft"), btnRight = $("#orgScrollRight");
    const topScroll = $("#orgTopScroll"), topScrollInner = $("#orgTopScrollInner");

    let scale = parseFloat(sessionStorage.getItem(zoomKey) || "1");
    if (!Number.isFinite(scale) || scale < MIN_ZOOM || scale > MAX_ZOOM) scale = 1;
    let syncingScroll = false;

    const updateScrollControls = () => {
      const hasHoriz = orgScroll.scrollWidth > orgScroll.clientWidth + 2;
      if (topScroll && topScrollInner) {
        topScroll.hidden = !hasHoriz;
        topScrollInner.style.width = orgScroll.scrollWidth + "px";
        if (!syncingScroll) topScroll.scrollLeft = orgScroll.scrollLeft;
      }
      if (btnLeft) btnLeft.disabled = !hasHoriz || orgScroll.scrollLeft <= 1;
      if (btnRight) btnRight.disabled = !hasHoriz || (orgScroll.scrollLeft + orgScroll.clientWidth >= orgScroll.scrollWidth - 1);
    };

    const syncStage = () => {
      orgStage.style.width = Math.ceil(orgCanvas.offsetWidth * scale) + "px";
      orgStage.style.height = Math.ceil(orgCanvas.offsetHeight * scale) + "px";
      updateScrollControls();
    };

    const updateButtons = () => {
      if (btnReset) btnReset.textContent = Math.round(scale * 100) + "%";
      if (btnOut) btnOut.disabled = scale <= MIN_ZOOM + 0.001;
      if (btnIn) btnIn.disabled = scale >= MAX_ZOOM - 0.001;
      updateScrollControls();
    };

    const setZoom = (nextScale, anchor) => {
      const clamped = Math.round(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextScale)) * 100) / 100;
      const prevScale = scale;
      const vpRect = orgScroll.getBoundingClientRect();
      const ax = anchor ? anchor.clientX : vpRect.left + vpRect.width / 2;
      const ay = anchor ? anchor.clientY : vpRect.top + vpRect.height / 2;
      const prevStage = orgStage.getBoundingClientRect();
      const ux = (ax - prevStage.left) / prevScale;
      const uy = (ay - prevStage.top) / prevScale;

      scale = clamped;
      orgCanvas.style.transform = `scale(${scale})`;
      syncStage();
      updateButtons();
      sessionStorage.setItem(zoomKey, String(scale));

      const nextStage = orgStage.getBoundingClientRect();
      orgScroll.scrollLeft += (ux * scale) - (ax - nextStage.left);
      orgScroll.scrollTop += (uy * scale) - (ay - nextStage.top);
      updateScrollControls();
    };

    orgCanvas.style.transform = `scale(${scale})`;
    syncStage();
    updateButtons();

    try {
      const savedPos = JSON.parse(sessionStorage.getItem(scrollKey) || "null");
      if (savedPos && typeof savedPos.left === "number") {
        orgScroll.scrollLeft = savedPos.left;
        orgScroll.scrollTop = savedPos.top || 0;
        updateScrollControls();
      }
    } catch (_) {}

    window.addEventListener("beforeunload", () => {
      sessionStorage.setItem(scrollKey, JSON.stringify({ left: orgScroll.scrollLeft, top: orgScroll.scrollTop }));
    });

    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(syncStage).observe(orgCanvas);
      new ResizeObserver(updateScrollControls).observe(orgScroll);
    }
    window.addEventListener("resize", updateScrollControls);

    orgScroll.addEventListener("scroll", () => {
      if (syncingScroll) return;
      syncingScroll = true;
      if (topScroll) topScroll.scrollLeft = orgScroll.scrollLeft;
      updateScrollControls();
      syncingScroll = false;
    });
    topScroll && topScroll.addEventListener("scroll", () => {
      if (syncingScroll) return;
      syncingScroll = true;
      orgScroll.scrollLeft = topScroll.scrollLeft;
      updateScrollControls();
      syncingScroll = false;
    });

    btnLeft && btnLeft.addEventListener("click", () => orgScroll.scrollBy({ left: -Math.max(240, orgScroll.clientWidth * 0.45), behavior: "smooth" }));
    btnRight && btnRight.addEventListener("click", () => orgScroll.scrollBy({ left: Math.max(240, orgScroll.clientWidth * 0.45), behavior: "smooth" }));
    btnOut && btnOut.addEventListener("click", () => setZoom(scale - STEP_ZOOM));
    btnIn && btnIn.addEventListener("click", () => setZoom(scale + STEP_ZOOM));
    btnReset && btnReset.addEventListener("click", () => setZoom(1));
    btnFit && btnFit.addEventListener("click", () => {
      const natW = orgCanvas.offsetWidth, natH = orgCanvas.offsetHeight;
      if (!natW || !natH) return;
      const availW = Math.max(200, orgScroll.clientWidth - 4);
      const availH = Math.max(200, orgScroll.clientHeight - 4);
      setZoom(Math.min(1, availW / natW, availH / natH));
      orgScroll.scrollTo({ left: 0, top: 0 });
    });

    // Ctrl+Wheel zooms; Shift+Wheel (or Wheel when no vertical scroll) scrolls left/right
    orgScroll.addEventListener("wheel", e => {
      if (e.ctrlKey) {
        e.preventDefault();
        setZoom(scale + (e.deltaY < 0 ? STEP_ZOOM : -STEP_ZOOM), e);
        return;
      }
      const hasHoriz = orgScroll.scrollWidth > orgScroll.clientWidth + 2;
      const noVert = orgScroll.scrollHeight <= orgScroll.clientHeight + 2;
      if (hasHoriz && (e.shiftKey || (noVert && Math.abs(e.deltaY) > Math.abs(e.deltaX)))) {
        e.preventDefault();
        orgScroll.scrollLeft += e.deltaY;
      }
    }, { passive: false });

    // Drag empty background inside orgScroll to pan smoothly left/right/up/down
    let pan = null;
    orgScroll.addEventListener("mousedown", e => {
      if (e.button !== 0) return;
      if (e.target.closest(".org-box, button, a, input, select, textarea, summary, label, form")) return;
      pan = { x: e.clientX, y: e.clientY, left: orgScroll.scrollLeft, top: orgScroll.scrollTop };
      orgScroll.classList.add("is-panning");
    });
    window.addEventListener("mousemove", e => {
      if (!pan) return;
      orgScroll.scrollLeft = pan.left - (e.clientX - pan.x);
      orgScroll.scrollTop = pan.top - (e.clientY - pan.y);
    });
    window.addEventListener("mouseup", () => {
      if (!pan) return;
      pan = null;
      orgScroll.classList.remove("is-panning");
    });
  }

  // Employee pickers: <input data-emp> gets live suggestions; the value is the employee ID.
  let pickerId = 0;
  function wirePicker(input) {
    if (input.dataset.wired) return;
    input.dataset.wired = 1;
    const dl = document.createElement("datalist");
    dl.id = "emp-dl-" + (++pickerId);
    input.setAttribute("list", dl.id);
    input.after(dl);
    input.addEventListener("input", debounce(async () => {
      const q = input.value.trim();
      if (q.length < 2) return;
      const list = await people(q);
      dl.innerHTML = list.map(p => `<option value="${esc(p.id)}">${esc(p.name)} — ${esc(p.designation)}, ${esc(p.department)}</option>`).join("");
    }, 200));
  }
  $$("input[data-emp]").forEach(wirePicker);

  // Repeaters: <div data-repeater> with a <template>, [data-add] and [data-remove] buttons.
  $$("[data-repeater]").forEach(rep => {
    const tpl = $("template", rep), body = $("[data-rows]", rep), max = +rep.dataset.max || 999;
    const renumber = () => $$("[data-row]", body).forEach((row, i) => $$(".rownum", row).forEach(n => n.textContent = i + 1));
    const wire = row => {
      $$("input[data-emp]", row).forEach(wirePicker);
      $$("[data-switch]", row).forEach(applySwitch);
    };
    $("[data-add]", rep)?.addEventListener("click", () => {
      if ($$("[data-row]", body).length >= max) { alert("Maximum " + max + " rows."); return; }
      const frag = tpl.content.cloneNode(true);
      const row = frag.querySelector("[data-row]");
      body.appendChild(frag);
      wire(row); renumber();
      row.querySelector("input,select")?.focus();
    });
    body.addEventListener("click", e => {
      const btn = e.target.closest("[data-remove]");
      if (!btn) return;
      const rows = $$("[data-row]", body);
      if (rows.length <= (+rep.dataset.min || 0)) return;
      btn.closest("[data-row]").remove(); renumber();
    });
    renumber();
  });

  // Show/hide parts of a row from a select: <select data-switch="scope-selector"> + [data-when="value"] in the scope.
  function applySwitch(sel) {
    const scope = sel.closest(sel.dataset.switch) || document;
    const run = () => $$("[data-when]", scope).forEach(el => {
      if (el.closest(sel.dataset.switch) !== scope && scope !== document) return;
      const show = el.dataset.when.split(",").includes(sel.value);
      el.hidden = !show;  // hide only: rows post parallel arrays, disabled fields would shift them
    });
    if (!sel.dataset.switchWired) { sel.addEventListener("change", run); sel.dataset.switchWired = 1; }
    run();
  }
  $$("[data-switch]").forEach(applySwitch);

  // Yes/no blocks: reveal the note when Yes is chosen.
  $$("[data-need]").forEach(block => {
    const run = () => { const yes = $("input[value='1']", block).checked; $$("[data-if-yes]", block).forEach(el => el.hidden = !yes); };
    $$("input[type=radio]", block).forEach(r => r.addEventListener("change", run));
    run();
  });
})();
