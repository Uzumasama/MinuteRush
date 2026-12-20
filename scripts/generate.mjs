import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { join } from 'node:path';
import { GAMES, validateRegistry } from '../js/registry.mjs';
import { SITE_URL } from '../js/config.mjs';

const root = new URL('../', import.meta.url);
const checkOnly = process.argv.includes('--check');
const path = name => new URL(name, root);
const read = name => readFile(path(name), 'utf8');
const writeIfChanged = async (name, content) => {
  let old;
  try { old = await read(name); } catch { old = null; }
  if (old !== content) {
    if (checkOnly) throw Error(`${name} differs from generator output`);
    await writeFile(path(name), content);
  }
};
const escape = value => String(value).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const errors = validateRegistry(GAMES);
if (errors.length) throw Error(errors.join('\n'));
const template = await read('scripts/templates/play.html');
await mkdir(path('play/'), { recursive: true });
for (const game of GAMES) {
  const canonical = `${SITE_URL}/play/${game.slug}`;
  const title = `${game.title} — Free 1-Minute Game | MinuteRush`;
  const more = GAMES.filter(other => other.slug !== game.slug).map(other => `<p><a href="/play/${escape(other.slug)}">${escape(other.title)}</a></p>`).join('') || '<p>More games are coming soon.</p>';
  const jsonLd = JSON.stringify({ '@context': 'https://schema.org', '@graph': [
    { '@type':'WebPage', name:title, url:canonical, description:game.description, inLanguage:'en' },
    { '@type':'BreadcrumbList', itemListElement:[
      { '@type':'ListItem', position:1, name:'Home', item:`${SITE_URL}/` },
      { '@type':'ListItem', position:2, name:game.title, item:canonical }
    ] }
  ] }).replaceAll('<','\\u003c');
  let hasGameCss = false;
  try { await access(path(`css/games/${game.slug}.css`)); hasGameCss = true; } catch {}
  const values = { DESCRIPTION:escape(game.description), CANONICAL:escape(canonical), TITLE:escape(title), GAME_TITLE:escape(game.title), SLUG:escape(game.slug), GAME_CSS:hasGameCss ? `\n<link rel="stylesheet" href="/css/games/${escape(game.slug)}.css">` : '', JSON_LD:jsonLd, MORE_GAMES:more };
  const html = template.replace(/{{([A-Z_]+)}}/g, (_, key) => values[key] ?? '');
  await writeIfChanged(`play/${game.slug}.html`, html);
}
let home = await read('index.html');
const start = '<!-- GENERATED:GAME_CARDS:START -->';
const end = '<!-- GENERATED:GAME_CARDS:END -->';
if (home.includes(start) && home.includes(end)) {
  const cards = GAMES.map(game => `<article class="card" data-category="${escape(game.category)}" data-mood="${escape(game.mood)}"><div class="icon" aria-hidden="true">${escape(game.icon)}</div><h2>${escape(game.title)}</h2><p>${escape(game.tagline)}</p><a class="play" href="/play/${escape(game.slug)}">Play →</a><div class="best" id="best-${escape(game.id)}">Personal best: 0</div></article>`).join('\n');
  home = home.slice(0, home.indexOf(start) + start.length) + '\n' + cards + '\n' + home.slice(home.indexOf(end));
  await writeIfChanged('index.html', home);
} else console.log('Game card markers absent; leaving index.html unchanged.');
const guideStart = '<!-- GENERATED:GUIDE_LINKS:START -->';
const guideEnd = '<!-- GENERATED:GUIDE_LINKS:END -->';
if (home.includes(guideStart) && home.includes(guideEnd)) {
  const guides = GAMES.map(game => `<article><h3>${escape(game.title)}</h3><p>${escape(game.tagline)}</p><a href="/${escape(game.slug)}-guide">Read the ${escape(game.title)} guide →</a></article>`).join('\n');
  home = home.slice(0, home.indexOf(guideStart) + guideStart.length) + '\n' + guides + '\n' + home.slice(home.indexOf(guideEnd));
  await writeIfChanged('index.html', home);
}
const sitemap = await read('sitemap.xml');
const staticUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]).filter(url =>
  !GAMES.some(game => url === `${SITE_URL}/play/${game.slug}` || url === `${SITE_URL}/${game.slug}-guide`));
for (const game of GAMES) {
  staticUrls.push(`${SITE_URL}/play/${game.slug}`, `${SITE_URL}/${game.slug}-guide`);
}
const unique = [...new Set(staticUrls)];
await writeIfChanged('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${unique.map(url => `  <url>\n    <loc>${escape(url)}</loc>\n  </url>`).join('\n')}\n</urlset>\n`);
