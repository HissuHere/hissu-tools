// Builds site/dist from data.json, icons.json, CHANGELOG.md, docs/ and src/. No dependencies.
// Screenshots are real; retake them with site/shots/make.sh.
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
      <a class="bar-link" href="install.html">Docs</a>
      <a class="bar-link" href="changelog.html">Changelog</a>
      <button type="button" class="icon-button js-only" id="theme">${icon("sun", "sun")}${icon("moon", "moon")}</button>
      <a class="button small" href="${data.repo}">${icon("github")}GitHub</a>
    </div>
  </nav>
</header>
<main id="content">
${body}
</main>
<footer class="foot-band">
  <div class="wrap foot">
    <p class="foot-brand"><img src="logo.svg" width="28" height="28" alt=""><span><strong>Hissu Tools</strong><small>Made by Hasnain Amer. Not affiliated with Canonical or Microsoft</small></span></p>
    <nav class="foot-links" aria-label="Footer"><a href="install.html">${icon("download")}Install</a><a href="usage.html">${icon("clipboard")}Using the tools</a><a href="changelog.html">${icon("history")}Changelog</a><a href="privacy.html">${icon("shield")}Privacy</a><a href="terms.html">${icon("file-text")}Terms</a><a href="${data.repo}">${icon("github")}GitHub</a></nav>
  </div>
