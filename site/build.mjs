// Builds site/dist from data.json, icons.json, CHANGELOG.md and src/. No dependencies.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const read = (p) => readFileSync(here(p), "utf8");
const data = JSON.parse(read("data.json"));
const icons = JSON.parse(read("icons.json"));
const out = (name, text) => writeFileSync(here(`dist/${name}`), text);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/`([^`]+)`/g, "<code>$1</code>");
const icon = (n, cls = "") => `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[n]}</svg>`;
const TAGS = { new: "New", better: "Better", fix: "Fix", security: "Security" };

function changelog() {
  const versions = [];
  let cur;
  for (const line of read("../CHANGELOG.md").split(/\r?\n/)) {
    const head = /^##\s+(Unreleased|v?\d+\.\d+\.\d+\S*)\s*$/.exec(line);
    if (head) versions.push((cur = { name: head[1], items: [] }));
    else if (cur && /^\s*[-*]\s+/.test(line)) cur.items.push(line.replace(/^\s*[-*]\s+/, ""));
    else if (cur?.items.length && line.trim()) cur.items[cur.items.length - 1] += ` ${line.trim()}`;
  }
  return versions
    .map((v) => {
      const items = v.items.map((item) => {
        const m = /^\[(\w+)(!?)\]\s+\*\*(.+?)\*\*\s*(.*)$/.exec(item);
        if (!m || !Object.hasOwn(TAGS, m[1])) return `<li>${inline(item)}</li>`;
        return `<li><span class="tag">${TAGS[m[1]]}</span><span><strong>${esc(m[3])}</strong> ${inline(m[4])}</span></li>`;
      });
      return `<h2>${v.name === "Unreleased" ? "Not released yet" : esc(v.name)}</h2><ul class="log">${items.join("")}</ul>`;
    })
    .join("");
}

function page({ file, title, description, body, head = "" }) {
  const path = file === "index.html" ? "/" : `/${file.replace(".html", "")}`;
  out(file, `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="author" content="Hasnain Amer">
<meta name="theme-color" content="#0E5A4B">
<link rel="canonical" href="${data.url}${path}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Hissu Tools">
<meta property="og:url" content="${data.url}${path}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${data.url}/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/svg+xml" href="logo.svg">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="preload" href="fonts/bricolage-grotesque.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="fonts/instrument-sans.woff2" as="font" type="font/woff2" crossorigin>
<script>document.documentElement.classList.add("js");try{const t=localStorage.getItem("theme");if(t)document.documentElement.dataset.theme=t}catch{}</script>
<link rel="stylesheet" href="style.css">
${head}
</head>
<body>
<a class="skip" href="#content">Skip to content</a>
<header class="top">
  <nav class="bar" aria-label="Main">
    <a class="brand" href="index.html"><img src="logo.svg" width="36" height="36" alt="">Hissu Tools</a>
    <div class="bar-end">
      <a class="bar-link" href="index.html#tools">Tools</a>
      <a class="bar-link" href="index.html#setup">Setup</a>
      <a class="bar-link" href="index.html#desktops">Desktops</a>
      <a class="bar-link" href="changelog.html">Changelog</a>
      <button type="button" class="icon-button js-only" id="theme">${icon("sun", "sun")}${icon("moon", "moon")}</button>
      <a class="button small" href="${data.repo}">GitHub</a>
    </div>
  </nav>
</header>
<main id="content">
${body}
</main>
<footer class="wrap foot">
  <p><img src="logo.svg" width="26" height="26" alt=""> Made by Hasnain Amer. Not affiliated with Canonical or Microsoft</p>
  <p class="foot-links"><a href="changelog.html">Changelog</a><a href="privacy.html">Privacy</a><a href="terms.html">Terms</a><a href="${data.repo}">GitHub</a></p>
