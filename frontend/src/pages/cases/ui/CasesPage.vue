<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import { useAuthStore } from '@/entities/auth'
import { http, readProblem } from '@/shared/api'
import ClientCases from './ClientCases.vue'
import LawyerWorkspace from './LawyerWorkspace.vue'
import UiField from '@/shared/ui/UiField.vue'
import UiSelect from '@/shared/ui/UiSelect.vue'
import type { SelectOption } from '@/shared/ui/UiSelect.vue'

interface CaseType {
  id: string
  title: string
}

interface TemplateStage {
  id: string
  order: number
  title: string
  clientDescription: string
}

interface Template {
  id: string
  title: string
  stages: TemplateStage[]
}

interface CreatedCase {
  id: string
  number: string
  title: string
  status: string
}

interface CaseListItem {
  id: string
  number: string
  title: string
  status: string
  clientLinkStatus: string
  updatedAt: string
}

const auth = useAuthStore()
const canCreate = computed(() => auth.role === 'PRIVATE_LAWYER' || auth.role === 'FIRM')
const isClient = computed(() => auth.role === 'CLIENT')
const openedCase = ref<CaseListItem | null>(null)

const step = ref(1)
const caseTypes = ref<CaseType[]>([])
const templates = ref<Template[]>([])
const caseTypeId = ref('')
const templateId = ref('')
const title = ref('')
const clientMode = ref<'code' | 'email'>('code')
const clientValue = ref('')
const problem = ref('')
const pending = ref(false)
const created = ref<CreatedCase | null>(null)
const cases = ref<CaseListItem[]>([])
const listProblem = ref('')

const statusText: Record<string, string> = {
  DRAFT: 'Черновик',
  AWAITING_ASSIGNMENT: 'Ожидает назначения',
  IN_PROGRESS: 'В работе',
  WAITING: 'Ожидание',
  SUSPENDED: 'Приостановлено',
  COMPLETED: 'Завершено',
  CANCELLED: 'Отменено',
}

const linkText: Record<string, string> = {
  PENDING: 'Ожидает подтверждения',
  CONFIRMED: 'Клиент подтвердил',
  DECLINED: 'Клиент отклонил',
}

const typeOptions = computed<SelectOption[]>(() =>
  caseTypes.value.map((item) => ({ value: item.id, label: item.title })),
)
const templateOptions = computed<SelectOption[]>(() =>
  templates.value.map((item) => ({ value: item.id, label: item.title })),
)
const selectedTemplate = computed(() => templates.value.find((item) => item.id === templateId.value))

