<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { http, readProblem } from '@/shared/api'

interface CaseCard {
  id: string
  number: string
  title: string
  status: string
  updatedAt: string
  caseType: { title: string }
  currentStageNumber: number
  totalStages: number
  currentStageLabel: string
  activeStage: { title: string } | null
}

interface CaseStage {
  id: string
  order: number
  title: string
  status: 'PENDING' | 'ACTIVE' | 'DONE' | 'SKIPPED'
  plannedEnd: string | null
  actualEnd: string | null
  clientNote: string
}

interface CaseDetail {
  id: string
  number: string
  title: string
  updatedAt: string
  caseType: { title: string }
  stages: CaseStage[]
}

interface CaseDocument {
  id: string
  name: string
  status: string
  reviewComment: string | null
}

const statusText: Record<string, string> = {
  DRAFT: 'Черновик',
  AWAITING_ASSIGNMENT: 'Ожидает назначения',
  IN_PROGRESS: 'В работе',
  WAITING: 'Ожидание',
  SUSPENDED: 'Приостановлено',
  COMPLETED: 'Завершено',
  CANCELLED: 'Отменено',
}

const stageMark: Record<CaseStage['status'], string> = {
  DONE: 'Готово',
  ACTIVE: 'Сейчас',
  PENDING: 'Впереди',
  SKIPPED: 'Не требуется',
}

const documentStatus: Record<string, string> = {
  SCANNING: 'Проверяем файл',
  PENDING_REVIEW: 'На проверке у юриста',
  ACCEPTED: 'Принят',
  REJECTED: 'Нужно заменить',
  INFECTED: 'Файл заблокирован',
}

const consentKey = 'legaltrack.specialDataConsent'

const cases = ref<CaseCard[]>([])
const problem = ref('')
const detail = ref<CaseDetail | null>(null)
const documents = ref<CaseDocument[]>([])
const documentsProblem = ref('')
const tab = ref<'stages' | 'documents'>('stages')
const dialog = ref<HTMLDialogElement | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const consentOpen = ref(false)
const consentChecked = ref(false)
const consentGranted = ref(localStorage.getItem(consentKey) === '1')
const replacesId = ref('')
const uploadPending = ref(false)

const stageLine = computed(() => {
  return (item: CaseCard) => {
    const name = item.activeStage ? `: ${item.activeStage.title}` : ''
    return `Этап ${item.currentStageLabel}${name}`
  }
})

function progressWidth(item: CaseCard) {
  if (!item.totalStages) return '0%'
  return `${Math.round((item.currentStageNumber / item.totalStages) * 100)}%`
}

function minskDate(value: string | null) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('ru-RU', {
    timeZone: 'Europe/Minsk',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

function stageState(stage: CaseStage) {
  if (stage.status === 'DONE' && stage.actualEnd) {
    return `Готово · ${minskDate(stage.actualEnd)}`
  }
  return stageMark[stage.status]
}

async function loadCases() {
  problem.value = ''
  try {
    const { data } = await http.get<{ items: CaseCard[] }>('/api/v1/cases')
    cases.value = data.items
  } catch (error) {
    problem.value = readProblem(error).detail
  }
}

async function openCase(id: string) {
  tab.value = 'stages'
  documents.value = []
  documentsProblem.value = ''
  try {
    const { data } = await http.get<CaseDetail>(`/api/v1/cases/${id}`)
    detail.value = data
    dialog.value?.showModal()
  } catch (error) {
    problem.value = readProblem(error).detail
    return
  }

  try {
    const { data } = await http.get<CaseDocument[]>(`/api/v1/cases/${id}/documents`)
    documents.value = data
  } catch (error) {
    documentsProblem.value = readProblem(error).detail
  }
}

function closeCase() {
  dialog.value?.close()
  detail.value = null
  consentOpen.value = false
}

function canDownload(status: string) {
  return status !== 'SCANNING' && status !== 'INFECTED'
}

async function reloadDocuments() {
  if (!detail.value) return
  const { data } = await http.get<CaseDocument[]>(`/api/v1/cases/${detail.value.id}/documents`)
  documents.value = data
}

function beginUpload(documentId = '') {
  replacesId.value = documentId
  documentsProblem.value = ''
  if (!consentGranted.value) {
    consentChecked.value = false
    consentOpen.value = true
    return
  }
  fileInput.value?.click()
}

async function acceptConsent() {
  if (!consentChecked.value) return
  uploadPending.value = true
  try {
    await http.post('/api/v1/me/consents/special-data', { accepted: true })
    consentGranted.value = true
    localStorage.setItem(consentKey, '1')
    consentOpen.value = false
    fileInput.value?.click()
  } catch (error) {
    documentsProblem.value = readProblem(error).detail
  } finally {
    uploadPending.value = false
  }
}

async function onFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || !detail.value) return
  if (file.size > 20 * 1024 * 1024) {
    documentsProblem.value = 'Размер файла превышает 20 МБ'
    return
  }

  const body = new FormData()
  body.set('file', file)
  if (replacesId.value) body.set('replacesDocumentId', replacesId.value)
  uploadPending.value = true
  documentsProblem.value = ''
  try {
    await http.post(`/api/v1/cases/${detail.value.id}/documents`, body)
    replacesId.value = ''
    await reloadDocuments()
  } catch (error) {
    const message = readProblem(error).detail
    if (message.includes('согласие')) {
      consentGranted.value = false
      localStorage.removeItem(consentKey)
      consentChecked.value = false
      consentOpen.value = true
      return
    }
    documentsProblem.value = message
  } finally {
    uploadPending.value = false
  }
}

