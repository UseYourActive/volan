<script setup>
// Asks GitHub straight from the browser, so it also tells the truth when every workflow stands still.
// Without signing in GitHub answers 60 questions an hour per address; one look needs four.
import { computed, onMounted, ref } from 'vue';
import project from '../../project.json';
import { healthOf, SOURCES } from '../../tools/site/health.mjs';

const DEVTOOLS = `${project.owner}/${project.project}-devtools`;
const BUTTON = `https://github.com/${DEVTOOLS}/actions/workflows/repair.yml`;
const HEADLINE = { ok: 'Everything is running', warning: 'Running, with something to watch', stopped: 'Something has stopped' };
const health = ref(null);
const waiting = ref(null);
const problem = ref('');
const loading = ref(false);
const now = ref(0);

async function look() {
  loading.value = true;
  problem.value = '';
  try {
    const lists = await Promise.all(Object.entries(SOURCES).map(async ([name, path]) => {
      const response = await fetch(`https://api.github.com/repos/${DEVTOOLS}${path}`, { cache: 'no-store' });
      if (response.status === 404) throw new Error('The devtools are not on GitHub yet, or they are private and cannot be seen from here.');
      if (!response.ok) throw new Error([403, 429].includes(response.status) ? 'GitHub allows no more looks from this connection for up to an hour.' : `GitHub answered ${response.status}.`);
      return [name, (await response.json()).workflow_runs];
    }));
    now.value = Date.now();
    health.value = healthOf(Object.fromEntries(lists), now.value);
    // Why each ticket waits, as the orchestrator wrote it down
    const record = await fetch(`https://raw.githubusercontent.com/${DEVTOOLS}/agent-runs/waiting.json`, { cache: 'no-store' });
    waiting.value = record.ok ? await record.json() : null;
  } catch (error) {
    health.value = null;
    problem.value = error.message;
  } finally {
    loading.value = false;
  }
}
onMounted(look);

const clock = computed(() => new Date(now.value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
const age = (since) => {
  const minutes = Math.max(0, Math.round((now.value - Date.parse(since)) / 60_000));
  return minutes < 60 ? `${minutes} min` : minutes < 48 * 60 ? `${Math.round(minutes / 60)} h` : `${Math.round(minutes / 1440)} days`;
};
</script>

<template>
  <div aria-live="polite">
    <div v-if="health" class="health" :class="health.level">
      <p class="headline">{{ HEADLINE[health.level] }}</p>
      <ul v-if="health.findings.length"><li v-for="f in health.findings" :key="f.id">{{ f.text }}</li></ul>
      <p v-if="waiting?.limit">{{ waiting.limit.text }}</p>
      <p class="time">Looked at {{ clock }}</p>
    </div>
    <p v-else-if="problem"><strong>Could not look:</strong> {{ problem }}</p>
    <p v-else>Asking GitHub…</p>
    <p class="buttons">
      <a class="action" :href="BUTTON">Repair</a>
      <button class="action quiet" type="button" :disabled="loading" @click="look">Look again</button>
    </p>
  </div>
  <template v-if="waiting">
    <h2 id="why-each-ticket-waits">Why each ticket waits</h2>
    <p>Decided {{ age(waiting.at) }} ago.</p>
    <p v-if="!waiting.tickets.length">No ticket is open.</p>
    <table v-else>
      <thead><tr><th>Ticket</th><th>Why</th><th>For</th></tr></thead>
      <tbody>
        <tr v-for="t in waiting.tickets" :key="`${t.repo}#${t.issue}`">
          <td><a :href="`https://github.com/${project.owner}/${t.repo}/issues/${t.issue}`">{{ t.repo.slice(project.project.length + 1) }} #{{ t.issue }}</a> {{ t.title }}</td>
          <td>{{ t.reason }}<template v-if="t.also.length"> (also: {{ t.also.join('; ') }})</template></td>
          <td>{{ age(t.since) }}</td>
        </tr>
      </tbody>
    </table>
  </template>
</template>

<style scoped>
.health { border: 1px solid var(--vp-c-divider); border-left-width: 8px; border-radius: 8px; padding: 4px 20px; }
.health.ok { border-left-color: var(--vp-c-green-2); }
.health.warning { border-left-color: var(--vp-c-yellow-2); }
.health.stopped { border-left-color: var(--vp-c-red-2); }
.headline { font-size: 1.4rem; font-weight: 600; }
.time { color: var(--vp-c-text-2); }
.buttons { display: flex; flex-wrap: wrap; gap: 12px; }
.action { min-height: 48px; padding: 10px 24px; border-radius: 8px; font-weight: 600; text-decoration: none; background: var(--vp-c-brand-3); color: var(--vp-c-white); }
.action.quiet { background: var(--vp-c-default-soft); color: var(--vp-c-text-1); }
</style>