</footer>
<script src="main.js" defer></script>
</body>
</html>
`);
}

rmSync(here("dist"), { recursive: true, force: true });
mkdirSync(here("dist"));
cpSync(here("public"), here("dist"), { recursive: true });
for (const f of ["style.css", "main.js"]) cpSync(here(`src/${f}`), here(`dist/${f}`));
for (const f of ["logo.svg", "favicon.svg"]) cpSync(here(`../brand/${f}`), here(`dist/${f}`));

const get = data.released
  ? `<div class="command"><code id="cmd">${esc(data.install)}</code><button type="button" class="button small" id="copy">Copy</button></div>`
  : `<div class="actions"><a class="button" href="${data.repo}">Follow on GitHub</a><a class="button quiet" href="#tools">See the tools</a></div>
     <p class="fine">Free and open source. Still being planned, so there is nothing to install yet</p>`;

const row = (a, b, i) => `<li class="row">${icon(i)}<span>${a}</span><small>${b}</small></li>`;
const pictures = {
  clipboard: `<div class="mock list">
    <p class="field">${icon("search")}<span>Search your clipboard</span></p>
    <ul>${row("Invoice 0042 for Sara", "Pinned", "pin")}${row("https://tools.hissu.me", "2 min ago", "copy")}${row("blue-kettle-42", "1 hour ago", "copy")}</ul>
  </div>`,
  capture: `<div class="mock shot"><div class="shot-page"><i></i><i></i><i class="secret"></i><i></i><span class="marquee"></span></div><p class="shot-tools"><span>Draw</span><span class="on">Blur</span><span>Copy</span><span>Save</span></p></div>`,
  windows: `<div class="mock snap"><span class="tile a">Editor</span><span class="tile b">Browser</span><span class="tile c">Terminal</span></div>`,
  quick: `<div class="mock list">
    <p class="field">${icon("search")}<span class="typed">18% of 2400</span></p>
    <ul>${row("432", "Copy result", "check")}${row("Calculator", "App", "app-window")}${row("2400-budget.ods", "File", "folder")}</ul>
  </div>`,
};

// The desktop table, regrouped: one panel per desktop, three plain headings.
const NOTES = { Extension: "Through an extension", App: "Through the app", "Built in": "Built in", "Built in, extend": "We add to it" };
const bucket = (c) => (c.startsWith("Built in") ? 1 : c === "To prove" || c === "Likely" || c.startsWith("Sushi") ? 2 : 0);
const BUCKETS = ["Hissu Tools plans to add", "Your desktop already helps", "Still to prove"];
const panels = data.desktops
  .map((name, i) => {
    const columns = BUCKETS.map((heading, b) => {
      const items = data.support.filter((r) => bucket(r[i + 1]) === b);
      const list = items.map((r) => {
        const cell = r[i + 1];
        const note = cell === "Yes" ? "" : NOTES[cell] || cell;
        return `<li><span>${esc(r[0])}</span>${note ? `<small>${esc(note)}</small>` : ""}</li>`;
      });
      return list.length ? `<div><h4>${heading}</h4><ul>${list.join("")}</ul></div>` : "";
    }).filter(Boolean);
    return `<section class="panel" id="panel-${i}" aria-label="${esc(name)}"><h3>${esc(name)}</h3><div class="buckets${columns.length < 3 ? " two" : ""}">${columns.join("")}</div></section>`;
  })
  .join("");

const jsonld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;

page({
  file: "index.html",
  title: "Hissu Tools: clipboard, snipping and window tools for Linux",
  description: "Clipboard history, snipping, window layouts and more for Linux. Free and open source. In planning.",
  head:
    jsonld({ "@context": "https://schema.org", "@type": "SoftwareApplication", name: "Hissu Tools", operatingSystem: "Linux", applicationCategory: "UtilitiesApplication", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" } }) +
    jsonld({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: data.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }),
  body: `