</footer>
<dialog id="zoom" aria-label="Screenshot"><form method="dialog"><button class="button small">${icon("x")}Close</button></form><img alt=""></dialog>
<script src="main.js" defer></script>
</body>
</html>
`);
}

// Width and height from a PNG, so pictures do not shift the page as they load.
const size = (name) => {
  const file = readFileSync(here(`public/shots/${name}.png`));
  return [file.readUInt32BE(16) / 2, file.readUInt32BE(20) / 2];
};
// The light and dark screenshot of one thing; CSS shows the one that matches the theme.
const shot = (name, alt) =>
  ["light", "dark"].map((tone) => {
    const [w, h] = size(`${name}-${tone}`);
    return `<button type="button" class="zoomable on-${tone}" aria-label="Enlarge: ${esc(alt)}"><img src="shots/${name}-${tone}.png" width="${Math.round(w)}" height="${Math.round(h)}" alt="${esc(alt)}" loading="lazy"></button>`;
  }).join("");

const keys = (combo) => combo.split(" ").map((k) => `<kbd>${esc(k)}</kbd>`).join(" ");
const command = (lines, label) =>
  `<div class="command"><pre><code>${lines.map(esc).join("\n")}</code></pre><button type="button" class="button small copy-button js-only" aria-label="Copy ${esc(label)}">${icon("copy")}<span class="label">Copy</span></button></div>`;
const installLines = [data.install];

const tabs = (group, items) =>
  `<div class="tabs js-only" role="tablist" aria-label="${group}">${items.map(([id, label, glyph], i) => `<button type="button" role="tab" id="tab-${id}" aria-controls="panel-${id}" aria-selected="${i === 0}" tabindex="${i ? -1 : 0}">${glyph ? icon(glyph) : ""}${esc(label)}</button>`).join("")}</div>`;

// Just enough Markdown for the files in docs/.
function markdown(text) {
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const link = (url) => {
    if (/^https?:/.test(url)) return url;
    const [path, hash] = url.split("#");
    const page = data.docs.find(([id]) => path === `${id}.md`);
    if (page) return `${page[0]}.html${hash ? `#${hash}` : ""}`;
    return `${data.repo}/blob/main/${new URL(url, "http://x/docs/").pathname.slice(1)}`;
  };
  const span = (s) =>
    s.split(/(`[^`]+`)/).map((part) =>
      part.startsWith("`")
        ? `<code>${esc(part.slice(1, -1).replace(/\\\|/g, "|"))}</code>`
        : esc(part).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => `<a href="${link(url)}">${label}</a>`),
    ).join("");

  const lines = text.split(/\r?\n/);
  const html = [];
  const headings = [];
  const isItem = (l) => /^\s*([-*]|\d+\.)\s+/.test(l);
  for (let i = 0; i < lines.length; ) {
    const line = lines[i];
    let m;
    if (!line.trim()) i++;
    else if ((m = /^(\s*)```/.exec(line))) {
      const code = [];
      for (i++; i < lines.length && !/^\s*```/.test(lines[i]); i++) code.push(lines[i].slice(m[1].length));
      i++;
      html.push(command(code, "command"));
    } else if ((m = /^(#{1,3})\s+(.*)$/.exec(line))) {
      const level = m[1].length;
      if (level === 2) headings.push([slug(m[2]), m[2]]);
      if (level > 1) html.push(`<h${level} id="${slug(m[2])}">${span(m[2])}</h${level}>`);
      i++;
    } else if (line.startsWith("|")) {
      const rows = [];
      for (; i < lines.length && lines[i].startsWith("|"); i++)
        rows.push(lines[i].replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => span(c.trim())));
      const [top, , ...body] = rows;
      html.push(`<div class="table"><table><thead><tr>${top.map((c) => `<th scope="col">${c}</th>`).join("")}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
    } else if (isItem(line)) {
      const tag = /^\s*\d/.test(line) ? "ol" : "ul";
      const items = [];
      while (i < lines.length && (isItem(lines[i]) || /^\s+\S/.test(lines[i]))) {
        if (/^\s*```/.test(lines[i])) break;
        if (isItem(lines[i])) items.push(lines[i].replace(/^\s*([-*]|\d+\.)\s+/, ""));
        else items[items.length - 1] += ` ${lines[i].trim()}`;
        i++;
      }
      html.push(`<${tag}>${items.map((t) => `<li>${span(t)}</li>`).join("")}</${tag}>`);
    } else {
      const para = [];
      for (; i < lines.length && lines[i].trim() && !/^(#|\||\s*```)/.test(lines[i]) && !isItem(lines[i]); i++) para.push(lines[i].trim());
      html.push(`<p>${span(para.join(" "))}</p>`);
    }
  }
  return { html: html.join("\n"), headings };
}

rmSync(here("dist"), { recursive: true, force: true });
mkdirSync(here("dist"));
cpSync(here("public"), here("dist"), { recursive: true });
for (const f of ["style.css", "main.js"]) cpSync(here(`src/${f}`), here(`dist/${f}`));
cpSync(here("../brand/logo.svg"), here("dist/logo.svg"));

const jsonld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;

// The hero text is drawn twice, on paper and on the brand colour; the demo is drawn once, above both.
const pitch = (brand) => `<div class="pitch">
    <a class="news" href="changelog.html"><span class="news-tag">Free</span><span>What&rsquo;s new</span></a>
    <h1${brand ? "" : ' id="hero-title"'}>Clipboard, snipping and window tools for Linux</h1>
    <p class="lead">The Windows comforts you miss, in one free app for GNOME. Switch on what you want and set your own shortcuts.</p>
    <div class="actions"><a class="button" href="#setup">${icon("download")}Install it</a><a class="button quiet" href="#tools">${icon("eye")}See it working</a></div>
    <p class="fine">Free and open source. For GNOME 50, such as Ubuntu 26.04</p>
  </div>`;
const demo = `<div class="demo-slot">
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
          <div class="selection" id="selection" hidden><b class="chip" id="chip"></b></div>
          <div class="flash" id="flash" aria-hidden="true"></div>
        </div>
        <p class="toast" id="toast" aria-hidden="true">Screenshot copied</p>
        <div class="toolbar"><span id="hint">Drag over the note</span><button type="button" class="button small" id="snip">${icon("scissors")}Take a snip</button></div>
      </div>
      <div class="clipboard" id="board">
        <p class="mock-title">Clipboard</p>
        <ul id="clips"><li><span class="clip text">Meeting moved to 3:30</span></li><li><span class="clip text">sara@example.com</span></li></ul>
        <p class="pad-label">Paste into</p>
        <div id="pad" class="pad" role="group" aria-label="Pasted item"></div>
      </div>
      <p class="visually-hidden" aria-live="polite" id="said"></p>
    </div>
    <svg class="ghost" id="ghost" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 3l14 7-6 2-2 6z" fill="#fff" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/></svg>
    <p class="keys" id="keys" aria-hidden="true"></p>
  </div>`;

page({
  file: "index.html",
  title: "Hissu Tools: clipboard, snipping and window tools for Linux",
  description: "Clipboard history, snipping, emoji, snap layouts and more for GNOME on Linux. Free and open source.",
  head:
    jsonld({ "@context": "https://schema.org", "@type": "SoftwareApplication", name: "Hissu Tools", operatingSystem: "Linux", applicationCategory: "UtilitiesApplication", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" } }) +
    jsonld({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: data.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }),
  body: `
<section class="sweep" id="sweep" aria-labelledby="hero-title">
  <div class="sweep-stage">
    <div class="backdrop" aria-hidden="true"><span class="orb"></span><span class="dots"></span></div>
    <div class="sweep-layer sweep-paper"><div class="hero wrap">${pitch(false)}<div class="demo-home">${demo}</div></div></div>
    <div class="sweep-layer sweep-brand" aria-hidden="true" inert><div class="hero wrap">${pitch(true)}<div class="demo-hole"></div></div></div>
    <div class="sweep-frame" aria-hidden="true"><i></i><i></i><i></i><i></i><b class="size"></b></div>
    <div class="sweep-layer sweep-over"><div class="hero wrap"><div></div><div class="demo-dock"></div></div></div>
  </div>
</section>

<section class="wrap section" id="tools" aria-labelledby="tools-title">
  <h2 id="tools-title">See it working</h2>
  <p>Real screenshots of the app. Click one to look closer.</p>
  ${tabs("Tool", data.tour.map((t) => [t.id, t.tab, t.icon]))}
  ${data.tour.map((t) => `<section class="panel tour${t.wide ? " wide" : ""}" id="panel-${t.id}" aria-label="${esc(t.tab)}">
    <div class="copy">
      <div class="head">${icon(t.icon, "feature-icon")}<h3>${esc(t.title)}</h3></div>
      <p>${esc(t.text)}</p>
      <ul class="checks">${t.points.map((p) => `<li>${icon("check")}${esc(p)}</li>`).join("")}</ul>
    </div>
    <figure>${shot(t.shot, t.title)}</figure>
  </section>`).join("")}
</section>

<section class="wrap section looks" aria-labelledby="looks-title">
  <div class="copy">
    <h2 id="looks-title">Make it look yours</h2>
    <p>Glass, gradient, solid or plain GNOME. Light or dark, six colour themes or two colours of your own, with your corners and animations.</p>
    <div class="looklist js-only" role="tablist" aria-label="Look">${data.looks.map(([id, name, text], i) => `<button type="button" role="tab" class="look-tab" id="tab-${id}" aria-controls="panel-${id}" aria-selected="${i === 0}" tabindex="${i ? -1 : 0}"><span class="swatch swatch-${id}" aria-hidden="true"><i></i><b></b></span><span class="look-name"><strong>${esc(name)}</strong><small>${esc(text)}</small></span>${icon("check", "look-check")}</button>`).join("")}</div>
  </div>
  <div class="reveal">${data.looks.map(([id, name]) => `<figure class="panel" id="panel-${id}" aria-label="${esc(name)}">${shot(id, `${name} clipboard window`)}</figure>`).join("")}</div>
</section>

<section class="wrap section" id="setup" aria-labelledby="setup-title">
  <h2 id="setup-title">Set up in three steps</h2>
  <p>No password needed. Everything goes into your home folder.</p>
  <ol class="steps" id="steps">
    <li><span class="num">1</span><h3>Run one command</h3><p>Copy the line below into a terminal.</p></li>
    <li><span class="num">2</span><h3>Log out and back in</h3><p>GNOME only loads new extensions when you log in.</p></li>
    <li><span class="num">3</span><h3>Open Hissu Tools</h3><p>Tick the tools you want on the welcome screen.</p></li>
  </ol>
  ${command(installLines, "install commands")}
  <p class="fine">For GNOME 50, such as Ubuntu 26.04. Missing something? <code>sudo apt install gjs gir1.2-adw-1 gir1.2-soup-3.0 curl openssh-client</code></p>
  <details class="more"><summary>${icon("folder")}Install from the source code instead</summary>${command(data.source, "source install commands")}</details>
  <div class="after">
    <div class="welcome reveal">${shot("welcome", "The welcome screen")}</div>
    <div class="copy">
      <h3>Updates</h3>
      <p>Open Hissu Tools, go to General, press Check, then Update. Releases are signed and checked before they install. You can also run the install command again.</p>
      <h3>Remove it</h3>
      <p>One line, and your shortcuts come back.</p>
      ${command([data.uninstall], "remove command")}
      <p class="fine">Add <code>--purge</code> to the end to delete your settings and clipboard history too.</p>
      <p><a href="install.html">Read the full install guide</a></p>
    </div>
  </div>
</section>

<section class="wrap section" aria-labelledby="keys-title">
  <h2 id="keys-title">Shortcuts you already know</h2>
  <dl class="keylist press">${data.shortcuts.map(([name, combo], i) => `<div style="--i:${i}"><dt>${esc(name)}</dt><dd>${keys(combo)}</dd></div>`).join("")}</dl>
  <p><a href="usage.html">Learn what each tool can do</a></p>
</section>

<section class="wrap section" id="docs" aria-labelledby="docs-title">
  <h2 id="docs-title">Documentation</h2>
  <div class="cards">${data.docs.map(([id, title, summary, i]) => `<a href="${id}.html"><span class="head">${icon(i)}<h3>${esc(title)}</h3></span><p>${esc(summary)}</p></a>`).join("")}</div>
</section>

<section class="wrap section" id="status" aria-labelledby="status-title">
  <h2 id="status-title">What you get</h2>
  <ul class="checks wide-checks">${data.ready.map((t) => `<li>${icon("check")}${esc(t)}</li>`).join("")}</ul>
</section>

<section class="wrap section" id="privacy" aria-labelledby="privacy-title">
  <h2 id="privacy-title">Your clipboard stays on your computer</h2>
  <div class="ledger">
    <div><h3>${icon("hard-drive")}Stays with you</h3><ul><li>Clipboard history, with a limit, a pause switch and Clear all</li><li>Screenshots and recordings</li><li>Your settings</li></ul></div>
    <div><h3>${icon("wifi")}Uses the network</h3><ul><li>A daily check for a newer version, which you can switch off</li><li>Downloading an update when you press Update</li></ul></div>
  </div>
  <p><a href="privacy.html">Read the privacy page</a></p>
</section>

<section class="wrap section" id="faq" aria-labelledby="faq-title">
  <h2 id="faq-title">Questions</h2>
  <div class="faq">${data.faq.map(([q, a]) => `<div><h3>${esc(q)}</h3><p>${esc(a)}</p></div>`).join("")}</div>
</section>

<section class="end-band" aria-labelledby="end-title">
  <div class="wrap end"><div class="end-card draw"><i></i><i></i><i></i><i></i>
    <img src="logo.svg" width="72" height="72" alt="">
    <h2 id="end-title">Try it and tell us</h2>
    <p>Report what breaks and what you miss most</p>
    <a class="button" href="${data.repo}/issues">${icon("message-square")}Report on GitHub</a>
  </div></div>
</section>`,
});

for (const [id, title, summary] of data.docs) {
  const { html, headings } = markdown(read(`../docs/${id}.md`));
  page({
    file: `${id}.html`,
    title: `${title}: Hissu Tools`,
    description: summary,
    body: `<div class="wrap docs">
<aside>
  <nav aria-label="Documentation">${data.docs.map(([other, name]) => `<a href="${other}.html"${other === id ? ' aria-current="page"' : ""}>${esc(name)}</a>`).join("")}</nav>
  ${headings.length ? `<nav class="toc" aria-label="On this page"><b>On this page</b>${headings.map(([h, name]) => `<a href="#${h}">${esc(name)}</a>`).join("")}</nav>` : ""}
</aside>
<article class="prose"><h1>${esc(title)}</h1>${html}</article>
</div>`,
  });
}

const doc = (file, title, body) => page({ file, title: `${title}: Hissu Tools`, description: `${title} for Hissu Tools.`, body: `<article class="wrap doc"><h1>${title}</h1>${body}</article>` });
doc("changelog.html", "Changelog", changelog());
const privacy = read("../docs/plan/privacy.md").split(/\r?\n/).filter((l) => l.startsWith("- ") && !l.startsWith("- Planned")).map((l) => `<li>${inline(l.slice(2))}</li>`).join("");
doc("privacy.html", "Privacy", `<p>This is how the app treats your data.</p><ul>${privacy}</ul>
<h2>This website</h2><p>No cookies and no analytics are added by the site itself. Your theme choice is saved in your browser. The snip demo runs in your browser and uploads nothing. Whoever hosts the site may keep ordinary server logs.</p>`);
doc("terms.html", "Terms", `<p>Hissu Tools is free software under the GNU General Public License, version 3 or later. It comes with no warranty, as the licence describes.</p>
<p>Linux, Ubuntu, Windows and other names belong to their owners. Hissu Tools is not affiliated with Canonical or Microsoft.</p>`);

const paths = ["/", ...data.docs.map(([id]) => `/${id}`), "/changelog", "/privacy", "/terms"];
out("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${data.url}/sitemap.xml\n`);
out("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((p) => `<url><loc>${data.url}${p}</loc></url>`).join("")}</urlset>\n`);
out("llms.txt", `# Hissu Tools\n\nClipboard, snipping and window tools for Linux (GNOME 50). Free and open source (GPL-3.0).\n\n${data.ready.map((t) => `- ${t}`).join("\n")}\n`);
console.log("Built site/dist");
