// Atualiza site/data/noticias.json a partir das fontes listadas em site/data/fontes.json.
// Roda no GitHub Actions (Node 20+), sem dependências externas.
import { readFile, writeFile } from 'node:fs/promises';

const RAIZ = new URL('../site/data/', import.meta.url);
const cfg = JSON.parse(await readFile(new URL('fontes.json', RAIZ), 'utf8'));
const MAX = cfg.maxItens ?? 30;
const TAM = cfg.tamanhoResumo ?? 280;

const MESES = { jan: 0, fev: 1, feb: 1, mar: 2, abr: 3, apr: 3, mai: 4, may: 4, jun: 5, jul: 6, ago: 7, aug: 7, set: 8, sep: 8, out: 9, oct: 9, nov: 10, dez: 11, dec: 11 };

function lerData(txt) {
  if (!txt) return null;
  const t = txt.trim();
  const d = new Date(t);
  if (!isNaN(d)) return d.toISOString();
  // Formatos como "Ter, nov 24 2026 14:21:00" ou "24 nov 2026 14:21"
  const m1 = t.match(/([a-zç]{3})[a-zç]*\.?\s+(\d{1,2})\s+(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/i);
  const m2 = t.match(/(\d{1,2})\s+([a-zç]{3})[a-zç]*\.?\s+(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/i);
  const m3 = t.match(/(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  let y, mo, da, h = 12, mi = 0;
  if (m1 && MESES[m1[1].toLowerCase()] !== undefined) { mo = MESES[m1[1].toLowerCase()]; da = +m1[2]; y = +m1[3]; h = +(m1[4] ?? 12); mi = +(m1[5] ?? 0); }
  else if (m2 && MESES[m2[2].toLowerCase()] !== undefined) { da = +m2[1]; mo = MESES[m2[2].toLowerCase()]; y = +m2[3]; h = +(m2[4] ?? 12); mi = +(m2[5] ?? 0); }
  else if (m3) { da = +m3[1]; mo = +m3[2] - 1; y = +m3[3]; h = +(m3[4] ?? 12); mi = +(m3[5] ?? 0); }
  else return null;
  return new Date(Date.UTC(y, mo, da, h + 3, mi)).toISOString(); // horário de Brasília → UTC
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
function decodificar(s) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
}
function texto(s) {
  if (!s) return '';
  s = s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  s = decodificar(s);                       // entidades podem esconder HTML
  s = s.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ');
  return decodificar(s).replace(/\s+/g, ' ').replace(/\s+([.,;:!?])/g, '$1').trim();
}
function tag(bloco, nomes) {
  for (const n of nomes) {
    const m = bloco.match(new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`, 'i'));
    if (m) return m[1];
  }
  return '';
}
function linkAtom(bloco) {
  const m = bloco.match(/<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i) || bloco.match(/<link[^>]*href=["']([^"']+)["']/i);
  return m ? m[1] : '';
}
function resumir(s) {
  if (s.length <= TAM) return s;
  const c = s.slice(0, TAM);
  return c.slice(0, c.lastIndexOf(' ') > 0 ? c.lastIndexOf(' ') : TAM).replace(/[\s,;:.]+$/, '') + '…';
}

export function interpretar(xml, fonte) {
  const blocos = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  const ignorar = (fonte.ignorarTitulosIniciadosPor || []).map(p => p.toLowerCase());
  const palavras = (fonte.somenteComPalavras || []).map(p => p.toLowerCase());
  const itens = [];
  for (const b of blocos) {
    const titulo = texto(tag(b, ['title']));
    let link = texto(tag(b, ['link'])) || linkAtom(b) || texto(tag(b, ['guid']));
    if (!titulo || !/^https?:\/\//i.test(link)) continue;
    if (ignorar.some(p => titulo.toLowerCase().startsWith(p))) continue;
    const resumo = resumir(texto(tag(b, ['description', 'summary', 'content:encoded', 'content'])));
    if (palavras.length) {
      const alvo = (titulo + ' ' + resumo).toLowerCase();
      if (!palavras.some(p => alvo.includes(p))) continue;
    }
    const data = lerData(texto(tag(b, ['pubDate', 'dc:date', 'published', 'updated'])));
    itens.push({ fonte: fonte.nome, titulo, resumo, link, data });
    if (itens.length >= (fonte.maxItens ?? 10)) break;
  }
  return itens;
}

async function baixar(url) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { 'User-Agent': 'Mozilla/5.0 (atualizador de noticias; pintoaraujo.com.br)', Accept: 'application/rss+xml, application/xml, text/xml, */*' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const buf = Buffer.from(await r.arrayBuffer());
    const cab = buf.subarray(0, 200).toString('latin1');
    const enc = (cab.match(/encoding=["']([^"']+)["']/i) || [])[1]?.toLowerCase();
    return new TextDecoder(enc && enc !== 'utf-8' ? enc : 'utf-8').decode(buf);
  } finally { clearTimeout(t); }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const anterior = JSON.parse(await readFile(new URL('noticias.json', RAIZ), 'utf8').catch(() => '{"itens":[]}'));
  let todos = [];
  for (const f of cfg.fontes) {
    try {
      const itens = interpretar(await baixar(f.url), f);
      console.log(`${f.nome}: ${itens.length} itens`);
      todos.push(...itens);
    } catch (e) {
      console.warn(`${f.nome}: falhou (${e.message}) — mantendo as notícias anteriores dessa fonte`);
      todos.push(...(anterior.itens || []).filter(n => n.fonte === f.nome));
    }
  }
  const vistos = new Set();
  todos = todos.filter(n => { const k = n.link.replace(/[?#].*$/, ''); if (vistos.has(k)) return false; vistos.add(k); return true; });
  todos.sort((a, b) => (b.data || '').localeCompare(a.data || ''));
  const saida = { atualizadoEm: new Date().toISOString(), itens: todos.slice(0, MAX) };
  await writeFile(new URL('noticias.json', RAIZ), JSON.stringify(saida, null, 2) + '\n');
  console.log(`Total gravado: ${saida.itens.length}`);
}
