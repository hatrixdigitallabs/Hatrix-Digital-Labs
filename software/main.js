(() => {
  "use strict";
  const root = document.documentElement;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  /* ---------- Year ---------- */
  const year = $("#year");
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- Split headings into words ---------- */
  $$(".split").forEach((el) => {
    let i = 0;
    const wrap = (node) => {
      const frag = document.createDocumentFragment();
      node.childNodes.forEach((child) => {
        if (child.nodeType === 3) {
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
            const s = document.createElement("span");
            s.className = "w"; s.style.setProperty("--wi", i++); s.textContent = part;
            frag.appendChild(s);
          });
        } else if (child.nodeName === "BR") {
          frag.appendChild(child.cloneNode());
        } else {
          // keep inline elements (e.g. <em>) but split their words too
          const clone = child.cloneNode(false);
          clone.appendChild(wrap(child));
          clone.querySelectorAll(".w").length || clone.classList.add("w");
          frag.appendChild(clone);
        }
      });
      return frag;
    };
    const frag = wrap(el);
    el.textContent = "";
    el.appendChild(frag);
  });

  /* ---------- Nav + progress ---------- */
  const nav = $("#nav");
  const bar = $("#scrollProgress");
  let ticking = false;
  const onScroll = () => {
    nav.classList.toggle("is-scrolled", window.scrollY > 24);
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`;
    updateStack();
    ticking = false;
  };
  window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener("resize", () => requestAnimationFrame(onScroll));

  const toggle = $("#navToggle");
  const links = $("#navLinks");
  const setMenu = (open) => {
    links.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  };
  toggle.addEventListener("click", () => setMenu(!links.classList.contains("is-open")));
  links.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });

  /* ---------- Reveal ---------- */
  const revealTargets = $$(".reveal, .stack-card");
  if ("IntersectionObserver" in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add("is-visible"); io.unobserve(en.target); }
      });
    }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
    revealTargets.forEach((el) => {
      if (el.classList.contains("reveal") && el.parentElement) {
        const sibs = [...el.parentElement.children].filter((c) => c.classList.contains("reveal"));
        el.style.transitionDelay = Math.min(sibs.indexOf(el), 5) * 80 + "ms";
      }
      io.observe(el);
    });
  } else {
    revealTargets.forEach((el) => el.classList.add("is-visible"));
  }

  /* ---------- Sticky stack: scale cards as the next one covers them ---------- */
  const cards = $$(".stack-card");
  function updateStack() {
    if (reduceMotion || innerWidth <= 900) {
      cards.forEach((c) => { c.style.removeProperty("--scale"); c.style.removeProperty("--dim"); });
      return;
    }
    cards.forEach((card, i) => {
      const next = cards[i + 1];
      if (!next) return;
      const r = card.getBoundingClientRect();
      const n = next.getBoundingClientRect();
      const p = Math.min(Math.max((r.bottom - n.top) / r.height, 0), 1);
      card.style.setProperty("--scale", (1 - p * 0.07).toFixed(4));
      card.style.setProperty("--dim", (1 - p * 0.12).toFixed(4));
    });
  }

  /* ---------- Product showcase ---------- */
  const tabs = $$(".showcase__tabs [data-tab]");
  const screens = $$(".screen");
  const words = $$(".rotator__word");
  const urlEl = $("#winUrl b");
  const indicator = $("#tabIndicator");
  const progress = $("#progress");
  const toastA = $("#toastA"), toastB = $("#toastB");

  const DATA = {
    clinic: { url: "app.clinicdesk.lk", a: ["Appointment booked", "Dr. Silva · 11:30 AM"], b: ["SMS reminder sent", "to 38 patients"] },
    car:    { url: "app.rentcardesk.lk", a: ["New booking", "Honda Vezel · 3 days"], b: ["Vehicle returned", "CAB-4521 · no damage"] },
    pos:    { url: "app.easypos.lk", a: ["Payment received", "LKR 3,390 · Card"], b: ["Low stock alert", "Fresh Lime · 6 left"] },
    travel: { url: "explore-srilanka.lk", a: ["Trip saved", "Ella → Nuwara Eliya"], b: ["Hotel confirmed", "Nuwara Eliya · 2 nights"] },
  };
  const DURATION = 5200;
  let current = 0, startedAt = performance.now(), paused = false, elapsed = 0;

  function moveIndicator() {
    const t = tabs[current];
    indicator.style.left = t.offsetLeft + "px";
    indicator.style.width = t.offsetWidth + "px";
  }

  function setToast(el, [title, sub]) {
    el.classList.add("is-swapping");
    setTimeout(() => {
      $("strong", el).textContent = title;
      $("small", el).textContent = sub;
      el.classList.remove("is-swapping");
    }, 320);
  }

  function show(i, first = false) {
    const prev = current;
    current = (i + tabs.length) % tabs.length;
    const key = tabs[current].dataset.tab;
    const d = DATA[key];

    tabs.forEach((t, n) => t.setAttribute("aria-selected", String(n === current)));
    screens.forEach((s) => s.classList.toggle("is-active", s.dataset.screen === key));
    urlEl.textContent = d.url;
    root.style.setProperty("--accent", `var(--${key === "car" ? "car" : key})`);
    moveIndicator();

    if (!first && prev !== current) {
      const old = words[prev];
      old.classList.remove("is-active");
      old.classList.add("is-leaving");
      setTimeout(() => old.classList.remove("is-leaving"), 700);
      setToast(toastA, d.a);
      setTimeout(() => setToast(toastB, d.b), 180);
    }
    words.forEach((w, n) => { if (n === current) w.classList.add("is-active"); });
    startedAt = performance.now();
    elapsed = 0;
  }

  function loop(now) {
    if (paused) {
      startedAt = now - elapsed;
    } else {
      elapsed = now - startedAt;
      const p = Math.min(elapsed / DURATION, 1);
      progress.style.width = p * 100 + "%";
      if (p >= 1) show(current + 1);
    }
    requestAnimationFrame(loop);
  }

  tabs.forEach((t, i) => t.addEventListener("click", () => show(i)));
  $(".showcase__tabs").addEventListener("keydown", (e) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    show(current + (e.key === "ArrowRight" ? 1 : -1));
    tabs[current].focus();
  });
  window.addEventListener("resize", moveIndicator);
  document.fonts && document.fonts.ready.then(moveIndicator);

  const showcase = $("#showcase");
  show(0, true);
  if (!reduceMotion) {
    showcase.addEventListener("pointerenter", () => { paused = true; });
    showcase.addEventListener("pointerleave", () => { paused = false; });
    showcase.addEventListener("focusin", () => { paused = true; });
    showcase.addEventListener("focusout", () => { paused = false; });
    document.addEventListener("visibilitychange", () => { paused = document.hidden; });
    requestAnimationFrame(loop);
  } else {
    progress.parentElement.hidden = true;
  }

  /* ---------- "Request a demo" pre-selects product ---------- */
  $$("[data-product]").forEach((a) => {
    a.addEventListener("click", () => {
      const radio = $(`.pick input[value="${a.dataset.product}"]`);
      if (radio) radio.checked = true;
    });
  });

  /* ---------- Demo form (front-end only) ---------- */
  const form = $("#demoForm");
  const status = $("#formStatus");
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = form.elements.name, email = form.elements.email;
    const nameOk = name.value.trim().length > 1;
    const emailOk = emailRe.test(email.value.trim());
    name.closest(".field").classList.toggle("is-invalid", !nameOk);
    email.closest(".field").classList.toggle("is-invalid", !emailOk);
    status.classList.toggle("is-error", !(nameOk && emailOk));
    if (!(nameOk && emailOk)) { status.textContent = "Please add your name and a valid email."; return; }
    const product = form.elements.product.value;
    // TODO: connect to a backend / form service.
    status.textContent = `Thanks! We'll contact you soon about ${product}.`;
    form.reset();
  });
  form.addEventListener("input", (e) => { const f = e.target.closest(".field"); if (f) f.classList.remove("is-invalid"); });

  onScroll();

  if (!finePointer || reduceMotion) return;

  /* ---------- 3D tilt on the showcase window ---------- */
  const stage = $("#stage");
  const win = $(".window", stage);
  const hero = $("#hero");
  hero.addEventListener("pointermove", (e) => {
    const r = stage.getBoundingClientRect();
    const x = (e.clientX - (r.left + r.width / 2)) / r.width;
    const y = (e.clientY - (r.top + r.height / 2)) / r.height;
    win.style.setProperty("--ry", (x * 8).toFixed(2) + "deg");
    win.style.setProperty("--rx", (-y * 6).toFixed(2) + "deg");
  });
  hero.addEventListener("pointerleave", () => { win.style.setProperty("--ry", "0deg"); win.style.setProperty("--rx", "0deg"); });

  /* ---------- Spotlight tiles ---------- */
  $$(".tile.spot, .custom__list .spot").forEach((el) => {
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", e.clientX - r.left + "px");
      el.style.setProperty("--my", e.clientY - r.top + "px");
    });
  });

  /* ---------- Magnetic buttons ---------- */
  $$(".magnetic").forEach((btn) => {
    btn.addEventListener("pointermove", (e) => {
      const r = btn.getBoundingClientRect();
      const x = e.clientX - (r.left + r.width / 2);
      const y = e.clientY - (r.top + r.height / 2);
      btn.style.transform = `translate(${x * 0.2}px, ${y * 0.3}px)`;
    });
    btn.addEventListener("pointerleave", () => { btn.style.transform = ""; });
  });
})();
