<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import { useAuthStore } from '@/entities/auth'
import { blockedHint, demoVerificationStatus, unavailableActions } from '@/shared/verification/access'

const route = useRoute()
const auth = useAuthStore()
const title = computed(() => (typeof route.meta.title === 'string' ? route.meta.title : 'Раздел'))

const blockedCase = computed(() => {
  const demo = demoVerificationStatus(auth.role)
  if (!demo || route.name !== 'cases') return false
  return unavailableActions(demo.status, demo.kind).includes('Создать дело')
})
</script>

<template>
  <main class="section-page">
    <h1>{{ title }}</h1>
    <p>Раздел появится в следующей задаче.</p>
    <button
      v-if="route.name === 'cases' && !blockedCase"
      v-can="['PRIVATE_LAWYER', 'FIRM']"
      class="section-action"
      type="button"
    >
      Создать дело
    </button>
    <p v-else-if="blockedCase" class="section-note">Создать дело пока нельзя. {{ blockedHint }}</p>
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

.section-note {
  margin-top: 16px;
  color: var(--color-muted);
  font-size: 14px;
}
</style>