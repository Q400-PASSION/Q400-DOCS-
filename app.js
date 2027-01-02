const Q400_WEB = false, Q400_VERSION = 9;
const VIEWS = {};
/* Petit moteur de gabarits : {{ chemin }}, <sc-if value>, <sc-for list as>, onClick/onChange, ref. */
const DC = (() => {
  const SVG = 'http://www.w3.org/2000/svg';
  const get = (scope, path) => { let v = scope; for (const k of path) { if (v == null) return undefined; v = v[k]; } return v; };
  const parse = (s) => { // texte -> morceaux
    const out = []; let i = 0;
    s.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (m, p, at) => { if (at > i) out.push(s.slice(i, at)); out.push(p.split('.')); i = at + m.length; });
    if (i < s.length) out.push(s.slice(i));
    return out;
  };
  const text = (parts, scope) => parts.map((p) => { if (typeof p === 'string') return p; const v = get(scope, p); return v == null || v === false || v === true ? '' : String(v); }).join('');
  let uid = 0;
  function compile(node) {
    const kids = [...node.childNodes].map((c) => {
      if (c.nodeType === 3) { const t = c.nodeValue; return /^\s*\n\s*$/.test(t) || !t ? null : { id: ++uid, kind: 't', parts: parse(t) }; }
      return c.nodeType === 1 ? compile(c) : null;
    }).filter(Boolean);
    const tag = node.nodeName.toLowerCase(), at = {};
    for (const a of node.attributes || []) at[a.name] = parse(a.value);
    if (tag === 'sc-if') return { id: ++uid, kind: 'if', path: at.value[0], kids };
    if (tag === 'sc-for') return { id: ++uid, kind: 'for', path: at.list[0], as: node.getAttribute('as'), kids };
    return { id: ++uid, kind: 'e', tag: node.namespaceURI === SVG ? node.nodeName : tag, svg: node.namespaceURI === SVG, at, kids };
  }
  function expand(list, scope, pre, out) {
    for (const n of list) {
      if (n.kind === 'if') { if (get(scope, n.path)) expand(n.kids, scope, pre, out); }
      else if (n.kind === 'for') (get(scope, n.path) || []).forEach((v, i) => expand(n.kids, { __proto__: scope, [n.as]: v }, pre + n.id + ':' + i + '/', out));
      else out.push({ n, scope, key: pre + n.id });
    }
    return out;
  }
  function patch(parent, list, scope) {
    const want = expand(list, scope, '', []), old = new Map();
    for (const c of [...parent.childNodes]) if (c.$k) old.set(c.$k, c); else c.remove();
    let cur = parent.firstChild;
    for (const w of want) {
      let el = old.get(w.key);
      if (el) old.delete(w.key);
      else { el = w.n.kind === 't' ? document.createTextNode('') : w.n.svg ? document.createElementNS(SVG, w.n.tag) : document.createElement(w.n.tag); el.$k = w.key; el.$a = {}; }
      if (w.n.kind === 't') { const t = text(w.n.parts, w.scope); if (el.nodeValue !== t) el.nodeValue = t; }
      if (el === cur) cur = cur.nextSibling; else parent.insertBefore(el, cur);
      if (w.n.kind === 'e') { patch(el, w.n.kids, w.scope); attrs(el, w); }
    }
    for (const c of old.values()) { drop(c); c.remove(); }
  }
  const drop = (el) => { if (el.$ref) el.$ref(null); for (const c of el.childNodes) drop(c); };
  function attrs(el, { n, scope }) {
    for (const name in n.at) {
      const p = n.at[name];
      if (name === 'onclick' || name === 'onchange') {
        const f = get(scope, p[0]), prop = name === 'onclick' ? 'onclick' : el.tagName === 'SELECT' ? 'onchange' : 'oninput';
        el[prop] = f || null; continue;
      }
      if (name === 'ref') { const f = get(scope, p[0]); if (el.$ref !== f) { el.$ref = f; if (f) f(el); } continue; }
      const v = text(p, scope);
      if (name === 'value' && /^(INPUT|SELECT)$/.test(el.tagName)) { if (el.value !== v) el.value = v; continue; }
      if (el.$a[name] !== v) { el.$a[name] = v; if (name === 'src' && !v) el.removeAttribute('src'); else el.setAttribute(name, v); }
    }
  }
  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = {}; }
    setState(x) { this.state = { ...this.state, ...x }; this.draw(); }
    draw() { if (!this.$root || this.$wait) return; this.$wait = true; queueMicrotask(() => { this.$wait = false; this.paint(); }); }
    paint() { patch(this.$root, this.$tpl, this.renderVals()); if (this.componentDidUpdate) this.componentDidUpdate(); }
    mount(root, tpl) {
      const t = document.createElement('template'); t.innerHTML = tpl;
      this.$tpl = compile(t.content).kids; this.$root = root;
      patch(root, this.$tpl, this.renderVals()); if (this.componentDidMount) this.componentDidMount();
    }
  }
  return { DCLogic };
})();