async function downloadDocument(documentId: string) {
  if (!detail.value) return
  documentsProblem.value = ''
  try {
    const { data } = await http.get<{ url: string }>(
      `/api/v1/cases/${detail.value.id}/documents/${documentId}/download`,
    )
    window.open(data.url, '_blank', 'noopener')
  } catch (error) {
    documentsProblem.value = readProblem(error).detail
  }
}

onMounted(loadCases)
</script>

<template>
  <main class="client-cases-page">
    <h1>Мои дела</h1>
    <p v-if="problem" class="client-problem">{{ problem }}</p>
    <p v-else-if="cases.length === 0" class="client-empty">Дел пока нет.</p>
    <div v-else class="client-grid">
      <button
        v-for="item in cases"
        :key="item.id"
        type="button"
        class="client-case"
        @click="openCase(item.id)"
      >
        <span class="client-case-top">
          <span class="client-case-title">{{ item.title }}</span>
          <span class="client-case-status">{{ statusText[item.status] ?? item.status }}</span>
        </span>
        <span class="client-case-meta">{{ item.caseType.title }} · {{ item.number }}</span>
        <span class="client-case-stage">{{ stageLine(item) }}</span>
        <span class="client-progress" aria-hidden="true">
          <span :style="{ width: progressWidth(item) }"></span>
        </span>
        <span class="client-case-meta">Обновлено: {{ minskDate(item.updatedAt) }}</span>
      </button>
    </div>

    <dialog ref="dialog" class="case-dialog" aria-labelledby="client-case-title" @close="detail = null">
      <div v-if="detail" class="case-dialog-body">
        <header class="case-dialog-head">
          <div>
            <h2 id="client-case-title">{{ detail.title }}</h2>
            <p>{{ detail.caseType.title }} · {{ detail.number }} · Обновлено: {{ minskDate(detail.updatedAt) }}</p>
          </div>
          <button type="button" aria-label="Закрыть" @click="closeCase">×</button>
        </header>

        <div class="case-tabs" role="tablist" aria-label="Разделы дела">
          <button type="button" role="tab" :aria-selected="tab === 'stages'" :class="{ 'case-tab--active': tab === 'stages' }" @click="tab = 'stages'">
            Этапы
          </button>
          <button type="button" role="tab" :aria-selected="tab === 'documents'" :class="{ 'case-tab--active': tab === 'documents' }" @click="tab = 'documents'">
            Документы · {{ documents.length }}
          </button>
          <RouterLink class="case-chat" to="/chats">Написать юристу →</RouterLink>
        </div>

        <ol v-if="tab === 'stages'" class="stage-list" aria-label="Этапы дела">
          <li v-for="(stage, index) in detail.stages" :key="stage.id" :class="`stage stage--${stage.status.toLowerCase()}`">
            <div class="stage-rail">
              <span>{{ stage.status === 'DONE' ? '✓' : stage.order }}</span>
              <i v-if="index < detail.stages.length - 1"></i>
            </div>
            <div class="stage-body">
              <div class="stage-line">
                <strong>{{ stage.title }}</strong>
                <span>{{ stageState(stage) }}</span>
              </div>
              <template v-if="stage.status === 'ACTIVE'">
                <p v-if="stage.clientNote"><b>Что сделать:</b> {{ stage.clientNote }}</p>
                <span v-if="stage.plannedEnd">Плановый срок: до {{ minskDate(stage.plannedEnd) }}</span>
              </template>
            </div>
          </li>
        </ol>

        <section v-else class="documents" aria-label="Документы дела">
          <input
            ref="fileInput"
            class="file-input"
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.docx"
            @change="onFile"
          />
          <button type="button" class="upload-button" :disabled="uploadPending" @click="beginUpload()">
            Загрузить
          </button>
          <p v-if="documentsProblem" class="client-problem">{{ documentsProblem }}</p>
          <p v-if="documents.length === 0">Документов пока нет.</p>
          <ul v-else>
            <li v-for="document in documents" :key="document.id">
              <span>{{ document.name }}</span>
              <span :class="`doc-status doc-status--${document.status.toLowerCase()}`">
                {{ documentStatus[document.status] ?? document.status }}
              </span>
              <button
                v-if="canDownload(document.status)"
                type="button"
                @click="downloadDocument(document.id)"
              >
                Скачать
              </button>
              <template v-if="document.status === 'REJECTED'">
                <p v-if="document.reviewComment">{{ document.reviewComment }}</p>
                <button type="button" @click="beginUpload(document.id)">Загрузить новую версию</button>
              </template>
            </li>
          </ul>

          <div v-if="consentOpen" class="consent" role="dialog" aria-labelledby="consent-title">
            <h3 id="consent-title">Документы могут содержать особые сведения</h3>
            <p>
              Документы по делу могут содержать сведения о здоровье, судимости, частной и семейной жизни. Такие сведения будут доступны только юристу (конторе), который ведёт ваше дело, и администраторам платформы в случаях, указанных в Политике.
            </p>
            <label>
              <input v-model="consentChecked" type="checkbox" />
              Я даю согласие на обработку специальных персональных данных, содержащихся в загружаемых мной документах, в целях ведения моего дела на платформе LegalTrack, до удаления документов или отзыва согласия.
            </label>
            <div>
              <button type="button" :disabled="!consentChecked || uploadPending" @click="acceptConsent">
                Продолжить
              </button>
              <button type="button" @click="consentOpen = false">Отмена</button>
            </div>
          </div>
        </section>
      </div>
    </dialog>
  </main>
