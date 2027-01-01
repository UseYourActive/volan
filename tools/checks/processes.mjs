// The processes of people, as BPMN 2.0 files below docs/: complete, drawn, and shown on a page.
// The .bpmn file is the truth; its picture has the same name and ends with .svg. This file also draws it, from the
// positions in the .bpmn file, so nothing has to be installed and an old picture is found by drawing it again.
// Usage: node tools/checks/processes.mjs [file.bpmn ...]      draws the pictures of these files, or of all
import { writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { files, lineOf, read, withoutCode } from './lib.mjs';

/** Also looked at in every part, when the repository holds the whole project. */
export const IN_PARTS = true;

const TASK = /^(task|userTask|serviceTask|sendTask|receiveTask|manualTask|businessRuleTask|scriptTask|callActivity|subProcess)$/;
const EVENT = /^(startEvent|endEvent|intermediateCatchEvent|intermediateThrowEvent|boundaryEvent)$/;
const GATE = /^(exclusive|parallel|inclusive|eventBased)Gateway$/;
const FLOW = /^(sequenceFlow|messageFlow|association)$/;
const OTHER = /^(participant|lane|textAnnotation|dataObjectReference|dataStoreReference)$/;
const isNode = (type) => TASK.test(type) || EVENT.test(type) || GATE.test(type);

const decode = (s) => s.replace(/&#x([0-9a-f]+);/gi, (m, c) => String.fromCodePoint(parseInt(c, 16))).replace(/&#(\d+);/g, (m, c) => String.fromCodePoint(+c))
  .replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&apos;', "'").replaceAll('&amp;', '&');
const encode = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const box = (a) => ({ x: +a.x, y: +a.y, w: +a.width, h: +a.height });

/** What stands in a BPMN file: elements by id, and where the diagram puts them. */
export function parse(xml) {
  const text = xml.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '));
  const elements = new Map();
  const drawn = [];
  const open = [];
  let shape = null;
  let inLabel = false;
  for (const m of text.matchAll(/<(\/?)(?:([\w.-]+):)?([\w.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>([^<]*)/g)) {
    const [, closing, , type, rest, empty, body] = m;
    if (closing) {
      if (type === 'BPMNLabel') inLabel = false;
      if (type === 'BPMNShape' || type === 'BPMNEdge') shape = null;
      if (open.at(-1)?.type === type) open.pop();
      continue;
    }
    const a = Object.fromEntries([...rest.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(([, k, v, w]) => [k, decode(v ?? w)]));
    if (type === 'BPMNShape' || type === 'BPMNEdge') {
      shape = { of: a.bpmnElement, edge: type === 'BPMNEdge', points: [], fill: a['bioc:fill'] ?? a['color:background-color'], stroke: a['bioc:stroke'] ?? a['color:border-color'] };
      drawn.push(shape);
      if (empty) shape = null;
    } else if (type === 'BPMNLabel') inLabel = !empty;
    else if (type === 'Bounds' && shape) shape[inLabel ? 'label' : 'box'] = box(a);
    else if (type === 'waypoint' && shape) shape.points.push({ x: +a.x, y: +a.y });
    else if (type === 'text' && open.at(-1)?.type === 'textAnnotation') open.at(-1).name = decode(body).trim();
    else if (/EventDefinition$/.test(type) && open.length) open.at(-1).event = type.replace('EventDefinition', '');
    else if (isNode(type) || FLOW.test(type) || OTHER.test(type) || /(Task|Event|Gateway|Activity)$/.test(type)) {
      const element = { id: a.id, type, name: (a.name ?? '').replace(/\s+/g, ' ').trim(), from: a.sourceRef, to: a.targetRef, line: lineOf(text, m.index) };
      elements.set(a.id, element);
      if (!empty) open.push(element);
    }
  }
  return { elements, drawn };
}

/** Words on lines that fit into a width, measured with an average letter. */
export function wrap(name, width, letter = 6.3) {
  const lines = [];
  for (const word of name.split(' ').filter(Boolean)) {
    const last = lines.length - 1;
    if (last >= 0 && (lines[last].length + 1 + word.length) * letter <= width) lines[last] += ` ${word}`;
    else lines.push(word);
  }
  return lines;
}
const fits = (name, b) => { const l = wrap(name, b.w - 8); return l.length * 15 <= b.h - 4 && l.every((t) => t.length * 6.3 <= b.w); };

/** @returns {string} the picture of a BPMN file as SVG, always the same for the same file */
export function draw(xml, title) {
  const { elements, drawn } = parse(xml);
  const out = [];
  const put = (lines, x, y, more = '') => lines.forEach((t, i) => out.push(`<text x="${x}" y="${y + i * 15}" ${more}>${encode(t)}</text>`));
  const middle = (name, b, more = '') => { const l = wrap(name, b.w - 8); put(l, b.x + b.w / 2, b.y + b.h / 2 - (l.length - 1) * 7.5 + 4, `text-anchor="middle" ${more}`); };
  const order = (s) => ['participant', 'lane'].indexOf(elements.get(s.of)?.type) + 1 || (s.edge ? 3 : 4);
  const all = drawn.filter((s) => elements.has(s.of) && (s.edge ? s.points.length > 1 : s.box)).sort((a, b) => order(a) - order(b));
  for (const s of all) {
    const e = elements.get(s.of);
    const b = s.box;
    const fill = s.fill ?? '#ffffff';
    const stroke = s.stroke ?? '#22242a';
    const paint = `fill="${encode(fill)}" stroke="${encode(stroke)}"`;
    if (s.edge) {
      const look = e.type === 'sequenceFlow' ? 'marker-end="url(#end)"' : e.type === 'messageFlow' ? 'stroke-dasharray="7 5" marker-start="url(#from)" marker-end="url(#to)"' : 'stroke-dasharray="2 4"';
      out.push(`<polyline points="${s.points.map((p) => `${p.x},${p.y}`).join(' ')}" fill="none" stroke="${encode(stroke)}" stroke-width="1.6" ${look}/>`);
      const at = s.label ?? { x: (s.points[0].x + s.points[1].x) / 2 + 4, y: (s.points[0].y + s.points[1].y) / 2 - 18, w: 90 };
      if (e.name) put(wrap(e.name, Math.max(at.w, 90)), at.x, at.y + 12);
    } else if (e.type === 'participant' || e.type === 'lane') {
      out.push(`<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" ${paint} stroke-width="1.4"/>`);
      if (e.type === 'participant') out.push(`<line x1="${b.x + 30}" y1="${b.y}" x2="${b.x + 30}" y2="${b.y + b.h}" stroke="${encode(stroke)}" stroke-width="1.4"/>`);
      const [x, y] = [b.x + 19, b.y + b.h / 2];
      put([e.name], x, y, `text-anchor="middle" font-weight="bold" transform="rotate(-90 ${x} ${y})"`);
    } else if (TASK.test(e.type)) {
      out.push(`<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="9" ${paint} stroke-width="${e.type === 'callActivity' ? 4 : 2}"/>`);
      middle(e.name, b);
      if (e.type === 'subProcess') out.push(`<path d="M${b.x + b.w / 2 - 6} ${b.y + b.h - 8}h12m-6 -6v12" stroke="${encode(stroke)}" stroke-width="1.6"/>`);
    } else if (EVENT.test(e.type) || GATE.test(e.type)) {
      const [x, y, r] = [b.x + b.w / 2, b.y + b.h / 2, b.w / 2];
      const line = `fill="none" stroke="${encode(stroke)}" stroke-width="1.8"`;
      if (GATE.test(e.type)) {
        out.push(`<path d="M${x} ${b.y}L${b.x + b.w} ${y}L${x} ${b.y + b.h}L${b.x} ${y}Z" ${paint} stroke-width="2"/>`);
        out.push(e.type === 'exclusiveGateway' ? `<path d="M${x - 6} ${y - 7}l12 14m0 -14l-12 14" ${line.replace('1.8', '3')}/>`
          : e.type === 'parallelGateway' ? `<path d="M${x - 9} ${y}h18m-9 -9v18" ${line.replace('1.8', '3')}/>` : `<circle cx="${x}" cy="${y}" r="8" ${line}/>`);
        if (e.type === 'eventBasedGateway') out.push(`<circle cx="${x}" cy="${y}" r="11" ${line}/>`);
      } else {
        out.push(`<circle cx="${x}" cy="${y}" r="${r}" ${paint} stroke-width="${e.type === 'endEvent' ? 4 : 1.8}"/>`);
        if (!/^(start|end)Event$/.test(e.type)) out.push(`<circle cx="${x}" cy="${y}" r="${r - 4}" ${line}/>`);
        if (e.event === 'timer') out.push(`<circle cx="${x}" cy="${y}" r="${r - 7}" ${line}/>`, `<path d="M${x} ${y - 7}v7h5" ${line}/>`);
        else if (e.event === 'message') out.push(`<path d="M${x - 8} ${y - 5}h16v11h-16zl8 6l8 -6" ${line}/>`);
        else if (e.event) put([e.event.slice(0, 1).toUpperCase()], x, y + 4, 'text-anchor="middle" font-weight="bold"');
      }
      const at = s.label ?? { x: x - 60, y: b.y + b.h + 4, w: 120 };
      const lines = wrap(e.name, Math.max(at.w, 110));
      put(lines, at.x + at.w / 2, at.y + 11 - (at.y < b.y ? (lines.length - 1) * 15 : 0), 'text-anchor="middle"');
    } else if (e.type === 'textAnnotation') {
      out.push(`<path d="M${b.x + 10} ${b.y}h-10v${b.h}h10" fill="none" stroke="${encode(stroke)}" stroke-width="1.6"/>`);
      put(wrap(e.name, b.w - 10), b.x + 8, b.y + 15);
    } else {
      out.push(`<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" ${paint} stroke-width="1.6"/>`);
      const at = s.label ?? { x: b.x + b.w / 2 - 50, y: b.y + b.h + 4, w: 100 };
      put(wrap(e.name, Math.max(at.w, 90)), at.x + at.w / 2, at.y + 11, 'text-anchor="middle"');
    }
  }
  const points = all.flatMap((s) => [...s.points, ...[s.box, s.label].filter(Boolean).flatMap((b) => [b, { x: b.x + b.w, y: b.y + b.h }])]);
  const [left, top] = [Math.min(...points.map((p) => p.x)) - 12, Math.min(...points.map((p) => p.y)) - 12];
  const [width, height] = [Math.max(...points.map((p) => p.x)) + 12 - left, Math.max(...points.map((p) => p.y)) + 12 - top];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${left} ${top} ${width} ${height}" font-family="Arial, Helvetica, sans-serif" font-size="12" fill="#22242a">
<title>${encode(title)}</title>
<defs><marker id="end" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10z"/></marker><marker id="to" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M1 1L9 5L1 9z" fill="#ffffff" stroke="#22242a"/></marker><marker id="from" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7"><circle cx="5" cy="5" r="4" fill="#ffffff" stroke="#22242a"/></marker></defs>
<rect x="${left}" y="${top}" width="${width}" height="${height}" fill="#ffffff"/>
${out.join('\n')}
</svg>
`;
}

/** What is wrong with a process itself: [text, line]. */
export function faults(xml) {
  const { elements, drawn } = parse(xml);
  const all = [...elements.values()];
  const nodes = all.filter((e) => isNode(e.type));
  const flows = all.filter((e) => e.type === 'sequenceFlow');
  const shapes = new Map(drawn.map((s) => [s.of, s]));
  const found = [];
  const say = (e, text) => found.push([`${e.name ? `"${e.name}"` : `${e.type} ${e.id}`} ${text}`, e.line]);
  if (!nodes.length) return [['has no steps', 1]];
  for (const type of ['startEvent', 'endEvent']) if (!nodes.some((n) => n.type === type)) found.push([`has no ${type === 'startEvent' ? 'start' : 'end'}`, 1]);
  for (const e of all) {
    if (!isNode(e.type) && !FLOW.test(e.type) && !OTHER.test(e.type)) { say(e, `is of the kind ${e.type}, which cannot be drawn here`); continue; }
    if (!shapes.has(e.id)) say(e, 'has no place in the diagram');
    if (FLOW.test(e.type)) for (const end of [e.from, e.to]) if (e.type === 'sequenceFlow' && !elements.has(end)) say(e, `is joined to ${end}, which does not exist`);
  }
  for (const n of nodes) {
    const out = flows.filter((f) => f.from === n.id);
    const choice = /^(exclusive|inclusive)Gateway$/.test(n.type) && out.length > 1;
    if (!n.name && (!GATE.test(n.type) || choice)) say(n, 'has no name');
    if (choice) for (const f of out) if (!f.name) say(n, `has a way to "${elements.get(f.to)?.name || f.to}" without a word for it`);
    if (n.type !== 'endEvent' && !out.length) say(n, 'leads nowhere');
    if (!/^(startEvent|boundaryEvent)$/.test(n.type) && !flows.some((f) => f.to === n.id)) say(n, 'is never reached');
    const place = shapes.get(n.id)?.box;
    if (TASK.test(n.type) && place && !fits(n.name, place)) say(n, 'does not fit into its box');
  }
  for (const e of all) if (/^(participant|lane)$/.test(e.type) && !e.name) say(e, 'has no name');
  return found;
}

const titleOf = (file) => basename(file, '.bpmn').replaceAll('-', ' ');

export function check(root) {
  const all = files(root, /^docs\/.*\.bpmn$/);
  if (!all.length) return { skipped: 'no processes as BPMN yet' };
  const pages = files(root, /^docs\/.*\.md$/);
  const problems = [];
  for (const file of all) {
    const xml = read(root, file);
    if (xml === null) continue;
    const say = (text, line = 1) => problems.push({ file, line, text });
    const wrong = faults(xml);
    for (const [text, line] of wrong) say(text, line);
    if (wrong.length) continue;
    const svg = file.replace(/\.bpmn$/, '.svg');
    if (read(root, svg) !== draw(xml, titleOf(file))) say(`its picture is missing or old: node tools/checks/processes.mjs ${file}`);
    const near = pages.filter((p) => dirname(p) === dirname(file));
    if (!near.some((p) => withoutCode(read(root, p) ?? '').includes(`](${basename(svg)}`))) say(`no page in ${dirname(file)} shows its picture`);
  }
  return { problems, looked: all.length };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const root = process.cwd();
  const wanted = process.argv.slice(2).map((f) => f.replaceAll('\\', '/'));
  for (const file of wanted.length ? wanted : files(root, /(^|\/)docs\/.*\.bpmn$/)) {
    const xml = read(root, file);
    const wrong = xml === null ? [['does not exist', 1]] : faults(xml);
    for (const [text, line] of wrong) console.error(`${file}:${line} ${text}`);
    if (wrong.length) { process.exitCode = 1; continue; }
    writeFileSync(join(root, file.replace(/\.bpmn$/, '.svg')), draw(xml, titleOf(file)));
    console.log(`drew ${file.replace(/\.bpmn$/, '.svg')}: look at it`);
  }
}