VIEWS.chk = { tpl: "<div style=\"{{ theme }}; height: 100%; display: flex; flex-direction: column; background: var(--bg); color: var(--ink); font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: 16px; line-height: 1.3\">\n\n<div class=\"{{ bodyClass }}\">\n<nav class=\"rail\" ref=\"{{ railRef }}\" aria-label=\"{{ railLabel }}\" style=\"background: var(--rail); border-right: 1px solid var(--line)\">\n<sc-if value=\"{{ isSop }}\">\n<div style=\"flex: none; padding: 10px; border-bottom: 1px solid var(--line); display: flex; flex-direction: column; gap: 6px\">\n<label for=\"sop-q\" style=\"font-size: 14px; font-weight: 700\">Chercher un mot<\/label>\n<input id=\"sop-q\" type=\"search\" value=\"{{ q }}\" onChange=\"{{ setQ }}\" placeholder=\"flap 15, bleeds…\" autocomplete=\"off\" style=\"box-sizing: border-box; width: 100%; min-width: 150px; min-height: 44px; padding: 0 10px; border: 1px solid var(--line2); border-radius: 6px; background: var(--bg)\">\n<sc-if value=\"{{ q }}\"><div style=\"display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 14px\"><span role=\"status\">{{ hitText }}<\/span><button type=\"button\" onClick=\"{{ clearQ }}\" style=\"min-height: 44px; padding: 0 10px; border: 1px solid var(--line2); border-radius: 6px; background: transparent\">Effacer<\/button><\/div><\/sc-if>\n<\/div>\n<\/sc-if>\n<sc-for list=\"{{ rail }}\" as=\"p\">\n<sc-if value=\"{{ p.head }}\"><div class=\"grp\" style=\"flex: none; padding: 14px 12px 6px 14px; font-size: 14px; font-weight: 700; color: var(--soft)\">{{ p.head }}<\/div><\/sc-if>\n<button type=\"button\" onClick=\"{{ p.go }}\" aria-current=\"{{ p.current }}\" style=\"flex: none; display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 46px; padding: 5px 12px 5px {{ p.indent }}; border: 0; border-bottom: 1px solid var(--line); text-align: left; font-size: 14px; font-weight: {{ p.weight }}; background: {{ p.bg }}; color: {{ p.fg }}\">\n<span style=\"min-width: 0; overflow-wrap: break-word\">{{ p.t }}<sc-if value=\"{{ p.sub }}\"><span style=\"display: block; margin-top: 2px; font-weight: 400\">{{ p.sub }}<\/span><\/sc-if><\/span><span style=\"flex: none; font-variant-numeric: tabular-nums; font-weight: 400\">{{ p.count }}<\/span>\n<\/button>\n<\/sc-for>\n<sc-if value=\"{{ isSop }}\"><div class=\"grp\" style=\"flex: none; padding: 14px; font-size: 14px; color: var(--soft)\">Échantillon de {{ nSecs }} passages. Le reste de la SOP n’est pas encore recopié.<\/div><\/sc-if>\n<\/nav>\n<sc-if value=\"{{ isChk }}\">\n<main style=\"display: flex; flex-direction: column; min-width: 0; min-height: 0\">\n<div ref=\"{{ listRef }}\" style=\"flex: 1; min-height: 0; overflow-y: auto; position: relative; padding: 0 12px 55vh\">\n<sc-for list=\"{{ secs }}\" as=\"s\">\n<section data-sec=\"{{ s.i }}\" aria-label=\"{{ s.title }}\" style=\"padding-bottom: 22px\">\n<div class=\"stick\" style=\"position: sticky; top: 0; z-index: 2; padding: 12px 8px 6px; background: var(--bg)\"><h2 style=\"margin: 0; padding: 10px 12px; border: 2px solid var(--ink); background: {{ s.titleBg }}; font-size: 22px; line-height: 1.15; text-align: center\">{{ s.title }}<\/h2><\/div>\n<div style=\"display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 2px 8px 8px; font-size: 14px; color: var(--soft)\">\n<span>{{ s.method }}<\/span>\n<div style=\"flex: none; display: flex; gap: 8px\">\n<button class=\"narrow\" type=\"button\" onClick=\"{{ s.openSrc }}\" style=\"align-items: center; min-height: 44px; padding: 0 14px; border: 1px solid var(--ink); border-radius: 6px; background: transparent; color: var(--ink)\">{{ s.pageLabel }}<\/button>\n<sc-if value=\"{{ s.sop }}\"><button type=\"button\" onClick=\"{{ s.togglePanel }}\" aria-expanded=\"{{ s.panelOn }}\" style=\"min-height: 46px; padding: 0 18px; border: 2px solid var(--added); border-radius: 6px; background: {{ s.sopBg }}; color: {{ s.sopFg }}; font-size: 17px; font-weight: 700\">{{ s.sop }}<\/button><\/sc-if>\n<sc-if value=\"{{ s.noSop }}\"><span>Aucun passage SOP relié<\/span><\/sc-if>\n<\/div>\n<\/div>\n<sc-for list=\"{{ s.rows }}\" as=\"r\">\n<div style=\"display: flex; align-items: center; gap: 8px\">\n<button type=\"button\" onClick=\"{{ r.tick }}\" aria-pressed=\"{{ r.done }}\" data-next=\"{{ r.next }}\" data-id=\"{{ r.id }}\" style=\"flex: 1; min-width: 0; min-height: 46px; display: flex; align-items: center; gap: 12px; padding: 6px 8px; border: 0; border-radius: 6px; text-align: left; font-size: {{ rowSize }}; background: {{ r.bg }}; color: {{ r.fg }}\">\n<span style=\"flex: none; width: 26px; height: 26px; box-sizing: border-box; border: 2px solid {{ r.box }}; border-radius: 5px; background: {{ r.fill }}; display: grid; place-items: center\"><svg aria-hidden=\"true\" width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"{{ r.mark }}\" stroke-width=\"2.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 8.5 6.6 12 13 4.5\"><\/path><\/svg><\/span>\n<span>{{ r.a }}<sc-if value=\"{{ r.tag }}\"><span style=\"display: block; font-size: 14px; font-weight: 700; color: var(--added)\">{{ r.tag }}<\/span><\/sc-if><\/span>\n<span aria-hidden=\"true\" style=\"flex: 1; min-width: 12px; align-self: center; height: 0; margin-top: 8px; border-bottom: 2px dotted var(--dots)\"><\/span>\n<span style=\"text-align: right; font-weight: 700\">{{ r.b }}<\/span>\n<\/button>\n<sc-if value=\"{{ r.how }}\">\n<button type=\"button\" onClick=\"{{ r.toggle }}\" aria-expanded=\"{{ r.open }}\" aria-label=\"{{ r.howLabel }}\" style=\"flex: none; min-height: 44px; min-width: 76px; padding: 0 10px; border: 1px solid var(--line2); border-radius: 6px; background: transparent; font-size: 15px\">{{ r.howText }}<\/button>\n<\/sc-if>\n<\/div>\n<sc-if value=\"{{ r.shown }}\">\n<div data-how=\"1\" style=\"margin: 2px 8px 10px 46px; padding: 12px 14px; border-radius: 6px; background: var(--rail); font-size: 17px\">\n<ul style=\"margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 6px\"><sc-for list=\"{{ r.how }}\" as=\"h\"><li>{{ h }}<\/li><\/sc-for><\/ul>\n<div style=\"margin-top: 10px; font-size: 14px; color: var(--soft)\">Explication dictée, hors texte officiel<\/div>\n<\/div>\n<\/sc-if>\n<\/sc-for>\n<sc-if value=\"{{ s.note }}\">\n<div style=\"display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; padding: 12px 8px; font-size: 17px; font-style: italic\"><span><b>Note<\/b>: {{ s.note }}<\/span><button type=\"button\" onClick=\"{{ showIcing }}\" style=\"min-height: 44px; padding: 0 14px; border: 1px solid var(--ink); border-radius: 6px; background: transparent; font-size: 16px\">Voir la page 2.7<\/button><\/div>\n<\/sc-if>\n<sc-if value=\"{{ s.foot }}\"><div style=\"padding: 12px 8px; font-size: 16px\">{{ s.foot }}<\/div><\/sc-if>\n<\/section>\n<\/sc-for>\n<p style=\"margin: 30px 8px; text-align: center; font-size: 15px; color: var(--soft)\">Fin de la Normal checklist<\/p>\n<\/div>\n<footer style=\"display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 20px; border-top: 1px solid var(--line)\">\n<sc-if value=\"{{ idle }}\">\n<div style=\"display: flex; gap: 8px\"><button type=\"button\" onClick=\"{{ clearList }}\" style=\"min-height: 46px; padding: 0 14px; border: 1px solid var(--line2); border-radius: 6px; background: transparent\">{{ clearLabel }}<\/button>\n<button type=\"button\" onClick=\"{{ askReset }}\" style=\"min-height: 46px; padding: 0 14px; border: 1px solid var(--line2); border-radius: 6px; background: transparent\">Nouveau vol<\/button><\/div>\n<sc-if value=\"{{ left }}\"><button type=\"button\" onClick=\"{{ toFirst }}\" style=\"min-height: 46px; padding: 0 14px; border: 2px solid var(--ink); border-radius: 6px; background: transparent; font-weight: 700\">1re non cochée<\/button><\/sc-if>\n<\/sc-if>\n<sc-if value=\"{{ asking }}\">\n<b>Décocher toutes les listes ?<\/b>\n<div style=\"display: flex; gap: 8px\"><button type=\"button\" onClick=\"{{ cancelReset }}\" style=\"min-height: 46px; padding: 0 16px; border: 1px solid var(--line2); border-radius: 6px; background: transparent\">Annuler<\/button>\n<button type=\"button\" onClick=\"{{ reset }}\" style=\"min-height: 46px; padding: 0 16px; border: 2px solid var(--ink); border-radius: 6px; background: var(--ink); color: var(--bg); font-weight: 700\">Tout décocher<\/button><\/div>\n<\/sc-if>\n<\/footer>\n<\/main>\n<\/sc-if>\n<sc-if value=\"{{ showPass }}\">\n<section class=\"pass\" aria-label=\"Passage SOP\" style=\"display: flex; flex-direction: column; min-width: 0; min-height: 0; background: var(--bg); border-left: 1px solid var(--line)\">\n<div style=\"padding: 14px 16px 10px; display: flex; flex-direction: column; gap: 8px; border-bottom: 1px solid var(--line)\">\n<div style=\"display: flex; align-items: center; justify-content: space-between; gap: 12px\">\n<h2 style=\"margin: 0; font-size: 22px; line-height: 1.15\"><span style=\"font-weight: 400\">SOP {{ secNum }}<\/span> {{ secTitle }}<\/h2>\n<sc-if value=\"{{ isChk }}\"><button type=\"button\" onClick=\"{{ togglePanel }}\" style=\"flex: none; min-height: 44px; padding: 0 16px; border: 1px solid var(--ink); border-radius: 6px; background: transparent\">Fermer<\/button><\/sc-if>\n<\/div>\n<sc-if value=\"{{ chips }}\">\n<div style=\"display: flex; flex-wrap: wrap; gap: 6px\"><sc-for list=\"{{ chips }}\" as=\"c\"><button type=\"button\" onClick=\"{{ c.go }}\" aria-pressed=\"{{ c.on }}\" style=\"min-height: 44px; padding: 4px 12px; border: 1px solid var(--line2); border-radius: 6px; font-size: 15px; background: {{ c.bg }}; color: {{ c.fg }}\">{{ c.t }}<\/button><\/sc-for><\/div>\n<\/sc-if>\n<\/div>\n<div ref=\"{{ passRef }}\" style=\"flex: 1; min-height: 0; overflow-y: auto; padding: 0 16px 28px; font-size: 17px; line-height: 1.4\">\n<sc-for list=\"{{ blocks }}\" as=\"b\">\n<sc-if value=\"{{ b.P }}\"><div style=\"margin: 14px 0 10px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 12px; font-size: 14px; color: var(--soft)\"><span><b>Page {{ b.page }}<\/b> · rév. {{ b.rev }} du {{ b.date }}<\/span><button type=\"button\" onClick=\"{{ b.see }}\" style=\"min-height: 44px; padding: 0 12px; border: 1px solid var(--line2); border-radius: 6px; background: transparent; color: var(--ink)\">Page d’origine<\/button><\/div><\/sc-if>\n<sc-if value=\"{{ b.H }}\"><h3 style=\"margin: 18px 0 8px; font-size: 18px; line-height: 1.25\"><sc-for list=\"{{ b.s }}\" as=\"g\"><span data-hit=\"{{ g.h }}\" style=\"{{ g.st }}\">{{ g.s }}<\/span><\/sc-for><\/h3><\/sc-if>\n<sc-if value=\"{{ b.T }}\"><p style=\"margin: 0 0 10px; max-width: 70ch\"><sc-for list=\"{{ b.s }}\" as=\"g\"><span data-hit=\"{{ g.h }}\" style=\"{{ g.st }}\">{{ g.s }}<\/span><\/sc-for><\/p><\/sc-if>\n<sc-if value=\"{{ b.L }}\"><div style=\"margin: 0 0 7px; display: grid; grid-template-columns: 18px minmax(0, 1fr); max-width: 70ch\"><span aria-hidden=\"true\">{{ b.dot }}<\/span><span><sc-for list=\"{{ b.s }}\" as=\"g\"><span data-hit=\"{{ g.h }}\" style=\"{{ g.st }}\">{{ g.s }}<\/span><\/sc-for><\/span><\/div><\/sc-if>\n<sc-if value=\"{{ b.B }}\"><div style=\"margin: 14px 0; padding: 10px 14px; border: {{ b.bd }}; font-size: 16px\"><b style=\"display: block; margin-bottom: 4px\">{{ b.kind }}<\/b><div style=\"white-space: pre-line\"><sc-for list=\"{{ b.s }}\" as=\"g\"><span data-hit=\"{{ g.h }}\" style=\"{{ g.st }}\">{{ g.s }}<\/span><\/sc-for><\/div><\/div><\/sc-if>\n<sc-if value=\"{{ b.X }}\"><div style=\"margin: 2px 0 12px; padding: 8px 12px; border-radius: 6px; background: var(--rail); font-size: 15px\"><b>À vérifier<\/b> : <sc-for list=\"{{ b.s }}\" as=\"g\"><span style=\"{{ g.st }}\">{{ g.s }}<\/span><\/sc-for><\/div><\/sc-if>\n<sc-if value=\"{{ b.I }}\"><img src=\"{{ b.src }}\" alt=\"Schéma Rapid Depressurization de la page 3.20, redressé\" style=\"display: block; width: 100%; height: auto; margin: 6px 0; background: #ffffff; filter: {{ imgFilter }}\"><\/sc-if>\n<sc-if value=\"{{ b.W }}\"><div style=\"margin: 10px 0 16px; border: 1px solid var(--line2)\"><sc-for list=\"{{ b.rows }}\" as=\"w\"><div style=\"display: grid; grid-template-columns: {{ w.cols }}; border-top: {{ w.bt }}; background: {{ w.bg }}; font-weight: {{ w.fw }}; text-align: {{ w.ta }}\"><sc-for list=\"{{ w.cells }}\" as=\"c\"><div style=\"min-width: 0; padding: {{ w.pad }}; border-left: {{ c.bl }}; font-size: {{ b.fs }}; white-space: pre-line; overflow-wrap: break-word\"><sc-for list=\"{{ c.s }}\" as=\"g\"><span data-hit=\"{{ g.h }}\" style=\"{{ g.st }}\">{{ g.s }}<\/span><\/sc-for><\/div><\/sc-for><\/div><\/sc-for><\/div><\/sc-if>\n<\/sc-for>\n<\/div>\n<\/section>\n<\/sc-if>\n<aside class=\"{{ srcClass }}\" aria-label=\"Page d'origine\" style=\"display: flex; flex-direction: column; min-width: 0; min-height: 0; background: var(--rail); border-left: 1px solid var(--line)\">\n<div style=\"display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 12px\">\n<div style=\"display: flex; flex-wrap: wrap; gap: 6px\">\n<sc-for list=\"{{ pages }}\" as=\"g\">\n<button type=\"button\" onClick=\"{{ g.show }}\" aria-pressed=\"{{ g.on }}\" style=\"min-height: 44px; min-width: 52px; padding: 0 10px; border: 1px solid var(--line2); border-radius: 6px; background: {{ g.bg }}; color: {{ g.fg }}\">{{ g.p }}<\/button>\n<\/sc-for>\n<\/div>\n<span style=\"font-size: 14px; text-align: right\">Page d'origine<br><b>{{ shownDate }}<\/b><\/span>\n<button class=\"narrow\" type=\"button\" onClick=\"{{ closeSrc }}\" style=\"align-items: center; min-height: 44px; padding: 0 14px; border: 1px solid var(--ink); border-radius: 6px; background: transparent\">Fermer<\/button>\n<\/div>\n<div style=\"flex: 1; min-height: 0; overflow: auto; padding: 0 12px 12px\"><img src=\"{{ shownUrl }}\" alt=\"{{ shownAlt }}\" style=\"display: block; width: 100%; max-width: 720px; height: auto; margin: 0 auto; background: #ffffff; filter: {{ imgFilter }}\"><\/div>\n<\/aside>\n<\/div>\n<\/div>\n", make(P, DCLogic, app, DAY, NIGHT) {
const LISTS = P.chk.data.lists, SECS = P.sop ? P.sop.data.secs : [];
const MORE = P.chk.data.more || [], METHOD = P.chk.data.method || '', SHORT = P.sop ? P.sop.data.short : {}, GROUPS = P.sop ? P.sop.data.groups : {};
const DATES = { ...P.chk.data.dates };
LISTS.forEach((l) => { DATES[l.p] = l.d; });
const KEY = 'q400.chk.' + P.chk.meta.id; // les coches ne passent jamais d'une révision à l'autre
const hasSec = (id) => SECS.some((s) => s.id === id);
const byId = (id) => SECS.find((s) => s.id === id) || SECS[0] || { id: '', n: '', t: '', g: '', b: [['P', '', '', '']] };
const secPages = (s) => s.b.filter((b) => b[0] === 'P');
const plain = (x) => x.replace(/\[\[|\]\]|\*\*/g, '').replace(/\s+/g, ' ');
const fold = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const terms = (q) => fold(q).split(/\s+/).filter((w) => w);
function segs(text, ws) {
  const out = [];
  text.split(/(\[\[.*?\]\]|\*\*.*?\*\*)/s).forEach((x) => {
    if (!x) return;
    const call = x.startsWith('[['), bold = x.startsWith('**');
    const s = call || bold ? x.slice(2, -2) : x;
    const st = call ? 'color:var(--added);font-weight:700' : bold ? 'font-weight:700' : 'font-weight:inherit';
    const low = ws.length ? [...s].map((c) => fold(c)[0] || ' ').join('') : '';
    let i = 0;
    while (i < s.length) {
      let at = -1, len = 0;
      ws.forEach((w) => { const k = low.indexOf(w, i); if (k >= 0 && (at < 0 || k < at || (k === at && w.length > len))) { at = k; len = w.length; } });
      if (at < 0) { out.push({ s: s.slice(i), st, h: '0' }); break; }
      if (at > i) out.push({ s: s.slice(i, at), st, h: '0' });
      out.push({ s: s.slice(at, at + len), st: st + ';background:var(--hit)', h: '1' });
      i = at + len;
    }
  });
  return out;
}
const phrase = (q) => terms(q).join(' ');
const marks = (s, q) => (terms(q).length > 1 && s.b.some((b) => fold(plain(b.slice(1).join(' · '))).includes(phrase(q))) ? [phrase(q)] : terms(q));
function search(q) {
  if (!terms(q).length) return [];
  const res = [];
  SECS.forEach((s) => {
    const ws = marks(s, q);
    let page = '', hit = null;
    const all = fold(s.n + ' ' + s.t);
    s.b.forEach((b) => {
      if (b[0] === 'P') { page = b[1]; return; }
      if (hit || b[0] === 'X' || b[0] === 'I') return;
      const tx = plain(b.slice(1).filter((x) => x).join(' · ')), lo = fold(tx);
      if (!ws.every((w) => lo.includes(w))) return;
      const at = Math.max(0, Math.min(...ws.map((w) => lo.indexOf(w))) - 24);
      hit = { page, sub: (at ? '…' : '') + tx.slice(at, at + 84) + (tx.length > at + 84 ? '…' : '') };
    });
    if (!hit && ws.every((w) => all.includes(w))) hit = { page: secPages(s)[0][1], sub: '' };
    if (hit) res.push({ s, ...hit });
  });
  return res;
}
return class extends DCLogic {
  constructor(props) {
    super(props);
    let s = {};
    try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { s = {}; }
    this.state = { tab: app.sub, cur: LISTS[s.cur] ? s.cur : 0, done: s.done || {}, night: app.night, asking: false, panel: s.panel === true && !this.small(), plist: LISTS[s.plist] ? s.plist : 0, sop: byId(s.sop || 'takeoff').id, link: 0, sp: null, q: '', view: null, src: false, open: null };
    this.listEl = null; this.passEl = null;
    this.jump = this.state.cur;
    this.listRef = (el) => { this.listEl = el; if (el) { el.onscroll = () => this.spy(); if (this.jump == null) this.jump = this.state.cur; setTimeout(() => this.land(), 30); } };
    this.railRef = (el) => { this.railEl = el; };
    this.passRef = (el) => { this.passEl = el; };
  }
  componentDidMount() { this.was = this.state; }
  componentDidUpdate() {
    const a = this.was || this.state, b = this.state;
    this.was = b;
    if (a === b) return;
    try { localStorage.setItem(KEY, JSON.stringify({ cur: b.cur, done: b.done, panel: b.panel, plist: b.plist, sop: b.sop })); } catch (e) { this.unsaved = true; }
    const moved = a.cur !== b.cur || a.tab !== b.tab, ticked = a.done !== b.done, opened = a.open !== b.open && b.open;
    if (b.tab === 'chk' && (ticked || opened)) setTimeout(() => this.follow(opened), 30);
    if (this.jump != null) setTimeout(() => this.land(), 30);
    if (moved) setTimeout(() => this.railTo(), 30);
    this.pin();
    if (a.tab !== b.tab || a.panel !== b.panel || a.plist !== b.plist || a.sop !== b.sop || a.link !== b.link || a.q !== b.q) setTimeout(() => this.toHit(), 30);
  }
  toHit() {
    const el = this.passEl;
    if (!el) return;
    const n = this.state.tab === 'sop' && this.state.q ? el.querySelector('[data-hit="1"]') : null;
    if (!n) { el.scrollTop = 0; return; }
    const r = n.getBoundingClientRect(), e = el.getBoundingClientRect(), k = e.height / (el.clientHeight || 1) || 1;
    el.scrollTop += (r.top - e.top) / k - 90;
  }
  // La liste défile d'un bloc ; la phase affichée en haut commande les boutons de gauche et la page d'origine.
  sec(i) { return this.listEl && this.listEl.querySelector('[data-sec="' + i + '"]'); }
  spy() {
    const el = this.listEl;
    if (!el || !el.clientHeight || this.jump != null) return;
    this.top = el.scrollTop;
    let c = 0;
    el.querySelectorAll('[data-sec]').forEach((s, i) => { if (s.offsetTop <= el.scrollTop + 120) c = i; });
    if (c !== this.state.cur) this.setState({ cur: c, view: null });
  }
  land() {
    if (this.jump == null || !this.listEl || !this.listEl.clientHeight) return;
    const s = this.sec(this.jump); if (s) this.listEl.scrollTop = s.offsetTop;
    this.top = this.listEl.scrollTop; setTimeout(() => { this.jump = null; }, 60);
  }
  back() { if (this.jump != null) this.land(); else if (this.listEl && this.top != null) this.listEl.scrollTop = this.top; } // retour sur l'onglet
  // Ouvrir ou fermer la SOP change la largeur : la phase reste au même endroit de l'écran.
  hold(i) { const s = this.sec(i); this.held = s && { i, y: s.offsetTop - this.listEl.scrollTop }; }
  pin() { const h = this.held; if (!h) return; this.held = null; const s = this.sec(h.i); if (s) this.listEl.scrollTop = s.offsetTop - h.y; }
  railTo() {
    const r = this.railEl, n = r && r.querySelector('[aria-current=true]'); if (!n) return;
    const a = n.getBoundingClientRect(), b = r.getBoundingClientRect();
    if (a.bottom > b.bottom) r.scrollTop += a.bottom - b.bottom; else if (a.top < b.top) r.scrollTop -= b.top - a.top;
    if (a.right > b.right) r.scrollLeft += a.right - b.right; else if (a.left < b.left) r.scrollLeft -= b.left - a.left;
  }
  follow(opened) {
    const el = this.listEl;
    if (!el) return;
    const n = el.querySelector(opened ? '[data-how="1"]' : '[data-next="1"]');
    if (!n) return;
    const a = n.getBoundingClientRect(), b = el.getBoundingClientRect(), room = opened ? 8 : 92;
    const k = b.height / (el.clientHeight || 1) || 1;
    if (a.bottom + room > b.bottom) el.scrollTop += (a.bottom + room - b.bottom) / k;
    else if (a.top < b.top + 74) el.scrollTop -= (b.top + 74 - a.top) / k;
  }
  small() { return typeof window !== 'undefined' && window.innerWidth <= 1040; }
  go(i) { this.jump = i; this.setState({ asking: false, cur: i, panel: this.state.panel && !this.small(), view: null, src: false }); }
  blocks(sec, ws) {
    const out = [];
    let tab = null;
    sec.b.forEach((b) => {
      const k = b[0];
      if ('CQSG'.includes(k)) {
        if (k === 'C') {
          const n = b.length - 1;
          tab = { W: true, rows: [], cols: n > 3 ? '1.35fr repeat(' + (n - 1) + ', minmax(0, 1fr))' : n === 3 ? 'minmax(0, 1.2fr) minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1fr) minmax(0, 1fr)', fs: n > 3 ? '14px' : '16px', n };
          out.push(tab);
          if (!b[1]) return;
        }
        const cont = k === 'S', first = !tab.rows.length;
        const cells = (k === 'G' ? [b[1]] : b.slice(1)).map((c, j) => ({ s: segs(c, ws), bl: j ? '1px solid var(--line2)' : '0' }));
        tab.rows.push({ cells, cols: k === 'G' ? 'minmax(0, 1fr)' : tab.cols, bt: cont || first ? '0' : '1px solid var(--line2)', bg: k === 'C' ? 'var(--band)' : k === 'G' ? 'var(--rail)' : 'transparent', fw: k === 'C' || k === 'G' ? 700 : 400, ta: k === 'G' ? 'center' : 'left', pad: cont ? '0 10px 8px' : '8px 10px' });
        return;
      }
      tab = null;
      const o = { [k]: true };
      if (k === 'P') { o.page = b[1]; o.rev = b[2]; o.date = b[3]; o.see = () => this.setState({ sp: b[1], src: true }); }
      else if (k === 'I') o.src = P.sop.img(b[1] || 'DEP');
      else if (k === 'B') { o.kind = b[1]; o.s = segs(b[2], ws); o.bd = /WARN|CAUT/.test(b[1]) ? '3px solid var(--ink)' : '1px solid var(--line2)'; }
      else { o.s = segs(b[1], ws); if (k === 'N') { o.L = true; o.dot = ''; } if (k === 'L') o.dot = '•'; }
      out.push(o);
    });
    return out;
  }
  renderVals() {
    const { tab, cur, done, night, panel, sop, link, sp, q, view, src, open, asking } = this.state;
    const isSop = tab === 'sop', isChk = !isSop, L = LISTS[cur], sops = (l) => (l.sop || []).filter(hasSec), plist = this.state.plist, linked = sops(LISTS[plist]);
    const two = isChk && panel && linked.length > 0, its = LISTS.map((l) => l.i.map((x, k) => ({ k, a: x[0], b: x[1], tag: x[2] || '', how: x[3] || null }))), did = (l, x) => l + '.' + x.k;
    const sec = isSop ? byId(sop) : byId(linked[link] || linked[0]);
    const pgs = secPages(sec);
    const isDone = (l, x) => !!done[did(l, x)];
    const total = (l) => its[l].filter((x) => isDone(l, x)).length;
    // prochaine ligne : la première non cochée à partir de la phase affichée
    let nextId = null, firstId = null;
    its.forEach((l, i) => l.forEach((x) => { if (isDone(i, x)) return; if (!firstId) firstId = did(i, x); if (i >= cur && !nextId) nextId = did(i, x); }));
    const res = isSop && q.trim() ? search(q) : null;
    const look = (on) => ({ current: on ? 'true' : 'false', weight: on ? 700 : 400, bg: on ? 'var(--ink)' : 'transparent', fg: on ? 'var(--bg)' : 'var(--ink)' });
    let rail;
    if (isChk) rail = LISTS.map((l, i) => {
      const n = total(i), all = n > 0 && n === its[i].length, v = look(i === cur);
      return { ...v, fg: i !== cur && all ? 'var(--done)' : v.fg, t: l.t, indent: l.sub ? '28px' : '14px', count: all ? '✓' : n + '/' + its[i].length, go: () => this.go(i) };
    });
    else if (res) rail = res.map((r) => ({ ...look(r.s.id === sop), t: r.s.t, sub: r.sub, count: r.page, indent: '14px', go: () => this.setState({ sop: r.s.id, sp: r.page }) }));
    else rail = SECS.map((s, i) => ({ ...look(s.id === sop), head: !i || SECS[i - 1].g !== s.g ? GROUPS[s.g] : '', t: s.t, count: secPages(s)[0][1], indent: '14px', go: () => this.setState({ sop: s.id, sp: null }) }));
    const srcSop = isSop || (two && src && sp);
    const list = srcSop ? pgs.map((p) => p[1]) : [L.p].concat(MORE).filter((p, i, a) => a.indexOf(p) === i);
    const want = srcSop ? sp : view;
    const shown = list.includes(want) ? want : list[0];
    const meta = srcSop ? pgs.find((p) => p[1] === shown) : null;
    const pick = (p) => (srcSop ? this.setState({ sp: p }) : this.setState({ view: p }));
    const pill = (on) => ({ on: on ? 'true' : 'false', bg: on ? 'var(--ink)' : 'transparent', fg: on ? 'var(--bg)' : 'var(--ink)' });
    return {
      theme: night ? NIGHT : DAY, nightLabel: night ? 'Jour' : 'Nuit', 
      isSop, isChk, nSecs: SECS.length,
      
      bodyClass: two ? 'body two' : 'body', railLabel: isSop ? 'Passages SOP' : 'Phases', rail,
      q, setQ: (e) => { const v = e.target.value, h = search(v).find((x) => x.s.id === sop); this.setState({ q: v, sp: h ? h.page : null }); }, clearQ: () => this.setState({ q: '' }),
      hitText: res ? (res.length ? res.length + (res.length > 1 ? ' passages' : ' passage') : 'Aucun passage') : '',
      showPass: isSop || two, passRef: this.passRef, secNum: sec.n, secTitle: sec.t,
      chips: isChk && linked.length > 1 ? linked.map((id, i) => ({ ...pill(i === link), t: SHORT[id] || byId(id).t, go: () => this.setState({ link: i, sp: null }) })) : null,
      blocks: isSop || two ? this.blocks(sec, isSop ? marks(sec, q) : []) : [],
      listRef: this.listRef,
      secs: isChk ? LISTS.map((l, i) => { const so = sops(l), on = two && plist === i; return {
      i, title: l.t, titleBg: l.sub ? 'transparent' : 'var(--band)', pageLabel: 'Page ' + l.p,
      method: l.m ? l.m + (METHOD ? ' (' + METHOD + ')' : '') : 'Méthode de lecture non indiquée dans la SOP',
      sop: so.length ? 'SOP ' + byId(so[0]).n : '', noSop: !so.length, panelOn: on ? 'true' : 'false', sopBg: on ? 'transparent' : 'var(--added)', sopFg: on ? 'var(--added)' : 'var(--bg)',
      togglePanel: () => { this.hold(i); this.setState({ panel: !on, plist: i, link: 0, src: false, sp: null }); }, openSrc: () => this.setState({ cur: i, view: null, src: true, sp: null }),
      rows: its[i].map((x) => {
        const d = isDone(i, x), id = did(i, x), nx = id === nextId;
        return { id, a: x.a, b: x.b, tag: x.tag, how: x.how, open: open === id ? 'true' : 'false', shown: !!x.how && open === id, howText: open === id ? 'Fermer' : 'Détail', howLabel: 'Détail : ' + x.a,
          toggle: () => this.setState({ open: open === id ? null : id }), done: d ? 'true' : 'false', next: nx ? '1' : '0',
          bg: nx ? 'var(--now)' : 'transparent', fg: d ? 'var(--donetext)' : 'var(--ink)', box: d ? 'var(--done)' : 'var(--ink)', fill: d ? 'var(--done)' : 'transparent', mark: d ? 'var(--bg)' : 'transparent',
          tick: () => { const c = { ...done }; if (d) delete c[id]; else c[id] = 1; this.setState({ done: c }); } };
      }),
      note: l.n, foot: l.foot || '', showIcing: () => this.setState({ cur: i, view: '2.7', src: true, sp: null }) }; }) : [],
      togglePanel: () => { this.hold(plist); this.setState({ panel: false, src: false, sp: null }); }, rowSize: two ? '17px' : '19px', railRef: this.railRef,
      left: !!firstId, toFirst: () => { const el = this.listEl, n = el && el.querySelector('[data-id="' + firstId + '"]'); if (n) el.scrollTop += n.getBoundingClientRect().top - el.getBoundingClientRect().top - 130; },
      clearLabel: 'Décocher la phase',
      idle: !asking, asking: !!asking, askReset: () => this.setState({ asking: true }), cancelReset: () => this.setState({ asking: false }),
      reset: () => { this.jump = 0; this.setState({ done: {}, cur: 0, view: null, asking: false, open: null, panel: false, link: 0, sp: null }); },
      clearList: () => { const c = { ...done }; its[cur].forEach((x) => { delete c[did(cur, x)]; }); this.setState({ done: c }); },
      srcClass: src ? 'src open' : 'src', openSrc: () => this.setState({ src: true, sp: null }), closeSrc: () => this.setState({ src: false }),
      pages: list.map((p) => ({ p, ...pill(p === shown), show: () => pick(p) })),
      shownDate: meta ? 'rév. ' + meta[2] + ' du ' + meta[3] : DATES[shown], shownUrl: srcSop ? P.sop.img(shown) : P.chk.img(shown), shownAlt: (srcSop ? P.sop.meta.name : P.chk.meta.name) + ', page ' + shown,
      imgFilter: night ? 'invert(0.9)' : 'none',
    };
  }
}

} };

