const root = document.documentElement;
const calm = matchMedia("(prefers-reduced-motion: reduce)");

const theme = document.getElementById("theme");
const system = matchMedia("(prefers-color-scheme: dark)");
const isDark = () => (root.dataset.theme ? root.dataset.theme === "dark" : system.matches);
const label = () => {
  root.dataset.dark = isDark();
  theme.setAttribute("aria-label", `Switch to ${isDark() ? "light" : "dark"} theme`);
};
theme.addEventListener("click", () => {
  root.dataset.theme = isDark() ? "light" : "dark";
  try { localStorage.setItem("theme", root.dataset.theme); } catch {}
  label();
});
system.addEventListener("change", label);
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
document.querySelectorAll(".reveal").forEach((el) => watch.observe(el));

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
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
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
      button.textContent = "Copied";
    } catch {
      button.textContent = "Select and copy";
    }
    setTimeout(() => (button.textContent = "Copy"), 2000);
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
    for (const p of canvas.querySelectorAll("p")) copy.append(p.cloneNode(true));
    const scale = Math.min(holder.clientWidth / area.w, holder.clientHeight / area.h, 1);
    const frame = document.createElement("div");
    frame.style.cssText = `position:relative;overflow:hidden;width:${area.w * scale}px;height:${area.h * scale}px`;
    copy.style.cssText = `position:absolute;left:0;top:0;transform-origin:0 0;width:${canvas.clientWidth}px;height:${canvas.clientHeight}px;padding:22px;transform:scale(${scale}) translate(${-area.x}px,${-area.y}px)`;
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
      b.focus();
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
    fly(area, view);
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
}
