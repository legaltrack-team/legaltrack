<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { http, readProblem } from '@/shared/api'

interface Stage {
  id: string
  order: number
  title: string
  status: 'PENDING' | 'ACTIVE' | 'DONE' | 'SKIPPED'
  clientNote: string
  plannedEnd: string | null
  actualEnd: string | null
}

const props = defineProps<{
  caseId: string
  caseNumber: string
  caseTitle: string
  caseStatus: string
}>()

const emit = defineEmits<{
  close: []
  changed: []
}>()

const statusText: Record<string, string> = {
  DRAFT: 'Черновик',
  AWAITING_ASSIGNMENT: 'Ожидает назначения',
  IN_PROGRESS: 'В работе',
  WAITING: 'Ожидание',
  SUSPENDED: 'Приостановлено',
  COMPLETED: 'Завершено',
  CANCELLED: 'Отменено',
}

const nextStatus: Record<string, string[]> = {
  DRAFT: ['AWAITING_ASSIGNMENT', 'IN_PROGRESS', 'CANCELLED'],
  AWAITING_ASSIGNMENT: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['WAITING', 'SUSPENDED', 'COMPLETED'],
  WAITING: ['IN_PROGRESS'],
  SUSPENDED: ['IN_PROGRESS'],
  COMPLETED: [],
  CANCELLED: [],
}

const stageMark: Record<Stage['status'], string> = {
  DONE: 'Готово',
  ACTIVE: 'Сейчас',
  PENDING: 'Впереди',
  SKIPPED: 'Не требуется',
}

const stages = ref<Stage[]>([])
const status = ref(props.caseStatus)
const problem = ref('')
const pending = ref(false)
const editingId = ref('')
const editTitle = ref('')
const adding = ref(false)
const newTitle = ref('')
const note = ref('')
const plannedEnd = ref('')
const dragIndex = ref(-1)

interface CaseDocument {
  id: string
  name: string
  status: string
  createdAt: string
  size: number
  uploaderRole: string
  uploaderNameSnapshot: string
}

const documents = ref<CaseDocument[]>([])
const documentProblem = ref('')
const fileInput = ref<HTMLInputElement | null>(null)
const rejectId = ref('')
const rejectComment = ref('')

const reviewDocuments = computed(() =>
  documents.value.filter((item) => item.status === 'PENDING_REVIEW' || item.status === 'SCANNING'),
)
const caseDocuments = computed(() => documents.value.filter((item) => item.status === 'ACCEPTED'))

const active = computed(() => stages.value.find((stage) => stage.status === 'ACTIVE') ?? null)
const activeIndex = computed(() => stages.value.findIndex((stage) => stage.status === 'ACTIVE'))
const statusOptions = computed(() => nextStatus[status.value] ?? [])

function dateInput(value: string | null) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toISOString().slice(0, 10)
}

async function loadStages() {
  const { data } = await http.get<Stage[]>(`/api/v1/cases/${props.caseId}/stages`)
  stages.value = data
  const current = data.find((stage) => stage.status === 'ACTIVE')
  note.value = current?.clientNote ?? ''
  plannedEnd.value = dateInput(current?.plannedEnd ?? null)
}

async function run(action: () => Promise<void>) {
  problem.value = ''
  pending.value = true
  try {
    await action()
    emit('changed')
  } catch (error) {
    problem.value = readProblem(error).detail
  } finally {
    try {
      await loadStages()
    } catch (error) {
      if (!problem.value) problem.value = readProblem(error).detail
    }
    pending.value = false
  }
}

function startEdit(stage: Stage) {
  editingId.value = stage.id
  editTitle.value = stage.title
}

async function saveTitle(stage: Stage) {
  const title = editTitle.value.trim()
  editingId.value = ''
  if (!title || title === stage.title) return
  await run(() => http.patch(`/api/v1/cases/${props.caseId}/stages/${stage.id}`, { title }))
}

async function addStage() {
  const title = newTitle.value.trim()
  if (!title) return
  await run(async () => {
    await http.post(`/api/v1/cases/${props.caseId}/stages`, { title })
    newTitle.value = ''
    adding.value = false
  })
}

async function activate(stageId: string) {
  await run(() => http.post(`/api/v1/cases/${props.caseId}/stages/${stageId}/activate`))
}

async function saveNote() {
  if (!active.value) return
  const planned = plannedEnd.value ? new Date(plannedEnd.value).toISOString() : null
  await run(() =>
    http.patch(`/api/v1/cases/${props.caseId}/stages/${active.value!.id}`, {
      clientNote: note.value,
      plannedEnd: planned,
    }),
  )
}

async function changeStatus(next: string) {
  const previous = status.value
  status.value = next
  problem.value = ''
  pending.value = true
  try {
    await http.post(`/api/v1/cases/${props.caseId}/status`, { status: next })
    emit('changed')
  } catch (error) {
    status.value = previous
    problem.value = readProblem(error).detail
  } finally {
    pending.value = false
  }
}