VIEWS.qrh = { tpl: "<div class=\"root\" style=\"{{ theme }}; background: var(--bg); color: var(--ink); font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: 16px; line-height: 1.35\">\n<div class=\"bar\">\n<input id=\"qrh-q\" type=\"search\" aria-label=\"Chercher une panne ou une alarme\" value=\"{{ q }}\" onChange=\"{{ setQ }}\" placeholder=\"Panne ou alarme : pitot, fumée, volets…\" autocomplete=\"off\" autocorrect=\"off\" autocapitalize=\"off\" spellcheck=\"false\" enterkeyhint=\"search\">\n<sc-if value=\"{{ away }}\"><button class=\"b\" type=\"button\" onClick=\"{{ home }}\">Panneau<\/button><\/sc-if>\n<\/div>\n<sc-if value=\"{{ isHome }}\">\n<div class=\"home\">\n<p style=\"margin: 0 0 8px\"><b>Touche le voyant allumé<\/b>, dans l'ordre du panneau de la page 15.6.<\/p>\n<div class=\"pan\"><sc-for list=\"{{ halves }}\" as=\"h\"><div class=\"grid\">\n<sc-for list=\"{{ h }}\" as=\"l\"><sc-if value=\"{{ l.t }}\"><button type=\"button\" class=\"{{ l.cls }}\" onClick=\"{{ l.go }}\">{{ l.t }}<small>{{ l.p }}<\/small><\/button><\/sc-if><sc-if value=\"{{ l.none }}\"><span><\/span><\/sc-if><\/sc-for>\n<\/div><\/sc-for><\/div>\n<p style=\"margin: 8px 0 0; font-size: 14px; font-style: italic\">* {{ legend }}<\/p>\n<p style=\"margin: 18px 0 8px\"><b>Ou ouvre un chapitre<\/b><\/p>\n<div class=\"chs\"><sc-for list=\"{{ chapters }}\" as=\"c\"><button type=\"button\" onClick=\"{{ c.go }}\"><b>{{ c.c }}<\/b><span>{{ c.t }}<\/span><\/button><\/sc-for><\/div>\n<\/div>\n<\/sc-if>\n<sc-if value=\"{{ away }}\">\n<div class=\"{{ split }}\">\n<nav class=\"list\" aria-label=\"Procédures\" ref=\"{{ listRef }}\">\n<div style=\"padding: 12px 12px 8px; font-weight: 700\">{{ listTitle }}<\/div>\n<sc-if value=\"{{ star }}\"><div style=\"padding: 0 12px 10px; font-size: 14px; font-style: italic\">* {{ star }}<\/div><\/sc-if>\n<sc-for list=\"{{ items }}\" as=\"i\"><button type=\"button\" onClick=\"{{ i.go }}\" aria-current=\"{{ i.on }}\" style=\"background: {{ i.bg }}; color: {{ i.fg }}\"><span>{{ i.t }}<sc-if value=\"{{ i.box }}\"><span style=\"display: block; margin-top: 3px; font-size: 13px; font-weight: 700\">Encadré au sommaire : action immédiate<\/span><\/sc-if><\/span><span style=\"flex: none; font-variant-numeric: tabular-nums\">{{ i.p }}<\/span><\/button><\/sc-for>\n<sc-if value=\"{{ none }}\"><div style=\"padding: 12px\">Aucun titre trouvé. Essaie un autre mot, ou ouvre le chapitre. Ne conclus rien sans vérifier le QRH officiel.<\/div><\/sc-if>\n<\/nav>\n<section class=\"read\" aria-label=\"Page du QRH\">\n<sc-if value=\"{{ pg }}\">\n<div class=\"head\">\n<button class=\"b back1\" type=\"button\" onClick=\"{{ toList }}\">Liste<\/button>\n<b style=\"flex: 1; min-width: 90px\">Page {{ pg.n }}<\/b>\n<sc-if value=\"{{ hasCard }}\"><button class=\"b\" type=\"button\" onClick=\"{{ flip }}\">{{ flipText }}<\/button><\/sc-if>\n<button class=\"b\" type=\"button\" onClick=\"{{ prev }}\" aria-label=\"Page précédente\">‹ {{ prevN }}<\/button><button class=\"b\" type=\"button\" onClick=\"{{ next }}\" aria-label=\"Page suivante\">{{ nextN }} ›<\/button>\n<\/div>\n<sc-if value=\"{{ variants }}\"><div class=\"head\" style=\"background: var(--warn); color: #1f1c1d\"><b style=\"flex: 1 1 200px\">Deux versions de cette page selon l'avion. Choisis la tienne.<\/b><sc-for list=\"{{ variants }}\" as=\"v\"><button class=\"b\" type=\"button\" onClick=\"{{ v.go }}\" aria-pressed=\"{{ v.on }}\" style=\"background: {{ v.bg }}; color: {{ v.fg }}; font-size: 14px\">{{ v.t }}<\/button><\/sc-for><\/div><\/sc-if>\n<div class=\"page\" ref=\"{{ pageRef }}\">\n<sc-if value=\"{{ showImg }}\"><img src=\"{{ pg.url }}\" alt=\"{{ pg.alt }}\" style=\"filter: {{ imgFilter }}\"><\/sc-if>\n<sc-for list=\"{{ cards }}\" as=\"c\">\n<div class=\"card\" data-t=\"{{ c.t }}\"><h2 style=\"margin: 0 0 10px; padding: 10px 12px; border: 2px solid var(--ink); background: var(--band); font-size: 21px; line-height: 1.2; text-align: center\">{{ c.t }}<span style=\"display: block; font-weight: 400; font-size: 17px\">{{ c.s }}<\/span><\/h2>\n<sc-for list=\"{{ c.b }}\" as=\"b\">\n<sc-if value=\"{{ b.act }}\"><button class=\"row\" type=\"button\" onClick=\"{{ b.tick }}\" aria-pressed=\"{{ b.on }}\" style=\"color: {{ b.fg }}; background: transparent\"><span style=\"flex: none; width: 26px; height: 26px; box-sizing: border-box; border: 2px solid {{ b.box }}; border-radius: {{ b.rad }}; background: {{ b.fill }}; display: grid; place-items: center\"><svg aria-hidden=\"true\" width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"{{ b.mark }}\" stroke-width=\"2.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 8.5 6.6 12 13 4.5\"><\/path><\/svg><\/span><span>{{ b.a }}<\/span><sc-if value=\"{{ b.v }}\"><span aria-hidden=\"true\" style=\"flex: 1; min-width: 12px; border-bottom: 2px dotted var(--dots); margin-top: 8px\"><\/span><b style=\"text-align: right\">{{ b.v }}<\/b><\/sc-if><\/button><\/sc-if>\n<sc-if value=\"{{ b.txt }}\"><p style=\"{{ b.st }}\">{{ b.lead }}{{ b.txt }}<\/p><\/sc-if>\n<\/sc-for><\/div>\n<\/sc-for>\n<\/div>\n<\/sc-if>\n<\/section>\n<\/div>\n<\/sc-if>\n<\/div>\n", make(P, DCLogic, app, DAY, NIGHT) {
const D = P.qrh.data, PAGES = D.pages, IDX = {}, CH = D.chapters;
PAGES.forEach((p, i) => { IDX[p[0]] = i; });
const ALL = CH.flatMap((c) => c.i);
const KEY = 'q400.qrh.' + P.qrh.meta.id;
const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, "'").replace(/(\d)([a-z])/g, '$1 $2').replace(/[^a-z0-9.#]+/g, ' ').replace(/#(\d)/g, '$1').trim();
/* Équivalences écrites par Claude : elles servent à chercher, elles ne changent pas les titres du QRH. */
const ALIKE = ['smoke fumee fumees fumes', 'fire feu incendie', 'battery batterie bat batt', 'flap volet volets flaps', 'gear train', 'fuel carburant kerosene', 'eng engine moteur moteurs', 'propeller helice prop', 'door porte portes doors', 'deice degivrage ice givre givrage', 'windshield wshld pare brise', 'oil huile', 'hyd hydraulic hydraulique', 'press pressure pression pressurization pressurisation', 'rudder rud gouverne direction', 'elevator profondeur', 'aileron roll gauchissement', 'gen generator generatrice alternateur', 'tire pneu', 'landing atterrissage', 'emergency urgence', 'temp temperature', 'steering orientation', 'brake frein', 'wiper essuie glace', 'depressurization depressurisation decompression', 'failure panne fail', 'evacuation', 'pump pompe', 'low bas', 'hot chaud surchauffe overheat', 'jam bloque blocage jammed', 'runaway emballement'].map((g) => g.split(' '));
const alts = (w) => { const s = new Set([w]); ALIKE.forEach((g) => { if (g.some((x) => x === w || (w.length > 3 && x.startsWith(w)))) g.forEach((x) => s.add(x)); }); return [...s]; };
function find(q) {
  const ws = fold(q).split(' ').filter((w) => w && !['de', 'du', 'la', 'le', 'en', 'a', 'd', 'l', 'n', 'panne', 'voyant'].includes(w));
  const m = /^(\d{1,2}\.\d{1,2})$/.exec(q.trim());
  if (m) return ALL.filter((i) => i[1] === m[1]);
  if (!ws.length) return ALL;
  return ALL.map((i, k) => {
    const t = fold(i[0]).split(' '); let sc = 0;
    for (const w of ws) { const v = Math.max(...alts(w).map((a, j) => (t.includes(a) ? 3 : a.length > 1 && t.some((x) => x.startsWith(a)) ? 2 : 0) - (j ? 0.5 : 0))); if (v <= 0) return null; sc += v; }
    return { i, sc: sc, k };
  }).filter(Boolean).sort((a, b) => b.sc - a.sc || a.k - b.k).map((r) => r.i);
}
const forLight = (l) => {
  const hit = ALL.filter((i) => i[0].includes('“' + l[0] + '”'));
  const first = hit.filter((i) => i[1] === l[1]), rest = hit.filter((i) => i[1] !== l[1]);
  return (first.length ? first : [['Page indiquée par le panneau', l[1], 0]]).concat(rest);
};
return class extends DCLogic {
  constructor() {
    super(); let s = {};
    try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { s = {}; }
    this.state = { q: '', mode: 'home', light: null, ch: null, page: null, item: null, card: true, ticks: {}, pref: s.pref || {}, night: app.night };
    this.listRef = (el) => { this.list = el; }; this.pageRef = (el) => { this.pgEl = el; };
  }
  top(el) { setTimeout(() => { if (this[el]) this[el].scrollTop = 0; }, 20); }
  wide() { return window.innerWidth > 760 && window.innerHeight > 480; }
  // Une page a parfois deux versions selon l'avion : on ouvre celle choisie la dernière fois, sans jamais masquer l'autre.
  key(n) { const v = PAGES.filter((p) => p[1] === n).map((p) => p[0]); return v.includes(this.state.pref[n]) ? this.state.pref[n] : v[0]; }
  open(i) {
    this.setState({ item: i, page: this.key(i[1]), ticks: {} });
    setTimeout(() => { const e = this.pgEl; if (!e) return; const c = [...e.querySelectorAll('.card')].find((x) => i[0].startsWith(x.dataset.t)); e.scrollTop = c ? c.offsetTop - e.offsetTop - 8 : 0; }, 20);
  }
  start(x, items) { this.setState({ q: '', light: null, ch: null, item: null, page: null, ticks: {}, ...x }); this.top('list'); if (items.length === 1 || (items.length && this.wide())) this.open(items[0]); }
  jump(k) { this.setState({ page: k, item: null, ticks: {} }); this.top('pgEl'); }
  renderVals() {
    const { q, mode, light, ch, page, item, card, ticks, pref, night } = this.state;
    const away = mode !== 'home';
    const items = !away ? [] : mode === 'q' ? find(q) : mode === 'light' ? forLight(light) : CH.find((c) => c.c === ch).i;
    const p = page ? PAGES[IDX[page]] : null, k = p ? IDX[page] : -1;
    const near = (d) => { let j = k + d; while (PAGES[j] && p && PAGES[j][1] === p[1]) j += d; return PAGES[j] ? this.key(PAGES[j][1]) : null; };
    const a = near(-1), b = near(1), num = (x) => (x ? PAGES[IDX[x]][1] : '');
    const vs = p ? PAGES.filter((x) => x[1] === p[1]) : [];
    const cards = p && D.cards[page], shown = cards && card;
    const go = () => ({ q: '', mode: 'home', light: null, ch: null, page: null, item: null });
    return {
      theme: night ? NIGHT : DAY, imgFilter: night ? 'invert(0.9)' : 'none', q, away, isHome: !away,
      setQ: (e) => { const v = e.target.value; this.setState(v ? { q: v, mode: 'q', page: null, item: null } : go()); this.top('list'); }, home: () => this.setState(go()),
      legend: D.star,
      halves: [0, 7].map((o) => D.panel.flatMap((r, y) => r.slice(o, o + 7).map((l) => (l ? { t: l[0], p: l[1] + (l[2] ? ' *' : ''), cls: y === D.panel.length - 1 ? 'w' : 'c', go: () => this.start({ mode: 'light', light: l }, forLight(l)) } : { none: true })))),
      chapters: CH.map((c) => ({ c: c.c, t: c.t, go: () => this.start({ mode: 'ch', ch: c.c }, this.wide() ? c.i : []) })),
      split: 'split ' + (p ? 'has' : 'no'), listRef: this.listRef, pageRef: this.pageRef,
      listTitle: mode === 'light' ? light[0] : mode === 'ch' ? ch + ' · ' + CH.find((c) => c.c === ch).t : items.length + (items.length > 1 ? ' titres' : ' titre'),
      star: mode === 'light' && light[2] ? D.star : '', none: away && !items.length,
      items: items.map((i) => { const on = item === i; return { t: i[0], p: i[1], box: !!i[2], on: on ? 'true' : 'false', bg: on ? 'var(--ink)' : 'transparent', fg: on ? 'var(--bg)' : 'var(--ink)', go: () => this.open(i) }; }),
      pg: p ? { n: p[1], url: P.qrh.img(page), alt: 'QRH, page ' + p[1] + (p[2] ? ', ' + p[2] : '') } : null,
      toList: () => this.setState({ page: null, item: null }),
      prevN: num(a), nextN: num(b), prev: () => a && this.jump(a), next: () => b && this.jump(b),
      variants: vs.length > 1 ? vs.map((v) => { const on = v[0] === page; return { t: v[2] || 'Sans mention', on: on ? 'true' : 'false', bg: on ? '#1f1c1d' : '#ffffff', fg: on ? '#ffffff' : '#1f1c1d', go: () => { const pr = { ...pref, [v[1]]: v[0] }; try { localStorage.setItem(KEY, JSON.stringify({ pref: pr })); } catch (e) { this.unsaved = true; } this.setState({ pref: pr, page: v[0], ticks: {} }); } }; }) : null,
      hasCard: !!cards, flip: () => { this.setState({ card: !card }); this.top('pgEl'); }, flipText: card ? "Page d'origine" : 'Texte à cocher', showImg: !!p && !shown,
      cards: !shown ? [] : cards.map((c, x) => ({ t: c.t, s: c.s, b: c.b.map((r, y) => {
        const t = r[0], id = x + '.' + y, on = !!ticks[id];
        if (t === 'D' || t === 'S') return { act: true, a: r[1], v: r[2] || '', rad: t === 'D' ? '50%' : '5px', on: on ? 'true' : 'false', fg: on ? 'var(--donetext)' : 'var(--ink)', box: on ? 'var(--done)' : 'var(--ink)', fill: on ? 'var(--done)' : 'transparent', mark: on ? 'var(--bg)' : 'transparent', tick: () => { const n = { ...ticks }; if (on) delete n[id]; else n[id] = 1; this.setState({ ticks: n }); } };
        const st = { I: 'margin:12px 8px 4px', H: 'margin:18px 8px 4px;font-weight:700;text-decoration:underline', K: 'margin:16px 8px 6px;font-weight:700', B: 'display:inline-block;margin:6px 8px;padding:4px 18px;border:2px solid var(--ink);border-radius:4px;font-weight:700', N: 'margin:10px 8px;font-style:italic', W: 'margin:10px 8px;padding:10px 12px;border:3px solid var(--ink);font-style:italic', E: 'margin:10px 0;text-align:center;font-weight:700' }[t];
        return { txt: t === 'E' ? '— END —' : r[1], lead: t === 'N' ? 'Note: ' : t === 'W' ? 'Warning: ' : '', st };
      }) })),
    };
  }
};

} };

VIEWS.mel = { tpl: "<div class=\"root\" style=\"{{ theme }}; display: flex; flex-direction: column; background: var(--bg); color: var(--ink); font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: 16px; line-height: 1.35\">\n\n<div class=\"{{ bodyClass }}\">\n<section class=\"find\" aria-label=\"Recherche\" style=\"display: flex; flex-direction: column; min-height: 0; background: var(--rail); border-right: 1px solid var(--line)\">\n<div class=\"bar\" style=\"padding: 12px 12px 8px; display: flex; flex-direction: column; gap: 8px\">\n<label class=\"lbl\" for=\"mel-q\" style=\"font-size: 14px; font-weight: 700\">Caution light, équipement ou texte du mécanicien<\/label>\n<div style=\"display: flex; gap: 8px\">\n<input id=\"mel-q\" type=\"search\" aria-label=\"Caution light, équipement ou texte du mécanicien\" value=\"{{ q }}\" onChange=\"{{ setQ }}\" placeholder=\"pitot, 30-30, hyd press…\" autocomplete=\"off\" autocorrect=\"off\" autocapitalize=\"off\" spellcheck=\"false\" enterkeyhint=\"search\" style=\"flex: 1; min-width: 0; height: 52px; box-sizing: border-box; padding: 0 14px; border: 2px solid var(--ink); border-radius: 6px; background: var(--bg); color: var(--ink); font: inherit; font-size: 20px\">\n<sc-if value=\"{{ canClear }}\"><button type=\"button\" onClick=\"{{ clear }}\" style=\"flex: none; min-width: 76px; height: 52px; padding: 0 10px; border: 1px solid var(--line2); border-radius: 6px; background: transparent\">Effacer<\/button><\/sc-if>\n<\/div>\n<div class=\"views\" style=\"display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px\"><sc-for list=\"{{ views }}\" as=\"v\"><button type=\"button\" onClick=\"{{ v.go }}\" aria-pressed=\"{{ v.on }}\" style=\"min-height: 46px; padding: 0 8px; border: 1px solid var(--line2); border-radius: 6px; background: {{ v.bg }}; color: {{ v.fg }}; font-size: 15px; white-space: nowrap\">{{ v.t }}<\/button><\/sc-for><button class=\"phone\" type=\"button\" onClick=\"{{ showMore }}\" aria-pressed=\"{{ moreOn }}\" style=\"border: 1px solid var(--line2); border-radius: 6px; background: var(--bg); color: var(--ink); white-space: nowrap\">Favoris, récents<\/button><\/div>\n<div class=\"cnt\" style=\"display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 22px; font-size: 14px; color: var(--soft)\">\n<span aria-live=\"polite\">{{ count }}<\/span>\n<sc-if value=\"{{ ata }}\"><button type=\"button\" onClick=\"{{ allAta }}\" style=\"min-height: 44px; padding: 0 12px; border: 1px solid var(--line2); border-radius: 6px; background: var(--bg); color: var(--ink)\">Tous les ATA<\/button><\/sc-if>\n<\/div>\n<\/div>\n<div class=\"list\" ref=\"{{ listRef }}\" style=\"flex: 1; min-height: 0; overflow-y: auto; border-top: 1px solid var(--line)\">\n<sc-for list=\"{{ quick }}\" as=\"r\">\n<div>\n<sc-if value=\"{{ r.head }}\"><div style=\"padding: 12px 14px 6px; font-size: 14px; font-weight: 700; color: var(--soft)\">{{ r.head }}<\/div><\/sc-if>\n<button type=\"button\" onClick=\"{{ r.go }}\" style=\"width: 100%; display: flex; align-items: baseline; gap: 12px; min-height: 48px; padding: 10px 14px; border: 0; border-bottom: 1px solid var(--line); background: transparent; text-align: left\"><b style=\"flex: none; width: 74px; white-space: nowrap; font-variant-numeric: tabular-nums\">{{ r.n }}<\/b><span>{{ r.t }}<\/span><\/button>\n<\/div>\n<\/sc-for>\n<sc-for list=\"{{ examples }}\" as=\"g\">\n<div style=\"padding: 14px 14px 0; display: flex; flex-direction: column; gap: 8px\"><span style=\"font-size: 14px; font-weight: 700; color: var(--soft)\">{{ g.t }}<\/span><div style=\"display: flex; flex-wrap: wrap; gap: 8px\"><sc-for list=\"{{ g.x }}\" as=\"e\"><button type=\"button\" onClick=\"{{ e.go }}\" style=\"min-height: 44px; padding: 0 12px; border: 1px solid var(--line2); border-radius: 6px; background: var(--bg)\">{{ e.q }}<\/button><\/sc-for><\/div><\/div>\n<\/sc-for>\n<sc-for list=\"{{ results }}\" as=\"r\">\n<div>\n<sc-if value=\"{{ r.head }}\"><div style=\"padding: 12px 14px 6px; font-size: 14px; font-weight: 700; color: var(--soft)\">{{ r.head }}<\/div><\/sc-if>\n<button type=\"button\" onClick=\"{{ r.go }}\" aria-current=\"{{ r.current }}\" style=\"width: 100%; display: flex; flex-direction: column; gap: 2px; min-height: 58px; padding: 10px 14px; border: 0; border-bottom: 1px solid var(--line); background: {{ r.bg }}; color: {{ r.fg }}; text-align: left\">\n<span style=\"display: flex; justify-content: space-between; gap: 10px; font-size: 14px; color: {{ r.meta }}\"><b style=\"font-variant-numeric: tabular-nums\">{{ r.n }}<\/b><span>{{ r.p }}<\/span><\/span>\n<span style=\"font-size: 17px; font-weight: 700; line-height: 1.25\">{{ r.t }}<\/span>\n<sc-if value=\"{{ r.sub }}\"><span style=\"font-size: 15px\">{{ r.sub }}<\/span><\/sc-if>\n<\/button>\n<\/div>\n<\/sc-for>\n<sc-if value=\"{{ none }}\"><div style=\"padding: 20px 14px; display: flex; flex-direction: column; gap: 8px\"><b>Aucun item trouvé dans l'index.<\/b><span>Essaie un autre mot, ou ouvre le chapitre ATA. Ne conclus rien sans vérifier la MEL officielle.<\/span><\/div><\/sc-if>\n<\/div>\n<\/section>\n<main class=\"card\" ref=\"{{ cardRef }}\" style=\"min-width: 0; min-height: 0; overflow-y: auto\">\n<sc-if value=\"{{ empty }}\">\n<div class=\"home-pane\">\n<h1 style=\"margin: 0; font-size: 24px; line-height: 1.15\">Tous les chapitres ATA<\/h1>\n<div class=\"grid\">\n<sc-for list=\"{{ tiles }}\" as=\"c\">\n<button class=\"tile\" type=\"button\" onClick=\"{{ c.go }}\" aria-pressed=\"{{ c.on }}\" aria-label=\"{{ c.label }}\" style=\"background: {{ c.bg }}; color: {{ c.fg }}\"><b>{{ c.a }}<\/b> <span class=\"nm\">{{ c.t }}<\/span><span class=\"ct\" style=\"color: {{ c.meta }}\">{{ c.n }}<\/span><\/button>\n<\/sc-for>\n<\/div>\n<p class=\"legend\" style=\"margin: 0; font-size: 14px; color: var(--soft)\">{{ legend }}<\/p>\n<\/div>\n<\/sc-if>\n<sc-if value=\"{{ open }}\">\n<div style=\"padding: 14px 20px 28px; display: flex; flex-direction: column; gap: 14px\">\n<div style=\"display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; font-size: 14px; color: var(--soft)\">\n<div style=\"display: flex; align-items: center; gap: 12px\"><button class=\"back\" type=\"button\" onClick=\"{{ back }}\" style=\"align-items: center; min-height: 44px; padding: 0 14px; border: 1px solid var(--line2); border-radius: 6px; background: transparent; color: var(--ink)\">Résultats<\/button><span>{{ it.chapter }}<\/span><\/div>\n<span>{{ it.source }}<\/span>\n<\/div>\n<h1 style=\"margin: 0; padding: 10px 14px; border: 2px solid var(--ink); background: var(--band); font-size: 22px; line-height: 1.2\"><span style=\"font-variant-numeric: tabular-nums\">{{ it.n }}<\/span>&nbsp; {{ it.t }}<\/h1>\n<sc-if value=\"{{ it.temp }}\"><div style=\"padding: 10px 14px; border-radius: 6px; background: #ffe45c; color: #1f1c1d; font-weight: 700\">{{ it.temp }}<\/div><\/sc-if>\n<div style=\"display: flex; flex-wrap: wrap; align-items: end; gap: 10px 12px\">\n<div style=\"display: flex; flex-direction: column; gap: 4px\"><label for=\"mel-d\" style=\"font-size: 14px; font-weight: 700\">Date de la panne<\/label><input id=\"mel-d\" type=\"date\" value=\"{{ date }}\" onChange=\"{{ setDate }}\" style=\"height: 46px; box-sizing: border-box; padding: 0 12px; border: 1px solid var(--line2); border-radius: 6px; background: var(--bg); color: var(--ink); color-scheme: {{ scheme }}; font: inherit; font-size: 17px\"><\/div>\n<div style=\"display: flex; flex-direction: column; gap: 4px\"><label for=\"mel-ac\" style=\"font-size: 14px; font-weight: 700\">Avion<\/label><select id=\"mel-ac\" value=\"{{ ac }}\" onChange=\"{{ setAc }}\" style=\"height: 46px; box-sizing: border-box; padding: 0 12px; border: 1px solid var(--line2); border-radius: 6px; background: var(--bg); color: var(--ink); font: inherit; font-size: 17px\"><sc-for list=\"{{ fleet }}\" as=\"f\"><option value=\"{{ f }}\">{{ f }}<\/option><\/sc-for><\/select><\/div>\n<div style=\"flex: 1\"><\/div>\n<button type=\"button\" onClick=\"{{ it.fav }}\" aria-pressed=\"{{ it.isFav }}\" style=\"min-height: 46px; padding: 0 16px; border: 1px solid var(--line2); border-radius: 6px; background: transparent\">{{ it.favText }}<\/button>\n<button type=\"button\" onClick=\"{{ it.cmp }}\" aria-pressed=\"{{ it.inCmp }}\" style=\"min-height: 46px; padding: 0 16px; border: 1px solid var(--line2); border-radius: 6px; background: transparent\">{{ it.cmpText }}<\/button>\n<\/div>\n<sc-if value=\"{{ it.bare }}\"><div style=\"display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 12px 14px; border-radius: 6px; background: var(--now)\"><span style=\"flex: 1 1 260px\"><b>Ajouter aux pannes en cours<\/b><span style=\"display: block; font-size: 14px\">Choisis la catégorie lue sur la page ci-dessous.<\/span><\/span><sc-for list=\"{{ it.cats }}\" as=\"c\"><button type=\"button\" onClick=\"{{ c.go }}\" aria-label=\"{{ c.label }}\" style=\"min-width: 48px; min-height: 48px; border: 1px solid var(--ink); border-radius: 6px; background: var(--bg); font-size: 18px; font-weight: 700\">{{ c.t }}<\/button><\/sc-for><\/div><\/sc-if>\n<sc-if value=\"{{ it.full }}\">\n<div style=\"display: flex; flex-direction: column; gap: 14px\">\n<sc-if value=\"{{ it.many }}\"><b>{{ it.many }}<\/b><\/sc-if>\n<sc-for list=\"{{ it.options }}\" as=\"o\">\n<section style=\"border: 1px solid var(--line2); border-radius: 6px; overflow: hidden\">\n<sc-if value=\"{{ o.label }}\"><div style=\"padding: 10px 14px; background: var(--rail); font-weight: 700\">{{ o.label }}<\/div><\/sc-if>\n<sc-if value=\"{{ o.counted }}\"><div style=\"display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border-bottom: 1px solid var(--line)\">\n<div style=\"padding: 10px 14px\"><div style=\"font-size: 14px; color: var(--soft)\">Catégorie<\/div><div style=\"font-size: 34px; font-weight: 700; line-height: 1.1\">{{ o.cat }}<\/div><\/div>\n<div style=\"padding: 10px 14px; border-left: 1px solid var(--line)\"><div style=\"font-size: 14px; color: var(--soft)\">Installés<\/div><div style=\"font-size: 34px; font-weight: 700; line-height: 1.1\">{{ o.inst }}<\/div><\/div>\n<div style=\"padding: 10px 14px; border-left: 1px solid var(--line)\"><div style=\"font-size: 14px; color: var(--soft)\">Requis pour partir<\/div><div style=\"font-size: 34px; font-weight: 700; line-height: 1.1\">{{ o.req }}<\/div><\/div>\n<\/div><\/sc-if>\n<sc-if value=\"{{ o.timed }}\"><div style=\"padding: 10px 14px; background: var(--now)\"><b>{{ o.due }}<\/b><span style=\"display: block; font-size: 14px\">{{ o.rule }}<\/span><\/div><\/sc-if>\n<div style=\"padding: 12px 14px; display: flex; flex-direction: column; gap: 4px; font-size: 18px\">\n<div style=\"padding: 2px 0 6px\"><sc-if value=\"{{ o.flags }}\"><b>{{ o.flags }} <\/b><\/sc-if>{{ o.lead }}<\/div>\n<sc-for list=\"{{ o.conds }}\" as=\"k\"><div><sc-if value=\"{{ k.text }}\"><div style=\"padding: 8px 6px 4px; white-space: pre-line\">{{ k.text }}<\/div><\/sc-if>\n<sc-if value=\"{{ k.box1 }}\"><button type=\"button\" onClick=\"{{ k.tick }}\" aria-pressed=\"{{ k.done }}\" style=\"width: 100%; min-height: 48px; display: flex; align-items: flex-start; gap: 12px; padding: 9px 6px; border: 0; border-radius: 6px; background: transparent; color: {{ k.fg }}; text-align: left; font-size: 18px\"><span style=\"flex: none; width: 26px; height: 26px; box-sizing: border-box; border: 2px solid {{ k.box }}; border-radius: 5px; background: {{ k.fill }}; display: grid; place-items: center\"><svg aria-hidden=\"true\" width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"{{ k.mark }}\" stroke-width=\"2.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 8.5 6.6 12 13 4.5\"><\/path><\/svg><\/span><span style=\"white-space: pre-line\">{{ k.t }}<\/span><\/button><\/sc-if><\/div>\n<\/sc-for>\n<sc-if value=\"{{ o.note }}\"><div style=\"padding: 8px 6px 0; font-style: italic; font-weight: 700; white-space: pre-line\">{{ o.note }}<\/div><\/sc-if>\n<sc-if value=\"{{ o.timed }}\"><div style=\"padding-top: 8px\"><button type=\"button\" onClick=\"{{ o.add }}\" style=\"min-height: 46px; padding: 0 16px; border: 1px solid var(--line2); border-radius: 6px; background: transparent; font-size: 16px\">{{ o.addText }}<\/button><\/div><\/sc-if>\n<\/div>\n<\/section>\n<\/sc-for>\n<\/div>\n<\/sc-if>\n<div style=\"display: flex; flex-wrap: wrap; gap: 8px\">\n<sc-for list=\"{{ it.tabs }}\" as=\"b\">\n<button type=\"button\" onClick=\"{{ b.go }}\" aria-pressed=\"{{ b.on }}\" style=\"min-height: 50px; padding: 6px 16px; border: 2px solid {{ b.bd }}; border-radius: 6px; background: {{ b.bg }}; color: {{ b.fg }}; text-align: left; font-weight: 700\">{{ b.t }}<span style=\"display: block; font-size: 14px; font-weight: 400\">{{ b.s }}<\/span><\/button>\n<\/sc-for>\n<\/div>\n<sc-if value=\"{{ it.refs }}\"><div style=\"font-size: 15px; color: var(--soft)\">{{ it.refs }}<\/div><\/sc-if>\n<div ref=\"{{ cropRef }}\" style=\"display: flex; flex-direction: column; gap: 12px\">\n<sc-for list=\"{{ it.crops }}\" as=\"g\">\n<figure style=\"margin: 0; display: flex; flex-direction: column; gap: 6px\">\n<figcaption style=\"display: flex; justify-content: space-between; align-items: center; gap: 12px; font-size: 14px\"><span><b>{{ g.p }}<\/b> · {{ g.rev }}<\/span><button type=\"button\" onClick=\"{{ g.whole }}\" style=\"min-height: 44px; padding: 0 12px; border: 1px solid var(--line2); border-radius: 6px; background: transparent\">{{ g.wholeText }}<\/button><\/figcaption>\n<sc-if value=\"{{ g.head }}\"><div style=\"position: relative; overflow: hidden; background: #ffffff; aspect-ratio: {{ g.hr }}; margin-bottom: -6px; filter: {{ imgFilter }}\"><img src=\"{{ g.url }}\" alt=\"\" style=\"position: absolute; left: {{ g.x }}; top: {{ g.hy }}; width: {{ g.w }}; max-width: none; height: auto\"><\/div><\/sc-if>\n<div style=\"position: relative; overflow: hidden; background: #ffffff; aspect-ratio: {{ g.r }}; filter: {{ imgFilter }}\"><img src=\"{{ g.url }}\" alt=\"{{ g.alt }}\" style=\"position: absolute; left: {{ g.x }}; top: {{ g.y }}; width: {{ g.w }}; max-width: none; height: auto\"><\/div>\n<\/figure>\n<\/sc-for>\n<\/div>\n<\/div>\n<\/sc-if>\n<sc-if value=\"{{ showOpen }}\">\n<div style=\"padding: 20px; display: flex; flex-direction: column; gap: 14px\">\n<div style=\"display: flex; align-items: center; gap: 12px\"><button class=\"back\" type=\"button\" onClick=\"{{ back }}\" style=\"align-items: center; min-height: 44px; padding: 0 14px; border: 1px solid var(--line2); border-radius: 6px; background: transparent\">Recherche<\/button><h1 style=\"margin: 0; font-size: 26px; line-height: 1.15\">Pannes en cours<\/h1><\/div>\n<sc-for list=\"{{ planes }}\" as=\"p\">\n<section style=\"border: 1px solid var(--line2); border-radius: 6px; overflow: hidden\"><h2 style=\"margin: 0; padding: 10px 14px; background: var(--band); font-size: 18px\">{{ p.ac }}<\/h2>\n<sc-for list=\"{{ p.rows }}\" as=\"d\"><div style=\"display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; padding: 12px 14px; border-top: 1px solid var(--line)\">\n<button type=\"button\" onClick=\"{{ d.go }}\" style=\"flex: 1 1 280px; min-height: 44px; padding: 0; border: 0; background: transparent; text-align: left\"><b style=\"font-size: 17px\">{{ d.n }} {{ d.t }}<\/b><span style=\"display: block; font-size: 14px; color: var(--soft)\">{{ d.s }}<\/span><\/button>\n<span style=\"flex: 0 1 190px\"><b style=\"display: block; font-size: 18px; color: {{ d.col }}\">{{ d.left }}<\/b><span style=\"font-size: 14px\">{{ d.due }}<\/span><\/span>\n<button type=\"button\" onClick=\"{{ d.close }}\" style=\"min-height: 46px; padding: 0 16px; border: 1px solid var(--line2); border-radius: 6px; background: transparent\">Clôturer<\/button><\/div><\/sc-for><\/section>\n<\/sc-for>\n<sc-if value=\"{{ undo }}\"><div style=\"display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 8px 14px; border-radius: 6px; background: var(--now)\"><span>{{ undo }}<\/span><button type=\"button\" onClick=\"{{ undoGo }}\" style=\"min-height: 46px; padding: 0 16px; border: 1px solid var(--line2); border-radius: 6px; background: transparent\">Annuler<\/button><\/div><\/sc-if>\n<sc-if value=\"{{ noOpen }}\"><p style=\"margin: 0; font-size: 18px\">Aucune panne en cours. Ouvre un item, choisis la date et l'avion, puis « Ajouter aux pannes en cours ».<\/p><\/sc-if>\n<p style=\"margin: 0; font-size: 14px; color: var(--soft)\">Aide personnelle, gardée sur cet appareil seulement. Le compte rendu matériel reste la référence.<\/p>\n<\/div>\n<\/sc-if>\n<sc-if value=\"{{ showCmp }}\">\n<div style=\"padding: 20px; display: flex; flex-direction: column; gap: 14px\">\n<div style=\"display: flex; align-items: center; gap: 12px\"><button class=\"back\" type=\"button\" onClick=\"{{ back }}\" style=\"align-items: center; min-height: 44px; padding: 0 14px; border: 1px solid var(--line2); border-radius: 6px; background: transparent\">Recherche<\/button><h1 style=\"margin: 0; font-size: 26px; line-height: 1.15\">Comparer<\/h1><\/div>\n<p style=\"margin: 0\">Lis les conditions ensemble : l'application ne juge pas la combinaison, la décision reste au commandant de bord (MEL, page II-2).<\/p>\n<sc-if value=\"{{ noCmp }}\"><p style=\"margin: 0; font-size: 18px\">Ouvre deux ou trois items et touche « Comparer » sur chacun.<\/p><\/sc-if>\n<div style=\"display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 14px; align-items: start\">\n<sc-for list=\"{{ cmps }}\" as=\"c\"><section style=\"min-width: 0; border: 1px solid var(--line2); border-radius: 6px; overflow: hidden\"><div style=\"padding: 12px 14px; background: var(--band)\"><b style=\"font-size: 18px\">{{ c.n }}<br>{{ c.t }}<\/b><div style=\"font-size: 14px\">{{ c.source }}<\/div><\/div>\n<sc-if value=\"{{ c.temp }}\"><div style=\"padding: 8px 14px; background: #ffe45c; color: #1f1c1d; font-size: 14px\">{{ c.temp }}<\/div><\/sc-if>\n<sc-for list=\"{{ c.options }}\" as=\"o\"><div style=\"display: flex; flex-direction: column; gap: 8px; padding: 12px 14px; border-top: 1px solid var(--line)\"><sc-if value=\"{{ o.label }}\"><b style=\"font-size: 15px\">{{ o.label }}<\/b><\/sc-if><sc-if value=\"{{ o.counted }}\"><div style=\"display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: 15px\"><span>Catégorie <b style=\"font-size: 20px\">{{ o.cat }}<\/b><\/span><span>Installés <b style=\"font-size: 20px\">{{ o.inst }}<\/b><\/span><span>Requis <b style=\"font-size: 20px\">{{ o.req }}<\/b><\/span><\/div><\/sc-if><div><sc-if value=\"{{ o.flags }}\"><b>{{ o.flags }} <\/b><\/sc-if>{{ o.lead }}<\/div><sc-for list=\"{{ o.conds }}\" as=\"k\"><div style=\"white-space: pre-line\">{{ k.t }}<\/div><\/sc-for><sc-if value=\"{{ o.note }}\"><i style=\"white-space: pre-line\">{{ o.note }}<\/i><\/sc-if><\/div><\/sc-for>\n<sc-if value=\"{{ c.bare }}\"><div style=\"display: flex; flex-direction: column; border-top: 1px solid var(--line)\"><sc-for list=\"{{ c.crops }}\" as=\"g\"><div style=\"position: relative; overflow: hidden; background: #ffffff; aspect-ratio: {{ g.r }}; filter: {{ imgFilter }}\"><img src=\"{{ g.url }}\" alt=\"{{ g.alt }}\" style=\"position: absolute; left: {{ g.x }}; top: {{ g.y }}; width: {{ g.w }}; max-width: none; height: auto\"><\/div><\/sc-for><\/div><\/sc-if>\n<div style=\"display: flex; flex-wrap: wrap; gap: 8px; padding: 12px 14px; border-top: 1px solid var(--line)\"><button type=\"button\" onClick=\"{{ c.go }}\" style=\"min-height: 46px; padding: 0 16px; border: 1px solid var(--line2); border-radius: 6px; background: transparent\">Ouvrir la fiche<\/button><button type=\"button\" onClick=\"{{ c.cmp }}\" style=\"min-height: 46px; padding: 0 16px; border: 1px solid var(--line2); border-radius: 6px; background: transparent\">Retirer<\/button><\/div><\/section><\/sc-for>\n<\/div>\n<\/div>\n<\/sc-if>\n<\/main>\n<\/div>\n<\/div>\n", make(P, DCLogic, app, DAY, NIGHT) {
const ATA = P.mel.data.ata, PAGES = P.mel.data.pages, FULL = P.mel.data.full, RAW = P.mel.data.raw, FLEET = P.mel.data.fleet;
const KEY = 'q400.mel';
const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\u2212\u2013]/g, '-').replace(/\ba\/col\b/g, 'acol').replace(/\b([a-z])\/([a-z])\b/g, '$1$2').replace(/\bde-?ic/g, 'deic').replace(/\banti-?(skid|ice|icing|col)/g, 'anti$1').replace(/[^a-z0-9]+/g, ' ').trim();
const ALIKE = ['hyd hydraulic hydraulique', 'press pressure pression', 'qty quantity quantite niveau', 'eng engine engines moteur moteurs', 'ind indication indications indicator indicators indicateur', 'light lights lt lamp voyant feu feux', 'gen generator generatrice alternateur', 'batt battery batterie', 'temp temperature', 'vlv valve valves vanne robinet clapet', 'isol iso isolation', 'cntrl ctrl control controls commande', 'wshld windshield pare-brise parebrise', 'wiper wipers essuie-glace essuie-glaces essuieglace', 'prop props propeller propellers helice helices', 'comp compt compartment compartiment', 'lav lavatory toilette toilettes wc', 'pax passenger passengers passager passagers', 'attendant pnc fa cabin-crew', 'flt flight', 'bagg baggage soute bagage bagages', 'ldg landing atterrissage', 'stby standby secours', 'sys system systeme', 'sw switch switches switchlight interrupteur bouton', 'brk brake brakes frein freins', 'det detector detectors detection detecteur', 'htr heater heaters heat heating chauffage', 'adpt adapter', 'door doors porte portes', 'seat seats siege sieges', 'fuel carburant fueling', 'gear train', 'flap flaps volet volets', 'rudder rud', 'aileron ail', 'smoke fumee fumees', 'fire incendie', 'extinguisher extinguishers extinguishing extincteur extincteurs', 'oxygen oxygene', 'vest vests gilet gilets', 'flashlight flashlights torche', 'transponder atc xpdr transpondeur', 'autopilot ap', 'ap autopilot', 'clock clocks horloge montre', 'headset headsets casque', 'speaker speakers haut-parleur', 'mic microphone microphones micro', 'oil huile', 'water eau', 'cabin cabine', 'stair airstair escalier', 'nosewheel roulette', 'intake entree-dair', 'stall decrochage', 'stick manche', 'belt ceinture', 'recorder enregistreur fdr dfdr cvr', 'elt balise', 'weather meteo wx', 'compass compas boussole', 'waste poubelle', 'ashtray ashtrays cendrier', 'accumulator accumulateur', 'fan fans ventilateur ventilateurs', 'pump pumps pompe pompes', 'deice deicing icing degivrage antiice antiicing givrage', 'ice deice deicing glace givre', 'altimeter altimeters altimetre altimetres', 'acol anticol anticollision collision', 'gps gnss', 'tank reservoir', 'galley cuisine', 'aft arriere', 'forward fwd avant', 'emergency emer urgence secours', 'speed vitesse', 'lh left gauche', 'rh right droite droit', 'co copilot', 'boot boots boudin boudins', 'probe probes sonde sondes', 'steering direction', 'phare phares taxi landing', 'ams pack packs acm', 'vor vhf ils', 'copilote pilot pilots copilot', 'pilote pilot pilots', 'eclats acol anticollision strobe', 'strobe acol', 'sol ground gnd', 'cloche chime', 'ecran display displays du', 'miroir mirror', 'tcas', 'gpws egpws taws', 'climatisation pack temp cabin'];
const NEAR = {};
ALIKE.forEach((g) => { const w = g.split(' ').map((x) => norm(x).replace(/ /g, '')); w.forEach((x) => { NEAR[x] = [...new Set((NEAR[x] || []).concat(w))]; }); });
const SKIP = new Set('inop inoperative inoperatif hs us unserviceable panne en ne n marche marchent fonctionne fonctionnent plus pas le la les l de du des d un une et est sont the of and is not working work allume allumee allumees reste defaut defectueux defectueuse failed fail faulty item mel ata sur au aux a dans'.split(' '));
const SOFT = new Set('light lights caution warning advisory voyant lampe indication system systeme bouton'.split(' '));
function gap(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p = null, r = Array.from({ length: b.length + 1 }, (x, i) => i);
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) { c[j] = Math.min(r[j] + 1, c[j - 1] + 1, r[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (p && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p[j - 2] + 1); } p = r; r = c; }
  return r[b.length];
}
function hit(w, words, loose) {
  let best = 0;
  for (const t of words) {
    if (t === w) return 10;
    if (w.length >= 2 && !/^\d+$/.test(w) && t.startsWith(w)) best = Math.max(best, t.length - w.length <= 2 ? 9 : 7);
    else if (t.length >= 4 && w.startsWith(t) && w.length - t.length <= 2) best = Math.max(best, 7);
    else if (loose && w.length >= 4 && t.includes(w)) best = Math.max(best, 5);
    else if (loose && w.length >= 4 && /^[a-z]+$/.test(w) && t[0] === w[0]) { const m = w.length >= 7 ? 2 : 1; if (gap(w, t, m) <= m || (t.length > w.length + 1 && w.length >= 5 && gap(w, t.slice(0, w.length), 1) <= 1)) best = Math.max(best, 4); }
  }
  return best;
}
const VOCAB = new Set();
function altsOf(w) {
  let k = NEAR[w] ? w : '';
  if (!k && !VOCAB.has(w) && w.length >= 5) { let best = w.length >= 7 ? 3 : 2; Object.keys(NEAR).forEach((x) => { if (x.length >= 5 && x[0] === w[0]) { const g = gap(w, x, best - 1); if (g < best) { best = g; k = x; } } }); }
  return [[w, 1]].concat((NEAR[k] || []).filter((x) => x !== w).map((x) => [x, k === w ? 0.85 : 0.6]));
}
const words = (s) => { const a = norm(s).split(' '); return a.concat(a.slice(1).map((x, i) => a[i] + x).filter((x) => x.length > 5 && !/\d/.test(x))); };
const ITEMS = RAW.map((r) => ({ n: r[0], t: r[1], s: r[2], T: r[3], O: r[4], M: r[5], w: words(r[1]), sw: r[2].map(words), x: r[6].split(' ').concat(norm(ATA[r[0].slice(0, 2)]).split(' ')) }));
const BY = {};
ITEMS.forEach((i) => { BY[i.n] = i; i.w.concat(...i.sw, i.x).forEach((x) => VOCAB.add(x)); });
function find(q, ata) {
  let raw = q.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/essuie[ -]?glaces?/g, 'wiper').replace(/pare[ -]?brises?/g, 'windshield').replace(/radio[ -]?altimetres?/g, 'radio altimeter').replace(/haut[ -]?parleurs?/g, 'speaker').replace(/pilote auto(matique)?/g, 'autopilot').replace(/train avant/g, 'nose gear').replace(/roulette de nez/g, 'nosewheel').replace(/entree d.?air/g, 'intake').replace(/gilets? de sauvetage/g, 'life vests');
  let num = '';
  raw = raw.replace(/(?:ata\s*)?\b(\d\d)\s*[-. ]\s*(\d\d)(?:\s*[-. ]\s*(\d{1,2}))?\b/, (m, a, b, c) => { if (!ATA[a]) return m; num = a + '-' + b + (c ? '-' + c : ''); return ' '; });
  if (!num) raw = raw.replace(/\bata\s*(\d\d)\b/, (m, a) => { num = a; return ' '; });
  if (!num && /^\s*\d{2,6}\s*-?\s*$/.test(raw)) { const d = raw.replace(/\D/g, ''); num = d.slice(0, 2) + (d.length > 2 ? '-' + d.slice(2, 4) : '') + (d.length > 4 ? '-' + d.slice(4) : ''); raw = ''; }
  const all = norm(raw).split(' ').filter(Boolean);
  let toks = all.filter((w) => !SKIP.has(w));
  if (!toks.length && !num) toks = all;
  const hard = toks.filter((w) => !SOFT.has(w)), need = hard.length ? hard : toks;
  const inNum = (n) => !num || (num.split('-').length === 3 ? n === num || n.startsWith(num) : n.startsWith(num));
  const pool = ITEMS.filter((i) => (!ata || i.n.startsWith(ata)) && inNum(i.n));
  if (!toks.length) return pool.map((it) => ({ it, head: '' }));
  const title = [], text = [], part = [];
  for (const it of pool) {
    let sc = 0, ok = 0, okT = 0, sub = -1, subSc = 0;
    for (const w of toks) {
      const must = need.includes(w), alts = altsOf(w);
      let a = 0, b = 0, bi = -1;
      for (const [x, k] of alts) {
        a = Math.max(a, hit(x, it.w, k === 1) * k);
        it.sw.forEach((s, i) => { const v = hit(x, s, k === 1) * k * 0.8; if (v > b) { b = v; bi = i; } });
      }
      const t = Math.max(a, b);
      if (b > a && b > subSc) { sub = bi; subSc = b; }
      if (t) { sc += must ? t : t * 0.4; if (must) { okT++; ok++; } } else if (must) { let x = 0; for (const [y, k] of alts) x = Math.max(x, hit(y, it.x, false) * k); if (x >= 6) { ok++; sc += x * 0.25; } }
    }
    const nt = ' ' + it.w.slice(0, norm(it.t).split(' ').length).join(' '), ph = need.join(' ');
    if (nt.startsWith(' ' + ph)) sc += 6; else if (need.length > 1 && nt.includes(' ' + ph)) sc += 4;
    sc -= norm(it.t).split(' ').length * 0.12;
    const r = { it, sc, sub: sub >= 0 ? it.s[sub] : '' };
    if (okT === need.length) title.push(r); else if (ok === need.length) text.push(r); else if (need.length > 1 && okT && ok >= need.length / 2) part.push({ ...r, sc: r.sc + ok * 5 });
  }
  const by = (a, b) => b.sc - a.sc || (a.it.n < b.it.n ? -1 : 1);
  title.sort(by); text.sort(by); part.sort(by);
  const out = title.map((r) => ({ ...r, head: '' })).concat(text.map((r) => ({ ...r, head: "Cité dans le texte ou la procédure de l'item" })));
  return out.length ? out : part.slice(0, 15).map((r) => ({ ...r, head: 'Correspondance partielle' }));
}

