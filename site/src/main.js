const root = document.documentElement;
const calm = matchMedia("(prefers-reduced-motion: reduce)");

const theme = document.getElementById("theme");
// The site opens light, as LocalDrop does. The choice is remembered.
const isDark = () => root.dataset.theme === "dark";
const label = () => {
  root.dataset.dark = isDark();
  theme.setAttribute("aria-label", `Switch to ${isDark() ? "light" : "dark"} theme`);
};
theme.addEventListener("click", () => {
  root.dataset.theme = isDark() ? "light" : "dark";
  try { localStorage.setItem("theme", root.dataset.theme); } catch {}
  label();
});
label();

// Bar shadow, current section, and the setup line that fills with the scroll.
const top_ = document.querySelector(".top");
const steps = document.getElementById("steps");
const links = [...document.querySelectorAll('.bar-link[href*="#"]')];
function onScroll() {
  top_.dataset.scrolled = scrollY > 4;
  for (const a of links) {
    const box = document.getElementById(a.hash.slice(1))?.getBoundingClientRect();
    a.setAttribute("aria-current", Boolean(box && box.top < innerHeight * 0.4 && box.bottom > innerHeight * 0.4));
  }
  if (!steps) return;
  const box = steps.getBoundingClientRect();
  const run = calm.matches ? 1 : Math.min(1, Math.max(0, (innerHeight * 0.85 - box.top) / (box.height + innerHeight * 0.2)));
  steps.style.setProperty("--run", run.toFixed(3));
  [...steps.children].forEach((li, i) => li.classList.toggle("lit", run >= [0.02, 0.5, 0.99][i]));
}
addEventListener("scroll", onScroll, { passive: true });
addEventListener("resize", onScroll);
onScroll();

// Sections slide in once, when they come on screen.
const watch = new IntersectionObserver(
  (entries) => {
    for (const e of entries)
      if (e.isIntersecting) {
        e.target.classList.add("in");
        watch.unobserve(e.target);
      }
  },
  { threshold: 0.2 },
);
document.querySelectorAll(".reveal, .press, .draw").forEach((el) => watch.observe(el));

// The first tool plays its entrance once when the tour comes on screen.
const tourBox = document.getElementById("tools");
if (tourBox) {
  const first = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    first.disconnect();
    tourBox.querySelector(".tour:not([hidden])")?.classList.add("shown");
  }, { threshold: 0.25 });
  first.observe(tourBox);
}

// Screenshots tilt a little toward the pointer. Not with reduced motion.
if (!calm.matches) {
  for (const fig of document.querySelectorAll(".tour figure, .looks figure")) {
    fig.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const b = fig.getBoundingClientRect();
      fig.style.setProperty("--ry", `${(((e.clientX - b.left) / b.width) - 0.5) * 6}deg`);
      fig.style.setProperty("--rx", `${(0.5 - ((e.clientY - b.top) / b.height)) * 5}deg`);
    });
    fig.addEventListener("pointerleave", () => { fig.style.removeProperty("--rx"); fig.style.removeProperty("--ry"); });
  }
}

