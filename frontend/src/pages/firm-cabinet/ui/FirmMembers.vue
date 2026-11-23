<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import { http, readProblem } from '@/shared/api'
import UiField from '@/shared/ui/UiField.vue'
import UiFileUpload from '@/shared/ui/UiFileUpload.vue'
import UiForm from '@/shared/ui/UiForm.vue'
import type { FormError } from '@/shared/ui/UiForm.vue'
import UiMultiSelect from '@/shared/ui/UiMultiSelect.vue'
import UiSelect from '@/shared/ui/UiSelect.vue'
import type { SelectOption } from '@/shared/ui/UiSelect.vue'

interface PracticeArea {
  id: string
  title: string
}

interface Member {
  id: string
  email: string
  fullName: string
  phone: string | null
  verificationStatus: string
  legalConsultationName: string | null
  practiceAreas: PracticeArea[]
}

const props = defineProps<{
  areas: PracticeArea[]
}>()

const statusText: Record<string, string> = {
  PENDING: 'На проверке',
  APPROVED: 'Лицензия проверена',
  REJECTED: 'Отклонена',
  SUSPENDED: 'Приостановлена',
}

const credentialOptions: SelectOption[] = [
  { value: 'ATTESTATION_CERTIFICATE', label: 'Свидетельство об аттестации' },
  { value: 'ADVOCATE_LICENSE', label: 'Адвокатская лицензия' },
]

const members = ref<Member[]>([])
const problem = ref('')
const formErrors = ref<FormError[]>([])
const mode = ref<'add' | 'edit' | null>(null)
const pending = ref(false)
const editingId = ref('')

const email = ref('')
const fullName = ref('')
const phone = ref('')
const consultation = ref('')
const selectedAreas = ref<string[]>([])
const credentialType = ref('ATTESTATION_CERTIFICATE')
const credentialNumber = ref('')
const registryNumber = ref('')
const issuedBy = ref('')
const issuedAt = ref('')
const photo = ref<File | null>(null)
const scan = ref<File | null>(null)

const sphereOptions = computed<SelectOption[]>(() =>
  props.areas.map((area) => ({ value: area.id, label: area.title })),
)

function sphereTitles(member: Member) {
  const titles = member.practiceAreas.map((area) => area.title)
  return titles.length ? titles.join(', ') : '—'
}

async function load() {
  problem.value = ''
  try {
    const { data } = await http.get<Member[]>('/api/v1/firm/members')
    members.value = data
  } catch (error) {
    problem.value = readProblem(error).detail
  }
}

function resetForm() {
  email.value = ''
  fullName.value = ''
  phone.value = ''
  consultation.value = ''
  selectedAreas.value = []
  credentialType.value = 'ATTESTATION_CERTIFICATE'
  credentialNumber.value = ''
  registryNumber.value = ''
  issuedBy.value = ''
  issuedAt.value = ''
  photo.value = null
  scan.value = null
  formErrors.value = []
}

function startAdd() {
  resetForm()
  editingId.value = ''
  mode.value = 'add'
}

function startEdit(member: Member) {
  resetForm()
  editingId.value = member.id
  fullName.value = member.fullName
  phone.value = member.phone ?? ''
  consultation.value = member.legalConsultationName ?? ''
  selectedAreas.value = member.practiceAreas.map((area) => area.id)
  mode.value = 'edit'
}

function fail(message: string) {
  formErrors.value = [{ message }]
}

async function submit() {
  formErrors.value = []
  if (!fullName.value.trim()) {
    fail('Введите ФИО')
    return
  }

  const body = new FormData()
  body.set('fullName', fullName.value.trim())
  body.set('phone', phone.value.trim())
  body.set('practiceAreaIds', JSON.stringify(selectedAreas.value))
  if (photo.value) body.set('photo', photo.value)

  if (mode.value === 'add') {
    if (!email.value.trim()) {
      fail('Введите email')
      return
    }
    if (!credentialNumber.value.trim() || !issuedBy.value.trim() || !issuedAt.value) {
      fail('Заполните номер документа, кем выдан и дату')
      return
    }
    if (credentialType.value === 'ADVOCATE_LICENSE' && !/^\d{14}$/.test(registryNumber.value.trim())) {
      fail('Номер в ЕРЛ должен состоять из 14 цифр')
      return
    }
    if (!scan.value) {
      fail('Прикрепите скан документа')
      return
    }
    body.set('email', email.value.trim())
    body.set('credentialType', credentialType.value)
    body.set('credentialNumber', credentialNumber.value.trim())
    if (registryNumber.value.trim()) body.set('registryNumber', registryNumber.value.trim())
    body.set('issuedBy', issuedBy.value.trim())
    body.set('issuedAt', issuedAt.value)
    body.set('credentialScan', scan.value)
  } else {
    body.set('legalConsultationName', consultation.value.trim())
  }

  pending.value = true
  try {
    if (mode.value === 'add') {
      await http.post('/api/v1/firm/members', body)
    } else {
      await http.patch(`/api/v1/firm/members/${editingId.value}`, body)
    }
    mode.value = null
    await load()
  } catch (error) {
    fail(readProblem(error).detail)
  } finally {
    pending.value = false
  }
}

onMounted(load)
</script>