const PW = 595.22, X0 = 24, CW = 548;
const LIMIT = { B: 3, C: 10, D: 120 };
const pad = (n) => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const revOf = (p) => (PAGES[p][3] ? 'révision temporaire ' + PAGES[p][3] : 'révision ' + pad(PAGES[p][1])) + ' du ' + PAGES[p][2];
const longDate = (d) => d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
function dueDate(cat, date) {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(date);
  return LIMIT[cat] && m ? new Date(+m[1], +m[2] - 1, +m[3] + LIMIT[cat]) : null;
}
function dueText(cat, date) {
  if (!'ABCD'.includes(cat) || !cat) return ['', ''];
  if (cat === 'A') return ['Délai fixé par la remarque ci-dessous', 'Catégorie A : pas de date calculée (MEL, page V-1)'];
  const d = dueDate(cat, date);
  return [d ? 'À réparer au plus tard le ' + longDate(d) + ', minuit' : 'Entre la date de la panne', 'Catégorie ' + cat + ' : ' + LIMIT[cat] + ' jours calendaires consécutifs, jour de la découverte exclu (MEL, page V-1)'];
}
function daysLeft(d) { const n = new Date(); return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5); }
function crop(seg, head, whole, toggle) {
  const p = seg[0], a = whole ? 0 : seg[1], b = whole ? 842 : seg[2], h = b - a, x = whole ? 0 : X0, w = whole ? PW : CW, hd = PAGES[p][5];
  const showHead = head && !whole && !!hd;
  return { p: 'Page ' + PAGES[p][0], rev: revOf(p), url: P.mel.img(String(p)), alt: 'MEL, page ' + PAGES[p][0], x: (-x / w * 100) + '%', y: (-a / h * 100) + '%', w: (PW / w * 100) + '%', r: w + ' / ' + h,
    head: showHead, hr: showHead ? w + ' / ' + (hd[1] - hd[0]) : '1', hy: showHead ? (-hd[0] / (hd[1] - hd[0]) * 100) + '%' : '0', whole: toggle, wholeText: whole ? "Revenir à l'item" : 'Page entière' };
}
return class extends DCLogic {
  constructor(props) {
    super(props);
    let s = {};
    try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { s = {}; }
    const known = (a) => (Array.isArray(a) ? a.filter((n) => BY[n]) : []);
    this.state = { q: '', ata: null, cur: null, view: 'item', tab: 'T', ticks: {}, date: today(), whole: null, cmp: [], closed: null, night: app.night, ac: FLEET.includes(s.ac) ? s.ac : FLEET[0], fav: known(s.fav), rec: known(s.rec), open: Array.isArray(s.open) ? s.open.filter((d) => d && d.n) : [] };
    this.refs_ = {};
    this.listRef = (el) => { this.refs_.list = el; };
    this.cardRef = (el) => { this.refs_.card = el; };
    this.cropRef = (el) => { this.refs_.crop = el; };
  }
  keep(x) {
    this.setState(x);
    const s = { ...this.state, ...x };
    try { localStorage.setItem(KEY, JSON.stringify({ ac: s.ac, fav: s.fav, rec: s.rec, open: s.open })); } catch (e) { this.unsaved = true; }
  }
  addOpen(n, cat, label) {
    const { open, ac, date } = this.state;
    this.keep({ open: open.concat({ id: Date.now() + '.' + open.length, n, t: BY[n].t, rev: P.mel.meta.rev, cat, label: label || '', ac, date }), view: 'open', cur: null, closed: null });
    this.top('card');
  }
  top(k) { setTimeout(() => { if (this.refs_[k]) this.refs_[k].scrollTop = 0; }, 20); }
  search(q) { this.setState({ q, cur: null, view: 'item' }); this.top('list'); }
  pick(n) { this.keep({ cur: n, view: 'item', tab: 'T', whole: null, rec: [n].concat(this.state.rec.filter((x) => x !== n)).slice(0, 6) }); this.top('card'); }
  showTab(k) { this.setState({ tab: k, whole: null }); setTimeout(() => { const c = this.refs_.crop, m = this.refs_.card; if (c && m) { const s = m.getBoundingClientRect(), z = s.height / (m.clientHeight || 1) || 1; m.scrollTop += (c.getBoundingClientRect().top - s.top - 80) / z; } }, 40); }
  item(n, side) {
    const { ticks, date, whole, fav, cmp, open, ac } = this.state, tab = side ? 'T' : this.state.tab;
    const it = BY[n], cards = FULL[n];
    const segs = it[tab] && it[tab].length ? it[tab] : it.T;
    const temps = it.T.concat(cards ? it.O.concat(it.M) : []).filter((s) => PAGES[s[0]][3]).map((s) => PAGES[s[0]][0] + ' (n° ' + PAGES[s[0]][3] + ' du ' + PAGES[s[0]][2] + ')');
    const has = (f) => cards && cards.some((c) => new RegExp('(^|\\()' + f + '\\)').test(c[3]) || c[4].concat(c[5].split('\n')).some((t) => t.includes('(' + f + ')')));
    const lab = (s) => s.map((x) => PAGES[x[0]][0]).join(', ');
    const tabs = [{ k: 'T', t: "Page d'origine", s: lab(it.T) }];
    if (cards) {
      if (it.O.length) tabs.push({ k: 'O', t: 'Procédure (O)', s: (has('O') ? 'demandée · ' : 'placard · ') + lab(it.O) });
      if (it.M.length) tabs.push({ k: 'M', t: 'Procédure (M)', s: (has('M') ? 'demandée · ' : 'placard · ') + lab(it.M) });
    }
    return {
      n, t: it.t, chapter: 'ATA ' + n.slice(0, 2) + ' · ' + ATA[n.slice(0, 2)], source: 'Page ' + PAGES[it.T[0][0]][0] + ', ' + revOf(it.T[0][0]),
      temp: temps.length ? 'Révision temporaire (page jaune) : ' + [...new Set(temps)].join(', ') : '',
      bare: !cards, cats: ['A', 'B', 'C', 'D'].map((t) => ({ t, label: 'Ajouter en catégorie ' + t, go: () => this.addOpen(n, t, 'catégorie saisie à la main') })),
      isFav: fav.includes(n) ? 'true' : 'false', favText: fav.includes(n) ? '★ Favori' : '☆ Favori', fav: () => this.keep({ fav: fav.includes(n) ? fav.filter((x) => x !== n) : fav.concat(n) }),
      inCmp: cmp.includes(n) ? 'true' : 'false', cmpText: cmp.includes(n) ? '✓ Comparé' : cmp.length > 2 ? 'Comparer (3 au plus)' : 'Comparer', cmp: () => { if (cmp.includes(n)) this.setState({ cmp: cmp.filter((x) => x !== n) }); else if (cmp.length < 3) this.setState({ cmp: cmp.concat(n) }); },
      go: () => this.pick(n),
      full: !!cards, many: cards && cards.length > 1 ? cards.length + ' cas possibles pour cet item' : '',
      options: (cards || []).map((c, i) => {
        const d = dueText(c[0], date), m = /^((?:\(?[OM]\) ?)+)(.*)$/.exec(c[3]);
        return { timed: !!d[0], counted: !!(c[0] || c[1] || c[2]), cat: c[0] || '·', inst: c[1], req: c[2], flags: m ? m[1].trim() : '', lead: m ? m[2] : c[3], note: c[5], label: c[6] || (cards.length > 1 ? 'Cas ' + (i + 1) : ''), due: d[0], rule: d[1], addText: 'Ajouter aux pannes en cours de ' + ac, add: () => this.addOpen(n, c[0], c[6] || (cards.length > 1 ? 'Cas ' + (i + 1) : '')),
          conds: c[4].map((t, k) => { if (t[0] === '§') return { text: t.slice(1), t: t.slice(1) }; const id = n + ':' + i + '.' + k, on = !!ticks[id]; return { box1: true, t, done: on ? 'true' : 'false', fg: on ? 'var(--donetext)' : 'var(--ink)', box: on ? 'var(--done)' : 'var(--ink)', fill: on ? 'var(--done)' : 'transparent', mark: on ? 'var(--bg)' : 'transparent', tick: () => { const x = { ...ticks }; if (on) delete x[id]; else x[id] = 1; this.setState({ ticks: x }); } }; }) };
      }),
      tabs: tabs.map((b) => { const on = b.k === tab; return { ...b, on: on ? 'true' : 'false', bg: on ? 'var(--ink)' : 'transparent', fg: on ? 'var(--bg)' : 'var(--ink)', bd: on ? 'var(--ink)' : 'var(--line2)', go: () => this.showTab(b.k) }; }),
      refs: cards ? '' : 'Procédures (texte à lire sur la page d’origine de la MEL) : ' + [it.O.length ? '(O) page ' + lab(it.O) : '(O) aucune trouvée', it.M.length ? '(M) page ' + lab(it.M) : '(M) aucune trouvée'].join(' · '),
      crops: segs.map((s, i) => crop(s, tab === 'T', whole === i, () => this.setState({ whole: whole === i ? null : i }))),
    };
  }
  renderVals() {
    const { q, ata, cur, date, night, view, fav, rec, cmp, open, ac, closed } = this.state;
    const item = view === 'item' && !!cur, show = (v) => () => { this.setState({ view: v, cur: null, closed: null }); this.top('card'); };
    const chip = (v, t, n) => ({ t: t + ' · ' + n, on: view === v ? 'true' : 'false', bg: view === v ? 'var(--ink)' : 'var(--bg)', fg: view === v ? 'var(--bg)' : 'var(--ink)', go: show(v) });
    const quick = (t, a) => a.map((n, i) => ({ head: i ? '' : t, n, t: BY[n].t, go: () => this.pick(n) }));
    const found = q.trim() || ata ? find(q, ata) : null;
    const shown = found ? found.slice(0, 40) : [];
    let last = '';
    const go = (x) => () => this.search(x);
    const g = (t, xs) => ({ t, x: xs.map((x) => ({ q: x, go: go(x) })) });
    return {
      theme: night ? NIGHT : DAY, scheme: night ? 'dark' : 'light', nightLabel: night ? 'Jour' : 'Nuit', imgFilter: night ? 'invert(0.9) hue-rotate(180deg)' : 'none',
      
      bodyClass: 'body ' + (item || view !== 'item' ? 'has-item' : 'no-item') + (!found && !item && view === 'item' && !this.state.more ? ' home' : ''),
      moreOn: this.state.more ? 'true' : 'false', showMore: () => { this.setState({ more: true, ata: null, q: '', cur: null, view: 'item' }); this.top('list'); },
      q, setQ: (e) => this.search(e.target.value), clear: () => { this.setState({ more: false, q: '', ata: null, cur: null, view: 'item' }); this.top('list'); }, canClear: !!(q || ata),
      ata: !!(this.state.more || this.state.ata || this.state.q || this.state.cur || (this.state.view && this.state.view !== 'item')), allAta: () => { this.setState({ more: false, ata: null, q: '', cur: null, view: 'item' }); this.top('list'); },
      count: found ? (ata ? 'ATA ' + ata + ' · ' : '') + found.length + (found.length > 1 ? ' items' : ' item') + (found.length > 40 ? ', les 40 premiers' : '') : ITEMS.length + ' items, ' + Object.keys(ATA).length + ' chapitres',
      listRef: this.listRef, cardRef: this.cardRef, cropRef: this.cropRef,
      tiles: Object.keys(ATA).map((a) => { const on = a === ata, n = ITEMS.filter((i) => i.n.startsWith(a)).length; return { a, t: ATA[a], n, label: 'ATA ' + a + ', ' + ATA[a] + ', ' + n + (n > 1 ? ' items' : ' item'), on: on ? 'true' : 'false', bg: on ? 'var(--ink)' : 'transparent', fg: on ? 'var(--bg)' : 'var(--ink)', meta: on ? 'var(--bg)' : 'var(--soft)', go: () => { this.setState({ ata: a, q: '', cur: null, view: 'item' }); this.top('list'); } }; }),
      chapters: found ? [] : Object.keys(ATA).map((a) => ({ a, t: ATA[a], n: ITEMS.filter((i) => i.n.startsWith(a)).length, go: () => { this.setState({ ata: a, cur: null, view: 'item' }); this.top('list'); } })),
      views: [chip('open', 'Pannes en cours', open.length), chip('cmp', 'Comparer', cmp.length)],
      quick: found ? [] : quick('Favoris', fav).concat(quick('Récents', rec.filter((n) => !fav.includes(n)))), hasQuick: !found && fav.length + rec.length > 0,
      fleet: FLEET, ac, setAc: (e) => this.keep({ ac: e.target.value }),
      showOpen: view === 'open', noOpen: view === 'open' && !open.length,
      planes: [...new Set(FLEET.concat(open.map((d) => d.ac)))].map((a) => ({ ac: a, rows: open.filter((d) => d.ac === a).map((d) => {
        const e = dueDate(d.cat, d.date), k = e ? daysLeft(e) : null;
        return { n: d.n, t: BY[d.n] ? BY[d.n].t : (d.t || '') + ' (item absent de cette révision)', s: (d.rev && d.rev !== P.mel.meta.rev ? 'À revérifier, saisie avec : ' + d.rev + ' · ' : '') + 'Catégorie ' + d.cat + ' · panne du ' + d.date.split('-').reverse().join('/') + (d.label ? ' · ' + d.label : ''), k: k === null ? 1e6 : k,
          left: k === null ? 'Délai à lire dans la remarque' : k < 0 ? 'Dépassée depuis ' + -k + (k < -1 ? ' jours' : ' jour') : k === 0 ? "Dernier jour aujourd'hui" : k + (k > 1 ? ' jours restants' : ' jour restant'),
          due: e ? 'Échéance ' + e.toLocaleDateString('fr-FR') + ', minuit' : 'Catégorie A', col: k !== null && k <= 1 ? 'var(--late)' : 'var(--ink)', go: () => { if (BY[d.n]) this.pick(d.n); },
          close: () => this.keep({ open: open.filter((x) => x !== d), closed: d }) };
      }).sort((x, y) => x.k - y.k) })).filter((p) => p.rows.length),
      undo: closed ? closed.n + ' clôturé pour ' + closed.ac : '', undoGo: () => this.keep({ open: open.concat(closed), closed: null }),
      showCmp: view === 'cmp', noCmp: view === 'cmp' && cmp.length < 2, cmps: view === 'cmp' ? cmp.map((n) => this.item(n, true)) : [],
      results: shown.map((r) => {
        const on = r.it.n === cur, head = r.head !== last ? r.head : ''; last = r.head;
        return { n: r.it.n, t: r.it.t, sub: r.sub || '', head, p: 'p. ' + PAGES[r.it.T[0][0]][0] + (FULL[r.it.n] ? ' · fiche' : ''), current: on ? 'true' : 'false', bg: on ? 'var(--ink)' : 'transparent', fg: on ? 'var(--bg)' : 'var(--ink)', meta: on ? 'var(--bg)' : 'var(--soft)', go: () => this.pick(r.it.n) };
      }),
      none: !!found && !found.length,
      examples: found ? [] : [g('Exemples : la caution light allumée', ['hyd press', 'windshield', 'fuel low']), g("Le nom de l'équipement", ['essuie-glace', 'radio altimètre', 'APU']), g('Ce que le mécanicien a écrit', ['pitot heat 2 inop', 'wiper HS', 'lavatory smoke det U/S'])],
      legend: "À droite, le nombre d'items. " + (ITEMS.every((i) => FULL[i.n]) ? "Chaque item a sa fiche et sa page d'origine." : 'Les items sans fiche ouvrent leur page d’origine.'),
      empty: view === 'item' && !cur, open: item, back: () => this.setState({ cur: null, view: 'item' }), date, setDate: (e) => this.setState({ date: e.target.value }),
      it: item ? this.item(cur) : { options: [], tabs: [], crops: [], cats: [] },
    };
  }
}

} };