async function drop(index: number) {
  const from = dragIndex.value
  dragIndex.value = -1
  if (from < 0 || from === index) return
  const next = [...stages.value]
  const [moved] = next.splice(from, 1)
  next.splice(index, 0, moved)
  stages.value = next
  await run(() =>
    http.put(`/api/v1/cases/${props.caseId}/stages/order`, {
      stageIds: next.map((stage) => stage.id),
    }),
  )
}

function fileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} КБ`
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`
}

function whoUploaded(item: CaseDocument) {
  return item.uploaderRole === 'CLIENT' ? 'Клиент' : 'Вы'
}

async function loadDocuments() {
  const { data } = await http.get<CaseDocument[]>(`/api/v1/cases/${props.caseId}/documents`)
  documents.value = data
}

async function onDocumentFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  documentProblem.value = ''
  const body = new FormData()
  body.set('file', file)
  pending.value = true
  try {
    await http.post(`/api/v1/cases/${props.caseId}/documents`, body)
    await loadDocuments()
  } catch (error) {
    documentProblem.value = readProblem(error).detail
  } finally {
    pending.value = false
  }
}

async function acceptDocument(id: string) {
  documentProblem.value = ''
  pending.value = true
  try {
    await http.post(`/api/v1/cases/${props.caseId}/documents/${id}/accept`)
    await loadDocuments()
  } catch (error) {
    documentProblem.value = readProblem(error).detail
  } finally {
    pending.value = false
  }
}

async function rejectDocument() {
  const comment = rejectComment.value.trim()
  if (!comment) {
    documentProblem.value = 'Напишите, что нужно исправить'
    return
  }
  documentProblem.value = ''
  pending.value = true
  try {
    await http.post(`/api/v1/cases/${props.caseId}/documents/${rejectId.value}/reject`, { comment })
    rejectId.value = ''
    rejectComment.value = ''
    await loadDocuments()
  } catch (error) {
    documentProblem.value = readProblem(error).detail
  } finally {
    pending.value = false
  }
}

onMounted(async () => {
  try {
    await loadStages()
    await loadDocuments()
  } catch (error) {
    problem.value = readProblem(error).detail
  }
})
</script>

<template>
  <section class="workspace">
    <button type="button" class="workspace-back" @click="emit('close')">← Все дела</button>
    <header class="workspace-head">
      <div>
        <h2>{{ caseTitle }}</h2>
        <p>{{ caseNumber }} · {{ statusText[status] ?? status }}</p>
      </div>
      <label>
        Статус дела
        <select :value="status" :disabled="pending || statusOptions.length === 0" @change="changeStatus(($event.target as HTMLSelectElement).value)">
          <option :value="status">{{ statusText[status] ?? status }}</option>
          <option v-for="item in statusOptions" :key="item" :value="item">{{ statusText[item] ?? item }}</option>
        </select>
      </label>
    </header>

    <p v-if="problem" class="workspace-problem">{{ problem }}</p>

    <div class="workspace-layout">
      <section class="workspace-stages" aria-label="Этапы">
        <div class="workspace-stages-head">
          <h3>Этапы · {{ activeIndex >= 0 ? activeIndex + 1 : 0 }} из {{ stages.length }}</h3>
          <button type="button" @click="adding = true">+ Добавить этап</button>
        </div>
        <form v-if="adding" class="workspace-add" @submit.prevent="addStage">
          <input v-model="newTitle" type="text" placeholder="Название этапа" />
          <button type="submit" :disabled="pending">Добавить</button>
        </form>
        <ul>
          <li
            v-for="(stage, index) in stages"
            :key="stage.id"
            draggable="true"
            @dragstart="dragIndex = index"
            @dragover.prevent
            @drop="drop(index)"
          >
            <button type="button" class="workspace-handle" aria-label="Перетащить этап">⋮⋮</button>
            <span class="workspace-mark" :class="`workspace-mark--${stage.status.toLowerCase()}`">
              {{ stage.status === 'DONE' ? '✓' : stage.order }}
            </span>
            <input
              v-if="editingId === stage.id"
              v-model="editTitle"
              type="text"
              @keydown.enter="saveTitle(stage)"
              @blur="saveTitle(stage)"
            />
            <strong v-else>{{ stage.title }}</strong>
            <span class="workspace-state">{{ stageMark[stage.status] }}</span>
            <button type="button" @click="startEdit(stage)">Изменить</button>
            <button v-if="stage.status !== 'ACTIVE'" type="button" @click="activate(stage.id)">
              Сделать текущим
            </button>
          </li>
        </ul>
      </section>

      <section v-if="active" class="workspace-note" aria-label="Текущий этап">
        <h3>{{ active.title }}</h3>
        <label>
          Пояснение для клиента
          <textarea v-model="note" maxlength="2000" rows="5"></textarea>
        </label>
        <label>
          Плановый срок
          <input v-model="plannedEnd" type="date" />
        </label>
        <button type="button" class="workspace-save" :disabled="pending" @click="saveNote">
          Сохранить и уведомить клиента
        </button>
      </section>

      <section class="workspace-docs" aria-label="Документы">
        <div class="workspace-stages-head">
          <h3>Документы</h3>
          <button type="button" :disabled="pending" @click="fileInput?.click()">Загрузить</button>
          <input
            ref="fileInput"
            class="workspace-file"
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.docx"
            @change="onDocumentFile"
          />
        </div>
        <p v-if="documentProblem" class="workspace-problem">{{ documentProblem }}</p>
        <h4 class="docs-review-title">На проверке · {{ reviewDocuments.length }}</h4>
        <p v-if="reviewDocuments.length === 0" class="workspace-state">Нет файлов на проверке.</p>
        <article v-for="item in reviewDocuments" :key="item.id" class="workspace-review">
          <strong>{{ item.name }}</strong>
          <span>{{ whoUploaded(item) }} · {{ fileSize(item.size) }}</span>
          <div v-if="item.status === 'PENDING_REVIEW'">
            <button type="button" class="workspace-save" :disabled="pending" @click="acceptDocument(item.id)">
              Принять
            </button>
            <button type="button" :disabled="pending" @click="rejectId = item.id">Отклонить…</button>
          </div>
          <form v-if="rejectId === item.id" class="workspace-reject" @submit.prevent="rejectDocument">
            <textarea v-model="rejectComment" rows="3" placeholder="Что нужно исправить"></textarea>
            <button type="submit" :disabled="pending">Отклонить</button>
          </form>
        </article>
        <h4 class="docs-case-title">В деле · {{ caseDocuments.length }}</h4>
        <p v-if="caseDocuments.length === 0" class="workspace-state">Принятых документов нет.</p>
        <p v-for="item in caseDocuments" :key="item.id" class="workspace-file-row">
          <span>{{ item.name }}</span>
          <span>{{ whoUploaded(item) }}</span>
        </p>
      </section>
    </div>
  </section>