<section class="hero wrap">
  <div class="pitch">
    <a class="news" href="changelog.html"><span class="news-tag">In planning</span><span>What&rsquo;s new</span></a>
    <h1>Clipboard, snipping and window tools for Linux</h1>
    <p class="lead">Hissu Tools puts the small things you reach for every day into one app. Switch on what you want and set your own shortcuts.</p>
    ${get}
  </div>
  <div class="demo-slot">
    <div class="skeleton" role="status" aria-label="Loading the demo"><div><span class="skel" style="width:40%"></span><span class="skel" style="width:70%"></span><span class="skel" style="width:90%"></span><span class="skel" style="width:60%"></span><span class="skel" style="width:75%"></span></div><div><span class="skel" style="width:60%"></span><span class="skel block"></span><span class="skel block"></span></div></div>
    <div class="demo">
      <div class="window">
        <p class="titlebar"><span>Notes for Friday</span><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></p>
        <div class="canvas" id="canvas">
          <p><b>Friday list</b></p>
          <p>Send the invoice to Sara</p>
          <p>Wi-Fi for guests: blue-kettle-42</p>
          <p>Book the 6:30 train</p>
          <p>Water the plants</p>
          <div class="selection" id="selection" hidden></div>
        </div>
        <div class="toolbar"><span>Drag over the note</span><button type="button" class="button small" id="snip">Take a snip</button></div>
      </div>
      <div class="clipboard">
        <p class="mock-title">Clipboard</p>
        <ul id="clips"><li><span class="clip text">Meeting moved to 3:30</span></li><li><span class="clip text">sara@example.com</span></li></ul>
        <p class="pad-label">Paste into</p>
        <div id="pad" class="pad" role="group" aria-label="Pasted item"></div>
      </div>
      <p class="visually-hidden" aria-live="polite" id="said"></p>
    </div>
  </div>
</section>

<div id="tools">
${data.features.map((f, i) => `<section class="wrap section feature${i % 2 ? " flip" : ""}" aria-labelledby="${f.id}-title">
  <div class="copy">
    ${icon(f.icon, "feature-icon")}
    <h2 id="${f.id}-title">${esc(f.title)}</h2>
    <p>${esc(f.text)}</p>
    <ul class="checks">${f.list.map((t) => `<li>${icon("check")}${esc(t)}</li>`).join("")}</ul>
  </div>
  <div class="play" aria-hidden="true">${pictures[f.id]}</div>
</section>`).join("")}
<section class="wrap more" aria-label="More tools">
  ${data.more.map(([i, name, text]) => `<div>${icon(i)}<h3>${esc(name)}</h3><p>${esc(text)}</p></div>`).join("")}
</section>
</div>

<section class="wrap section feature" id="custom" aria-labelledby="custom-title">
  <div class="copy">
    <h2 id="custom-title">Yours to arrange</h2>
    <p>Start with Windows style, Mac style or your own. Every tool has a switch and every shortcut can be changed, with a warning if two clash.</p>
    <p>Choose light or dark and an accent colour, then export your setup and import it on another computer.</p>
  </div>
  <div class="mock switches">
    <p class="mock-title">Windows style, as planned</p>
    ${data.switches.map(([name, keys, on]) => `<label><span>${esc(name)}</span><span class="keys">${keys.split(" ").map((k) => `<kbd>${esc(k)}</kbd>`).join("")}</span><input type="checkbox" role="switch" aria-label="${esc(name)}"${on ? " checked" : ""}></label>`).join("")}
  </div>
</section>

<section class="wrap section" id="setup" aria-labelledby="setup-title">
  <h2 id="setup-title">Set up once, then leave it alone</h2>
  <ol class="steps" id="steps">
    <li><span class="num">1</span><h3>Run one command</h3><p>Or download a package if you prefer not to run a script.</p></li>
    <li><span class="num">2</span><h3>Log out and back in</h3><p>Once, so your desktop can load the new parts.</p></li>
    <li><span class="num">3</span><h3>Pick your style</h3><p>Choose a preset on the welcome screen and tick your tools.</p></li>
  </ol>
  <div class="updates">${icon("refresh-cw")}<p><strong>Updates arrive the usual way.</strong> They come through your system&rsquo;s software updater, and the AppImage updates itself and checks the signature. A What&rsquo;s new screen follows and tells you if you need to log out.</p></div>
