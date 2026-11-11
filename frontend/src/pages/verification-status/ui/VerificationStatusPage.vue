<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { useAuthStore } from '@/entities/auth'
import UiField from '@/shared/ui/UiField.vue'
import UiFileUpload from '@/shared/ui/UiFileUpload.vue'
import UiForm from '@/shared/ui/UiForm.vue'
import type { FormError } from '@/shared/ui/UiForm.vue'
import UiSelect from '@/shared/ui/UiSelect.vue'
import type { SelectOption } from '@/shared/ui/UiSelect.vue'
import { blockedHint, unavailableActions } from '@/shared/verification/access'

import { canResubmit, resubmitErrors } from '../model/resubmit'
import { statusView, type VerificationState } from '../model/status'

const auth = useAuthStore()

const documentTypes: SelectOption[] = [
  { value: 'advocate', label: 'Адвокатская лицензия' },
  { value: 'legal-services', label: 'Лицензия на юридические услуги' },
  { value: 'attestation', label: 'Свидетельство об аттестации' },
]

interface Application {
  name: string
  document: string
  status: VerificationState
  reason?: string
  documentType: string
  documentNumber: string
  registryNumber: string
  issuedBy: string
  issuedAt: string
  consultation: string
}

const samples: Record<'PRIVATE_LAWYER' | 'FIRM' | 'FIRM_LAWYER', Application> = {
  PRIVATE_LAWYER: {
    name: '[ФИО]',
    document: 'Адвокатская лицензия',
    status: 'PENDING',
    documentType: 'advocate',
    documentNumber: '[00000]',
    registryNumber: '12345678901234',
    issuedBy: 'Министерство юстиции',
    issuedAt: '01.01.2024',
    consultation: '[Юридическая консультация]',
  },
  FIRM: {
    name: '[Название конторы]',
    document: 'Лицензия на юридические услуги',
    status: 'REJECTED',
    reason: 'Лицензия в ЕРЛ прекращена',
    documentType: 'legal-services',
    documentNumber: '[00000/00]',
    registryNumber: '',
    issuedBy: 'Министерство юстиции',
    issuedAt: '01.01.2024',
    consultation: '',
  },
  FIRM_LAWYER: {
    name: '[ФИО]',
    document: 'Свидетельство об аттестации',
    status: 'SUSPENDED',
    documentType: 'attestation',
    documentNumber: '[00000]',
    registryNumber: '',
    issuedBy: 'Министерство юстиции',
    issuedAt: '01.01.2024',
    consultation: '',
  },
}

const application = ref<Application | null>(null)
const scan = ref<File | null>(null)
const fieldErrors = ref<Record<string, string>>({})
const formErrors = ref<FormError[]>([])
const sent = ref(false)

watch(
  () => auth.role,
  (role) => {
    application.value =
      role === 'PRIVATE_LAWYER' || role === 'FIRM' || role === 'FIRM_LAWYER'
        ? { ...samples[role] }
        : null
    scan.value = null
    fieldErrors.value = {}
    formErrors.value = []
    sent.value = false
  },
  { immediate: true },
)

const view = computed(() =>
  application.value ? statusView(application.value.status, application.value.reason) : null,
)
const editable = computed(() =>
  application.value ? canResubmit(application.value.status) : false,
)
const blocked = computed(() => {
  const role = auth.role
  if (!application.value || !role) return []
  if (role !== 'PRIVATE_LAWYER' && role !== 'FIRM' && role !== 'FIRM_LAWYER') return []
  return unavailableActions(application.value.status, role)
})
const needsRegistry = computed(
  () =>
    application.value?.documentType === 'advocate' ||
    application.value?.documentType === 'legal-services',
)

function submit() {
  const current = application.value
  if (!current || !canResubmit(current.status)) return

  const errors = resubmitErrors({
    documentType: current.documentType,
    documentNumber: current.documentNumber,
    registryNumber: current.registryNumber,
    issuedBy: current.issuedBy,
    issuedAt: current.issuedAt,
    consultation: current.consultation,
    hasScan: Boolean(scan.value),
  })
  fieldErrors.value = errors
  formErrors.value = Object.entries(errors).map(([id, message]) => ({ id, message }))
  if (Object.keys(errors).length > 0) return

  const typeLabel = documentTypes.find((option) => option.value === current.documentType)?.label
  current.document = typeLabel ?? current.document
  current.status = 'PENDING'
  current.reason = undefined
  sent.value = true
}
</script>

