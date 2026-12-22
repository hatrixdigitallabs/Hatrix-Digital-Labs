(() => {
  "use strict";
  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!calm) root.classList.add("motion");

  $("#year").textContent = new Date().getFullYear();

  /* ---------- Shared: is this element on screen? ---------- */
  const watch = (el, onChange) => new IntersectionObserver(([en]) => onChange(en.isIntersecting)).observe(el);
  let paused = false;

  /* ---------- Hero title: words rise one after another ---------- */
  if (!calm) {
    const title = $("#heroTitle");
    const words = title.textContent.trim().split(/\s+/);
    title.textContent = "";
    words.forEach((word, i) => {
      const outer = document.createElement("span"), inner = document.createElement("span");
      outer.className = "w";
      inner.textContent = word;
      inner.style.setProperty("--i", i);
      outer.append(inner);
      title.append(outer, " ");
    });
  }

  /* ---------- Hero deck: the finder brings its product to the front ---------- */
  const hero = $("#hero");
  const deck = $("#deck");
  const cards = $$("img", deck);
  const picks = $$("#finder a").slice(0, cards.length);
  let front = 0;
  const bringForward = (next) => {
    picks.forEach((a, i) => a.classList.toggle("is-active", i === next));
    if (next === front) return;
    front = next;
    cards.forEach((card, i) => {
      const was = +card.style.getPropertyValue("--d");
      const now = (i - next + cards.length) % cards.length;
      if (now <= was || calm) { card.style.setProperty("--d", now); return; }
      // Cards sent to the back swing off the front first, then fade in behind the others.
      card.classList.add("is-leaving");
      clearTimeout(card.timer);
      card.timer = setTimeout(() => {
        card.classList.add("is-reset");
        card.classList.remove("is-leaving");
        card.style.setProperty("--d", (i - front + cards.length) % cards.length);
        card.offsetWidth; // apply the jump before turning transitions back on
        card.classList.remove("is-reset");
      }, 480);
    });
  };
  bringForward(0);
  picks.forEach((a, i) => {
    a.addEventListener("pointerenter", () => bringForward(i));
    a.addEventListener("focus", () => bringForward(i));
    // The progress line above each item is the timer.
    a.addEventListener("animationend", (e) => { if (e.animationName === "fill") bringForward((i + 1) % picks.length); });
  });

  /* ---------- Hero background: hill-country ridges ---------- */
  const canvas = $("#hills");
  const ctx = canvas.getContext("2d");
  const RIDGES = 15;
  let W = 0, H = 0, clock = 0, last = 0, running = false, heroOn = true;
  let mx = .7, my = .5, tx = .7, ty = .5;
  const sizeHills = () => {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    W = hero.clientWidth; H = hero.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const drawHills = () => {
    ctx.clearRect(0, 0, W, H);
    const step = Math.max(12, W / 110);
    for (let r = 0; r < RIDGES; r++) {
      const depth = r / (RIDGES - 1); // 0 far, 1 near
      const base = H * (.3 + depth * .74);
      const amp = 22 + depth * 58;
      const t = clock * (.05 + depth * .11);
      ctx.beginPath();
      ctx.moveTo(-step, H + 4);
      for (let x = -step; x <= W + step; x += step) {
        const u = x / 1000;
        const near = Math.exp(-(((x / W - mx) * 3.2) ** 2)) * Math.exp(-(((base / H - my) * 3) ** 2));
        const y = base - near * 46
          + Math.sin(u * 3.1 + r * 1.7 + t) * amp * .6
          + Math.sin(u * 7.3 - r * .9 + t * 1.4) * amp * .28
          + Math.sin(u * 1.3 + r * .5 - t * .6) * amp * .5;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W + step, H + 4);
      ctx.closePath();
      ctx.fillStyle = `rgb(${6 + depth * 5} ${32 + depth * 24} ${41 + depth * 27})`;
      ctx.fill();
      ctx.strokeStyle = `rgb(140 232 214 / ${(.1 + depth * .2).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  };
  const frame = (now) => {
    if (paused || !heroOn || document.hidden) { running = false; return; }
    clock += Math.min(now - last, 50) / 1000 * 3;
    last = now;
    mx += (tx - mx) * .05; my += (ty - my) * .05;
    drawHills();
    requestAnimationFrame(frame);
  };
  const runHills = () => {
    if (running || calm) return;
    running = true; last = performance.now();
    requestAnimationFrame(frame);
  };
  new ResizeObserver(() => { sizeHills(); drawHills(); }).observe(hero);
  watch(hero, (on) => { heroOn = on; hero.classList.toggle("is-off", !on); if (on) runHills(); });
  document.addEventListener("visibilitychange", runHills);
  if (!calm && matchMedia("(hover: hover)").matches) {
    hero.addEventListener("pointermove", (e) => {
      const b = hero.getBoundingClientRect();
      tx = (e.clientX - b.left) / b.width; ty = (e.clientY - b.top) / b.height;
      if (paused) return;
      deck.style.setProperty("--tx", (tx * 2 - 1).toFixed(3));
      deck.style.setProperty("--ty", (ty * 2 - 1).toFixed(3));
    });
  }

  /* ---------- One button stops everything that moves by itself ---------- */
  const pauseBtn = $("#pauseBtn");
  pauseBtn.hidden = calm;
  pauseBtn.addEventListener("click", () => {
    paused = !paused;
    root.classList.toggle("paused", paused);
    pauseBtn.textContent = paused ? "Play motion" : "Pause motion";
    runHills();
  });

  /* ---------- Products: opening one panel closes the others ---------- */
  const products = $$(".product");
  const openPanel = (panel) => products.forEach((p) => {
    p.classList.toggle("is-open", p === panel);
    $(".product__tab", p).setAttribute("aria-expanded", String(p === panel));
  });
  products.forEach((p) => $(".product__tab", p).addEventListener("click", () => {
    openPanel(p);
    $("h3", p).focus({ preventScroll: true }); // the tab is hidden now, so keep keyboard users in place
  }));
  // Links such as #nextpos open their panel, from this page or from outside.
  const openFromHash = (hash) => {
    const panel = products.find((p) => "#" + p.id === hash);
    if (panel) openPanel(panel);
  };
  openPanel(products[0]);
  openFromHash(location.hash);
  root.classList.add("has-panels");
  document.addEventListener("click", (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (link) openFromHash(link.hash);
  });
  addEventListener("hashchange", () => openFromHash(location.hash));

  /* ---------- Everything tied to scroll position, once per frame ---------- */
  const header = $("#top");
  const nav = $("#nav");
  const steps = $("#steps");
  const stepItems = $$("li", steps);
  let lastY = scrollY, queued = false;
  const onScroll = () => {
    queued = false;
    const y = scrollY, vh = innerHeight;
    const s = steps.getBoundingClientRect();

    header.classList.toggle("is-solid", y > hero.offsetHeight - 80 || nav.classList.contains("is-open"));
    if (Math.abs(y - lastY) > 6) {
      header.classList.toggle("is-away", y > lastY && y > 200 && !nav.classList.contains("is-open"));
      lastY = y;
    }
    const p = calm ? 1 : clamp((vh * .85 - s.top) / (vh * .4));
    steps.style.setProperty("--p", p.toFixed(4));
    stepItems.forEach((li, i) => li.classList.toggle("is-on", p > i / stepItems.length + .02));
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  onScroll();

  /* ---------- Reveal on scroll ---------- */
  if (!calm) {
    const targets = $$(".head, .product,.offline__head > *, .net > *, .split > div:first-child, .services > div, .steps li, .free li, .faq details, .form");
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      en.target.classList.add("is-in");
      // Hand the element back to its own hover transitions.
      setTimeout(() => en.target.classList.remove("rv", "is-in"), 1600);
    }), { rootMargin: "0px 0px -8% 0px" });
    targets.forEach((el) => {
      const i = [...el.parentElement.children].indexOf(el);
      el.classList.add("rv");
      el.style.setProperty("--dl", Math.min(i, 6) * .07 + "s");
      io.observe(el);
    });
  }

  /* ---------- Offline demo ---------- */
  const net = $("#net"), wire = $("#wire"), sales = $("#sales"), netSwitch = $("#netSwitch");
  const GOODS = [["Milk powder", "1,250"], ["Rice 5 kg", "1,480"], ["Laundry soap", "99"], ["Ginger beer 1 L", "380"], ["Ceylon tea 200 g", "640"], ["Coconut oil", "890"], ["Notebook", "220"]];
  let online = true, total = 24, waiting = 0, cloud = 24, item = 3, netOn = false;
  const paint = () => { $("#nTotal").textContent = total; $("#nWait").textContent = waiting; $("#nCloud").textContent = cloud; };
  const send = () => {
    const arrive = () => { cloud++; paint(); };
    if (calm) { arrive(); return; }
    const dot = document.createElement("i");
    wire.append(dot);
    setTimeout(() => { dot.remove(); arrive(); }, 750);
  };
  const sell = () => {
    const [name, price] = GOODS[item++ % GOODS.length];
    const li = document.createElement("li"), n = document.createElement("span"), b = document.createElement("b");
    n.textContent = name; b.textContent = "Rs " + price;
    li.className = "is-new";
    li.append(n, b);
    sales.prepend(li);
    while (sales.children.length > 4) sales.lastElementChild.remove();
    total++;
    if (online && !waiting) send(); else waiting++;
    paint();
  };
  const drain = () => {
    if (!online || !waiting) return;
    waiting--; send(); paint();
    setTimeout(drain, 220);
  };
  netSwitch.addEventListener("click", () => {
    online = !online;
    netSwitch.setAttribute("aria-checked", String(online));
    $("#netState").textContent = online ? "on" : "off";
    net.classList.toggle("is-offline", !online);
    if (calm && !online) { sell(); sell(); }
    setTimeout(drain, 450);
  });
  watch(net, (on) => { netOn = on; });
  if (!calm) setInterval(() => { if (netOn && !paused && !document.hidden) sell(); }, 1900);

  /* ---------- Mobile menu ---------- */
  const menuBtn = $("#menuBtn");
  const setMenu = (open) => {
    nav.classList.toggle("is-open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.textContent = open ? "Close" : "Menu";
    queue();
  };
  menuBtn.addEventListener("click", () => setMenu(!nav.classList.contains("is-open")));
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !nav.classList.contains("is-open")) return;
    setMenu(false);
    menuBtn.focus();
  });

  /* ---------- Demo buttons pre-select their product in the form ---------- */
  const form = $("#demoForm");
  document.querySelectorAll("[data-product]").forEach((a) => {
    a.addEventListener("click", () => { form.elements.product.value = a.dataset.product; });
  });
  // Links from the product sites: /?product=NextPOS#demo
  const wanted = new URLSearchParams(location.search).get("product");
  if ([...form.elements.product.options].some((o) => o.value === wanted)) form.elements.product.value = wanted;

  /* ---------- Demo form (sent to worker/index.js) ---------- */
  const status = $("#formStatus");
  const submitBtn = $("button[type=submit]", form);
  const checks = {
    name: (v) => v.length > 1,
    email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
  };
  const showError = (input, invalid) => {
    if (invalid) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
    $(`#${input.id}Err`).hidden = !invalid;
  };
  const setStatus = (text, isError = false) => {
    status.classList.toggle("is-error", isError);
    status.textContent = text;
  };

  form.addEventListener("input", (e) => { if (checks[e.target.name]) showError(e.target, false); });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (submitBtn.disabled) return;

    const invalid = Object.keys(checks)
      .map((key) => form.elements[key])
      .filter((input) => {
        const bad = !checks[input.name](input.value.trim());
        showError(input, bad);
        return bad;
      });
    setStatus("");
    if (invalid.length) { invalid[0].focus(); return; }

    submitBtn.disabled = true;
    setStatus("Sending…");
    let code = 0;
    try {
      const res = await fetch("/api/enquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      code = res.status;
    } catch { /* offline or blocked: handled below */ }
    submitBtn.disabled = false;

    if (code === 200) {
      form.reset();
      setStatus("Thanks, we've got your request. We'll email you to arrange a time.");
      return;
    }
    // Keep what they typed so they can try again.
    setStatus(
      code === 429 ? "Too many requests. Please wait a minute and try again."
      : code === 400 ? "Please check your name and email, then try again."
      : "Your request wasn't sent. Please try again in a few minutes, or email us.",
      true,
    );
  });
})();
