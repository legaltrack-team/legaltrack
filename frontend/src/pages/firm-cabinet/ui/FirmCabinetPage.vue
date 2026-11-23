<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { http, readProblem } from '@/shared/api'
import UiField from '@/shared/ui/UiField.vue'
import UiFileUpload from '@/shared/ui/UiFileUpload.vue'
import UiForm from '@/shared/ui/UiForm.vue'
import type { FormError } from '@/shared/ui/UiForm.vue'
import UiMultiSelect from '@/shared/ui/UiMultiSelect.vue'
import type { SelectOption } from '@/shared/ui/UiSelect.vue'
import FirmMembers from './FirmMembers.vue'

const tabs = [
  { id: 'profile', label: 'Профиль конторы' },
  { id: 'members', label: 'Работники' },
  { id: 'stats', label: 'Статистика' },
  { id: 'templates', label: 'Шаблоны' },
] as const

type TabId = (typeof tabs)[number]['id']

interface PracticeArea {
  id: string
  title: string
}

interface FirmMe {
  ownedFirm: {
    name: string
    unp: string
    description: string | null
    logoKey: string | null
    contacts: Record<string, unknown> | null
    verificationStatus: string
  } | null
  practiceAreas?: PracticeArea[]
}

const statusText: Record<string, string> = {
  PENDING: 'На проверке',
  APPROVED: 'Лицензия проверена',
  REJECTED: 'Проверка отклонена',
  SUSPENDED: 'Проверка приостановлена',
}

const tab = ref<TabId>('profile')
const title = ref('[Название конторы]')
const unpLabel = ref('УНП [000000000] · Лицензия проверена · Юридические услуги')
const firmName = ref('')
const description = ref('')
const phone = ref('')
const email = ref('')
const address = ref('')
const site = ref('')
const selectedAreas = ref<string[]>([])
const areas = ref<PracticeArea[]>([])
const logo = ref<File | null>(null)
const hasLogo = ref(false)
const problem = ref('')
const saved = ref('')
const pending = ref(false)
const formErrors = ref<FormError[]>([])

const sphereOptions = computed<SelectOption[]>(() =>
  areas.value.map((area) => ({ value: area.id, label: area.title })),
)

function text(value: unknown) {
  return typeof value === 'string' ? value : ''
}

function fill(data: FirmMe) {
  const firm = data.ownedFirm
  if (!firm) return
  title.value = firm.name
  unpLabel.value = `УНП ${firm.unp} · ${statusText[firm.verificationStatus] ?? firm.verificationStatus}`
  firmName.value = firm.name
  description.value = firm.description ?? ''
  phone.value = text(firm.contacts?.phone)
  email.value = text(firm.contacts?.email)
  address.value = text(firm.contacts?.address)
  site.value = text(firm.contacts?.site)
  selectedAreas.value = (data.practiceAreas ?? []).map((area) => area.id)
  hasLogo.value = Boolean(firm.logoKey)
}

onMounted(async () => {
  try {
    const list = await http.get<PracticeArea[]>('/api/v1/dictionaries/practice-areas')
    areas.value = list.data
    const me = await http.get<FirmMe>('/api/v1/me')
    fill(me.data)
  } catch (error) {
    problem.value = readProblem(error).detail
  }
})

async function save() {
  saved.value = ''
  formErrors.value = []
  if (!firmName.value.trim()) {
    formErrors.value = [{ id: 'firm-name', message: 'Введите наименование' }]
    return
  }

  const body = new FormData()
  body.set('firmName', firmName.value.trim())
  body.set('description', description.value.trim())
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
  if (logo.value) body.set('file', logo.value)

  pending.value = true
  try {
    const { data } = await http.patch<FirmMe>('/api/v1/me', body)
    fill(data)
    logo.value = null
    saved.value = 'Профиль сохранён'
  } catch (error) {
    formErrors.value = [{ message: readProblem(error).detail }]
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <main class="firm-page">
    <header class="firm-head">
      <h1>{{ title }}</h1>
      <p>{{ unpLabel }}</p>
    </header>

    <div class="firm-tabs" role="tablist" aria-label="Разделы кабинета">
      <button
        v-for="item in tabs"
        :key="item.id"
        type="button"
        role="tab"
        :aria-selected="tab === item.id"
        :class="{ 'firm-tab--active': tab === item.id }"
        @click="tab = item.id"
      >
        {{ item.label }}
      </button>
    </div>

    <section v-if="tab === 'profile'" class="firm-card">
      <p v-if="problem" class="firm-problem">{{ problem }}</p>
      <UiForm submit-label="Сохранить" :pending="pending" :errors="formErrors" @submit="save">
        <UiField id="firm-name" v-model="firmName" label="Наименование" name="firmName" />
        <UiField id="firm-description" v-model="description" label="Описание" name="description" />
        <UiMultiSelect
          id="firm-areas"
          v-model="selectedAreas"
          label="Сферы права"
          :options="sphereOptions"
          placeholder="Выберите сферы"
        />
        <UiField id="firm-phone" v-model="phone" label="Телефон" type="tel" name="phone" />
        <UiField id="firm-email" v-model="email" label="Email" type="email" name="email" />
        <UiField id="firm-address" v-model="address" label="Адрес" name="address" />
        <UiField id="firm-site" v-model="site" label="Сайт" name="site" />
        <p v-if="hasLogo" class="firm-hint">Логотип уже загружен. Новый файл его заменит.</p>
        <UiFileUpload
          v-model="logo"
          label="Логотип"
          name="file"
          accept=".jpg,.jpeg,.png,.webp"
          :max-size="5 * 1024 * 1024"
          hint="JPG, PNG или WEBP, до 5 МБ"
        />
      </UiForm>
      <p v-if="saved" class="firm-saved">{{ saved }}</p>
    </section>

    <FirmMembers v-else-if="tab === 'members'" :areas="areas" />
    <p v-else-if="tab === 'stats'" class="firm-note">Статистика появится в спринте S4.</p>
    <p v-else class="firm-note">Шаблоны появятся в спринте S5.</p>
  </main>
</template>

<style scoped>
.firm-page {
  max-width: 1240px;
  margin: 0 auto;
  padding: 24px 24px 40px;
}

.firm-head h1 {
  margin: 0;
  font-size: 28px;
  font-weight: 700;
  color: var(--color-ink);
}

.firm-head p {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--color-muted);
}

.firm-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 18px;
  border-bottom: 1px solid var(--color-line);
}

.firm-tabs button {
  height: 44px;
  padding: 0 14px;
  border: 0;
  background: transparent;
  color: var(--color-ink-secondary);
  font: inherit;
  cursor: pointer;
}

.firm-tabs button.firm-tab--active {
  border-bottom: 2px solid var(--color-primary);
  color: var(--color-primary-hover);
  font-weight: 600;
}

.firm-card {
  max-width: 640px;
  margin-top: 18px;
  padding: 20px 22px;
  background: var(--color-surface);
  border: 1px solid var(--color-line);
  border-radius: 12px;
}

.firm-problem {
  margin: 0 0 12px;
  color: var(--color-danger);
}

.firm-hint,
.firm-note {
  margin: 18px 0 0;
  color: var(--color-ink-secondary);
}

.firm-card .firm-hint {
  margin: 0;
  font-size: 13px;
}

.firm-saved {
  margin: 12px 0 0;
  color: var(--color-primary-hover);
  font-weight: 600;
}
</style>