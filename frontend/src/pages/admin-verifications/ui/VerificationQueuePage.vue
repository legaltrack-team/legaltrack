<script setup lang="ts">
import { computed, ref } from 'vue'
import VerificationCard from './VerificationCard.vue'

import { applyDecision, type Decision } from '../model/decision'
import {
  filterQueue,
  isOverdue,
  kindLabel,
  sampleQueue,
  waitLabel,
  type ApplicantKind,
  type QueueStatus,
  type VerificationRequest,
} from '../model/queue'

const now = Date.now()
const items = ref(sampleQueue(now))
const kind = ref<ApplicantKind | 'ALL'>('ALL')
const status = ref<QueueStatus>('PENDING')
const selectedId = ref<string | null>('firm-1')

const visible = computed(() => filterQueue(items.value, kind.value, status.value))
const selected = computed(() => items.value.find((item) => item.id === selectedId.value) ?? null)

function onDecide(decision: Decision, reason: string) {
  const current = selected.value
  if (!current) return
  const next = applyDecision(current, decision, reason)
  items.value = items.value.map((item) => (item.id === next.id ? next : item))
  if (next.status === 'REJECTED' || next.status === 'SUSPENDED') status.value = next.status
}

function select(item: VerificationRequest) {
  selectedId.value = item.id
}
</script>

<template>
  <main class="queue-page">
    <section class="queue-card" aria-label="Очередь заявок">
      <div class="queue-head">
        <h1>Заявки на проверку</h1>
        <div class="queue-filters">
          <label>
            Заявитель
            <select v-model="kind">
              <option value="ALL">Все</option>
              <option value="PRIVATE_LAWYER">Частный юрист</option>
              <option value="FIRM">Контора</option>
              <option value="FIRM_LAWYER">Работник конторы</option>
            </select>
          </label>
          <label>
            Статус
            <select v-model="status">
              <option value="PENDING">На проверке</option>
              <option value="REJECTED">Отклонено</option>
              <option value="SUSPENDED">Приостановлено</option>
            </select>
          </label>
        </div>
      </div>

      <p v-if="visible.length === 0" class="queue-empty">Заявок нет</p>

      <button
        v-for="item in visible"
        :key="item.id"
        type="button"
        class="queue-item"
        :class="{ 'queue-item--current': item.id === selectedId }"
        :aria-current="item.id === selectedId ? 'true' : undefined"
        @click="select(item)"
      >
        <span class="queue-row">
          <span class="queue-name">{{ item.name }}</span>
          <span class="queue-wait" :class="{ 'queue-wait--late': isOverdue(item.submittedAt, now) }">
            {{ waitLabel(item.submittedAt, now) }}
          </span>
        </span>
        <span class="queue-meta">{{ kindLabel[item.kind] }} · {{ item.document }}</span>
      </button>
    </section>

    <VerificationCard
  v-if="selected"
  :key="selected.id"
  :item="selected"
  :now="now"
  @decide="onDecide"
/>
    <section v-else class="queue-placeholder" aria-label="Карточка заявки">
      <p>Выберите заявку в очереди.</p>
    </section>
  </main>
</template>

<style scoped>
.queue-page {
  max-width: 1240px;
  margin: 0 auto;
  padding: 20px 16px 40px;
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-start;
}

.queue-card {
  flex: 1 1 340px;
  max-width: 420px;
  background: var(--color-surface);
  border: 1px solid var(--color-line);
  border-radius: 12px;
  overflow: hidden;
}

.queue-head {
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  border-bottom: 1px solid var(--color-line-divider);
}

h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: var(--color-ink);
}

.queue-filters {
  display: flex;
  gap: 8px;
}

.queue-filters label {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--color-muted);
}

.queue-filters select {
  min-height: 44px;
  padding: 0 8px;
  border: 1px solid var(--color-line-strong);
  border-radius: 8px;
  background: var(--color-surface);
  color: var(--color-ink);
  font: inherit;
  font-size: 14px;
}

.queue-item {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 18px;
  border: 0;
  border-bottom: 1px solid var(--color-line-divider);
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.queue-item--current {
  background: var(--color-primary-subtle);
  box-shadow: inset 3px 0 0 var(--color-primary);
}

.queue-row {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}

.queue-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-ink);
}

.queue-wait {
  font-size: 12px;
  font-weight: 600;
  color: var(--color-muted);
}

.queue-wait--late {
  color: var(--color-warning-text);
}

.queue-meta {
  font-size: 13px;
  color: var(--color-muted);
}

.queue-empty,
.queue-placeholder p {
  margin: 0;
  padding: 16px 18px;
  color: var(--color-muted);
  font-size: 14px;
}

.queue-placeholder {
  flex: 999 1 280px;
  min-width: 0;
  background: var(--color-surface);
  border: 1px solid var(--color-line);
  border-radius: 12px;
}
</style>