VIEWS.prep = { tpl: "<div class=\"root\" style=\"{{ theme }}; background: var(--bg); color: var(--ink); font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: 16px; line-height: 1.3\">\n<div class=\"body\">\n<nav class=\"rail\" aria-label=\"Parties\">\n<sc-for list=\"{{ rail }}\" as=\"r\"><button type=\"button\" onClick=\"{{ r.go }}\" aria-current=\"{{ r.cur }}\" class=\"{{ r.cls }}\"><span>{{ r.t }}<\/span><span class=\"n\">{{ r.n }}<\/span><\/button><\/sc-for>\n<\/nav>\n<main>\n<div class=\"top\">\n<h1>{{ title }}<\/h1>\n<div class=\"tools\"><button class=\"b\" type=\"button\" onClick=\"{{ change }}\">Modifier la liste<\/button><sc-if value=\"{{ hasPics }}\"><button class=\"b\" type=\"button\" onClick=\"{{ photos }}\" aria-pressed=\"{{ photoOn }}\">{{ photoText }}<\/button><\/sc-if><\/div>\n<\/div>\n<sc-if value=\"{{ dated }}\">\n<div class=\"val\">\n<div class=\"reg\" role=\"group\" aria-label=\"Avion\"><sc-for list=\"{{ fleet }}\" as=\"f\"><button type=\"button\" onClick=\"{{ f.go }}\" aria-pressed=\"{{ f.on }}\" aria-label=\"{{ f.lab }}\" class=\"{{ f.cls }}\">{{ f.t }}<\/button><\/sc-for><\/div>\n<sc-if value=\"{{ edit }}\"><div class=\"reg\"><input class=\"newreg\" type=\"text\" aria-label=\"Nouvelle immatriculation\" placeholder=\"Immatriculation\" autocomplete=\"off\" autocorrect=\"off\" autocapitalize=\"characters\" spellcheck=\"false\" value=\"{{ addVal }}\" onChange=\"{{ setAdd }}\"><button type=\"button\" onClick=\"{{ addGo }}\">Ajouter<\/button><\/div><\/sc-if>\n<button class=\"lnk\" type=\"button\" onClick=\"{{ toggle }}\">{{ editText }}<\/button>\n<sc-if value=\"{{ showSum }}\"><span role=\"status\" class=\"{{ sumCls }}\">{{ sum }}<\/span><\/sc-if>\n<\/div>\n<\/sc-if>\n<sc-if value=\"{{ photoOn }}\">\n<div class=\"pane\" ref=\"{{ paneRef }}\">\n<p>{{ fix }}<\/p>\n<div class=\"pics\"><sc-for list=\"{{ pics }}\" as=\"i\"><img src=\"{{ i.u }}\" alt=\"{{ i.a }}\"><\/sc-for><\/div>\n<\/div>\n<\/sc-if>\n<sc-if value=\"{{ listOn }}\">\n<div class=\"pane\" ref=\"{{ paneRef }}\">\n<div class=\"{{ cols }}\">\n<sc-for list=\"{{ rows }}\" as=\"w\">\n<div class=\"{{ w.cls }}\">\n<sc-if value=\"{{ w.g }}\"><span class=\"g\">{{ w.g }}<\/span><\/sc-if>\n<button type=\"button\" class=\"tick\" onClick=\"{{ w.go }}\" aria-pressed=\"{{ w.on }}\"><span class=\"box\"><sc-if value=\"{{ w.on }}\"><svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" aria-hidden=\"true\"><path d=\"M2.5 8.5l3.5 3.5 7.5-8\" fill=\"none\" stroke=\"#fff\" stroke-width=\"2.6\"><\/path><\/svg><\/sc-if><\/span><span class=\"tx\">{{ w.t }}<sc-if value=\"{{ w.st }}\"><small class=\"{{ w.stCls }}\">{{ w.st }}<\/small><\/sc-if><\/span><\/button>\n<sc-if value=\"{{ w.star }}\"><input type=\"date\" aria-label=\"{{ w.lab }}\" value=\"{{ w.d }}\" onChange=\"{{ w.set }}\"><\/sc-if>\n<\/div>\n<\/sc-for>\n<\/div>\n<sc-if value=\"{{ dated }}\"><p class=\"hint\">Pour chaque avion, saisis « valable jusqu’au » à droite des papiers à étoile. Alerte 7 jours avant, à l’ouverture de l’appli. Les dates restent sur cet appareil, même avec « Nouveau vol ».<\/p><\/sc-if>\n<\/div>\n<\/sc-if>\n<div class=\"foot\">\n<button class=\"b\" type=\"button\" onClick=\"{{ clear }}\">Décocher la liste<\/button>\n<button class=\"b\" type=\"button\" onClick=\"{{ fresh }}\">Nouveau vol<\/button>\n<button class=\"b next\" type=\"button\" onClick=\"{{ next }}\">{{ nextText }}<\/button>\n<\/div>\n<\/main>\n<\/div>\n<\/div>\n", make(P, DCLogic, app, DAY, NIGHT) {
const D = P.prep.data, ID = P.prep.meta.id, KEY = 'q400.prep.' + ID;
return class extends DCLogic {
  constructor(p) { super(p); const s = read(KEY); this.state = { night: app.night, cur: s.cur || 0, done: s.done || {}, dates: read(DATES), reg: LS.get('q400.prep.reg'), photo: false, edit: false, add: '' }; }
  save(x) { this.setState(x); LS.set(KEY, JSON.stringify({ cur: this.state.cur, done: this.state.done })); }
  fleet(f) { LS.set(FLEET, JSON.stringify(f)); this.setState({}); alerts(); } // les dates d'un avion retiré restent gardées
  go(i) { this.save({ cur: i, photo: false }); if (this.pane) this.pane.scrollTop = 0; }
  renderVals() {
    const fl = fleet(), s = { ...this.state, reg: fl.includes(this.state.reg) ? this.state.reg : fl[0] || '' }, secs = D.secs.map((x) => ({ ...x, items: prepItems(x) })), sec = secs[s.cur], last = s.cur === D.secs.length - 1, mine = s.dates[s.reg] || {};
    const count = (x) => x.items.filter((i) => s.done[i.id]).length, dated = sec.items.some((i) => i.star);
    const st = sec.items.filter((i) => i.star).map((i) => validity(mine[i.id])[2]), nb = (k) => st.filter((x) => x === k).length;
    const say = [[nb('late'), ' périmé' + (nb('late') > 1 ? 's' : '')], [nb('soon'), ' à ' + SOON + ' jours ou moins'], [nb('none'), nb('none') > 1 ? ' dates à saisir' : ' date à saisir']].filter((x) => x[0]).map((x) => x.join(''));
    return {
      theme: s.night ? NIGHT : DAY, title: sec.t, change: () => editor({ doc: 'prep', key: prepKey(D.secs[s.cur]), title: sec.t, base: D.secs[s.cur].items, star: D.secs[s.cur].items.some((i) => i.star), lists: D.secs.map(prepKey), close: () => { show('prep'); this.setState({}); } }), cols: dated ? 'cols' : 'cols three', hasPics: sec.pics.length > 0, dated, fix: sec.fix, photoOn: s.photo, listOn: !s.photo,
      photoText: s.photo ? 'Revenir à la liste' : 'Voir mes notes', photos: () => this.setState({ photo: !s.photo }),
      pics: s.photo ? sec.pics.map((k, i) => ({ u: P.prep.img(k), a: 'Note manuscrite ' + (i + 1) + ', ' + sec.t })) : [],
      paneRef: (this.$p = this.$p || ((e) => { this.pane = e; })),
      rail: secs.map((x, i) => ({ t: x.t, n: count(x) + '/' + x.items.length, cur: i === s.cur ? 'true' : 'false', cls: i === s.cur ? 'on' : '', go: () => this.go(i) })),
      fleet: fl.map((t) => ({ t: s.edit ? t + '  ✕' : t, lab: s.edit ? 'Retirer ' + t : t, on: !s.edit && t === s.reg ? 'true' : 'false', cls: !s.edit && t === s.reg ? 'on' : '', go: () => { if (s.edit) this.fleet(fl.filter((x) => x !== t)); else { LS.set('q400.prep.reg', t); this.setState({ reg: t }); } } })),
      edit: s.edit, editText: s.edit ? 'Terminé' : 'Modifier les avions', toggle: () => this.setState({ edit: !this.state.edit, add: '' }), addVal: s.add, setAdd: (e) => this.setState({ add: e.target.value.toUpperCase().slice(0, 10) }),
      addGo: () => { const t = this.state.add.trim(); if (t && !fl.includes(t)) this.fleet([...fl, t]); this.setState({ add: '' }); }, showSum: !s.edit,
      sum: !s.reg ? 'Ajoute un avion' : s.reg + ' : ' + (say.join(', ') || 'toutes les dates sont valables'), sumCls: nb('late') || nb('soon') ? 'bad' : '',
      rows: sec.items.map((i, k) => {
        const on = !!s.done[i.id], v = i.star ? validity(mine[i.id]) : null;
        return { t: i.t, g: i.g && (!k || sec.items[k - 1].g !== i.g) ? i.g : '', on: on ? 'true' : '', star: !!i.star && !!s.reg, d: mine[i.id] || '', st: v && s.reg && v[0], stCls: v && v[1] ? 'bad' : '', lab: 'Valable jusqu’au, ' + i.t + ', ' + s.reg,
          cls: 'row' + (on ? ' done' : '') + (i.g ? ' num' : ''),
          go: () => { const done = { ...this.state.done }; if (on) delete done[i.id]; else done[i.id] = 1; this.save({ done }); },
          set: (e) => { const all = read(DATES), m = { ...all[s.reg] }; if (e.target.value) m[i.id] = e.target.value; else delete m[i.id]; all[s.reg] = m; LS.set(DATES, JSON.stringify(all)); this.setState({ dates: all }); alerts(); } };
      }),
      clear: () => { const done = { ...s.done }; sec.items.forEach((i) => delete done[i.id]); this.save({ done }); },
      fresh: () => { this.save({ done: {} }); this.go(0); },
      nextText: last ? 'Normal checklist' : 'Suivante : ' + D.secs[s.cur + 1].t, next: () => (last ? show('chk') : this.go(s.cur + 1)),
    };
  }
}

} };
/* --- modifications faites dans l'appli : gardées à part, jamais dans les documents ---
   q400.mine = { prep : { liste : { edit, add, gone, order } } }. Un document rechargé ne les efface pas. */
