/*
 * Vianočné prianie · ReVisual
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
  const sealLeft = $(".seal-left");
  const sealRight = $(".seal-right");
  const letterView = $(".letter-view");
  const letter = $(".letter");
  const wishTitle = $("#wish-title");
  const replay = $(".replay");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

  const PERSPECTIVE = 900; // matches .envelope { perspective }
  const REST_ROTATION = -3.2; // matches .envelope-scene rotateZ
  const FLAP_HEIGHT = 0.65; // matches .flap height
  const SEAL_TRANSFORM = "translate(-50%, -50%) rotate(5deg)";
  // Lower edge of the flap, in flap box fractions (matches --shape).
  const FLAP_EDGE = [[0, .10], [.014, .20], [.04, .28], [.45, .92], [.48, .96], [.52, .96], [.55, .92], [.96, .28], [.986, .20], [1, .10]];
  // Upper outline of the three front folds together, in envelope fractions.
  const FOLD_EDGE = [[0, 0], [.4636, .4993], [.5, .46], [.5364, .4993], [1, 0]];
  const LETTER_IN_POCKET = 0.72; // letter width relative to the envelope
  const LETTER_REST = 0.12; // letter top inside the envelope, in envelope heights

  // Timeline, in milliseconds.
  const T = {
    straighten: [0, 560],
    sealPress: [0, 170],
    sealCrack: [170, 700],
    flap: [280, 1080],
    letterVisible: 560,
    letterRise: 1000,
    letterFree: 2000,
    envelopeFade: [2050, 2650],
    end: 2750,
  };

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOut = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeIn = (t) => t * t * t;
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
    for (const el of [scene, flap, flapFront, flapLining, flapShadow, seal, sealLeft, sealRight, letterView, letter, envelope]) {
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

    // Envelope settles a little, then sinks while the letter is drawn out.
    const settle = 0.05 * E.h;
    // Letter top when it has just cleared the front folds.
    const targetClear = F.y + 0.08 * E.h;
    let sink = targetClear - 0.04 * E.h + letterH0 - E.y;
    sink = clamp(sink, 0.12 * E.h, Math.max(0.12 * E.h, viewportBottom - E.y - 0.4 * E.h));
    const clearTop = E.y + sink + 0.04 * E.h - letterH0;
    const exit = 0.45 * E.h + 40;

    const envelopeY = spline([0, 900, T.letterFree, T.end], [0, settle, sink, sink + exit]);
    const envTop = (t) => E.y + envelopeY(t);
    const startTop = envTop(T.letterRise) + LETTER_REST * E.h;
    const startSlope = (envelopeY(T.letterRise + 1) - envelopeY(T.letterRise - 1)) / 2;
    const letterY = spline([T.letterRise, T.letterFree, T.end], [startTop, clearTop, F.y], startSlope);

    return { tilt, E, F, s0, envelopeY, envTop, letterY };
  }

  function envelopeAt(t) {
    const { E, envelopeY } = plan;
    const k = lerp(1, .93, seg(t, [T.letterFree, T.end]));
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

    // Seal: presses, gives way, the halves part and fall away.
    const press = seg(t, T.sealPress, easeOut);
    const crack = seg(t, T.sealCrack, easeIn);
    const part = seg(t, [T.sealCrack[0], T.sealCrack[0] + 220], easeOut);
    seal.style.transform = `${SEAL_TRANSFORM} scale(${1 + 0.045 * press * (1 - part)})`;
    sealLeft.style.transform = `translate(${-6 * part - 4 * crack}%, ${2 * part + 46 * crack}%) rotate(${-7 * part - 16 * crack}deg)`;
    sealRight.style.transform = `translate(${6 * part + 5 * crack}%, ${1 * part + 52 * crack}%) rotate(${6 * part + 19 * crack}deg)`;
    const sealFade = String(1 - seg(t, [T.sealCrack[0] + 160, T.sealCrack[1]]));
    sealLeft.style.opacity = sealFade;
    sealRight.style.opacity = sealFade;

    // Flap turns on its real top fold; light and shadow change with the angle.
    const angle = 180 * seg(t, T.flap);
    const r = (angle * Math.PI) / 180;
    flap.style.transform = `rotateX(${angle.toFixed(2)}deg)`;
    flapFront.style.filter = `brightness(${(1 - 0.3 * Math.sin(r)).toFixed(3)})`;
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
      s = s0 * env.k;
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

  // Handwriting: once the letter rests, its words are inked in one after another, left to
  // right, as if written with the pen that travels along the line. The text itself is in the
  // page from the start (and without JavaScript), so screen readers get it whole; only a mask
  // on each word changes. A tap on the letter finishes the writing at once.
  const WRITE = {
    text: 12, // ms per character of body text
    script: 48, // ms per character of script lettering
    caps: 34,
    word: 22, // pause between words
    block: 320, // pause between paragraphs
    lead: 260, // before the first stroke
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
        const kind = node.parentElement.closest(".script") ? "script" : node.parentElement.closest(".caps") ? "caps" : "text";
        words.push({ el: word, chars: part.length, kind });
        fragment.append(word);
      }
      node.replaceWith(fragment);
    }
    blocks.push({ first, last: words.length - 1 });
  }

  const flourishPath = $(".flourish path");
  const pen = document.createElement("span");
  pen.className = "pen";
  pen.setAttribute("aria-hidden", "true");
  pen.innerHTML = '<svg viewBox="0 0 48 56" fill="none"><g transform="translate(4 52) rotate(35)">' +
    '<rect x="-5.5" y="-62" width="11" height="37" rx="4.5" fill="#33241a"/>' +
    '<rect x="-3.6" y="-59" width="2" height="30" rx="1" fill="#ffffff2e"/>' +
    '<rect x="-4.6" y="-27" width="9.2" height="9" rx="1.6" fill="#1f1610"/>' +
    '<path d="M0 0-4.2-12.5c-.5-2.2-.4-4 .2-5.7h8c.6 1.7.7 3.5.2 5.7Z" fill="#c9a06a"/>' +
    '<path d="M0 0v-10.6" stroke="#5b4228" stroke-width=".8" stroke-linecap="round"/>' +
    '<circle cy="-11.6" r="1" fill="#5b4228"/></g></svg>';
  letter.append(pen);
  const PEN_TIP = { x: 4 / 48, y: 52 / 56 }; // tip position inside the pen box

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
    writing.frame = requestAnimationFrame(movePen);
  }

  function noteScroll() {
    if (writing) writing.userScrolled = true;
  }

  function movePen(now) {
    if (!writing) return;
    const t = now - writing.start;
    if (t >= writing.total) { completeWriting(); return; }
    const plan = writing.plan;
    let i = plan.findIndex((step) => t < step.end);
    if (i < 0) {
      pen.style.opacity = "0";
      writing.frame = requestAnimationFrame(movePen);
      return;
    }
    const step = plan[i];
    const box = letter.getBoundingClientRect();
    const rect = step.word.el.getBoundingClientRect();
    const size = parseFloat(getComputedStyle(step.word.el).fontSize);
    const pad = size * 0.35; // matches .w padding-block
    const baseline = rect.bottom - pad - size * (step.word.kind === "script" ? 0.42 : 0.3);
    let x;
    let y = baseline;
    if (t < step.start) {
      // Travelling to the next word: glide from where the previous word ended.
      const prev = plan[i - 1];
      const from = prev ? prev.word.el.getBoundingClientRect() : rect;
      const k = prev ? Math.min(1, (t - prev.end) / Math.max(1, step.start - prev.end)) : 1;
      const fromX = prev ? from.right : rect.left;
      const fromY = prev ? from.bottom - pad - size * 0.3 : baseline;
      const jump = Math.abs(fromY - baseline) > size; // new line: lift the pen
      x = jump ? rect.left : fromX + (rect.left - fromX) * k;
      y = jump ? baseline : fromY + (baseline - fromY) * k - Math.sin(k * Math.PI) * size * 0.25;
    } else {
      const k = (t - step.start) / (step.end - step.start);
      x = rect.left + rect.width * k;
      y = baseline + Math.sin(k * Math.PI * step.word.chars) * size * 0.12;
    }
    const w = pen.offsetWidth;
    const h = pen.offsetHeight;
    pen.style.opacity = "1";
    pen.style.transform = `translate(${(x - box.left - w * PEN_TIP.x).toFixed(1)}px, ${(y - box.top - h * PEN_TIP.y).toFixed(1)}px)`;

    // Keep the pen in view on small screens unless the reader is scrolling on their own.
    if (!writing.userScrolled && now > writing.scrollAt && rect.bottom > window.innerHeight - 28) {
      writing.scrollAt = now + 900;
      window.scrollBy({ top: rect.bottom - window.innerHeight * 0.62, behavior: "smooth" });
    }
    writing.frame = requestAnimationFrame(movePen);
  }

  function completeWriting() {
    if (!writing) return;
    cancelAnimationFrame(writing.frame);
    writing = null;
    window.removeEventListener("wheel", noteScroll);
    window.removeEventListener("touchstart", noteScroll);
    experience.classList.remove("is-writing");
    experience.classList.add("is-written");
    pen.removeAttribute("style");
  }

  function resetWriting() {
    if (writing) cancelAnimationFrame(writing.frame);
    writing = null;
    experience.classList.remove("is-writing", "is-written");
    pen.removeAttribute("style");
  }

  // Tree lights: positions of the real bulbs in assets/christmas-tree.webp (percent x, y),
  // brightest first. Each gets its own rhythm so the tree twinkles rather than flashes.
  const BULBS = [48.78,30.67,46.67,50.49,48.67,34.22,49.22,64.89,64.89,74.67,39.67,64.09,52.22,54.49,43.67,66.04,58.44,66.13,33.11,71.29,48.11,75.73,34.44,64.09,52.78,69.24,37.11,50.13,41.11,57.42,47.56,57.6,40.89,74.58,26.22,71.11,43.0,28.8,33.22,68.27,51.11,32.09,39.78,44.8,57.44,51.11,54.11,43.56,52.67,63.38,58.0,74.04,56.44,46.4,31.89,60.71,42.44,67.38,70.33,68.8,43.89,55.38,45.56,43.11,28.22,76.18,52.56,58.93,52.44,29.24,36.78,54.22,61.89,64.89,41.0,51.73,50.56,47.73,49.11,22.13,58.56,55.38,47.11,28.98,29.56,74.67,43.22,77.6,69.67,72.8,65.11,60.53,35.0,77.42,52.11,79.47,55.56,31.02,44.0,33.33,53.22,35.2,31.78,68.98,54.33,33.78,39.56,41.24,51.44,48.98,27.78,61.87,46.56,27.11,62.0,45.16,62.56,49.96,33.78,51.11,41.22,35.02,47.67,35.64,72.11,67.47,59.44,39.64,38.56,38.4,30.22,65.69,31.33,59.29,42.33,33.78,66.44,64.44,56.22,34.22,66.67,59.2,45.0,23.11,45.89,32.0,63.0,41.51,61.0,47.91,69.89,65.07,54.11,24.0,66.11,48.8,72.44,60.71,30.89,52.18,75.56,69.51,39.33,71.91,45.0,27.64,44.33,39.02,62.89,54.31,36.56,47.56,36.89,60.09,45.11,40.36,25.44,76.89,47.56,20.62];
  const lights = $(".lights");
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < BULBS.length; i += 2) {
    const bulb = document.createElement("span");
    bulb.className = i / 2 < 20 ? "light glint" : "light";
    bulb.style.cssText = `--x:${BULBS[i]}%;--y:${BULBS[i + 1]}%;--s:${(2.8 + random() * 2.2).toFixed(2)}%;` +
      `--d:${(1.2 + random() * 2).toFixed(2)}s;--delay:${(-random() * 4).toFixed(2)}s;--g:${(2.6 + random() * 3).toFixed(2)}s`;
    fragment.append(bulb);
  }
  lights.append(fragment);

  // A missing photograph should leave clean paper, not a broken-image icon.
  const photo = $(".photo img");
  const hidePhoto = () => { $(".tree-row").hidden = true; };
  if (photo.complete && photo.naturalWidth === 0) hidePhoto();
  else photo.addEventListener("error", hidePhoto);

  // Without the logo file, fall back to a set wordmark.
  const logo = $(".logo");
  const logoFallback = () => {
    const mark = document.createElement("span");
    mark.className = "wordmark";
    mark.textContent = "ReVisual";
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