<template>
  <main v-if="application && view" class="status-page">
    <h1>Заявка на проверку</h1>
    <article class="status-card">
      <header>
        <div>
          <h2>{{ application.name }}</h2>
          <p>{{ application.document }}</p>
        </div>
        <span class="status-pill" :class="`status-pill--${view.tone}`">{{ view.label }}</span>
      </header>
      <p class="status-hint">{{ view.hint }}</p>
      <section v-if="blocked.length > 0" class="blocked" aria-label="Недоступные действия">
        <h3>Пока лицензия не проверена</h3>
        <ul>
          <li v-for="action in blocked" :key="action">{{ action }}</li>
        </ul>
        <p>{{ blockedHint }}</p>
      </section>
      <p v-if="view.reason" class="status-reason">Причина: {{ view.reason }}</p>
      <p v-if="sent" class="status-sent">Заявка снова отправлена на проверку.</p>
<UiForm
  v-if="editable"
  submit-label="Отправить снова"
  :errors="formErrors"
  @submit="submit"
>
  <UiSelect
    id="document-type"
    v-model="application.documentType"
    label="Документ о квалификации"
    placeholder="Выберите тип"
    :options="documentTypes"
    :error="fieldErrors.documentType"
  />
  <UiField
    id="document-number"
    v-model="application.documentNumber"
    label="Номер по документу"
    name="documentNumber"
    :error="fieldErrors.documentNumber"
  />
  <UiField
    v-if="needsRegistry"
    id="registry-number"
    v-model="application.registryNumber"
    label="Номер в ЕРЛ"
    name="registryNumber"
    placeholder="14 цифр"
    input-mode="numeric"
    :maxlength="14"
    :error="fieldErrors.registryNumber"
  />
  <UiField
    v-if="application.documentType === 'advocate'"
    id="consultation"
    v-model="application.consultation"
    label="Юридическая консультация"
    name="consultation"
    :error="fieldErrors.consultation"
  />
  <UiField
    id="issued-by"
    v-model="application.issuedBy"
    label="Кем выдан"
    name="issuedBy"
    :error="fieldErrors.issuedBy"
  />
  <UiField
    id="issued-at"
    v-model="application.issuedAt"
    label="Дата выдачи"
    name="issuedAt"
    placeholder="ДД.ММ.ГГГГ"
    :error="fieldErrors.issuedAt"
  />
  <UiFileUpload
    id="scan"
    v-model="scan"
    label="Скан документа"
    button-label="Выбрать файл"
    name="scan"
    accept=".pdf,.jpg,.jpeg,.png"
    :max-size="10 * 1024 * 1024"
    hint="PDF, JPG или PNG, до 10 МБ"
    :error="fieldErrors.scan"
  />
</UiForm>
    </article>
  </main>
  <main v-else class="status-page">
    <h1>Профиль</h1>
    <p class="status-hint">Раздел появится в следующей задаче.</p>
  </main>
</template>

<style scoped>
.status-page {
  max-width: 760px;
  margin: 0 auto;
  padding: 28px 16px 40px;
}

h1 {
  margin: 0 0 16px;
  font-size: 28px;
  font-weight: 700;
  color: var(--color-ink);
}

.status-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 20px 22px;
  background: var(--color-surface);
  border: 1px solid var(--color-line);
  border-radius: 12px;
}

header {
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

header p,
.status-hint {
  margin: 4px 0 0;
  font-size: 14px;
  color: var(--color-muted);
}

.status-pill {
  padding: 4px 12px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
}

.status-pill--warning {
  background: var(--color-warning-soft);
  color: var(--color-warning-text);
  border: 1px solid var(--color-warning-border);
}

.status-pill--primary {
  background: var(--color-primary-soft);
  color: var(--color-primary);
}

.status-pill--danger {
  background: var(--color-surface);
  color: var(--color-danger);
  border: 1px solid var(--color-danger);
}

.status-pill--muted {
  background: var(--color-surface-muted);
  color: var(--color-muted);
}

.status-reason {
  margin: 0;
  font-size: 14px;
  color: var(--color-danger);
}

.status-sent {
  margin: 0;
  font-size: 14px;
  color: var(--color-ink);
}

.blocked {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 12px 14px;
  background: var(--color-surface-muted);
  border-radius: 8px;
}

.blocked h3,
.blocked p {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--color-muted);
}

.blocked ul {
  margin: 0;
  padding-left: 18px;
  color: var(--color-muted);
  font-size: 14px;
}
</style>