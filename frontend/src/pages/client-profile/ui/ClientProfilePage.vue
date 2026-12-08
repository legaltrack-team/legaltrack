<script setup lang="ts">
import { onMounted, ref } from 'vue'

import { http, readProblem } from '@/shared/api'

interface MeProfile {
  fullName: string
  email: string
  phone: string | null
  clientCode: string | null
}

interface LinkRequest {
  id: string
  case: { title: string }
  creator: { fullName: string }
}

interface NotificationPreference {
  category: string
  enabled: boolean
  mandatory: boolean
}

const preferenceLabels: Record<string, string> = {
  EMAIL_CONFIRMATION: 'Подтверждение почты',
  PASSWORD_RESET: 'Сброс пароля',
  PASSWORD_SETUP: 'Установка пароля',
  CLIENT_LINK_REQUEST: 'Привязка к делу',
  CHAT_MESSAGE: 'Сообщения в чате',
  CASE_STAGE_NOTE_UPDATED: 'Смена пояснения этапа',
}

const profile = ref<MeProfile | null>(null)
const problem = ref('')
const copied = ref(false)
const requests = ref<LinkRequest[]>([])
const preferences = ref<NotificationPreference[]>([])
const preferenceProblem = ref('')

onMounted(async () => {
  try {
    const { data } = await http.get<MeProfile>('/api/v1/me')
    profile.value = data
    const pending = await http.get<LinkRequest[]>('/api/v1/me/link-requests')
    requests.value = pending.data
  } catch { 
    problem.value = 'Не удалось загрузить профиль. Войдите настоящим клиентом.'
    return
  }

  try {
    const settings = await http.get<NotificationPreference[]>('/api/v1/me/notification-preferences')
    preferences.value = settings.data
  } catch (error) {
    preferenceProblem.value = readProblem(error).detail
  }
})

async function togglePreference(item: NotificationPreference, enabled: boolean) {
  if (item.mandatory) return
  preferenceProblem.value = ''
  const previous = item.enabled
  item.enabled = enabled
  try {
    await http.patch(`/api/v1/me/notification-preferences/${item.category}`, { enabled })
  } catch (error) {
    item.enabled = previous
    preferenceProblem.value = readProblem(error).detail
  }
}

async function decide(id: string, action: 'accept' | 'decline') {
  await http.post(`/api/v1/link-requests/${id}/${action}`)
  requests.value = requests.value.filter((item) => item.id !== id)
}

async function copyCode() {
  if (!profile.value?.clientCode) return
  await navigator.clipboard.writeText(profile.value.clientCode)
  copied.value = true
}
</script>

<template>
  <main class="client-page">
    <h1>Профиль</h1>
    <section
  v-for="request in requests"
  :key="request.id"
  class="link-banner"
  aria-label="Запрос на привязку"
>
  <p>
    Юрист <b>{{ request.creator.fullName }}</b> добавил вас в дело
    <b>«{{ request.case.title }}»</b>. Подтвердите, чтобы видеть ход дела и документы.
  </p>
  <div>
    <button type="button" class="link-accept" @click="decide(request.id, 'accept')">
      Подтвердить
    </button>
    <button type="button" class="link-decline" @click="decide(request.id, 'decline')">
      Отклонить
    </button>
  </div>
</section>
    <p v-if="problem" class="client-problem">{{ problem }}</p>
    <section v-else-if="profile" class="client-card">
      <dl>
        <dt>ФИО</dt>
        <dd>{{ profile.fullName }}</dd>
        <dt>Email</dt>
        <dd>{{ profile.email }}</dd>
        <dt>Телефон</dt>
        <dd>{{ profile.phone || 'Не указан' }}</dd>
        <dt>Код клиента</dt>
        <dd class="client-code">
          <span>{{ profile.clientCode || 'Кода нет' }}</span>
          <button v-if="profile.clientCode" type="button" @click="copyCode">
            {{ copied ? 'Скопировано' : 'Скопировать' }}
          </button>
        </dd>
      </dl>
    </section>
    <section v-if="profile" class="client-card notices">
      <h2>Уведомления на почту</h2>
      <p v-if="preferenceProblem" class="client-problem">{{ preferenceProblem }}</p>
      <label v-for="item in preferences" :key="item.category">
        <input
          type="checkbox"
          :checked="item.enabled"
          :disabled="item.mandatory"
          @change="togglePreference(item, ($event.target as HTMLInputElement).checked)"
        />
        <span>
          {{ preferenceLabels[item.category] ?? item.category }}
          <small v-if="item.mandatory">Это письмо отключить нельзя</small>
        </span>
      </label>
    </section>
  </main>
</template>

<style scoped>
.client-page {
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

.client-problem {
  margin: 0;
  color: var(--color-danger);
}

.client-card {
  padding: 20px 22px;
  background: var(--color-surface);
  border: 1px solid var(--color-line);
  border-radius: 12px;
}

dl {
  margin: 0;
  display: grid;
  grid-template-columns: 140px minmax(0, 1fr);
  gap: 12px;
  font-size: 14px;
}

dt {
  color: var(--color-muted);
}

dd {
  margin: 0;
  color: var(--color-ink);
}

.client-code {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.client-code span {
  font-family: ui-monospace, monospace;
  font-weight: 700;
}

button {
  min-height: 44px;
  padding: 0 16px;
  border: 1px solid var(--color-primary);
  border-radius: 8px;
  background: var(--color-surface);
  color: var(--color-primary-hover);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.link-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 20px;
  margin-bottom: 16px;
  padding: 16px 20px;
  background: var(--color-warning-soft);
  border: 1px solid var(--color-warning-border);
  border-radius: 12px;
}

.link-banner p {
  flex: 1 1 360px;
  margin: 0;
  font-size: 15px;
  line-height: 1.45;
  color: var(--color-ink);
}

.link-banner div {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.link-accept {
  border: 0;
  background: var(--color-primary);
  color: #fff;
}

.link-decline {
  border: 1px solid var(--color-warning-border);
  background: var(--color-surface);
  color: var(--color-ink);
  font-weight: 400;
}

.notices {
  margin-top: 16px;
}

.notices h2 {
  margin: 0 0 12px;
  font-size: 18px;
  font-weight: 700;
}

.notices label {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  margin-top: 10px;
  font-size: 14px;
  color: var(--color-ink);
}

.notices label:has(input:disabled) {
  color: var(--color-muted);
}

.notices small {
  display: block;
  margin-top: 2px;
  color: var(--color-muted);
}

.notices input {
  width: 18px;
  height: 18px;
  margin-top: 2px;
}
</style>