// The sweep: scrolling drags a screenshot selection out across the top of the page, and what it
// covers turns pine. Only on wide, tall screens with motion allowed; elsewhere the page is plain.
const sweep = document.querySelector(".sweep");
if (sweep) {
  const stage = sweep.querySelector(".sweep-stage");
  const paper = sweep.querySelector(".sweep-paper");
  const brand = sweep.querySelector(".sweep-brand");
  const home = sweep.querySelector(".demo-home");
  const dock = sweep.querySelector(".demo-dock");
  const size = sweep.querySelector(".size");
  const query = matchMedia("(min-width: 900px) and (min-height: 600px)");
  const AX = 8, AY = 24; // where the selection starts, as a percentage of the stage
  let frame = 0, target = 0, shown = 0, real = false, watcher;

  const setReal = (covered) => {
    if (covered === real) return;
    real = covered;
    paper.inert = covered;
    paper.setAttribute("aria-hidden", covered);
    brand.inert = !covered;
    brand.setAttribute("aria-hidden", !covered);
  };
  const paint = (p) => {
    const e = p * p * (3 - 2 * p);
    const k = 1 - e;
    sweep.style.setProperty("--t", `${(AY * k).toFixed(2)}%`);
    sweep.style.setProperty("--l", `${(AX * k).toFixed(2)}%`);
    sweep.style.setProperty("--r", `${((100 - AX) * k).toFixed(2)}%`);
    sweep.style.setProperty("--b", `${((100 - AY) * k).toFixed(2)}%`);
    sweep.style.setProperty("--frame", e < 0.03 ? "0" : e > 0.94 ? ((1 - e) / 0.06).toFixed(2) : "1");
    size.style.display = e < 0.12 ? "none" : "";
    sweep.style.setProperty("--dim", (0.16 * Math.min(1, e * 4)).toFixed(3));
    size.textContent = `${Math.round(stage.clientWidth * (1 - ((AX + 100 - AX) * k) / 100))} × ${Math.round(stage.clientHeight * (1 - ((AY + 100 - AY) * k) / 100))}`;
    setReal(p >= 0.97);
  };
  const progress = () => {
    const run = Math.max(1, sweep.offsetHeight - stage.offsetHeight);
    const raw = Math.min(1, Math.max(0, -sweep.getBoundingClientRect().top / run));
    return Math.min(1, Math.max(0, (raw - 0.04) / 0.8));
  };
  const step = () => {
    frame = 0;
    const gap = target - shown;
    shown = Math.abs(gap) < 0.0005 ? target : shown + gap * 0.16;
    paint(shown);
    if (shown !== target) frame = requestAnimationFrame(step);
  };
  const queue = () => {
    target = progress();
    if (!frame) frame = requestAnimationFrame(step);
  };
  const measure = () => {
    const slot = dock.firstElementChild;
    if (slot) sweep.style.setProperty("--demo-h", `${Math.round(slot.getBoundingClientRect().height)}px`);
  };
  const on = () => {
    sweep.classList.add("sweeping");
    dock.append(home.firstElementChild);
    watcher = new ResizeObserver(measure);
    watcher.observe(dock.firstElementChild);
    measure();
    addEventListener("scroll", queue, { passive: true });
    addEventListener("resize", queue);
    target = shown = progress();
    paint(shown);
  };
  const off = () => {
    removeEventListener("scroll", queue);
    removeEventListener("resize", queue);
    cancelAnimationFrame(frame);
    frame = 0;
    watcher?.disconnect();
    home.append(dock.firstElementChild);
    sweep.classList.remove("sweeping");
    for (const v of ["--t", "--l", "--r", "--b", "--frame", "--dim", "--demo-h"]) sweep.style.removeProperty(v);
    setReal(false);
    paper.removeAttribute("aria-hidden");
    paper.inert = false;
  };
  const decide = () => {
    const want = query.matches && !calm.matches;
    if (want && !sweep.classList.contains("sweeping")) on();
    else if (!want && sweep.classList.contains("sweeping")) off();
  };
  query.addEventListener("change", decide);
  calm.addEventListener("change", decide);
  decide();
}

// Tabs. Without JavaScript every panel shows.
for (const list of document.querySelectorAll('[role="tablist"]')) {
  const tabs = [...list.querySelectorAll('[role="tab"]')];
  const pick = (i, byUser, focus) => {
    tabs.forEach((t, n) => {
      t.setAttribute("aria-selected", n === i);
      t.tabIndex = n === i ? 0 : -1;
      const panel = document.getElementById(t.getAttribute("aria-controls"));
      panel.setAttribute("role", "tabpanel");
      panel.hidden = n !== i;
      panel.classList.toggle("shown", byUser && n === i);
    });
    if (focus) tabs[i].focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => pick(i, true));
    t.addEventListener("keydown", (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      pick((i + step + tabs.length) % tabs.length, true, true);
    });
  });
  pick(0);
}