const MINE = 'q400.mine', KEEP = ['q400.mine', 'q400.prep.dates', 'q400.prep.fleet', 'q400.mel'];
const over = (doc, key) => { const m = read(MINE); return (m[doc] && m[doc][key]) || {}; };
const put = (doc, key, o) => { const m = read(MINE); (m[doc] = m[doc] || {})[key] = o; LS.set(MINE, JSON.stringify(m)); };
// Mélange la liste du document et les modifications. Un item nouveau du document reprend sa place ; un item réécrit puis disparu du document reste.
function merge(base, o) {
  const all = new Map(base.map((x) => [x.id, { ...x, ...(o.edit || {})[x.id] }]));
  for (const id in o.edit || {}) if (!all.has(id) && o.edit[id].own) all.set(id, { ...o.edit[id], id });
  for (const id in o.add || {}) all.set(id, { ...o.add[id], id, mine: true });
  const seq = (o.order || []).filter((id, i, a) => all.has(id) && a.indexOf(id) === i);
  base.forEach((x, i) => { if (!seq.includes(x.id)) seq.splice(i ? seq.indexOf(base[i - 1].id) + 1 : 0, 0, x.id); });
  for (const id of all.keys()) if (!seq.includes(id)) seq.push(id);
  return seq.map((id) => { const x = all.get(id); return { ...x, gone: !!(o.gone || {})[id] }; });
}
const named = (x) => !!(x.t || '').trim();
const shown = (base, o) => merge(base, o).filter((x) => !x.gone && named(x));
const prepKey = (s) => s.id || s.items[0].id.split('-')[0];
const prepItems = (s) => shown(s.items, over('prep', prepKey(s)));

