(() => {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ---------- Year ---------- */
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- Nav: scrolled state + mobile menu ---------- */
  const nav = document.getElementById("nav");
  const onScroll = () => nav.classList.toggle("is-scrolled", window.scrollY > 20);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  const toggle = document.getElementById("navToggle");
  const links = document.getElementById("navLinks");
  const setMenu = (open) => {
    links.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  };
  toggle.addEventListener("click", () => setMenu(!links.classList.contains("is-open")));
  links.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });

  /* ---------- Reveal on scroll ---------- */
  const revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("is-visible"));
  }

  /* ---------- Count-up stats ---------- */
  const counters = document.querySelectorAll("[data-count]");
  const runCounter = (el) => {
    const target = Number(el.dataset.count);
    const suffix = el.dataset.suffix || "";
    if (reduceMotion) { el.textContent = target + suffix; return; }
    const duration = 1600;
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 4);
      el.textContent = Math.round(target * eased) + suffix;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  if ("IntersectionObserver" in window) {
    const cio = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) { runCounter(entry.target); cio.unobserve(entry.target); }
      });
    }, { threshold: 0.5 });
    counters.forEach((c) => cio.observe(c));
  } else {
    counters.forEach(runCounter);
  }

  /* ---------- Terminal typing ---------- */
  const typed = document.getElementById("typed");
  const lines = [
    { html: '<span class="t-prompt">❯</span> <span class="t-cmd">hatrix init your-next-big-idea</span>', type: true },
    { html: '<span class="t-dim">  ↳ scaffolding web · mobile · api · infra</span>' },
    { html: '<span class="t-ok">  ✓</span> design system generated <span class="t-dim">(42 components)</span>' },
    { html: '<span class="t-ok">  ✓</span> AI assistant wired <span class="t-dim">· tests 312/312 passing</span>' },
    { html: '<span class="t-prompt">❯</span> <span class="t-cmd">hatrix deploy --prod --global</span>', type: true },
    { html: '<span class="t-ok">  ✓</span> live in 14 regions <span class="t-dim">· p95</span> <span class="t-acc">48ms</span>' },
    { html: '<span class="t-acc">  ★ shipped.</span> <span class="t-dim">ready to scale.</span>' },
  ];

  const stripTags = (s) => s.replace(/<[^>]+>/g, "");
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function typeTerminal() {
    if (!typed) return;
    if (reduceMotion) { typed.innerHTML = lines.map((l) => l.html).join("\n"); return; }
    let done = "";
    for (const line of lines) {
      if (line.type) {
        const prefix = '<span class="t-prompt">❯</span> ';
        const text = stripTags(line.html).replace(/^❯\s*/, "");
        for (let i = 0; i <= text.length; i++) {
          typed.innerHTML = done + prefix + '<span class="t-cmd">' + text.slice(0, i) + "</span>";
          await sleep(28 + Math.random() * 40);
        }
        await sleep(350);
      } else {
        await sleep(420);
      }
      done += line.html + "\n";
      typed.innerHTML = done;
    }
    await sleep(4500);
    typed.innerHTML = "";
    typeTerminal();
  }
  // start when visible
  const term = document.querySelector(".terminal");
  if (term && "IntersectionObserver" in window) {
    const tio = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) { typeTerminal(); tio.disconnect(); }
    });
    tio.observe(term);
  } else {
    typeTerminal();
  }

  if (!finePointer || reduceMotion) return;

  /* ---------- Cursor glow ---------- */
  const glow = document.querySelector(".cursor-glow");
  let gx = 0, gy = 0, tx = 0, ty = 0;
  window.addEventListener("pointermove", (e) => { tx = e.clientX; ty = e.clientY; }, { passive: true });
  (function loop() {
    gx += (tx - gx) * 0.12;
    gy += (ty - gy) * 0.12;
    glow.style.transform = `translate(${gx - 260}px, ${gy - 260}px)`;
    requestAnimationFrame(loop);
  })();

  /* ---------- Card spotlight + tilt ---------- */
  document.querySelectorAll(".tilt").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      card.style.setProperty("--mx", x + "px");
      card.style.setProperty("--my", y + "px");
      const rx = ((y / r.height) - 0.5) * -4;
      const ry = ((x / r.width) - 0.5) * 4;
      card.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg)`;
    });
    card.addEventListener("pointerleave", () => { card.style.transform = ""; });
  });

  /* ---------- Magnetic buttons ---------- */
  document.querySelectorAll(".magnetic").forEach((btn) => {
    btn.addEventListener("pointermove", (e) => {
      const r = btn.getBoundingClientRect();
      const x = e.clientX - (r.left + r.width / 2);
      const y = e.clientY - (r.top + r.height / 2);
      btn.style.transform = `translate(${x * 0.18}px, ${y * 0.3}px)`;
    });
    btn.addEventListener("pointerleave", () => { btn.style.transform = ""; });
  });
})();

/* ---------- Contact form (front-end only) ---------- */
(() => {
  const form = document.getElementById("contactForm");
  if (!form) return;
  const status = document.getElementById("formStatus");
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    let ok = true;
    form.querySelectorAll(".field").forEach((field) => {
      const input = field.querySelector("input, textarea");
      const valid = input.type === "email" ? emailRe.test(input.value.trim()) : input.value.trim().length > 1;
      field.classList.toggle("is-invalid", !valid);
      if (!valid) ok = false;
    });

    status.classList.toggle("is-error", !ok);
    if (!ok) {
      status.textContent = "Please fill in your name, a valid email and a short message.";
      return;
    }

    // TODO: connect to a backend / form service (e.g. Formspree, API route).
    status.textContent = "Thanks! We'll be in touch within one business day.";
    form.reset();
  });

  form.addEventListener("input", (e) => {
    const field = e.target.closest(".field");
    if (field) field.classList.remove("is-invalid");
  });
})();
