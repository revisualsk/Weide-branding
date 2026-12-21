/*
 * Weihnachtsgruß · COME WORKS (built on the ReVisual Christmas greeting)
 * One shared timeline (requestAnimationFrame) drives the seal, the flap, the
 * envelope and the letter. The letter is the same element from the moment it
 * appears inside the envelope until it rests as the reading page: while it is
 * in the pocket, a clip-path computed from the envelope geometry hides the part
 * that is behind the front folds or under the lifting flap.
 */
(() => {
  const $ = (selector) => document.querySelector(selector);
  const experience = $(".experience");
  const stage = $(".stage");
  const opener = $(".open-envelope");
  const scene = $(".envelope-scene");
  const envelope = $(".envelope");
  const flap = $(".flap");
  const flapFront = $(".flap-front");
  const flapLining = $(".flap-lining");
  const flapShadow = $(".flap-shadow");
  const seal = $(".seal");
  const letterView = $(".letter-view");
  const letter = $(".letter");
  const wishTitle = $("#wish-title");
  const replay = $(".replay");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

  const PERSPECTIVE = 900; // matches .envelope { perspective }
  const REST_ROTATION = -3.2; // matches .envelope-scene rotateZ
  const FLAP_HEIGHT = 0.65; // matches .flap height
  const SEAL_TRANSFORM = "translate(-50%, -50%) translateZ(1px) rotate(5deg)"; // matches .seal
  // Lower edge of the flap, in flap box fractions (matches --shape).
  const FLAP_EDGE = [[0, .10], [.014, .20], [.04, .28], [.45, .92], [.48, .96], [.52, .96], [.55, .92], [.96, .28], [.986, .20], [1, .10]];
  // Upper outline of the three front folds together, in envelope fractions.
  const FOLD_EDGE = [[0, 0], [.4636, .4993], [.5, .46], [.5364, .4993], [1, 0]];
  const LETTER_IN_POCKET = 0.72; // letter width relative to the envelope
  const LETTER_REST = 0.12; // letter top inside the envelope, in envelope heights

  // Timeline, in milliseconds.
  // The seal stays whole on the flap tip and lifts with it. The letter is drawn out of the
  // pocket (letter up, envelope down) and stays behind the front folds until its lower edge
  // has fully cleared them; only then does it come forward to the reading position.
  const T = {
    straighten: [0, 520],
    sealPress: [0, 150],
    flap: [120, 940],
    letterVisible: 600, // the flap is past upright: the seal on it is out of sight
    letterRise: 900,
    letterFree: 2250,
    envelopeFade: [2250, 2900],
    end: 3000,
  };

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOut = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
  const seg = (t, [a, b], ease = easeInOut) => ease(clamp((t - a) / (b - a)));

  // Monotone cubic Hermite through points; optional starting slope.
  function spline(xs, ys, startSlope = 0) {
    const n = xs.length;
    const d = [];
    const m = new Array(n).fill(0);
    for (let i = 0; i < n - 1; i++) d[i] = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
    for (let i = 0; i < n - 1; i++) {
      if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
      const a = m[i] / d[i];
      const b = m[i + 1] / d[i];
      const h = a * a + b * b;
      if (h > 9) { const tau = 3 / Math.sqrt(h); m[i] = tau * a * d[i]; m[i + 1] = tau * b * d[i]; }
    }
    m[0] = startSlope;
    return (x) => {
      if (x <= xs[0]) return ys[0];
      if (x >= xs[n - 1]) return ys[n - 1];
      let i = 0;
      while (x > xs[i + 1]) i++;
      const h = xs[i + 1] - xs[i];
      const t = (x - xs[i]) / h;
      const t2 = t * t;
      const t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i]
        + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
    };
  }

  function piecewise(points, x) {
    if (x <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) {
      if (x <= points[i][0]) {
        const [x0, y0] = points[i - 1];
        const [x1, y1] = points[i];
        return x1 === x0 ? y1 : lerp(y0, y1, (x - x0) / (x1 - x0));
      }
    }
    return points[points.length - 1][1];
  }

  let state = "sealed";
  let frameId = 0;
  let replayTimer = 0;
  let plan = null;

  function readTilt() {
    return {
      x: parseFloat(opener.style.getPropertyValue("--tilt-x")) || 0,
      y: parseFloat(opener.style.getPropertyValue("--tilt-y")) || 0,
      lift: parseFloat(getComputedStyle(scene).getPropertyValue("--lift")) || 0,
    };
  }

  function resetTilt() {
    opener.style.removeProperty("--tilt-x");
    opener.style.removeProperty("--tilt-y");
    opener.style.removeProperty("--reflected-light");
  }

  function clearInline() {
    for (const el of [scene, flap, flapFront, flapLining, flapShadow, seal, letterView, letter, envelope]) {
      el.removeAttribute("style");
    }
  }

  function setState(next) {
    state = next;
    experience.dataset.state = next;
  }

  // Measure the resting letter and the envelope, then plan the motion in stage coordinates.
  function makePlan() {
    const tilt = readTilt();
    scene.style.transition = "none";
    scene.style.transform = "none";

    experience.dataset.state = "measure";
    const stageBox = stage.getBoundingClientRect();
    const viewBox = letterView.getBoundingClientRect();
    const letterBox = letter.getBoundingClientRect();
    experience.dataset.state = "opening";
    const envBox = envelope.getBoundingClientRect();

    const rel = (box) => ({
      x: box.left - stageBox.left,
      y: box.top - stageBox.top,
      w: box.width,
      h: box.height,
    });

    const view = rel(viewBox);
    const F = rel(letterBox);
    const E = rel(envBox);
    E.cx = E.x + E.w / 2;
    E.cy = E.y + E.h / 2;

    letterView.style.left = `${view.x}px`;
    letterView.style.top = `${view.y}px`;
    letterView.style.width = `${view.w}px`;

    const s0 = (LETTER_IN_POCKET * E.w) / F.w;
    const letterH0 = s0 * F.h;
    const viewportBottom = window.innerHeight - stageBox.top;

    // Envelope settles a little, then moves down while the letter is drawn up and out.
    // When the pull ends the letter's lower edge sits just above the lowest point of the
    // fold outline under its corners, so nothing of it is still inside the pocket.
    const settle = 0.04 * E.h;
    const cornerU = 0.5 - LETTER_IN_POCKET / 2;
    const foldAtCorner = piecewise(FOLD_EDGE, cornerU);
    const pullTop = F.y;
    const sink = Math.max(settle + 0.1 * E.h, pullTop + letterH0 + 10 - foldAtCorner * E.h - E.y);
    const exit = Math.max(0.5 * E.h, viewportBottom - (E.y + sink)) + 60;

    const envelopeY = spline([0, T.letterRise, T.letterFree, T.end], [0, settle, sink, sink + exit]);
    const envTop = (t) => E.y + envelopeY(t);
    const startTop = envTop(T.letterRise) + LETTER_REST * E.h;
    const letterY = spline([T.letterRise, T.letterFree, T.end], [startTop, pullTop, F.y], 0);

    return { tilt, E, F, s0, envelopeY, envTop, letterY };
  }

  function envelopeAt(t) {
    const { E, envelopeY } = plan;
    const k = lerp(1, .94, seg(t, [T.letterFree, T.end]));
    const w = E.w * k;
    const h = E.h * k;
    const cy = E.cy + envelopeY(t);
    return { x: E.cx - w / 2, y: cy - h / 2, w, h, k, cx: E.cx };
  }

  function clipPolygon(env, angle, L) {
    const toLocal = (X, Y) => `${((X - L.x) / L.s).toFixed(1)}px ${((Y - L.y) / L.s).toFixed(1)}px`;
    const xs = new Set();
    for (let i = 0; i <= 24; i++) xs.add(-0.1 + i * 0.05);
    FOLD_EDGE.forEach(([u]) => xs.add(u));

    let flapEdge = null;
    if (angle < 90) {
      const r = (angle * Math.PI) / 180;
      const flapH = FLAP_HEIGHT * env.h;
      flapEdge = FLAP_EDGE.map(([fx, fy]) => {
        const yl = fy * flapH;
        const z = yl * Math.sin(r);
        const scale = PERSPECTIVE / (PERSPECTIVE - z);
        const u = 0.5 + (fx - 0.5) * scale;
        xs.add(u);
        return [u, (yl * Math.cos(r) * scale) / env.h];
      });
    }

    const us = [...xs].sort((a, b) => a - b);
    const bottom = (u) => (u < 0 || u > 1 ? 0 : piecewise(FOLD_EDGE, u));
    const top = (u) => (flapEdge ? Math.min(piecewise(flapEdge, u), bottom(u)) : -40);
    const pts = [];
    for (const u of us) pts.push(toLocal(env.x + u * env.w, env.y + top(u) * env.h));
    for (let i = us.length - 1; i >= 0; i--) pts.push(toLocal(env.x + us[i] * env.w, env.y + bottom(us[i]) * env.h));
    return `polygon(${pts.join(",")})`;
  }

  function render(t) {
    const { tilt, E, F, s0, letterY } = plan;

    // Envelope: straightens, settles, then sinks and fades.
    const straight = seg(t, T.straighten);
    const rz = lerp(REST_ROTATION, 0, straight);
    const tx = lerp(tilt.x, 0, seg(t, [0, 400]));
    const ty = lerp(tilt.y, 0, seg(t, [0, 400]));
    const env = envelopeAt(t);
    const lift = lerp(tilt.lift, 0, seg(t, [0, 400]));
    scene.style.transform =
      `translateY(${(env.y + env.h / 2 - E.cy + lift).toFixed(2)}px) perspective(1050px) rotateX(${tx}deg) rotateY(${ty}deg) rotateZ(${rz}deg) scale(${env.k})`;
    scene.style.opacity = String(1 - seg(t, T.envelopeFade));

    // Seal: a light press, then it stays whole on the flap tip and lifts with the flap.
    const press = Math.sin(Math.PI * seg(t, T.sealPress, easeOut));
    seal.style.transform = `${SEAL_TRANSFORM} scale(${(1 - 0.03 * press).toFixed(4)})`;

    // Flap turns on its real top fold; light and shadow change with the angle.
    const angle = 180 * seg(t, T.flap, easeInOutSine);
    const r = (angle * Math.PI) / 180;
    flap.style.transform = `rotateX(${angle.toFixed(2)}deg)`;
    flapFront.style.filter = `brightness(${(1 - 0.18 * Math.sin(r)).toFixed(3)})`;
    flapLining.style.filter = `brightness(${(angle > 90 ? 0.62 + 0.38 * Math.sin(((angle - 90) / 90) * Math.PI / 2) : 0.6).toFixed(3)})`;
    flapShadow.style.setProperty("--flap-shadow", String(1 - clamp(angle / 55)));

    // Letter.
    if (t < T.letterVisible) {
      letter.style.visibility = "hidden";
      return;
    }
    letter.style.visibility = "visible";

    let s;
    let cx;
    let top;
    if (t < T.letterFree) {
      s = s0;
      cx = env.cx;
      top = t < T.letterRise ? env.y + LETTER_REST * env.h : letterY(t);
    } else {
      const free = seg(t, [T.letterFree, T.end]);
      s = lerp(s0, 1, free);
      cx = lerp(env.cx, F.x + F.w / 2, free);
      top = letterY(t);
    }
    const L = { x: cx - (F.w * s) / 2, y: top, s };
    letter.style.transform = `translate(${(L.x - F.x).toFixed(2)}px, ${(L.y - F.y).toFixed(2)}px) scale(${s.toFixed(4)})`;
    letter.style.clipPath = t < T.letterFree ? clipPolygon(env, angle, L) : "none";
  }

  function finish() {
    cancelAnimationFrame(frameId);
    clearInline();
    setState("open");
    letterView.inert = false;
    wishTitle.focus({ preventScroll: true });
    if (!reducedMotion.matches) startWriting();
  }

  function open() {
    if (state !== "sealed") return;
    window.clearTimeout(replayTimer);
    experience.classList.remove("is-replaying");
    opener.setAttribute("aria-expanded", "true");
    opener.setAttribute("aria-disabled", "true");

    if (reducedMotion.matches) {
      resetTilt();
      finish();
      return;
    }

    state = "opening";
    letterView.inert = true;
    // The entrance animations must not run again when the sealed view is hidden for measuring.
    experience.classList.add("is-entered");
    // If the entrance is still running, land it before measuring the envelope.
    envelope.getAnimations().forEach((animation) => animation.finish());
    plan = makePlan();
    resetTilt();
    render(0);

    const start = performance.now();
    const tick = (now) => {
      const t = now - start;
      if (t >= T.end) { finish(); return; }
      render(t);
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
  }

  // Handwriting: once the letter rests, its words are inked one after another, left to
  // right, as if being written on the paper. The text itself is in the page from the start
  // (and without JavaScript), so screen readers get it whole; only a mask on each word
  // changes. A tap on the letter finishes the writing at once.
  const WRITE = {
    text: 13, // ms per character
    heading: 26,
    word: 16, // pause between words
    block: 300, // pause between paragraphs
    lead: 200, // before the first stroke
  };
  const words = [];
  const blocks = [];
  let writing = null;

  for (const block of document.querySelectorAll("[data-write]")) {
    const first = words.length;
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const parts = node.data.split(/([ \t\n\r]+)/);
      if (parts.length === 1 && !parts[0].trim()) continue;
      const fragment = document.createDocumentFragment();
      for (const part of parts) {
        if (!part) continue;
        if (!part.trim()) { fragment.append(part); continue; }
        const word = document.createElement("span");
        word.className = "w";
        word.textContent = part;
        const kind = block.matches("h2, .signature") ? "heading" : "text";
        words.push({ el: word, chars: part.length, kind });
        fragment.append(word);
      }
      node.replaceWith(fragment);
    }
    blocks.push({ first, last: words.length - 1 });
  }

  // The COME WORKS logo under the signature is drawn in like the old flourish.
  const flourishPath = $(".flourish path") || $(".sign-logo");

  if (words.length) experience.classList.add("will-write");

  function startWriting() {
    if (!words.length) return;
    resetWriting();
    let t = WRITE.lead;
    const plan = [];
    blocks.forEach((block, b) => {
      if (b) t += WRITE.block;
      for (let i = block.first; i <= block.last; i++) {
        const word = words[i];
        const duration = Math.max(90, word.chars * WRITE[word.kind]);
        word.el.style.setProperty("--wt", `${t}ms`);
        word.el.style.setProperty("--wd", `${duration}ms`);
        plan.push({ word, start: t, end: t + duration });
        t += duration + WRITE.word;
      }
    });
    if (flourishPath) {
      flourishPath.style.setProperty("--wt", `${t + 80}ms`);
      t += 980;
    }
    writing = { plan, total: t, start: performance.now(), frame: 0, userScrolled: false, scrollAt: 0 };
    experience.classList.add("is-writing");
    window.addEventListener("wheel", noteScroll, { passive: true });
    window.addEventListener("touchstart", noteScroll, { passive: true });
    writing.frame = requestAnimationFrame(follow);
  }

  function noteScroll() {
    if (writing) writing.userScrolled = true;
  }

  // Nothing moves over the paper: this only tracks which word is being written, to end the
  // writing and to keep the line in view on small screens unless the reader scrolls.
  function follow(now) {
    if (!writing) return;
    const t = now - writing.start;
    if (t >= writing.total) { completeWriting(); return; }
    const step = writing.plan.find((item) => t < item.end);
    if (step && t >= step.start && !writing.userScrolled && now > writing.scrollAt) {
      const rect = step.word.el.getBoundingClientRect();
      if (rect.bottom > window.innerHeight - 28) {
        writing.scrollAt = now + 900;
        window.scrollBy({ top: rect.bottom - window.innerHeight * 0.62, behavior: "smooth" });
      }
    }
    writing.frame = requestAnimationFrame(follow);
  }

  function completeWriting() {
    if (!writing) return;
    cancelAnimationFrame(writing.frame);
    writing = null;
    window.removeEventListener("wheel", noteScroll);
    window.removeEventListener("touchstart", noteScroll);
    experience.classList.remove("is-writing");
    experience.classList.add("is-written");
  }

  function resetWriting() {
    if (writing) cancelAnimationFrame(writing.frame);
    writing = null;
    experience.classList.remove("is-writing", "is-written");
  }

  // Tree lights: positions of the real bulbs in assets/construction-tree.webp (percent x, y),
  // brightest first. Each gets its own rhythm so the tree twinkles rather than flashes.
  const BULBS = [49.34,49.84,53.29,50.11,54.54,30.93,57.11,37.09,52.90,37.75,56.36,40.55,54.83,34.53,56.46,34.25,61.63,44.96,60.79,49.23,65.65,50.77,52.71,44.29,56.15,48.25,60.43,35.76,56.40,36.21,52.84,41.18,47.11,49.80,54.53,41.34,58.00,38.40,53.07,45.10,63.70,49.11,57.16,46.23,55.93,45.66,60.46,50.86,52.48,50.63,53.54,29.93,58.60,36.45,59.39,37.87,58.09,45.46,59.46,31.71,55.35,33.89,50.94,34.20,60.38,46.59,64.55,51.51,59.57,51.16,48.30,43.77,57.88,39.69,48.86,41.21,59.17,39.91,63.03,45.80,58.93,46.06,65.29,48.08,51.29,50.15,62.95,51.82,56.97,37.78,48.16,40.86,44.39,49.62,50.44,50.60,55.01,36.65,59.64,36.87,64.22,41.88,43.83,45.58,66.09,45.80,57.92,32.58,43.99,49.06,44.92,50.02,63.89,52.33,47.34,53.01,58.49,28.69,54.01,44.13,42.64,50.83,45.67,51.87,50.81,33.32,55.64,41.77,64.54,42.86,50.57,52.76,61.25,35.29,59.04,43.41,46.70,44.25,44.77,46.63,54.57,49.89,53.54,51.97,65.19,52.65,59.95,40.99,67.67,48.79,62.76,49.50,45.67,54.33,55.33,29.07,56.64,32.93,59.57,33.53,58.45,37.69,62.10,38.65,62.92,45.06,50.04,54.16,58.86,37.33,58.04,38.96];
  const lights = $(".lights");
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < BULBS.length; i += 2) {
    const bulb = document.createElement("span");
    bulb.className = i / 2 < 20 ? "light glint" : "light";
    bulb.style.cssText = `--x:${BULBS[i]}%;--y:${BULBS[i + 1]}%;--s:${(1.9 + random() * 1.5).toFixed(2)}%;` +
      `--d:${(1.2 + random() * 2).toFixed(2)}s;--delay:${(-random() * 4).toFixed(2)}s;--g:${(2.6 + random() * 3).toFixed(2)}s`;
    fragment.append(bulb);
  }
  lights.append(fragment);

  // A missing photograph should leave clean paper, not a broken-image icon.
  const photo = $(".photo img");
  const hidePhoto = () => { $(".tree-row").hidden = true; };
  if (photo.complete && photo.naturalWidth === 0) hidePhoto();
  else photo.addEventListener("error", hidePhoto);

  // A missing signature logo simply disappears.
  const signLogo = $(".sign-logo");
  if (signLogo) {
    const hideSign = () => { signLogo.hidden = true; };
    if (signLogo.complete && signLogo.naturalWidth === 0) hideSign();
    else signLogo.addEventListener("error", hideSign, { once: true });
  }

  // Without the logo file, fall back to a set wordmark.
  const logo = $(".logo");
  const logoFallback = () => {
    const mark = document.createElement("span");
    mark.className = "wordmark";
    mark.textContent = "COME WORKS";
    logo.replaceWith(mark);
  };
  if (logo.complete && logo.naturalWidth === 0) logoFallback();
  else logo.addEventListener("error", logoFallback, { once: true });

  // Entrance starts once the fonts are in, so the headline does not jump mid-reveal.
  let entered = false;
  const enter = () => {
    if (entered) return;
    entered = true;
    experience.classList.add("is-ready");
  };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(enter, enter);
  window.setTimeout(enter, 1200);

  opener.addEventListener("click", open);
  letter.addEventListener("click", () => { if (writing) completeWriting(); });

  replay.addEventListener("click", () => {
    if (state !== "open") return;
    resetWriting();
    clearInline();
    setState("sealed");
    opener.setAttribute("aria-expanded", "false");
    opener.removeAttribute("aria-disabled");
    opener.focus({ preventScroll: true });
    if (reducedMotion.matches) return;
    // Let the sealed envelope be seen for a moment, then open it again.
    experience.classList.add("is-replaying");
    state = "waiting";
    replayTimer = window.setTimeout(() => {
      state = "sealed";
      open();
    }, 650);
  });

  opener.addEventListener("pointermove", (event) => {
    if (!finePointer.matches || reducedMotion.matches || state !== "sealed") return;
    const bounds = opener.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    opener.style.setProperty("--tilt-x", `${(y * -6).toFixed(2)}deg`);
    opener.style.setProperty("--tilt-y", `${(x * 8).toFixed(2)}deg`);
    opener.style.setProperty("--reflected-light", `${(50 + x * 60).toFixed(1)}%`);
  });

  opener.addEventListener("pointerleave", () => {
    if (state === "sealed") resetTilt();
  });
})();