function editor(s) { // s : { doc, key, title, base, star, close, lists }
  const v = view('edit'); v.className = 'view ed'; v.style.cssText = app.night ? NIGHT : DAY;
  for (const k in app.views) app.views[k].hidden = k !== 'edit';
  const past = [], get = () => JSON.parse(JSON.stringify(over(s.doc, s.key))); let typing = '';
  const keep = () => past.push(JSON.stringify(read(MINE)));
  const btn = (t, lab, fn, cls) => { const b = el('button', cls || '', t); b.type = 'button'; if (lab) b.setAttribute('aria-label', lab); b.onclick = fn; return b; };
  const change = (fn, focus) => { keep(); typing = ''; const o = get(); o.order = merge(s.base, o).map((x) => x.id); fn(o); put(s.doc, s.key, o); draw(focus); };
  const set = (o, x, f) => { if (x.mine) Object.assign(o.add[x.id], f); else { o.edit = o.edit || {}; o.edit[x.id] = { ...(o.edit[x.id] || { t: x.t, g: x.g, star: x.star }), ...f }; } };
  const text = (x, f) => { if (typing !== x.id) { keep(); typing = x.id; undo.disabled = false; } const o = get(); set(o, x, x.mine ? f : { ...f, own: 1 }); put(s.doc, s.key, o); warn(); };
  const insert = (after, g) => { const id = 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); change((o) => { (o.add = o.add || {})[id] = { t: '', g }; o.order.splice(after ? o.order.indexOf(after) + 1 : o.order.length, 0, id); }, id); };
  const move = (x, d) => { const l = merge(s.base, get()).filter((y) => !y.gone), i = l.findIndex((y) => y.id === x.id), to = l[i + d]; if (!to) return;
    change((o) => { if (to.g !== x.g) { set(o, x, { g: to.g }); return; } o.order.splice(o.order.indexOf(x.id), 1); o.order.splice(o.order.indexOf(to.id) + (d > 0 ? 1 : 0), 0, x.id); }, null); };
  const field = (val, ph, fn, cls) => { const i = el('input', cls); i.type = 'text'; i.value = val || ''; i.placeholder = ph; i.setAttribute('aria-label', ph); i.autocomplete = 'off'; i.oninput = () => fn(i.value); return i; };
  const undo = btn('Annuler', 'Annuler la dernière modification', () => { const p = past.pop(); typing = ''; if (p) LS.set(MINE, p); draw(); });
  const list = el('div', 'edl'), bar = el('div', 'edh'), bad = el('p', 'due');
  const warn = () => { bad.textContent = LS.off ? 'Attention : cet appareil refuse d’enregistrer. Tes modifications seront perdues à la fermeture.' : ''; bad.hidden = !LS.off; };
  bar.append(el('h1', '', 'Modifier : ' + s.title), undo, btn('Terminé', '', () => { alerts(); s.close(); }, 'ok'));
  v.textContent = ''; v.append(bar, list);
  function row(x, l, i) {
    const r = el('div', 'edr'), name = x.t || 'item sans nom';
    const g = x.g && (!i || l[i - 1].g !== x.g) ? x.g : ''; if (x.g) r.append(el('span', 'g', g));
    r.append(field(x.t, 'Nom de l’item', (t) => text(x, { t }), 'f'));
    if (s.star) { const b = btn('Date', 'Date à vérifier : ' + name, () => change((o) => set(o, x, { star: x.star ? 0 : 1 }))); b.setAttribute('aria-pressed', x.star ? 'true' : 'false'); r.append(b); }
    const up = btn('↑', 'Monter ' + name, () => move(x, -1), 'sq'), dn = btn('↓', 'Descendre ' + name, () => move(x, 1), 'sq'); up.disabled = !i; dn.disabled = i === l.length - 1; r.append(up, dn);
    r.append(btn('+', 'Ajouter un item sous ' + name, () => insert(x.id, x.g), 'sq'));
    r.append(btn('✕', 'Retirer ' + name, () => change((o) => { (o.gone = o.gone || {})[x.id] = 1; }), 'sq'));
    r.dataset.id = x.id; return r;
  }
  function draw(focus) {
    const top = list.scrollTop, l = merge(s.base, get()), on = l.filter((x) => !x.gone), off = l.filter((x) => x.gone && named(x)), last = on[on.length - 1];
    undo.disabled = !past.length; list.textContent = ''; warn();
    list.append(bad, el('p', 'hint', 'Touche un nom pour le changer. Le bouton + ajoute un item juste dessous.'));
    on.forEach((x, i) => list.append(row(x, on, i)));
    list.append(btn('Ajouter un item à la fin', '', () => insert(null, last && last.g), 'b'));
    if (off.length) { list.append(el('h2', '', 'Items retirés')); off.forEach((x) => { const r = el('div', 'edr'); r.append(el('span', 'tx', x.t), btn('Remettre', 'Remettre ' + x.t, () => change((o) => { delete o.gone[x.id]; }))); list.append(r); }); }
    const m = read(MINE)[s.doc] || {}, lost = Object.keys(m).filter((k) => !s.lists.includes(k)).flatMap((k) => Object.entries(m[k].add || {}).filter(([id, x]) => named(x) && !(m[k].gone || {})[id]).map(([id, x]) => ({ k, id, x })));
    if (lost.length) { list.append(el('h2', '', 'Tes ajouts dont la liste a disparu')); lost.forEach((z) => { const r = el('div', 'edr'); r.append(el('span', 'tx', z.x.t + ' (' + z.k + ')'), btn('Mettre ici', '', () => { keep(); const all = read(MINE), o = (all[s.doc][s.key] = all[s.doc][s.key] || {}); (o.add = o.add || {})[z.id] = z.x; delete all[s.doc][z.k].add[z.id]; LS.set(MINE, JSON.stringify(all)); draw(); })); list.append(r); }); }
    list.scrollTop = top;
    if (focus) { const r = [...list.children].find((c) => c.dataset.id === focus), i = r && r.querySelector('input'); if (i) { i.focus(); i.scrollIntoView({ block: 'center' }); } }
  }
  draw();
}