function updatedLabel(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

async function loadCases() {
  listProblem.value = ''
  try {
    const { data } = await http.get<{ items: CaseListItem[] }>('/api/v1/cases')
    cases.value = data.items
  } catch (error) {
    listProblem.value = readProblem(error).detail
  }
}

onMounted(async () => {
  if (isClient.value) return
  await loadCases()
  if (!canCreate.value) return
  try {
    const { data } = await http.get<CaseType[]>('/api/v1/dictionaries/case-types')
    caseTypes.value = data
  } catch (error) {
    problem.value = readProblem(error).detail
  }
})

watch(caseTypeId, async (id) => {
  templateId.value = ''
  templates.value = []
  if (!id) return
  problem.value = ''
  try {
    const { data } = await http.get<Template[]>('/api/v1/templates', { params: { caseTypeId: id } })
    templates.value = data
  } catch (error) {
    problem.value = readProblem(error).detail
  }
})

function next() {
  problem.value = ''
  if (step.value === 1 && !caseTypeId.value) {
    problem.value = 'Выберите тип дела'
    return
  }
  if (step.value === 2 && !templateId.value) {
    problem.value = 'Выберите шаблон'
    return
  }
  if (step.value === 3 && title.value.trim().length < 3) {
    problem.value = 'Название должно быть не короче 3 символов'
    return
  }
  step.value += 1
}

async function finish() {
  problem.value = ''
  const value = clientValue.value.trim()
  if (!value) {
    problem.value = clientMode.value === 'code' ? 'Введите код клиента' : 'Введите email'
    return
  }

  pending.value = true
  try {
    const { data } = await http.post<CreatedCase>('/api/v1/cases', {
      caseTypeId: caseTypeId.value,
      templateId: templateId.value,
      title: title.value.trim(),
    })
    created.value = data
    const link = clientMode.value === 'code' ? { clientCode: value } : { email: value }
    await http.post(`/api/v1/cases/${data.id}/client-link`, link)
    await loadCases()
  } catch (error) {
    problem.value = created.value
      ? `Дело ${created.value.number} создано, но запрос клиенту не ушёл. ${readProblem(error).detail}`
      : readProblem(error).detail
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <ClientCases v-if="isClient" />
  <main v-else class="cases-page">
    <h1>Дела</h1>

    <section class="cases-card">
      <h2>Список</h2>
      <p v-if="listProblem" class="cases-problem">{{ listProblem }}</p>
      <p v-else-if="cases.length === 0" class="cases-note">Дел пока нет.</p>
      <div v-else class="cases-table-wrap">
        <table>
          <thead>
            <tr>
              <th>Номер</th>
              <th>Клиент</th>
              <th>Статус</th>
              <th>Обновлено</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in cases" :key="item.id">
              <td>
                <button type="button" class="cases-open" @click="openedCase = item">
                  <span class="cases-number">{{ item.number }}</span>
                  <span class="cases-title">{{ item.title }}</span>
                </button>
              </td>
              <td>{{ linkText[item.clientLinkStatus] ?? item.clientLinkStatus }}</td>
              <td>{{ statusText[item.status] ?? item.status }}</td>
              <td>{{ updatedLabel(item.updatedAt) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <LawyerWorkspace
      v-if="openedCase"
      :case-id="openedCase.id"
      :case-number="openedCase.number"
      :case-title="openedCase.title"
      :case-status="openedCase.status"
      @close="openedCase = null"
      @changed="loadCases"
    />

    <section v-if="canCreate && created && !problem" class="cases-card">
      <h2>Дело создано</h2>
      <p>Номер {{ created.number }}. Клиенту отправлен запрос на подтверждение.</p>
    </section>

    <section v-else-if="canCreate" class="cases-card">
      <p class="cases-step">Шаг {{ step }} из 4</p>
      <p v-if="problem" class="cases-problem">{{ problem }}</p>

      <UiSelect
        v-if="step === 1"
        id="case-type"
        v-model="caseTypeId"
        label="Тип дела"
        :options="typeOptions"
        placeholder="Выберите тип"
      />

      <template v-else-if="step === 2">
        <UiSelect
          id="case-template"
          v-model="templateId"
          label="Шаблон"
          :options="templateOptions"
          placeholder="Выберите шаблон"
        />
        <ol v-if="selectedTemplate" class="cases-stages">
          <li v-for="stage in selectedTemplate.stages" :key="stage.id">
            <strong>{{ stage.order }}. {{ stage.title }}</strong>
            <span>{{ stage.clientDescription }}</span>
          </li>
        </ol>
        <p v-else-if="templateOptions.length === 0" class="cases-note">Для этого типа шаблонов нет.</p>
      </template>

      <UiField
        v-else-if="step === 3"
        id="case-title"
        v-model="title"
        label="Название"
        name="title"
        placeholder="Например, Принятие наследства"
      />

      <template v-else>
        <fieldset class="cases-client">
          <legend>Клиент</legend>
          <label><input v-model="clientMode" type="radio" value="code" /> По коду</label>
          <label><input v-model="clientMode" type="radio" value="email" /> По email</label>
        </fieldset>
        <UiField
          id="case-client"
          v-model="clientValue"
          :label="clientMode === 'code' ? 'Код клиента' : 'Email'"
          :type="clientMode === 'code' ? 'text' : 'email'"
          name="client"
        />
      </template>

      <div class="cases-actions">
        <button v-if="step > 1" type="button" @click="step -= 1">Назад</button>
        <button v-if="step < 4" type="button" class="cases-next" @click="next">Дальше</button>
        <button v-else type="button" class="cases-next" :disabled="pending" @click="finish">
          {{ pending ? 'Создаём...' : 'Создать дело' }}
        </button>
      </div>
    </section>
  </main>
</template>

<style scoped>
.cases-page {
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

.cases-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-top: 16px;
  padding: 20px 22px;
  background: var(--color-surface);
  border: 1px solid var(--color-line);
  border-radius: 12px;
}

.cases-step,
.cases-card h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: var(--color-ink);
}

.cases-problem {
  margin: 0;
  color: var(--color-danger);
}

.cases-note,
.cases-stages span {
  color: var(--color-ink-secondary);
}

.cases-stages {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.cases-stages strong,
.cases-stages span {
  display: block;
}

.cases-client {
  margin: 0;
  padding: 0;
  border: 0;
  display: flex;
  gap: 16px;
}

.cases-actions {
  display: flex;
  gap: 8px;
}

.cases-actions button {
  height: 44px;
  padding: 0 16px;
  border: 1px solid var(--color-line);
  border-radius: 8px;
  background: var(--color-surface);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.cases-actions button.cases-next {
  border: 0;
  background: var(--color-primary);
  color: #fff;
}

.cases-table-wrap {
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

th {
  padding: 8px;
  text-align: left;
  font-size: 12px;
  font-weight: 600;
  color: var(--color-muted);
  border-bottom: 1px solid var(--color-line);
}

td {
  padding: 10px 8px;
  border-bottom: 1px solid var(--color-line-divider);
  color: var(--color-ink);
  vertical-align: top;
}

.cases-number,
.cases-title {
  display: block;
}

.cases-open {
  border: 0;
  padding: 0;
  background: transparent;
  text-align: left;
  font: inherit;
  color: inherit;
  cursor: pointer;
}

.cases-number {
  font-weight: 700;
}

.cases-title {
  font-size: 12px;
  color: var(--color-muted);
}
</style>