</section>

<section class="wrap section" id="desktops" aria-labelledby="desktops-title">
  <h2 id="desktops-title">What is planned on your desktop</h2>
  <p>Nothing here is tested yet. GNOME comes first.</p>
  <div class="tabs js-only" role="tablist" aria-label="Desktop">${data.desktops.map((d, i) => `<button type="button" role="tab" id="tab-${i}" aria-controls="panel-${i}" aria-selected="${i === 0}" tabindex="${i ? -1 : 0}">${esc(d)}</button>`).join("")}</div>
  ${panels}
</section>

<section class="wrap section" id="privacy" aria-labelledby="privacy-title">
  <h2 id="privacy-title">Your clipboard stays on your computer</h2>
  <div class="ledger">
    <div><h3>${icon("hard-drive")}Stays with you</h3><ul><li>Clipboard history, with a limit, a pause switch and Clear all</li><li>Screenshots and recordings</li><li>Text read from your screen</li><li>Your settings</li></ul></div>
    <div><h3>${icon("wifi")}Uses the network</h3><ul><li>Checking for updates</li><li>Sharing that you start yourself</li><li>A problem report, only after you read it and press send</li></ul></div>
  </div>
  <p><a href="privacy.html">Read the privacy plan</a></p>
</section>

<section class="wrap section" id="faq" aria-labelledby="faq-title">
  <h2 id="faq-title">Questions</h2>
  <div class="faq">${data.faq.map(([q, a]) => `<div><h3>${esc(q)}</h3><p>${esc(a)}</p></div>`).join("")}</div>
</section>

<section class="wrap end" aria-labelledby="end-title">
  <img src="logo.svg" width="72" height="72" alt="">
  <h2 id="end-title">Follow the build</h2>
  <p>The plan is public. Say what you miss most on Linux</p>
  <a class="button" href="${data.repo}">Follow on GitHub</a>
</section>`,
});

const doc = (file, title, body) => page({ file, title: `${title}: Hissu Tools`, description: `${title} for Hissu Tools.`, body: `<article class="wrap doc"><h1>${title}</h1>${body}</article>` });
doc("changelog.html", "Changelog", changelog());
const privacy = read("../docs/plan/privacy.md").split(/\r?\n/).filter((l) => l.startsWith("- ")).map((l) => `<li>${inline(l.slice(2))}</li>`).join("");
doc("privacy.html", "Privacy", `<p>This is how the app is planned to treat your data.</p><ul>${privacy}</ul>
<h2>This website</h2><p>No cookies and no analytics are added by the site itself. Your theme choice is saved in your browser. The snip demo runs in your browser and uploads nothing. Whoever hosts the site may keep ordinary server logs.</p>`);
doc("terms.html", "Terms", `<p>Hissu Tools is free software under the GNU General Public License, version 3 or later. It comes with no warranty, as the licence describes.</p>
<p>There is no released version yet. Plans on this site can change.</p>
<p>Linux, Ubuntu, Windows and other names belong to their owners. Hissu Tools is not affiliated with Canonical or Microsoft.</p>`);

out("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${data.url}/sitemap.xml\n`);
out("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${["/", "/changelog", "/privacy", "/terms"].map((p) => `<url><loc>${data.url}${p}</loc></url>`).join("")}</urlset>\n`);
out("llms.txt", `# Hissu Tools\n\nClipboard, snipping and window tools for Linux. Free and open source (GPL-3.0). In planning: nothing can be installed yet.\n\n${data.features.map((f) => `- ${f.title}: ${f.list.join(", ")}`).concat(data.more.map(([, n, t]) => `- ${n}: ${t}`)).join("\n")}\n`);
console.log("Built site/dist");
