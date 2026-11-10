<script setup lang="ts">
import { computed, ref } from 'vue'
import { registryActions, type RegistryAction } from '../model/registries'
import { checkItems } from '../model/checklist'
import { decisionError, type Decision } from '../model/decision'

import UiModal from '@/shared/ui/UiModal.vue'

import {
  kindLabel,
  statusLabel,
  submittedLabel,
  waitLabel,
  type VerificationRequest,
} from '../model/queue'

const props = defineProps<{
  item: VerificationRequest
  now: number
}>()

const emit = defineEmits<{
  decide: [decision: Decision, reason: string]
}>()

const reason = ref('')
const reasonError = ref('')
const saved = ref('')

function submit(decision: Decision) {
  const error = decisionError(decision, reason.value)
  reasonError.value = error ?? ''
  if (error) {
    saved.value = ''
    return
  }
  emit('decide', decision, reason.value.trim())
  saved.value =
    decision === 'approve'
      ? 'Заявка одобрена'
      : decision === 'reject'
        ? 'Заявка отклонена'
        : 'Заявка приостановлена'
  if (decision !== 'approve') reason.value = ''
}

const copiedId = ref<RegistryAction['id'] | null>(null)
const actions = computed(() => registryActions(props.item))

const checks = computed(() => checkItems(props.item))
const checked = ref(new Set<string>())

function toggleCheck(id: string) {
  const next = new Set(checked.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  checked.value = next
}

async function openRegistry(action: RegistryAction) {
  try {
    await navigator.clipboard.writeText(action.copyText)
    copiedId.value = action.id
  } catch {
    copiedId.value = null
  }
  window.open(action.url, '_blank', 'noopener,noreferrer')
}

const scanOpen = ref(false)

const rows = computed(() => {
  const source: Array<[string, string | undefined]> = [
    ['УНП', props.item.unp],
    ['Документ', props.item.document],
    ['Номер в ЕРЛ', props.item.registryNumber],
    ['Номер по документу', props.item.documentNumber],
    ['Кем выдан', props.item.issuedBy],
    ['Контактное лицо', props.item.contact],
  ]
  return source.filter((row): row is [string, string] => Boolean(row[1]))
})

const mono = new Set(['УНП', 'Номер в ЕРЛ', 'Номер по документу'])
</script>

<template>
  <article class="request-card">
    <header class="request-head">
      <div>
        <h2>{{ item.name }}</h2>
        <p>
          {{ kindLabel[item.kind] }} · подана {{ submittedLabel(item.submittedAt) }} · ждёт
          {{ waitLabel(item.submittedAt, now) }} из 2 суток
        </p>
      </div>
      <span class="request-status" :class="`request-status--${item.status}`">
        {{ statusLabel[item.status] }}
      </span>
    </header>

    <div class="request-body">
      <dl>
        <template v-for="[label, value] in rows" :key="label">
          <dt>{{ label }}</dt>
          <dd :class="{ 'request-mono': mono.has(label) }">{{ value }}</dd>
        </template>
      </dl>

      <figure>
        <div class="scan-preview" role="img" :aria-label="`Скан: ${item.document}`">Скан документа</div>
        <figcaption>
          <button type="button" @click="scanOpen = true">Открыть в полном размере</button>
        </figcaption>
      </figure>
    </div>
    <section
      v-if="actions.length > 0 || checks.length > 0"
      class="registries"
      aria-label="Сверить с реестрами"
    >
      <h3 v-if="actions.length > 0">Сверить с реестрами</h3>
      <div v-if="actions.length > 0" class="registry-actions">
        <button
          v-for="action in actions"
          :key="action.id"
          type="button"
          class="registry-button"
          @click="openRegistry(action)"
        >
          {{ action.label }}
        </button>
      </div>
      <p v-if="copiedId" class="registry-note">Значение скопировано. Вставьте его в поиск реестра.</p>
      <p v-else-if="actions.length > 0" class="registry-note">
        Проверить: статус — «Действующая»; вид деятельности — «Оказание юридических услуг» или
        «Адвокатская деятельность»; лицензиат совпадает с заявителем.
      </p>
      <fieldset class="checklist">
        <legend>Отметьте, что проверили</legend>
        <label v-for="check in checks" :key="check.id">
          <input
            type="checkbox"
            :checked="checked.has(check.id)"
            @change="toggleCheck(check.id)"
          />
          {{ check.label }}
        </label>
      </fieldset>
    </section>

    <label class="decision-reason">
  Причина (обязательна при отклонении и приостановке)
  <textarea
    v-model="reason"
    rows="2"
    placeholder="Например: лицензия в ЕРЛ прекращена"
    :aria-invalid="reasonError ? 'true' : undefined"
    @input="reasonError = ''"
  />
</label>
<p v-if="reasonError" class="decision-error">{{ reasonError }}</p>
<p v-else-if="item.reason" class="decision-saved">Сохранённая причина: {{ item.reason }}</p>

<div class="decision-actions">
  <button type="button" class="decision-approve" @click="submit('approve')">Одобрить</button>
  <button
    type="button"
    class="decision-reject"
    :disabled="reason.trim().length === 0"
    @click="submit('reject')"
  >
    Отклонить
  </button>
  <button
    type="button"
    class="decision-suspend"
    :disabled="reason.trim().length === 0"
    @click="submit('suspend')"
  >
    Приостановить
  </button>
</div>
<p v-if="saved" class="decision-saved">{{ saved }}</p>
<p class="decision-note">Решение и причина записываются в аудит и отправляются заявителю на email.</p>

    <UiModal v-model="scanOpen" title="Скан документа" wide>
      <p class="scan-caption">{{ item.document }}</p>
      <div class="scan-full" role="img" :aria-label="`Скан: ${item.document}`">Скан документа</div>
    </UiModal>
  </article>
</template>

<style scoped>
.request-card {
  flex: 999 1 280px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 20px 22px;
  background: var(--color-surface);
  border: 1px solid var(--color-line);
  border-radius: 12px;
}

.request-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px 16px;
  align-items: flex-start;
}

