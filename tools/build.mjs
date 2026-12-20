// Builds the static site from content/*.html into page folders (GitHub Pages serves the result as-is).
// Usage: node tools/build.mjs   (no dependencies; Node 20+)
// Each content file starts with a front-matter block:
//   <!--
//   path: /platform/
//   title: Page title
//   description: One sentence for search results.
//   nav: Platform            (optional: the menu entry this page belongs to)
//   noindex: true            (optional)
//   -->
// {{origin}}, {{appOrigin}}, {{enquiryAction}}, {{email}}, {{supportEmail}}, {{privacyVersion}} and
// {{updated}} are replaced from tools/site.json.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const site = JSON.parse(readFileSync(join(root, 'tools', 'site.json'), 'utf8'));
// The enquiry form needs the app (app.novahq.uk) live with ENQUIRY_FORM=true. Until then site.json keeps it
// off and the contact page offers email only. ENQUIRY_FORM=on|off in the environment overrides it for a test build.
if (process.env.ENQUIRY_FORM) site.enquiryForm = process.env.ENQUIRY_FORM === 'on';
const NAV = [
  ['/platform/', 'Platform'],
  ['/solutions/', 'Solutions'],
  ['/how-it-works/', 'How it works'],
  ['/pricing/', 'Pricing'],
  ['/pilot/', 'Pilot programme'],
  ['/about/', 'About'],
];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fill = (s) => s
  .replace(/<!--if:(\w+)-->([\s\S]*?)<!--endif-->\n?/g, (m, k, inner) => (site[k] ? inner : ''))
  .replace(/<!--ifnot:(\w+)-->([\s\S]*?)<!--endif-->\n?/g, (m, k, inner) => (site[k] ? '' : inner))
  .replace(/\{\{(\w+)\}\}/g, (m, k) => (k in site ? site[k] : m));

// The policy a browser applies even where the host cannot send headers (GitHub Pages). The same
// policy, plus frame-ancestors, should also be sent as a header by Cloudflare (docs/website runbook).
const CSP = `default-src 'none'; style-src 'self'; img-src 'self'; form-action ${site.appOrigin} mailto:; base-uri 'none'; upgrade-insecure-requests`;

function page(meta, body) {
  const url = site.origin + meta.path;
  const nav = NAV.map(([href, label]) => `<a href="${href}"${meta.nav === label ? ' aria-current="page"' : ''}>${esc(label)}</a>`).join('\n          ');
  return `<!DOCTYPE html>
<html lang="en-GB">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="${CSP}">
    <meta name="referrer" content="strict-origin-when-cross-origin">
    <title>${esc(meta.title)}</title>
    <meta name="description" content="${esc(meta.description)}">
    <link rel="canonical" href="${url}">
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <meta name="theme-color" content="#1A2744">
    <meta name="robots" content="${meta.noindex ? 'noindex,follow' : 'index,follow'}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="NEXORA">
    <meta property="og:locale" content="en_GB">
    <meta property="og:url" content="${url}">
    <meta property="og:title" content="${esc(meta.title)}">
    <meta property="og:description" content="${esc(meta.description)}">
    <meta name="twitter:card" content="summary">
    <link rel="stylesheet" href="/styles.css">
  </head>
  <body>
    <a class="skip-link" href="#main">Skip to content</a>
    <header class="site-header">
      <div class="wrap header-inner">
        <a class="wordmark" href="/">NEXORA</a>
        <nav class="nav" aria-label="Primary">
          ${nav}
        </nav>
        <div class="header-actions">
          <a class="signin" href="${site.appOrigin}/login">Sign in</a>
          <a class="btn" href="/contact/">Book a demo</a>
        </div>
      </div>
    </header>

    <main id="main">
${fill(body).trimEnd()}
    </main>

    <footer class="site-footer">
      <div class="wrap footer-grid">
        <div>
          <p><strong>NEXORA</strong>, Nottingham, United Kingdom</p>
          <p>General enquiries: <a href="mailto:${site.email}">${site.email}</a></p>
          <p>Customer support: <a href="mailto:${site.supportEmail}">${site.supportEmail}</a></p>
        </div>
        <nav aria-label="Footer">
          <a href="/contact/">Contact and demo</a>
          <a href="/pilot/">Pilot programme</a>
          <a href="/privacy/">Privacy policy</a>
          <a href="/terms/">Terms of service</a>
          <a href="/.well-known/security.txt">Report a security issue</a>
        </nav>
      </div>
    </footer>
  </body>
</html>
`;
}

const pages = [];
for (const file of readdirSync(join(root, 'content')).filter((f) => f.endsWith('.html')).sort()) {
  const src = readFileSync(join(root, 'content', file), 'utf8');
  const m = /^<!--\n([\s\S]*?)\n-->\n/.exec(src);
  if (!m) throw new Error(`${file}: missing front matter`);
  const meta = Object.fromEntries(m[1].split('\n').map((l) => l.match(/^(\w+):\s*(.*)$/)).filter(Boolean).map(([, k, v]) => [k, v === 'true' ? true : v]));
  for (const k of ['path', 'title', 'description']) if (!meta[k]) throw new Error(`${file}: front matter needs ${k}`);
  const html = page(meta, src.slice(m[0].length));
  const out = meta.path === '/404.html' ? join(root, '404.html') : join(root, ...meta.path.split('/').filter(Boolean), 'index.html');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
  pages.push(meta);
}
const today = site.updated;
const urls = pages.filter((p) => !p.noindex && p.path.endsWith('/')).map((p) => `  <url><loc>${site.origin}${p.path}</loc><lastmod>${today}</lastmod></url>`);
writeFileSync(join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
writeFileSync(join(root, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /thanks/\nDisallow: /content/\nDisallow: /tools/\n\nSitemap: ${site.origin}/sitemap.xml\n`);
mkdirSync(join(root, '.well-known'), { recursive: true });
const expires = new Date(Date.parse(today) + 330 * 86_400_000).toISOString().replace(/\.\d{3}Z$/, 'Z');
writeFileSync(join(root, '.well-known', 'security.txt'), `Contact: mailto:${site.supportEmail}\nExpires: ${expires}\nPreferred-Languages: en\nCanonical: ${site.origin}/.well-known/security.txt\nPolicy: ${site.origin}/privacy/#security\n`);
console.log(`built ${pages.length} pages, sitemap with ${urls.length} URLs; enquiry form ${site.enquiryForm ? 'ON (posts to ' + site.enquiryAction + ')' : 'off (email only)'}`);