</template>

<style scoped>
.client-cases-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: 28px 24px 40px;
}

h1 {
  margin: 0 0 20px;
  font-size: 28px;
  font-weight: 700;
  color: var(--color-ink);
}

.client-problem {
  margin: 0;
  color: var(--color-danger);
}

.client-empty {
  margin: 0;
  color: var(--color-muted);
}

.client-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 16px;
}

.client-case {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 18px;
  text-align: left;
  background: var(--color-surface);
  border: 1px solid var(--color-line);
  border-radius: 12px;
  font: inherit;
  color: var(--color-ink);
  cursor: pointer;
}

.client-case-top {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: flex-start;
}

.client-case-title {
  font-size: 17px;
  font-weight: 700;
  line-height: 1.3;
}

.client-case-status {
  flex: none;
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--color-primary-soft);
  color: var(--color-primary-hover);
  font-size: 12px;
  font-weight: 600;
}

.client-case-meta {
  font-size: 13px;
  color: var(--color-muted);
}

.client-case-stage {
  font-size: 14px;
  font-weight: 600;
}

.client-progress {
  display: block;
  height: 6px;
  border-radius: 999px;
  background: #e6eaef;
  overflow: hidden;
}

.client-progress span {
  display: block;
  height: 6px;
  background: var(--color-primary);
}

