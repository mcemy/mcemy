// Gera languages.svg. Uso: node generate-cards.mjs <usuario> <pasta>
import fs from 'node:fs';
import path from 'node:path';

const [user, out = 'dist'] = process.argv.slice(2);
if (!user) throw new Error('Informe o usuario do GitHub');

const C = { bg: '#FFF0F5', text: '#2E2A25', border: '#E8DCCF' };
const PALETTE = ['#7AA6A1', '#F4A9BC', '#C7A7CC', '#E0A458', '#5B7DB1', '#A3B18A', '#B5838D', '#8D7B68'];
const FONT = `font-family="'Segoe UI', Ubuntu, Helvetica, Arial, sans-serif" fill="${C.text}"`;
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

async function get(url, headers = {}) {
  const r = await fetch(url, { headers: { 'User-Agent': 'readme-cards', ...headers }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${r.status} em ${url}`);
  return r;
}
const token = process.env.GITHUB_TOKEN;
const api = async p => (await get(`https://api.github.com${p}`, token ? { Authorization: `Bearer ${token}` } : {})).json();

const card = (w, h, label, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">
<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="6" fill="${C.bg}" stroke="${C.border}"/>
${body}
</svg>\n`;

async function languages() {
  const repos = (await api(`/users/${user}/repos?per_page=100`)).filter(r => !r.fork && r.name !== user);
  const totals = {};
  for (const langs of await Promise.all(repos.map(r => api(`/repos/${r.full_name}/languages`))))
    for (const [k, v] of Object.entries(langs)) totals[k] = (totals[k] || 0) + v;
  const top = Object.entries(totals).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const sum = top.reduce((s, [, v]) => s + v, 0);
  if (!sum) throw new Error('Nenhuma linguagem encontrada');
  let x = 20;
  const bar = top.map(([, v], i) => {
    const w = v / sum * 280, r = `<rect x="${x.toFixed(2)}" y="50" width="${w.toFixed(2)}" height="10" fill="${PALETTE[i]}"/>`;
    x += w;
    return r;
  }).join('');
  const items = top.map(([k, v], i) => {
    const cx = 20 + (i % 2) * 145, cy = 84 + Math.floor(i / 2) * 24;
    return `<circle cx="${cx + 5}" cy="${cy - 4}" r="5" fill="${PALETTE[i]}"/><text x="${cx + 16}" y="${cy}" font-size="12" ${FONT}>${esc(k)} ${(v / sum * 100).toFixed(1)}%</text>`;
  }).join('\n');
  return card(320, 84 + Math.ceil(top.length / 2) * 24, 'Most used languages',
    `<text x="20" y="32" font-size="16" font-weight="600" ${FONT}>Most Used Languages</text>
<clipPath id="b"><rect x="20" y="50" width="280" height="10" rx="5"/></clipPath><g clip-path="url(#b)">${bar}</g>\n${items}`);
}

const svg = await languages();
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'languages.svg'), svg);
console.log('Card gerado em', out);
