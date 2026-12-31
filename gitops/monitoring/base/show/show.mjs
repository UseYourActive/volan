// Brings the dashboards and alarms of this folder into OpenObserve. Runs in the cluster every 10 minutes, because
// OpenObserve takes an alarm only when data of its kind has arrived once; what fits already is not touched.
// Alarms that are not in alarms.json are removed: an alarm somebody clicked together would be known to nobody.
import { readFileSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const COLOURS = ['#5960b2', '#c23531', '#2f7d5b', '#b26b00'];
const TEMPLATE = 'ticket';
const DESTINATION = 'tickets';

export const sqlOf = ({ stream = 'default', by, value, where }) => `SELECT histogram(_timestamp) AS x_axis_1, ${value} AS y_axis_1, ${by} AS breakdown_1 FROM "${stream}" ${where ? `WHERE ${where} ` : ''}GROUP BY x_axis_1, breakdown_1 ORDER BY x_axis_1`;

export function dashboard({ title, about, panels }) {
  const field = (label, alias, color = null) => ({ label, alias, column: alias, color, isDerived: false, havingConditions: [] });
  return {
    version: 8, title, description: about,
    defaultDatetimeDuration: { type: 'relative', relativeTimePeriod: '1h' }, variables: { list: [], showDynamicFilters: true },
    tabs: [{ tabId: 'default', name: 'Default', panels: panels.map((p, i) => ({
      id: `panel-${i + 1}`, type: 'line', title: p.title, description: '', queryType: 'sql', htmlContent: '', markdownContent: '',
      config: { show_legends: true, legends_position: 'bottom', unit: p.unit ?? 'short', decimals: 1, connect_nulls: true, axis_border_show: false },
      layout: { x: (i % 2) * 96, y: Math.floor(i / 2) * 18, w: 96, h: 18, i: i + 1 },
      queries: [{
        query: sqlOf(p), vrlFunctionQuery: '', customQuery: true, config: { promql_legend: '', layer_type: 'scatter', weight_fixed: 1 },
        fields: {
          stream: p.stream ?? 'default', stream_type: p.type, x: [field('', 'x_axis_1')], y: [field('', 'y_axis_1', COLOURS[i % COLOURS.length])], z: [],
          breakdown: [field(p.by, 'breakdown_1')], filter: { filterType: 'group', logicalOperator: 'AND', conditions: [] },
        },
      }],
    })) }],
  };
}

export const alarm = ({ name, why, step, minutes, type, stream, sql }) => ({
  name, description: why, stream_type: type, stream_name: stream, enabled: true, is_real_time: false, destinations: [DESTINATION],
  context_attributes: { step }, row_template: '{service_name}: {n}',
  query_condition: { type: 'sql', sql, conditions: null, promql: null, promql_condition: null, aggregation: null },
  // Looks every minute, rings when there is a row, and is then quiet for an hour: the ticket is open by then
  trigger_condition: { period: minutes, frequency: 1, frequency_type: 'minutes', operator: '>=', threshold: 1, silence: 60 },
});

/** What arrives at the workflow "Alarm" of the devtools. */
export const template = (environment) => ({
  name: TEMPLATE, type: 'http',
  body: JSON.stringify({ ref: 'main', inputs: { name: '{alert_name}', environment, service: '{service_name}', text: '{rows}', step: '{step}' } }),
});

/** Does OpenObserve have everything we ask for? It adds fields of its own, which do not count. */
export function has(theirs, ours) {
  if (ours === null || typeof ours !== 'object') return (theirs ?? null) === ours;
  if (Array.isArray(ours)) return Array.isArray(theirs) && theirs.length === ours.length && ours.every((x, i) => has(theirs[i], x));
  return Object.entries(ours).every(([k, v]) => has(theirs?.[k], v));
}

async function main({ OPENOBSERVE = 'http://openobserve:5080', LOGIN, ENVIRONMENT, TICKETS_URL, TICKETS_TOKEN }) {
  if (TICKETS_URL.startsWith('https://') && !TICKETS_TOKEN) throw new Error('The secret "alarms" with the field "token" is missing, so no alarm would arrive anywhere');
  const call = async (method, path, body) => {
    const response = await fetch(`${OPENOBSERVE}/api/${path}`, { method, headers: { authorization: LOGIN, 'content-type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(30_000) });
    const text = await response.text();
    if (response.status === 404 && method === 'GET') return null;
    if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${text.slice(0, 300)}`);
    return text ? JSON.parse(text) : null;
  };
  const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
  let waiting = 0;
  const put = async (what, there, wanted, create, change) => {
    if (there && has(there, wanted)) return;
    try {
      await (there ? change() : create());
      console.log(`${there ? 'changed' : 'new'}: ${what}`);
    } catch (error) {
      if (!/stream.*not found|not found.*stream|schema error|no field named/i.test(error.message)) throw error;
      waiting += 1;
      console.log(`later: ${what}, because no data of its kind has arrived yet`);
    }
  };

  const text = template(ENVIRONMENT);
  await put('text of the alarms', await call('GET', `default/alerts/templates/${TEMPLATE}`), text,
    () => call('POST', 'default/alerts/templates', text), () => call('PUT', `default/alerts/templates/${TEMPLATE}`, text));
  const target = { name: DESTINATION, type: 'http', url: TICKETS_URL, method: 'post', skip_tls_verify: false, template: TEMPLATE,
    headers: { 'Content-Type': 'application/json', ...(TICKETS_TOKEN ? { Authorization: `Bearer ${TICKETS_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'alarms' } : {}) } };
  await put('where alarms go', await call('GET', `default/alerts/destinations/${DESTINATION}`), target,
    () => call('POST', 'default/alerts/destinations', target), () => call('PUT', `default/alerts/destinations/${DESTINATION}`, target));

  const { list } = await call('GET', 'v2/default/alerts?folder=default');
  const alarms = read('alarms.json');
  for (const a of alarms) {
    const known = list.find((x) => x.name === a.name);
    const there = known && await call('GET', `v2/default/alerts/${known.alert_id}`);
    await put(`alarm ${a.name}`, there, alarm(a), () => call('POST', 'v2/default/alerts?folder=default', alarm(a)), () => call('PUT', `v2/default/alerts/${known.alert_id}`, { ...there, ...alarm(a) }));
  }
  for (const x of list) if (!alarms.some((a) => a.name === x.name)) { await call('DELETE', `v2/default/alerts/${x.alert_id}`); console.log(`removed: alarm ${x.name}`); }

  const { dashboards } = await call('GET', 'default/dashboards?folder=default');
  for (const d of read('dashboards.json').map(dashboard)) {
    const known = dashboards.find((x) => x.title === d.title);
    const stored = known && await call('GET', `default/dashboards/${known.dashboard_id}?folder=default`);
    const there = stored && (stored.v8 ?? stored);
    await put(`dashboard ${d.title}`, there, d, () => call('POST', 'default/dashboards?folder=default', d),
      () => call('PUT', `default/dashboards/${known.dashboard_id}?folder=default&hash=${stored.hash}`, { ...d, dashboardId: known.dashboard_id }));
  }
  console.log(waiting ? `${waiting} wait for their data` : 'Everything is there');
}

// Kubernetes shows files of a ConfigMap as links: without realpathSync this would never be true there, and the job would
// do nothing and end green.
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  try { await main(process.env); } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