.case-dialog {
  width: min(760px, calc(100% - 32px));
  max-height: calc(100% - 32px);
  padding: 0;
  border: 0;
  border-radius: 12px;
  color: var(--color-ink);
}

.case-dialog::backdrop {
  background: rgb(31 35 40 / 45%);
}

.case-dialog-body {
  display: flex;
  flex-direction: column;
  max-height: calc(100vh - 64px);
}

.case-dialog-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 20px 24px 0;
}

.case-dialog-head h2 {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
}

.case-dialog-head p {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--color-muted);
}

.case-dialog-head button {
  width: 44px;
  height: 44px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  font-size: 24px;
  line-height: 1;
  cursor: pointer;
}

.case-tabs {
  display: flex;
  gap: 4px;
  margin: 8px 24px 0;
  border-bottom: 1px solid var(--color-line);
}

.case-tabs button {
  min-height: 44px;
  padding: 0 14px;
  border: 0;
  background: transparent;
  color: var(--color-ink-secondary);
  font: inherit;
  cursor: pointer;
}

.case-tabs button.case-tab--active {
  border-bottom: 2px solid var(--color-primary);
  color: var(--color-primary-hover);
  font-weight: 600;
}

.case-chat {
  margin-left: auto;
  align-self: center;
  color: var(--color-primary);
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
}

.stage-list {
  margin: 0;
  padding: 16px 24px 24px;
  list-style: none;
  overflow: auto;
}

.stage {
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr);
  gap: 12px;
}

.stage-rail {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.stage-rail span {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 700;
}

.stage-rail i {
  flex: 1;
  width: 2px;
  min-height: 16px;
  background: var(--color-line);
}

.stage--done .stage-rail span {
  background: var(--color-ink);
  color: #fff;
}

.stage--active .stage-rail span {
  background: var(--color-primary);
  color: #fff;
}

.stage--pending .stage-rail span,
.stage--skipped .stage-rail span {
  background: #fff;
  color: var(--color-muted);
  box-shadow: inset 0 0 0 2px #737e89;
}

.stage-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 18px;
}

.stage--active .stage-body {
  margin-bottom: 14px;
  padding: 12px 14px;
  background: var(--color-primary-soft);
  border-radius: 10px;
}

.stage-line {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px 12px;
}

.stage-line strong {
  font-size: 15px;
  font-weight: 600;
}

.stage-line span,
.stage-body > span {
  font-size: 12px;
  color: var(--color-muted);
}

.stage-body p {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
}

.documents {
  padding: 16px 24px 24px;
}

.documents p {
  margin: 0;
  color: var(--color-muted);
}

.documents ul {
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.documents li {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: center;
}

.documents li p {
  flex-basis: 100%;
  margin: 0;
  color: var(--color-danger);
}

.documents button,
.consent button {
  min-height: 36px;
  padding: 0 12px;
  border: 1px solid var(--color-line);
  border-radius: 8px;
  background: var(--color-surface);
  font: inherit;
  cursor: pointer;
}

.upload-button,
.consent button:first-child {
  border: 0;
  background: var(--color-primary);
  color: #fff;
}

.upload-button:disabled,
.consent button:disabled {
  opacity: 0.5;
  cursor: default;
}

.file-input {
  display: none;
}

.doc-status {
  font-size: 12px;
  font-weight: 600;
}

.doc-status--scanning {
  color: var(--color-muted);
}

.doc-status--pending_review {
  color: var(--color-warning-text);
}

.doc-status--accepted {
  color: var(--color-primary);
}

.doc-status--rejected,
.doc-status--infected {
  color: var(--color-danger);
}

.consent {
  margin-top: 16px;
  padding: 16px;
  background: var(--color-surface);
  border: 1px solid var(--color-line);
  border-radius: 12px;
}

.consent h3 {
  margin: 0 0 8px;
  font-size: 18px;
}

.consent p,
.consent label {
  margin: 0 0 12px;
  font-size: 14px;
  line-height: 1.45;
}

.consent label {
  display: flex;
  gap: 8px;
  align-items: flex-start;
}

.consent div {
  display: flex;
  gap: 8px;
}
</style>
