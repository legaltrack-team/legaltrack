<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const title = computed(() => (typeof route.meta.title === 'string' ? route.meta.title : 'Раздел'))
</script>

<template>
  <main class="section-page">
    <h1>{{ title }}</h1>
    <p>Раздел появится в следующей задаче.</p>
    <button
  v-if="route.name === 'cases'"
  v-can="['PRIVATE_LAWYER', 'FIRM']"
  class="section-action"
  type="button"
>
  Создать дело
</button>
  </main>
</template>

<style scoped>
.section-page {
  max-width: 760px;
  margin: 0 auto;
  padding: 28px 16px 40px;
}

h1 {
  margin: 0;
  font-size: 28px;
  font-weight: 700;
  color: var(--color-ink);
}

p {
  margin: 8px 0 0;
  color: var(--color-muted);
}

.section-action {
  margin-top: 16px;
  min-height: 44px;
  padding: 10px 16px;
  border: 0;
  border-radius: 8px;
  background: var(--color-primary);
  color: #ffffff;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.section-action:hover {
  background: var(--color-primary-hover);
}
</style>