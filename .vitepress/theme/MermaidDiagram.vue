<script setup>
// Draws one diagram in the browser, and again when the reader changes between light and dark.
import { onMounted, ref, useId, watch } from 'vue';
import { useData } from 'vitepress';

const props = defineProps({ code: { type: String, required: true } });
const { isDark } = useData();
const id = `diagram-${useId()}`;
let turn = 0;
const svg = ref('');
const problem = ref('');
const scratch = ref(null); // mermaid measures the text in here: outside the page lines are lower, and labels were cut off

async function draw() {
  const mine = turn += 1; // also part of the id: mermaid first removes whatever has the same id
  let drawn = '';
  let message = '';
  try {
    const { default: mermaid } = await import('mermaid');
    mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', suppressErrorRendering: true, theme: isDark.value ? 'dark' : 'default' });
    drawn = (await mermaid.render(`${id}-${mine}`, decodeURIComponent(props.code), scratch.value)).svg;
  } catch (error) {
    message = error.message;
  }
  if (mine !== turn) return; // a newer drawing is on its way
  svg.value = drawn;
  problem.value = message;
}
onMounted(draw);
watch(isDark, draw);
</script>

<template>
  <div ref="scratch" class="scratch" aria-hidden="true" />
  <div v-if="problem" role="alert">
    <strong>This diagram cannot be drawn:</strong>
    <pre class="problem">{{ problem }}</pre>
  </div>
  <div v-else class="mermaid" v-html="svg" />
</template>

<style scoped>
.scratch { height: 0; overflow: hidden; }
.problem { overflow-x: auto; }
</style>
