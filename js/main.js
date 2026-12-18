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
  const stackEl = $("#stack");
  let stackNear = false;
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([en]) => { stackNear = en.isIntersecting; }, { rootMargin: "200px 0px" }).observe(stackEl);
  }
  function updateStack() {
    if (reduceMotion || innerWidth <= 900) {
      cards.forEach((c) => { c.style.removeProperty("--scale"); c.style.removeProperty("--dim"); });
      return;
    }
    if (!stackNear) return;
    // Read every position first, then write, so the browser lays out only once per frame.
    const rects = cards.map((c) => c.getBoundingClientRect());
    cards.forEach((card, i) => {
      const n = rects[i + 1];
      if (!n) return;
      const r = rects[i];
      const p = Math.min(Math.max((r.bottom - n.top) / r.height, 0), 1);
      card.style.setProperty("--scale", (1 - p * 0.07).toFixed(4));
      card.style.setProperty("--dim", (p * 0.14).toFixed(3));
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
  const tints = $$(".mesh__tint");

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
    root.style.setProperty("--accent", `var(--${key})`);
    tints.forEach((t) => t.classList.toggle("is-on", t.dataset.tint === key));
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

  // The auto-advance loop only runs while the hero is on screen and the tab is visible.
  let heroVisible = true, looping = false;
  function loop(now) {
    if (!heroVisible || document.hidden) { looping = false; return; }
    if (paused) {
      startedAt = now - elapsed;
    } else {
      elapsed = now - startedAt;
      const p = Math.min(elapsed / DURATION, 1);
      progress.style.transform = `scaleX(${p.toFixed(4)})`;
      if (p >= 1) show(current + 1);
    }
    requestAnimationFrame(loop);
  }
  function startLoop() {
    if (looping || reduceMotion) return;
    looping = true;
    startedAt = performance.now() - elapsed;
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
    document.addEventListener("visibilitychange", () => { if (!document.hidden) startLoop(); });
    startLoop();
  } else {
    progress.parentElement.hidden = true;
  }

  /* ---------- NextPOS product tour (tabs + gentle auto-advance while in view) ---------- */
  const npTour = $("#npTour");
  if (npTour) {
    const npTabs = $$("[data-shot]", $(".np-tour__tabs", npTour));
    const npShots = $$("img[data-shot]", npTour);
    let npIndex = 0, npTimer = 0, npVisible = false, npHold = false;
    const npShow = (i) => {
      npIndex = (i + npTabs.length) % npTabs.length;
      const key = npTabs[npIndex].dataset.shot;
      npTabs.forEach((t, j) => { t.setAttribute("aria-selected", String(j === npIndex)); t.tabIndex = j === npIndex ? 0 : -1; });
      npShots.forEach((img) => img.classList.toggle("is-active", img.dataset.shot === key));
    };
    const npSchedule = () => {
      clearInterval(npTimer);
      if (reduceMotion || !npVisible || npHold) return;
      npTimer = setInterval(() => npShow(npIndex + 1), 4500);
    };
    npTabs.forEach((t, i) => {
      t.addEventListener("click", () => { npShow(i); npHold = true; npSchedule(); });
      t.addEventListener("keydown", (e) => {
        const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!d) return;
        e.preventDefault(); npShow(npIndex + d); npTabs[npIndex].focus(); npHold = true; npSchedule();
      });
    });
    npShow(0);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([en]) => {
        npVisible = en.isIntersecting;
        npTour.classList.toggle("is-paused", !npVisible);
        if (npVisible) npShots.forEach((img) => { img.loading = "eager"; });
        npSchedule();
      }, { threshold: 0.35 }).observe(npTour);
    }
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

  /* ---------- Pause looping animations in sections that are off screen ---------- */
  const hero = $("#hero");
  if ("IntersectionObserver" in window) {
    const pauser = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        en.target.classList.toggle("is-paused", !en.isIntersecting);
        if (en.target === hero) {
          heroVisible = en.isIntersecting;
          if (heroVisible) startLoop();
        }
      });
    });
    [hero, $(".marquee"), $("#products"), $("#why"), $("#custom"), $("#demo")].forEach((el) => el && pauser.observe(el));

    /* ---------- Highlight the nav link for the section in view ---------- */
    const navLinks = $$('.nav__links a[href^="#"]:not(.btn)');
    const sections = navLinks.map((a) => $(a.getAttribute("href"))).filter(Boolean);
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        navLinks.forEach((a) => a.classList.toggle("is-active", a.getAttribute("href") === "#" + en.target.id));
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    sections.forEach((s) => spy.observe(s));
    new IntersectionObserver(([en]) => {
      if (en.isIntersecting) navLinks.forEach((a) => a.classList.remove("is-active"));
    }, { rootMargin: "-45% 0px -50% 0px" }).observe(hero);

    /* ---------- Count-up numbers ---------- */
    const counters = $$("[data-count]");
    const counterIO = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        counterIO.unobserve(en.target);
        if (reduceMotion) return;
        const el = en.target, end = +el.dataset.count, t0 = performance.now(), dur = 1400;
        const tick = (now) => {
          const p = Math.min((now - t0) / dur, 1);
          el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3)));
          if (p < 1) requestAnimationFrame(tick);
        };
        el.textContent = "0";
        requestAnimationFrame(tick);
      });
    }, { threshold: 0.6 });
    counters.forEach((c) => counterIO.observe(c));
  }

  onScroll();

  if (!finePointer || reduceMotion) return;

  /* ---------- 3D tilt + cursor glow in the hero (one update per frame) ---------- */
  const stage = $("#stage");
  const win = $(".window", stage);
  const glow = $("#cursorGlow");
  let px = 0, py = 0, pending = false;
  const applyPointer = () => {
    pending = false;
    const h = hero.getBoundingClientRect();
    const r = stage.getBoundingClientRect();
    glow.style.setProperty("--gx", (px - h.left).toFixed(0) + "px");
    glow.style.setProperty("--gy", (py - h.top).toFixed(0) + "px");
    const x = (px - (r.left + r.width / 2)) / r.width;
    const y = (py - (r.top + r.height / 2)) / r.height;
    win.style.setProperty("--ry", (x * 8).toFixed(2) + "deg");
    win.style.setProperty("--rx", (-y * 6).toFixed(2) + "deg");
  };
  hero.addEventListener("pointermove", (e) => {
    px = e.clientX; py = e.clientY;
    if (!pending) { pending = true; requestAnimationFrame(applyPointer); }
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
