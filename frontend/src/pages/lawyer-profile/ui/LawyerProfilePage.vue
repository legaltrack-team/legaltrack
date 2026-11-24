<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { useAuthStore } from '@/entities/auth'
import { http, readProblem } from '@/shared/api'
import UiField from '@/shared/ui/UiField.vue'
import UiFileUpload from '@/shared/ui/UiFileUpload.vue'
import UiForm from '@/shared/ui/UiForm.vue'
import type { FormError } from '@/shared/ui/UiForm.vue'
import UiMultiSelect from '@/shared/ui/UiMultiSelect.vue'
import type { SelectOption } from '@/shared/ui/UiSelect.vue'

interface PracticeArea {
  id: string
  title: string
}

interface LawyerMe {
  fullName: string
  lawyerProfile: {
    description: string | null
    contacts: Record<string, unknown> | null
    legalConsultationName: string | null
    practiceSince: number | null
    verificationStatus: string
    ratingAvg: string | number | null
    reviewsCount: number
    completedCasesCount: number
    photoKey?: string | null
  } | null
  photoKey: string | null
  practiceAreas?: PracticeArea[]
}

const statusText: Record<string, string> = {
  PENDING: 'На проверке',
  APPROVED: 'Лицензия проверена',
  REJECTED: 'Проверка отклонена',
  SUSPENDED: 'Проверка приостановлена',
}

const fullName = ref('')
const description = ref('')
const consultation = ref('')
const practiceSince = ref('')
const phone = ref('')
const email = ref('')
const address = ref('')
const site = ref('')
const selectedAreas = ref<string[]>([])
const areas = ref<PracticeArea[]>([])
const photo = ref<File | null>(null)
const hasPhoto = ref(false)
const statusLabel = ref('')
const ratingLabel = ref('Рейтинг появится после отзывов')
const problem = ref('')
const saved = ref('')
const pending = ref(false)
const formErrors = ref<FormError[]>([])
const auth = useAuthStore()
const locked = computed(() => auth.role === 'FIRM_LAWYER')
const password = ref('')
const passwordSaved = ref('')

const sphereOptions = computed<SelectOption[]>(() =>
  areas.value.map((area) => ({ value: area.id, label: area.title })),
)

function text(value: unknown) {
  return typeof value === 'string' ? value : ''
}

function fill(data: LawyerMe) {
  const profile = data.lawyerProfile
  fullName.value = data.fullName
  description.value = profile?.description ?? ''
  consultation.value = profile?.legalConsultationName ?? ''
  practiceSince.value = profile?.practiceSince ? String(profile.practiceSince) : ''
  phone.value = text(profile?.contacts?.phone)
  email.value = text(profile?.contacts?.email)
  address.value = text(profile?.contacts?.address)
  site.value = text(profile?.contacts?.site)
  selectedAreas.value = (data.practiceAreas ?? []).map((area) => area.id)
  hasPhoto.value = Boolean(data.photoKey)
  statusLabel.value = statusText[profile?.verificationStatus ?? ''] ?? ''
  ratingLabel.value = profile?.ratingAvg
    ? `★ ${profile.ratingAvg} · отзывов: ${profile.reviewsCount} · дел завершено: ${profile.completedCasesCount}`
    : `Отзывов пока нет · дел завершено: ${profile?.completedCasesCount ?? 0}`
}

onMounted(async () => {
  try {
    const list = await http.get<PracticeArea[]>('/api/v1/dictionaries/practice-areas')
    areas.value = list.data
    const me = await http.get<LawyerMe>('/api/v1/me')
    fill(me.data)
  } catch (error) {
    problem.value = readProblem(error).detail
  }
})

async function save() {
  saved.value = ''
  formErrors.value = []
  if (!fullName.value.trim()) {
    formErrors.value = [{ id: 'lawyer-name', message: 'Введите ФИО' }]
    return
  }
  const year = practiceSince.value.trim()
  if (year && !/^(19[5-9]\d|20[0-1]\d|202[0-6])$/.test(year)) {
    formErrors.value = [{ id: 'lawyer-since', message: 'Год от 1950 до 2026' }]
    return
  }

  const body = new FormData()
  body.set('fullName', fullName.value.trim())
  body.set('description', description.value.trim())
  body.set('legalConsultationName', consultation.value.trim())
  if (year) body.set('practiceSince', year)
  body.set(
    'contacts',
    JSON.stringify({
      phone: phone.value.trim(),
      email: email.value.trim(),
      address: address.value.trim(),
      site: site.value.trim(),
    }),
  )
  body.set('practiceAreaIds', JSON.stringify(selectedAreas.value))
  if (photo.value) body.set('file', photo.value)

  pending.value = true
  try {
    const { data } = await http.patch<LawyerMe>('/api/v1/me', body)
    fill(data)
    photo.value = null
    saved.value = 'Профиль сохранён'
  } catch (error) {
    formErrors.value = [{ message: readProblem(error).detail }]
  } finally {
    pending.value = false
  }
}