</template>

<style scoped>
.workspace {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 16px;
}

.workspace-back {
  align-self: flex-start;
  border: 0;
  background: transparent;
  color: var(--color-primary);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.workspace-head,
.workspace-stages,
.workspace-note {
  padding: 18px 20px;
  background: var(--color-surface);
  border: 1px solid var(--color-line);
  border-radius: 12px;
}

.workspace-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
}

.workspace-head h2,
.workspace-stages h3,
.workspace-note h3 {
  margin: 0;
  color: var(--color-ink);
}

.workspace-head p,
.workspace-state {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--color-muted);
}

.workspace-head label,
.workspace-note label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  color: var(--color-muted);
}

.workspace-head select,
.workspace-note input,
.workspace-note textarea,
.workspace-add input,
.workspace li input {
  min-height: 44px;
  padding: 8px 10px;
  border: 1px solid var(--color-line-strong);
  border-radius: 8px;
  font: inherit;
  color: var(--color-ink);
}

.workspace-problem {
  margin: 0;
  color: var(--color-danger);
}

.workspace-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-start;
}

.workspace-stages {
  flex: 999 1 560px;
}

.workspace-note {
  flex: 1 1 280px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.workspace-stages-head,
.workspace-add,
.workspace li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.workspace-stages-head {
  justify-content: space-between;
}

.workspace ul {
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
}

.workspace li {
  padding: 8px 0;
  border-top: 1px solid var(--color-line-divider);
}

.workspace-handle {
  width: 32px;
  border: 0;
  background: transparent;
  color: var(--color-muted);
  cursor: grab;
}

.workspace-mark {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
}

.workspace-mark--done {
  background: var(--color-ink);
  color: #fff;
}

.workspace-mark--active {
  background: var(--color-primary);
  color: #fff;
}

.workspace-mark--pending,
.workspace-mark--skipped {
  background: #fff;
  color: var(--color-muted);
  box-shadow: inset 0 0 0 2px #737e89;
}

.workspace li strong {
  flex: 1;
  min-width: 140px;
}

.workspace button,
.workspace-add button {
  min-height: 36px;
  padding: 0 12px;
  border: 1px solid var(--color-line);
  border-radius: 8px;
  background: var(--color-surface);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.workspace-save {
  border: 0;
  background: var(--color-primary);
  color: #fff;
}

.workspace-docs {
  flex: 1 1 320px;
  max-width: 420px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 18px 20px;
  background: var(--color-surface);
  border: 1px solid var(--color-line);
  border-radius: 12px;
}

.workspace-docs h4 {
  margin: 4px 0 0;
  font-size: 13px;
  font-weight: 700;
}

.docs-review-title {
  color: var(--color-warning-text);
}

.docs-case-title {
  color: var(--color-muted);
}

.workspace-file {
  display: none;
}

.workspace-review {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border: 2px solid var(--color-warning-border);
  border-radius: 10px;
  background: var(--color-warning-soft);
}

.workspace-review div,
.workspace-file-row {
  display: flex;
  gap: 8px;
}

.workspace-review div button {
  flex: 1;
}

.workspace-reject textarea {
  width: 100%;
  min-height: 72px;
  padding: 8px 10px;
  border: 1px solid var(--color-line-strong);
  border-radius: 8px;
  font: inherit;
}

.workspace-file-row {
  justify-content: space-between;
  padding-top: 10px;
  border-top: 1px solid var(--color-line-divider);
  font-size: 14px;
}
</style>