for (const button of document.querySelectorAll(".copy-button")) {
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(button.previousElementSibling.textContent);
      button.querySelector(".label").textContent = "Copied";
    } catch {
      button.querySelector(".label").textContent = "Select and copy";
    }
    setTimeout(() => (button.querySelector(".label").textContent = "Copy"), 2000);
  });
}

// Screenshots open larger. Esc, Close or a click outside the picture shuts them.
const zoom = document.getElementById("zoom");
for (const button of document.querySelectorAll(".zoomable")) {
  button.addEventListener("click", () => {
    const small = button.querySelector("img");
    Object.assign(zoom.querySelector("img"), { src: small.src, alt: small.alt });
    zoom.showModal();
  });
}
zoom.addEventListener("click", (e) => e.target !== zoom.querySelector("img") && zoom.close());

// The snip demo. A snip is a cut-out copy of the drawn note; nothing leaves the page.
const canvas = document.getElementById("canvas");
if (canvas) {
  const box = document.getElementById("selection");
  const clips = document.getElementById("clips");
  const pad = document.getElementById("pad");
  const said = document.getElementById("said");
  let start = null;
  let rect = null;

  // A scaled window onto the note, showing only the snipped area.
  function picture(area, holder) {
    const copy = document.createElement("div");
    copy.className = "canvas-copy";
    for (const p of canvas.querySelectorAll("p")) copy.append(p.cloneNode(true));
    // The copy lives in a smaller panel, so give it the note's own type or the lines drift.
    const look = getComputedStyle(canvas);
    const scale = Math.min(holder.clientWidth / area.w, holder.clientHeight / area.h, 1);
    const frame = document.createElement("div");
    frame.style.cssText = `position:relative;overflow:hidden;width:${area.w * scale}px;height:${area.h * scale}px`;
    copy.style.cssText = `position:absolute;font-family:${look.fontFamily};font-size:${look.fontSize};font-weight:${look.fontWeight};line-height:${look.lineHeight};letter-spacing:${look.letterSpacing};color:${look.color};left:0;top:0;transform-origin:0 0;width:${canvas.clientWidth}px;height:${canvas.clientHeight}px;padding:22px;transform:scale(${scale}) translate(${-area.x}px,${-area.y}px)`;
    frame.append(copy);
    holder.replaceChildren(frame);
  }

  function button(text, onClick) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    b.addEventListener("click", () => onClick(b));
    return b;
  }

  // Every item, the two that start there included, can be pinned and pasted.
  function actions(item, paste) {
    const row = document.createElement("div");
    row.className = "clip-actions";
    const pin = button("Pin", (b) => {
      const on = item.classList.toggle("pinned");
      b.setAttribute("aria-pressed", on);
      b.textContent = on ? "Pinned" : "Pin";
      if (on) clips.prepend(item);
      b.focus({ preventScroll: true });
    });
    pin.setAttribute("aria-pressed", "false");
    row.append(pin, button("Paste", () => { paste(); said.textContent = "Pasted."; }));
    item.append(row);
  }

  // Keep three items, dropping the oldest that is not pinned.
  function trim() {
    const loose = clips.querySelectorAll("li:not(.pinned)");
    if (clips.children.length > 3 && loose.length > 1) loose[loose.length - 1].remove();
  }

  [...clips.children].forEach((item, i) => {
    const text = item.textContent;
    actions(item, () => { pad.textContent = text; });
    if (i) item.hidden = matchMedia("(max-width: 600px)").matches;
  });

  function add(area) {
    const item = document.createElement("li");
    item.className = "new";
    const view = document.createElement("div");
    view.className = "clip";
    view.setAttribute("role", "img");
    view.setAttribute("aria-label", "Snip of the note");
    item.append(view);
    actions(item, () => picture(area, pad));
    clips.insertBefore(item, clips.querySelector("li:not(.pinned)"));
    trim();
    picture(area, view);
    said.textContent = "Snip added to the clipboard.";
    shutter();
    fly(area, view);
  }

  // The screen flashes and says it copied, as the real snip tool does.
  const flash = document.getElementById("flash");
  const toast = document.getElementById("toast");
  let toastTimer;
  function shutter() {
    if (calm.matches) return;
    flash.classList.remove("go");
    flash.getBoundingClientRect();
    flash.classList.add("go");
    toast.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("on"), 1800);
  }

  function fly(area, target) {
    if (calm.matches) return;
    const from = canvas.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const x = from.left + area.x;
    const y = from.top + area.y;
    const el = document.createElement("div");
    el.className = "flyer";
    el.style.cssText = `left:${x}px;top:${y}px;width:${area.w}px;height:${area.h}px`;
    document.body.append(el);
    el.getBoundingClientRect();
    el.style.transform = `translate(${to.left - x}px,${to.top - y}px) scale(${to.width / area.w},${to.height / area.h})`;
    el.style.opacity = "0";
    setTimeout(() => el.remove(), 500);
  }

  const point = (e) => {
    const b = canvas.getBoundingClientRect();
    return { x: Math.min(Math.max(e.clientX - b.left, 0), b.width), y: Math.min(Math.max(e.clientY - b.top, 0), b.height) };
  };
  const chip = document.getElementById("chip");
  const stop = () => { start = null; rect = null; box.hidden = true; };

  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    start = point(e);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!start) return;
    const p = point(e);
    rect = { x: Math.min(start.x, p.x), y: Math.min(start.y, p.y), w: Math.abs(p.x - start.x), h: Math.abs(p.y - start.y) };
    box.hidden = false;
    chip.textContent = `${Math.round(rect.w)} × ${Math.round(rect.h)}`;
    Object.assign(box.style, { left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.w}px`, height: `${rect.h}px` });
  });
  canvas.addEventListener("pointerup", () => {
    const done = rect;
    stop();
    if (done && done.w > 20 && done.h > 14) add(done);
  });
  canvas.addEventListener("pointercancel", stop);

  // The keyboard way: snip the next line of the note.
  let line = 0;
  document.getElementById("snip").addEventListener("click", () => {
    const lines = canvas.querySelectorAll("p");
    const p = lines[line++ % lines.length];
    const text = document.createRange();
    text.selectNodeContents(p);
    add({ x: p.offsetLeft - 8, y: p.offsetTop - 5, w: text.getBoundingClientRect().width + 16, h: p.offsetHeight + 10 });
  });

  document.querySelector(".demo-slot").classList.add("ready");

  // The story. When the demo comes on screen a pointer takes a snip, opens the clipboard with its
  // keys, pins the snip and pastes it. Any touch of the demo ends it. With reduced motion the
  // finished state simply appears. Only built tools are shown.
  const slot = document.querySelector(".demo-slot");
  const ghost = document.getElementById("ghost");
  const keys = document.getElementById("keys");
  const hint = document.getElementById("hint");
  const board = document.getElementById("board");
  const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
  let run = 0;
  let told = false;

  const finish = () => { hint.textContent = "Now you try: drag over the note"; };
  const around = (el) => {
    const b = el.getBoundingClientRect();
    const s = slot.getBoundingClientRect();
    return [b.left - s.left + b.width / 2 - 4, b.top - s.top + b.height / 2 - 3];
  };
  const showKeys = (names) => { keys.innerHTML = names.map((k) => `<kbd>${k}</kbd>`).join(""); keys.classList.remove("down"); keys.classList.add("on"); };

  function tidy() {
    ghost.classList.remove("on", "click");
    keys.classList.remove("on", "down");
    toast.classList.remove("on");
    if (rect === null && !start) box.hidden = true;
    box.classList.remove("grow");
  }
  function cancel() { run++; tidy(); finish(); }

  async function story() {
    const mine = ++run;
    const wait = async (ms) => { await sleep(ms); if (mine !== run) throw new Error("stopped"); };
    const line = canvas.querySelectorAll("p")[2];
    const text = document.createRange();
    text.selectNodeContents(line);
    const area = { x: line.offsetLeft - 8, y: line.offsetTop - 5, w: text.getBoundingClientRect().width + 16, h: line.offsetHeight + 10 };
    const move = async ([x, y], ms) => { ghost.style.transition = `transform ${ms}ms cubic-bezier(.45,.05,.2,1), opacity .3s`; ghost.style.transform = `translate(${x}px,${y}px)`; await wait(ms + 60); };
    const click = async () => { ghost.classList.add("click"); await wait(130); ghost.classList.remove("click"); await wait(90); };
    try {
      const s = slot.getBoundingClientRect();
      const c = canvas.getBoundingClientRect();
      ghost.style.transition = "none";
      ghost.style.transform = `translate(${c.left - s.left + c.width * 0.8}px,${c.top - s.top + c.height * 0.9}px)`;
      ghost.getBoundingClientRect();
      ghost.classList.add("on");
      hint.textContent = "Watch what happens";
      await wait(500);
      showKeys(["Super", "Shift", "S"]);
      await wait(350);
      keys.classList.add("down");
      await wait(350);
      keys.classList.remove("on");
      await move([c.left - s.left + area.x + 2, c.top - s.top + area.y + 2], 800);
      // Drag out the selection.
      ghost.classList.add("click");
      Object.assign(box.style, { left: `${area.x}px`, top: `${area.y}px`, width: "0px", height: "0px" });
      chip.textContent = "0 × 0";
      box.hidden = false;
      await wait(120);
      box.classList.add("grow");
      Object.assign(box.style, { width: `${area.w}px`, height: `${area.h}px` });
      const ticker = setInterval(() => { const r = box.getBoundingClientRect(); chip.textContent = `${Math.round(r.width)} × ${Math.round(r.height)}`; }, 40);
      await move([c.left - s.left + area.x + area.w - 2, c.top - s.top + area.y + area.h - 2], 650);
      clearInterval(ticker);
      chip.textContent = `${Math.round(area.w)} × ${Math.round(area.h)}`;
      await wait(250);
      ghost.classList.remove("click");
      box.hidden = true;
      box.classList.remove("grow");
      add(area);
      await wait(1500);
      // Open the clipboard with its keys, pin the snip, paste it.
      showKeys(["Super", "V"]);
      await wait(350);
      keys.classList.add("down");
      board.classList.remove("wake");
      board.getBoundingClientRect();
      board.classList.add("wake");
      await wait(500);
      keys.classList.remove("on");
      const item = clips.querySelector("li.new");
      const [pin, paste] = item.querySelectorAll("button");
      await move(around(pin), 750);
      await click();
      pin.click();
      await wait(450);
      await move(around(paste), 550);
      await click();
      paste.click();
      await wait(900);
      ghost.classList.remove("on");
      finish();
    } catch {
      /* stopped by the visitor */
    }
  }

  function instant() {
    const line = canvas.querySelectorAll("p")[2];
    const text = document.createRange();
    text.selectNodeContents(line);
    add({ x: line.offsetLeft - 8, y: line.offsetTop - 5, w: text.getBoundingClientRect().width + 16, h: line.offsetHeight + 10 });
    const [pin, paste] = clips.querySelector("li.new").querySelectorAll("button");
    pin.click();
    paste.click();
    finish();
  }

  slot.addEventListener("pointerdown", () => told && run && cancel(), true);
  slot.addEventListener("keydown", () => told && run && cancel(), true);
  new IntersectionObserver(([e], me) => {
    if (!e.isIntersecting || told) return;
    told = true;
    me.disconnect();
    if (calm.matches) instant();
    else timer = setTimeout(story, 700);
  }, { threshold: 0.6 }).observe(slot);
}