<template>
  <section class="members" aria-label="Работники">
    <div class="members-head">
      <h2>Работники · {{ members.length }}</h2>
      <button type="button" class="members-add" @click="startAdd">+ Добавить работника</button>
    </div>

    <p v-if="problem" class="members-problem">{{ problem }}</p>
    <p v-else-if="members.length === 0" class="members-empty">Работников пока нет.</p>
    <div v-else class="members-table-wrap">
      <table>
        <thead>
          <tr>
            <th>Работник</th>
            <th>Проверка</th>
            <th>Сферы</th>
            <th>Активные</th>
            <th>Завершено</th>
            <th>Оценка</th>
            <th><span class="members-sr">Действия</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="member in members" :key="member.id">
            <td>
              <span class="members-name">{{ member.fullName }}</span>
              <span class="members-mail">{{ member.email }}</span>
            </td>
            <td>{{ statusText[member.verificationStatus] ?? member.verificationStatus }}</td>
            <td>{{ sphereTitles(member) }}</td>
            <td>—</td>
            <td>—</td>
            <td>—</td>
            <td class="members-actions">
              <button type="button" @click="startEdit(member)">Изменить</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <UiForm
      v-if="mode"
      class="member-form"
      :submit-label="mode === 'add' ? 'Добавить' : 'Сохранить'"
      :pending="pending"
      :errors="formErrors"
      @submit="submit"
    >
      <h3>{{ mode === 'add' ? 'Новый работник' : 'Изменить работника' }}</h3>
      <UiField v-if="mode === 'add'" id="member-email" v-model="email" label="Email" type="email" name="email" />
      <UiField id="member-name" v-model="fullName" label="ФИО" name="fullName" />
      <UiField id="member-phone" v-model="phone" label="Телефон" type="tel" name="phone" />
      <UiMultiSelect
        id="member-areas"
        v-model="selectedAreas"
        label="Сферы права"
        :options="sphereOptions"
        placeholder="Выберите сферы"
      />
      <UiField
        v-if="mode === 'edit'"
        id="member-consultation"
        v-model="consultation"
        label="Юридическая консультация"
        name="legalConsultationName"
      />
      <UiFileUpload
        v-model="photo"
        label="Фото"
        name="photo"
        accept=".jpg,.jpeg,.png,.webp"
        :max-size="5 * 1024 * 1024"
        hint="JPG, PNG или WEBP, до 5 МБ. Необязательно"
      />

      <template v-if="mode === 'add'">
        <UiSelect
          id="member-document"
          v-model="credentialType"
          label="Документ"
          :options="credentialOptions"
        />
        <UiField id="member-number" v-model="credentialNumber" label="Номер документа" name="credentialNumber" />
        <UiField
          v-if="credentialType === 'ADVOCATE_LICENSE'"
          id="member-registry"
          v-model="registryNumber"
          label="Номер в ЕРЛ"
          name="registryNumber"
          input-mode="numeric"
          :maxlength="14"
        />
        <UiField id="member-issued-by" v-model="issuedBy" label="Кем выдан" name="issuedBy" />
        <label class="member-date">
          Дата выдачи
          <input v-model="issuedAt" type="date" name="issuedAt" />
        </label>
        <UiFileUpload
          v-model="scan"
          label="Скан документа"
          name="credentialScan"
          accept=".pdf,.jpg,.jpeg,.png"
          :max-size="10 * 1024 * 1024"
          hint="PDF, JPG или PNG, до 10 МБ"
        />
      </template>

      <button type="button" class="member-cancel" @click="mode = null">Отмена</button>
    </UiForm>
  </section>
</template>

<style scoped>
.members {
  margin-top: 18px;
  padding: 18px 20px;
  background: var(--color-surface);
  border: 1px solid var(--color-line);
  border-radius: 12px;
}

.members-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.members-head h2,
.member-form h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: var(--color-ink);
}

.members-add,
.member-cancel {
  height: 44px;
  padding: 0 16px;
  border-radius: 8px;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.members-add {
  border: 0;
  background: var(--color-primary);
  color: #fff;
}

.members-problem {
  margin: 12px 0 0;
  color: var(--color-danger);
}

.members-empty {
  margin: 12px 0 0;
  color: var(--color-ink-secondary);
}

.members-table-wrap {
  margin-top: 12px;
  overflow-x: auto;
}

table {
  width: 100%;
  min-width: 720px;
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

.members-name,
.members-mail {
  display: block;
}

.members-name {
  font-weight: 600;
}

.members-mail {
  font-size: 12px;
  color: var(--color-muted);
}

.members-actions {
  text-align: right;
  white-space: nowrap;
}

.members-actions button {
  height: 36px;
  padding: 0 10px;
  border: 1px solid var(--color-line);
  border-radius: 8px;
  background: var(--color-surface);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}

.members-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}

.member-form {
  max-width: 640px;
  margin-top: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.member-date {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  color: var(--color-muted);
}

.member-date input {
  height: 44px;
  padding: 0 12px;
  border: 1px solid var(--color-line-strong);
  border-radius: 8px;
  font: inherit;
  font-size: 14px;
  color: var(--color-ink);
}

.member-cancel {
  align-self: flex-start;
  border: 1px solid var(--color-line);
  background: var(--color-surface);
  color: var(--color-ink);
  font-weight: 400;
}
</style>