h2 {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: var(--color-ink);
}

.request-head p {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--color-muted);
}

.request-status {
  padding: 4px 12px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
}

.request-status--PENDING {
  background: var(--color-warning-soft);
  color: var(--color-warning-text);
}

.request-status--REJECTED {
  background: var(--color-surface);
  color: var(--color-danger);
  border: 1px solid var(--color-danger);
}

.request-status--SUSPENDED {
  background: var(--color-surface-muted);
  color: var(--color-muted);
}

.request-body {
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
}

dl {
  flex: 1 1 300px;
  margin: 0;
  display: grid;
  grid-template-columns: 150px minmax(0, 1fr);
  gap: 10px 12px;
  font-size: 14px;
}

dt {
  color: var(--color-muted);
}

dd {
  margin: 0;
  color: var(--color-ink);
}

.request-mono {
  font-family: ui-monospace, monospace;
}

figure {
  flex: 1 1 220px;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.scan-preview,
.scan-full {
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: var(--color-surface-muted);
  border: 1px dashed var(--color-line-strong);
  color: var(--color-muted);
  font-size: 13px;
}

.scan-preview {
  height: 200px;
}

.scan-full {
  min-height: 360px;
}

figcaption button {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-primary);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.scan-caption {
  margin: 0 0 12px;
  color: var(--color-muted);
  font-size: 14px;
}

.registries {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  background: var(--color-surface-page);
  border-radius: 10px;
}

.registries h3 {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: var(--color-ink);
}

.registry-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.registry-button {
  min-height: 44px;
  padding: 0 14px;
  border: 1px solid var(--color-primary);
  border-radius: 8px;
  background: var(--color-surface);
  color: var(--color-primary-hover);
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.registry-note {
  margin: 0;
  font-size: 13px;
  color: var(--color-muted);
}

.checklist {
  margin: 0;
  padding: 0;
  border: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.checklist legend {
  margin-bottom: 6px;
  font-size: 13px;
  color: var(--color-muted);
}

.checklist label {
  display: flex;
  gap: 10px;
  align-items: center;
  font-size: 14px;
  color: var(--color-ink);
}

.checklist input {
  width: 18px;
  height: 18px;
  margin: 0;
}

.decision-reason {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--color-ink);
}

.decision-reason textarea {
  min-height: 72px;
  padding: 10px 12px;
  border: 1px solid var(--color-line-strong);
  border-radius: 8px;
  resize: vertical;
  font: inherit;
  font-size: 14px;
  font-weight: 400;
  color: var(--color-ink);
}

.decision-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.decision-actions button {
  min-height: 44px;
  padding: 0 20px;
  border-radius: 8px;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.decision-actions button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.decision-approve {
  border: 0;
  background: var(--color-primary);
  color: #fff;
}

.decision-reject {
  border: 1px solid var(--color-danger);
  background: var(--color-surface);
  color: var(--color-danger);
}

.decision-suspend {
  border: 1px solid var(--color-line);
  background: var(--color-surface);
  color: var(--color-ink);
  font-weight: 400;
}

.decision-error {
  margin: -8px 0 0;
  font-size: 13px;
  color: var(--color-danger);
}

.decision-saved,
.decision-note {
  margin: 0;
  font-size: 12px;
  color: var(--color-muted);
}

.request-status--APPROVED {
  background: var(--color-primary-soft);
  color: var(--color-primary-hover);
}
</style>

