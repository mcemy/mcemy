// Gera languages.svg e activity.svg. Uso: node generate-cards.mjs <usuario> <pasta>
import fs from 'node:fs';
import path from 'node:path';

const [user, out = 'dist'] = process.argv.slice(2);
if (!user) throw new Error('Informe o usuario do GitHub');

const C = { bg: '#FFF0F5', text: '#2E2A25', border: '#E8DCCF', line: '#7AA6A1', point: '#FFD1DC' };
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

async function activity() {
  const html = await (await get(`https://github.com/users/${user}/contributions`)).text();
  const dates = {}, days = [];
  for (const [tag] of html.matchAll(/<td[^>]*data-date=[^>]*>/g))
    dates[tag.match(/ id="([^"]+)"/)[1]] = tag.match(/data-date="([^"]+)"/)[1];
  for (const [, id, text] of html.matchAll(/<tool-tip[^>]*\sfor="([^"]+)"[^>]*>\s*([^<]*)/g)) {
    const n = text.match(/^(No|[\d,]+) contribution/);
    if (dates[id] && n) days.push({ date: dates[id], n: n[1] === 'No' ? 0 : Number(n[1].replace(/,/g, '')) });
  }
  if (days.length < 300) throw new Error('O formato da pagina de contribuicoes mudou');
  const last = days.sort((a, b) => a.date.localeCompare(b.date)).slice(-31);
  const W = 840, H = 300, L = 50, R = 20, T = 60, B = 45;
  const step = Math.max(1, Math.ceil(Math.max(...last.map(d => d.n)) / 4)), max = step * 4;
  const X = i => L + i * (W - L - R) / (last.length - 1), Y = n => H - B - n / max * (H - T - B);
  const pts = last.map((d, i) => `${X(i).toFixed(1)},${Y(d.n).toFixed(1)}`);
  const grid = [0, 1, 2, 3, 4].map(k => `<line x1="${L}" x2="${W - R}" y1="${Y(k * step)}" y2="${Y(k * step)}" stroke="${C.text}" stroke-opacity=".12"/><text x="${L - 10}" y="${Y(k * step) + 4}" font-size="11" text-anchor="end" ${FONT}>${k * step}</text>`).join('\n');
  const labels = last.map((d, i) => i % 3 ? '' : `<text x="${X(i).toFixed(1)}" y="${H - 20}" font-size="11" text-anchor="middle" ${FONT}>${d.date.slice(8)}/${d.date.slice(5, 7)}</text>`).join('');
  return card(W, H, 'Contributions in the last 31 days',
    `<text x="${W / 2}" y="34" font-size="18" font-weight="600" text-anchor="middle" ${FONT}>${esc(user)}'s Contribution Graph</text>
${grid}
<polygon points="${X(0)},${Y(0)} ${pts.join(' ')} ${X(last.length - 1)},${Y(0)}" fill="${C.point}" fill-opacity=".5"/>
<polyline points="${pts.join(' ')}" fill="none" stroke="${C.line}" stroke-width="3" stroke-linejoin="round"/>
${pts.map(p => `<circle cx="${p.split(',')[0]}" cy="${p.split(',')[1]}" r="4" fill="${C.point}" stroke="${C.line}"/>`).join('')}
${labels}`);
}

const [l, a] = await Promise.all([languages(), activity()]);
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'languages.svg'), l);
fs.writeFileSync(path.join(out, 'activity.svg'), a);
console.log('Cards gerados em', out);