/* --- sauvegarde et restauration : un fichier à garder hors de l'appli --- */
const sum = () => { let h = 0; for (const c of KEEP.slice(0, 3).map((k) => LS.get(k) || '').join('\n')) h = (h * 31 + c.charCodeAt(0)) | 0; return String(h); };
const unsaved = () => KEEP.slice(0, 3).some((k) => LS.get(k)) && read('q400.saved').sum !== sum();
function pack() { const store = {}; KEEP.forEach((k) => { const x = LS.get(k); if (x) store[k] = x; }); return JSON.stringify({ format: 'q400-mine/1', date: new Date().toISOString(), store }); }
async function backup() {
  const day = new Date(), name = 'q400-mes-modifications-' + [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((n) => String(n).padStart(2, '0')).join('-'), body = pack(), mark = sum();
  const files = [new File([body], name + '.json', { type: 'application/json' }), new File([body], name + '.txt', { type: 'text/plain' })];
  const f = navigator.canShare && files.find((x) => navigator.canShare({ files: [x] }));
  try {
    if (f) await navigator.share({ files: [f] });
    else { const a = el('a'), u = URL.createObjectURL(files[0]); a.href = u; a.download = files[0].name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
    LS.set('q400.saved', JSON.stringify({ date: day.toISOString(), sum: mark })); app.note = 'Sauvegarde créée : ' + (f || files[0]).name + '. Garde ce fichier dans Fichiers.';
  } catch (e) { app.note = e && e.name === 'AbortError' ? 'Sauvegarde annulée.' : 'La sauvegarde n’a pas pu être créée.'; }
  home();
}
function checkMine(p) {
  if (!p.store || typeof p.store !== 'object' || !p.date) throw new Error('sauvegarde incomplète');
  const out = {}; for (const k of KEEP) if (p.store[k] != null) { const x = JSON.parse(p.store[k]); if (!x || typeof x !== 'object') throw new Error('sauvegarde abîmée'); out[k] = p.store[k]; }
  if (!Object.keys(out).length) throw new Error('sauvegarde vide');
  return { date: p.date, store: out };
}
function restore() { const r = app.toRestore; KEEP.forEach((k) => { try { localStorage.removeItem(k); } catch (e) { LS.off = true; } if (r.store[k]) LS.set(k, r.store[k]); }); LS.set('q400.saved', JSON.stringify({ date: r.date, sum: sum() })); location.reload(); }
const when = (d) => new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
function mineHome() {
  const d = el('section'), b = (t, fn, cls) => { const x = el('button', cls || 'pick', t); x.type = 'button'; x.onclick = fn; return x; }, s = read('q400.saved');
  d.append(el('h2', '', 'Mes modifications'));
  if (app.toRestore) { const r = el('div', 'ask'); r.append(el('p', '', 'Restaurer la sauvegarde du ' + when(app.toRestore.date) + ' ? Elle remplace tes items modifiés, tes dates, tes avions et tes pannes en cours actuels.'), b('Restaurer', restore), b('Annuler', () => { app.toRestore = null; app.note = ''; home(); }, 'pick no')); d.append(r); return d; }
  d.append(el('p', '', 'Tes items, tes dates, tes avions et tes pannes en cours ne sont que sur cet appareil. ' + (s.date ? 'Dernière sauvegarde : ' + when(s.date) + '.' : 'Aucune sauvegarde pour l’instant.')));
  if (unsaved()) d.append(el('p', 'due', 'Des changements ne sont pas encore sauvegardés.'));
  d.append(b('Sauvegarder mes modifications', backup), el('p', '', 'Pour restaurer : « Charger ou remplacer un document », puis choisis ton fichier de sauvegarde.'));
  return d;
}
/* Coquille : onglets, documents enregistrés sur l'appareil, mode nuit, hors connexion. Aucun texte de manuel ici. */
const DAY = '--bg:#ffffff;--ink:#1f1c1d;--soft:#5a5657;--rail:#ececec;--line:#cfcccd;--line2:#8b8788;--dots:#a9a5a6;--band:#c7c7c7;--now:#dbe9f8;--done:#1b6e3c;--donetext:#5f5b5c;--added:#0b57a4;--hit:#ffe08a;--late:#b3261e;--cau:#fff0c2;--war:#b3261e;--wart:#ffffff;--warn:#ffd23f;color-scheme:light';
const NIGHT = '--bg:#141213;--ink:#e9e5e3;--soft:#aaa5a4;--rail:#1e1b1c;--line:#3a3637;--line2:#7d7879;--dots:#5b5657;--band:#454142;--now:#1f3650;--done:#58b87f;--donetext:#9b9695;--added:#8fc1f2;--hit:#5c4700;--late:#ff9d92;--cau:#3a2f10;--war:#7a1f19;--wart:#ffffff;--warn:#ffd23f;color-scheme:dark';
const LS = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { this.off = true; } } };
const DOCS = [['checklist', 'chk', 'Normal checklist'], ['qrh', 'qrh', 'QRH'], ['mel', 'mel', 'MEL'], ['sop', 'sop', 'SOP'], ['accueil', 'home', 'Photo d’accueil'], ['prep', 'prep', 'Cockpit preparation']];
const NEED = { checklist: ['lists', 'dates'], qrh: ['chapters', 'panel', 'pages', 'cards'], mel: ['ata', 'pages', 'full', 'raw', 'fleet'], sop: ['secs', 'groups', 'short'], accueil: [], prep: ['secs', 'fleet'] };
const TABS = [['home', 'Accueil', 'Accueil'], ['prep', 'Cockpit preparation', 'Prép.'], ['chk', 'Normal checklist', 'Checklist'], ['qrh', 'QRH', 'QRH'], ['mel', 'MEL', 'MEL'], ['sop', 'SOP', 'SOP']];
const $ = (id) => document.getElementById(id);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const app = { tab: 'home', sub: 'chk', night: LS.get('q400.night') === '1', P: {}, live: {}, views: {}, note: '', offline: null };

/* --- documents sur l'appareil (IndexedDB) --- */
const db = () => new Promise((ok, no) => { const r = indexedDB.open('q400-docs', 1); r.onupgradeneeded = () => r.result.createObjectStore('docs'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function store(mode, fn) { const d = await db(); try { return await new Promise((ok, no) => { const t = d.transaction('docs', mode), q = fn(t.objectStore('docs')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error || new Error('écriture refusée')); }); } finally { d.close(); } }
function check(p) {
  if (!p || p.format !== 'q400-docs/1' || !p.meta || !NEED[p.meta.doc]) throw new Error('ce n’est pas un fichier de Q400 Docs');
  if (!p.meta.id || !p.meta.rev || !p.data || !p.images || NEED[p.meta.doc].some((k) => !p.data[k])) throw new Error('fichier incomplet');
  return p;
}
function use(p) {
  const key = DOCS.find((d) => d[0] === p.meta.doc)[1], urls = {};
  if (app.P[key]) app.P[key].free();
  // Chaque image devient un objet léger au premier affichage.
  const img = (k) => { if (!p.images[k]) return ''; if (!urls[k]) { const [h, b] = p.images[k].split(','), s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); urls[k] = URL.createObjectURL(new Blob([u], { type: h.slice(5, h.indexOf(';')) })); } return urls[k]; };
  app.P[key] = { meta: p.meta, data: p.data, img, free: () => Object.values(urls).forEach((u) => URL.revokeObjectURL(u)) };
  const v = key === 'sop' ? 'chk' : key;
  if (app.live[v]) { app.views[v].remove(); delete app.views[v]; delete app.live[v]; }
}
async function load() {
  for (const d of DOCS) {
    try {
      const p = Q400_WEB ? await (await fetch('packs/q400-' + d[0] + '.json')).json() : await store('readonly', (s) => s.get(d[0]));
      if (p) use(check(p));
    } catch (e) { app.note += d[2] + ' : non chargé (' + e.message + ').\n'; }
    show(app.tab);
  }
  alerts();
}
async function take(files) {
  const say = [];
  app.note = 'Chargement…'; home();
  for (const f of files) {
    try {
      let p; try { p = JSON.parse(await f.text()); } catch (e) { throw new Error('ce n’est pas un fichier de Q400 Docs'); }
      if (p && p.format === 'q400-mine/1') { app.toRestore = checkMine(p); continue; }
      check(p);
      const d = DOCS.find((x) => x[0] === p.meta.doc), old = app.P[d[1]];
      await store('readwrite', (s) => s.put(p, d[0])); // l'ancien document n'est remplacé que si l'écriture réussit
      use(p);
      say.push(d[2] + ' : ' + p.meta.rev + ' enregistré' + (old ? ', à la place de ' + old.meta.rev : '') + '.');
    } catch (e) { say.push(f.name + ' : refusé, ' + e.message + '. Rien n’a été changé.'); }
  }
  if (navigator.storage && navigator.storage.persist) { try { await navigator.storage.persist(); } catch (e) { app.persist = false; } }
  app.note = say.join('\n'); show(app.tab); alerts();
  if (app.toRestore) { const a = document.querySelector('.ask'); if (a) a.scrollIntoView({ block: 'center' }); }
}

/* --- dates de validité : saisies sur l'appareil, indépendantes des documents et des versions --- */
const DATES = 'q400.prep.dates', FLEET = 'q400.prep.fleet';
const read = (k) => { try { return JSON.parse(LS.get(k)) || {}; } catch (e) { return {}; } };
const fleet = () => { const f = read(FLEET); return Array.isArray(f) ? f : app.P.prep ? app.P.prep.data.fleet : []; };
const SOON = 7; // alerte une semaine avant (choix du pilote)
const today = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
const fr = (d) => d.split('-').reverse().join('/');
// Jours restants : 0 = dernier jour de validité.
const left = (d) => { const [y, m, j] = d.split('-').map(Number); return Math.round((Date.UTC(y, m - 1, j) - today()) / 864e5); };
const validity = (d) => { if (!d) return ['Date à saisir', 0, 'none']; const n = left(d); return n < 0 ? ['Périmé depuis le ' + fr(d), 1, 'late'] : n === 0 ? ['Expire aujourd’hui', 1, 'soon'] : n <= SOON ? ['Expire dans ' + n + (n > 1 ? ' jours' : ' jour'), 1, 'soon'] : ['Valable jusqu’au ' + fr(d), 0, 'ok']; };
function due() {
  if (!app.P.prep) return [];
  const all = read(DATES), out = [];
  for (const r of fleet()) for (const s of app.P.prep.data.secs) for (const i of prepItems(s)) { const d = i.star && all[r] && all[r][i.id]; if (d) { const v = validity(d); if (v[1]) out.push({ d, t: r + ', ' + i.t + ' : ' + v[0].toLowerCase() }); } }
  return out.sort((a, b) => (a.d < b.d ? -1 : 1));
}
function alerts() {
  const l = due(), all = l.map((x) => x.t).join('|'), a = $('alert'); a.textContent = ''; a.hidden = !l.length || app.seen === all;
  if (a.hidden) return;
  const see = el('button', '', 'Voir'), ok = el('button', '', 'OK'); see.type = ok.type = 'button';
  ok.onclick = () => { app.seen = all; alerts(); }; see.onclick = () => { ok.onclick(); show('home'); };
  a.append(el('span', '', l[0].t + (l.length > 1 ? ', et ' + (l.length - 1) + (l.length > 2 ? ' autres' : ' autre') : '')), see, ok);
}
addEventListener('visibilitychange', () => { if (!document.hidden) { app.seen = ''; alerts(); if (app.tab === 'home') home(); } });

/* --- hors connexion --- */
// Une nouvelle version s'applique seule juste après l'ouverture, avant tout geste ; ensuite elle attend le bouton.
// Recharger la page ne touche ni aux documents, ni aux coches, ni aux dates.
let touched = false; const born = Date.now();
addEventListener('pointerdown', () => { touched = true; }, { once: true, capture: true });
function fresh() {
  app.upd = 'ready'; $('upd').hidden = false; if (app.tab === 'home') home();
  if (!touched && Date.now() - born < 15000) location.reload();
}
$('updgo').onclick = () => location.reload();
async function offline() {
  if (Q400_WEB || !('serviceWorker' in navigator)) { app.offline = false; return; }
  const sw = navigator.serviceWorker;
  if (sw.controller) sw.addEventListener('controllerchange', fresh, { once: true });
  try { app.reg = await sw.register('sw.js', { updateViaCache: 'none' }); await sw.ready; app.offline = true; } catch (e) { app.offline = false; }
  if (app.tab === 'home') home();
}
async function update() {
  if (app.upd === 'ready') return location.reload();
  app.upd = 'busy'; home();
  try {
    const r = app.reg || await navigator.serviceWorker.getRegistration(); await r.update();
    const w = r.installing || r.waiting;
    if (w) await new Promise((ok, no) => { const f = () => { if (w.state === 'activated') ok(); else if (w.state === 'redundant') no(); }; w.addEventListener('statechange', f); f(); });
    if (w || app.upd === 'ready') return location.reload();
    app.upd = 'same';
  } catch (e) { app.upd = 'fail'; }
  home();
}
addEventListener('visibilitychange', () => { if (!document.hidden && app.reg) app.reg.update().catch(() => {}); });

/* --- écrans --- */
function view(id) { if (!app.views[id]) { const v = el('div', 'view'); v.id = 'v-' + id; $('stage').append(v); app.views[id] = v; } return app.views[id]; }
function home() {
  const v = view('home'); v.className = 'view hm'; v.style.cssText = app.night ? NIGHT : DAY;
  const top = v.scrollTop; v.textContent = '';
  const h = el('div', 'hero'), pic = app.P.home;
  if (pic) { h.style.backgroundImage = 'url("' + pic.img(innerWidth > innerHeight ? 'h' : 'v') + '")'; if (app.night) h.style.filter = 'brightness(.55)'; }
  h.append(el('h1', '', 'Q400 Docs')); v.append(h);
  const s = el('section'), g = el('div', 'go');
  TABS.slice(1).forEach(([id, t]) => { const p = app.P[id], b = el('button'); b.type = 'button'; b.append(el('b', '', t), el('span', '', p ? p.meta.rev : 'Document pas encore chargé')); b.onclick = () => show(id); g.append(b); });
  const l = due(); if (l.length) { s.append(el('h2', '', 'Papiers à vérifier')); l.forEach((x) => s.append(el('p', 'due', x.t))); }
  s.append(g); v.append(s);
  const d = el('section'); d.append(el('h2', '', 'Documents'));
  DOCS.forEach(([k, id, t]) => {
    if (id === 'home') return;
    const p = app.P[id], r = el('div', 'doc'), a = el('div'), z = el('div', 'r');
    a.append(el('b', '', t), document.createElement('br'), el('span', '', p ? p.meta.name : 'Pas encore chargé'));
    if (p) z.append(el('b', '', p.meta.rev), document.createElement('br'), el('span', '', p.meta.why));
    r.append(a, z); d.append(r);
  });
  if (app.note) d.append(el('div', 'msg', app.note.trim()));
  if (!Q400_WEB) {
    const l = el('label', 'pick', 'Charger ou remplacer un document'), i = el('input'); i.type = 'file'; i.multiple = true; i.onchange = () => { if (i.files.length) take([...i.files]); }; l.append(i); d.append(l);
    const all = DOCS.every((x) => app.P[x[1]]);
    d.append(el('p', '', app.offline && all ? 'Prêt hors connexion : l’appli et tous les documents sont sur cet appareil.' : app.offline ? 'L’appli est sur cet appareil. Charge les documents pour les avoir hors connexion.' : 'Pas encore prêt hors connexion.'));
    const u = el('button', 'pick', app.upd === 'busy' ? 'Recherche…' : 'Mettre à jour l’appli'); u.type = 'button'; u.disabled = app.upd === 'busy'; u.onclick = update;
    d.append(u, el('p', '', 'Version ' + Q400_VERSION + ' de l’appli. ' + ({ same: 'C’est la dernière.', fail: 'Impossible de vérifier : il faut Internet.', ready: 'Une nouvelle version est prête.' }[app.upd] || '') + ' La mise à jour garde tes documents, tes coches et tes dates.'));
  } else d.append(el('p', '', 'Version d’essai dans Claude : elle a besoin d’Internet.'));
  d.append(el('p', '', 'Le document officiel à bord reste la référence.')); v.append(d, mineHome()); v.scrollTop = top;
}
function wait(id, title, text) { const v = view(id); v.style.cssText = app.night ? NIGHT : DAY; v.style.background = 'var(--bg)'; v.textContent = ''; const w = el('div', 'wait'); w.append(el('h1', '', title), el('p', '', text)); v.append(w); }
function show(id) {
  if (id !== app.tab && document.activeElement) document.activeElement.blur();
  app.tab = id; LS.set('q400.tab', id);
  const key = id === 'sop' ? 'chk' : id, p = app.P[id];
  if (id === 'home') home();
  else if (!p) wait('none', TABS.find((t) => t[0] === id)[1], 'Document pas encore chargé. Va sur Accueil, puis « Charger ou remplacer un document ».');
  else {
    if (key === 'chk') app.sub = id;
    if (!app.live[key]) {
      const v = view(key), box = el('div'); box.style.height = '100%'; v.append(box);
      const P = { ...app.P }; if (!P.chk) P.chk = { meta: { id: 'vide', name: '' }, data: { lists: [{ t: '', p: '', d: '', m: '', n: '', i: [] }], dates: {} }, img: () => '' };
      const C = VIEWS[key].make(P, DC.DCLogic, app, DAY, NIGHT); app.live[key] = new C(); app.live[key].mount(box, VIEWS[key].tpl);
    } else if (key === 'chk' && app.live.chk.state.tab !== id) app.live.chk.setState({ tab: id, src: false, sp: null });
  }
  const on = id === 'home' || p ? key : 'none';
  for (const k in app.views) app.views[k].hidden = k !== on;
  if (key === 'chk' && app.live.chk) app.live.chk.back();
  $('strip').textContent = '';
  if (p && id !== 'home') { $('strip').append(el('span', '', p.meta.name + ' · ' + p.meta.rev)); if (p.meta.status) $('strip').append(el('b', '', p.meta.status)); }
  [...$('tabs').children].forEach((b) => { if (b.dataset.id === id) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  $('night').textContent = app.night ? 'Jour' : 'Nuit'; $('stage').style.background = app.night ? '#141213' : '#fff';
}
TABS.forEach(([id, l, s]) => { const b = el('button'); b.type = 'button'; b.dataset.id = id; b.append(el('span', 'l', l), el('span', 's', s)); b.onclick = () => show(id); $('tabs').append(b); });
$('night').onclick = () => { app.night = !app.night; LS.set('q400.night', app.night ? '1' : '0'); for (const k in app.live) app.live[k].setState({ night: app.night }); show(app.tab); };
addEventListener('orientationchange', () => { if (app.tab === 'home') setTimeout(home, 200); });
show(TABS.some((t) => t[0] === LS.get('q400.tab')) ? LS.get('q400.tab') : 'home');
load(); offline();