async function savePassword() {
  passwordSaved.value = ''
  formErrors.value = []
  if (password.value.length < 8) {
    formErrors.value = [{ id: 'lawyer-password', message: 'Пароль должен содержать минимум 8 символов' }]
    return
  }

  pending.value = true
  try {
    await http.patch('/api/v1/me', { password: password.value })
    password.value = ''
    passwordSaved.value = 'Пароль изменён'
  } catch (error) {
    formErrors.value = [{ message: readProblem(error).detail }]
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <main class="lawyer-page">
    <header class="lawyer-head">
      <h1>{{ fullName || 'Профиль юриста' }}</h1>
      <p v-if="statusLabel">{{ statusLabel }}</p>
      <p>{{ ratingLabel }}</p>
    </header>

    <section class="lawyer-card">
      <p v-if="problem" class="lawyer-problem">{{ problem }}</p>
      <p v-if="locked" class="lawyer-hint">Данные профиля меняет контора.</p>
      <UiField id="lawyer-name" v-model="fullName" label="ФИО" name="fullName" :disabled="locked" />
      <UiField
        id="lawyer-description"
        v-model="description"
        label="О себе"
        name="description"
        :disabled="locked"
      />
      <UiField
        id="lawyer-consultation"
        v-model="consultation"
        label="Юридическая консультация"
        name="legalConsultationName"
        :disabled="locked"
      />
      <UiField
        id="lawyer-since"
        v-model="practiceSince"
        label="Практикует с"
        type="number"
        name="practiceSince"
        placeholder="2016"
        :disabled="locked"
      />
      <UiMultiSelect
        id="lawyer-areas"
        v-model="selectedAreas"
        label="Сферы права"
        :options="sphereOptions"
        placeholder="Выберите сферы"
        :disabled="locked"
      />
      <UiField id="lawyer-phone" v-model="phone" label="Телефон" type="tel" name="phone" :disabled="locked" />
      <UiField id="lawyer-email" v-model="email" label="Email" type="email" name="email" :disabled="locked" />
      <UiField id="lawyer-address" v-model="address" label="Адрес" name="address" :disabled="locked" />
      <UiField id="lawyer-site" v-model="site" label="Сайт" name="site" :disabled="locked" />
      <p v-if="!locked && hasPhoto" class="lawyer-hint">Фото уже загружено. Новый файл его заменит.</p>
      <UiFileUpload
        v-if="!locked"
        v-model="photo"
        label="Фото"
        name="file"
        accept=".jpg,.jpeg,.png,.webp"
        :max-size="5 * 1024 * 1024"
        hint="JPG, PNG или WEBP, до 5 МБ"
      />
      <UiForm
        v-if="!locked"
        submit-label="Сохранить"
        :pending="pending"
        :errors="formErrors"
        @submit="save"
      />
      <p v-if="saved" class="lawyer-saved">{{ saved }}</p>
    </section>

    <section v-if="locked" class="lawyer-card">
      <h2>Смена пароля</h2>
      <UiForm
        submit-label="Сменить пароль"
        :pending="pending"
        :errors="formErrors"
        @submit="savePassword"
      >
        <UiField
          id="lawyer-password"
          v-model="password"
          label="Новый пароль"
          type="password"
          name="password"
        />
      </UiForm>
      <p v-if="passwordSaved" class="lawyer-saved">{{ passwordSaved }}</p>
    </section>
  </main>
</template>

<style scoped>
.lawyer-page {
  max-width: 760px;
  margin: 0 auto;
  padding: 28px 16px 40px;
}

.lawyer-head h1 {
  margin: 0;
  font-size: 28px;
  font-weight: 700;
  color: var(--color-ink);
}

.lawyer-head p {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--color-muted);
}

.lawyer-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 18px;
  padding: 20px 22px;
  background: var(--color-surface);
  border: 1px solid var(--color-line);
  border-radius: 12px;
}

.lawyer-card h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: var(--color-ink);
}

.lawyer-problem {
  margin: 0 0 12px;
  color: var(--color-danger);
}

.lawyer-hint {
  margin: 0;
  font-size: 13px;
  color: var(--color-ink-secondary);
}

.lawyer-saved {
  margin: 12px 0 0;
  color: var(--color-primary-hover);
  font-weight: 600;
}
</style>