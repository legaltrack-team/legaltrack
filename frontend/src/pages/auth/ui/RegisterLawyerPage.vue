<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'

import RegistrationConsent from './RegistrationConsent.vue'
import UiField from '@/shared/ui/UiField.vue'
import UiFileUpload from '@/shared/ui/UiFileUpload.vue'
import UiForm from '@/shared/ui/UiForm.vue'
import type { FormError } from '@/shared/ui/UiForm.vue'
import UiMultiSelect from '@/shared/ui/UiMultiSelect.vue'
import UiSelect from '@/shared/ui/UiSelect.vue'
import type { SelectOption } from '@/shared/ui/UiSelect.vue'

const spheres: SelectOption[] = [
  { value: 'civil', label: 'Гражданское' },
  { value: 'family', label: 'Семейное' },
  { value: 'inheritance', label: 'Наследственное' },
  { value: 'criminal', label: 'Уголовное' },
  { value: 'admin', label: 'Административное' },
  { value: 'labor', label: 'Трудовое' },
  { value: 'housing', label: 'Жилищное' },
  { value: 'commercial', label: 'Хозяйственное' },
]

const documentTypes: SelectOption[] = [
  { value: 'advocate', label: 'Адвокатская лицензия' },
  { value: 'legal-services', label: 'Лицензия на юридические услуги' },
  { value: 'attestation', label: 'Свидетельство об аттестации' },
]

const fullName = ref('')
const email = ref('')
const phone = ref('')
const password = ref('')
const selectedSpheres = ref<string[]>([])
const description = ref('')
const contacts = ref('')
const photo = ref<File | null>(null)
const documentType = ref('')
const documentNumber = ref('')
const registryNumber = ref('')
const consultation = ref('')
const issuedBy = ref('')
const issuedAt = ref('')
const scan = ref<File | null>(null)
const accepted = ref(false)

const needsRegistry = computed(
  () => documentType.value === 'advocate' || documentType.value === 'legal-services',
)

const fieldErrors = ref({
  fullName: '',
  email: '',
  password: '',
  spheres: '',
  documentType: '',
  documentNumber: '',
  registryNumber: '',
  consultation: '',
  issuedBy: '',
  issuedAt: '',
  scan: '',
})
const formErrors = ref<FormError[]>([])
const done = ref(false)

function submit() {
  if (!accepted.value) return
  const next = {
    fullName: '',
    email: '',
    password: '',
    spheres: '',
    documentType: '',
    documentNumber: '',
    registryNumber: '',
    consultation: '',
    issuedBy: '',
    issuedAt: '',
    scan: '',
  }
  const errors: FormError[] = []

  function fail(key: keyof typeof next, id: string, message: string) {
    next[key] = message
    errors.push({ id, message })
  }

  if (!fullName.value.trim()) fail('fullName', 'full-name', 'Укажите ФИО')
  if (!email.value.includes('@')) fail('email', 'email', 'Укажите email')
  if (!password.value) fail('password', 'password', 'Укажите пароль')
  if (selectedSpheres.value.length === 0) fail('spheres', 'spheres', 'Выберите хотя бы одну сферу')
  if (!documentType.value) fail('documentType', 'document-type', 'Выберите тип документа')
  if (!documentNumber.value.trim()) fail('documentNumber', 'document-number', 'Укажите номер документа')
  if (needsRegistry.value && !/^\d{14}$/.test(registryNumber.value.trim())) {
    fail('registryNumber', 'registry-number', 'Номер в ЕРЛ — 14 цифр')
  }
  if (documentType.value === 'advocate' && !consultation.value.trim()) {
    fail('consultation', 'consultation', 'Укажите юридическую консультацию')
  }
  if (!issuedBy.value.trim()) fail('issuedBy', 'issued-by', 'Укажите, кем выдан документ')
  if (!issuedAt.value.trim()) fail('issuedAt', 'issued-at', 'Укажите дату выдачи')
  if (!scan.value) fail('scan', 'scan', 'Загрузите скан документа')

  fieldErrors.value = next
  formErrors.value = errors
  done.value = errors.length === 0
}
</script>

<template>
  <main class="auth-page">
    <section class="auth-card">
      <h1>Регистрация юриста</h1>
      <p class="auth-lead">
        После отправки заявка ждёт проверки. В каталоге карточка появится только после одобрения.
      </p>

      <p v-if="done" class="auth-done">
        Данные и скан собраны. Когда сервер регистрации подключат, заявка уйдёт на проверку.
      </p>

      <UiForm
        v-else
        submit-label="Зарегистрироваться"
        :disabled="!accepted"
        :errors="formErrors"
        @submit="submit"
      >
        <UiField id="full-name" v-model="fullName" label="ФИО" name="fullName" :error="fieldErrors.fullName" />
        <UiField id="email" v-model="email" label="Email" type="email" name="email" :error="fieldErrors.email" />
        <UiField id="phone" v-model="phone" label="Телефон" type="tel" name="phone" placeholder="Необязательно" />
        <UiField id="password" v-model="password" label="Пароль" type="password" name="password" :error="fieldErrors.password" />
        <UiMultiSelect
          id="spheres"
          v-model="selectedSpheres"
          label="Сферы"
          placeholder="Выберите сферы"
          :options="spheres"
          :error="fieldErrors.spheres"
        />
        <UiField id="description" v-model="description" label="О себе" name="description" placeholder="Необязательно" />
        <UiField id="contacts" v-model="contacts" label="Контакты" name="contacts" placeholder="Телефон, адрес, сайт" />
        <UiFileUpload
          v-model="photo"
          label="Фото"
          button-label="Выбрать фото"
          name="photo"
          accept=".jpg,.jpeg,.png"
          hint="JPG или PNG. Необязательно"
        />
        <UiSelect
          id="document-type"
          v-model="documentType"
          label="Документ о квалификации"
          placeholder="Выберите тип"
          :options="documentTypes"
          :error="fieldErrors.documentType"
        />
        <UiField
          id="document-number"
          v-model="documentNumber"
          label="Номер по документу"
          name="documentNumber"
          :error="fieldErrors.documentNumber"
        />
        <UiField
          v-if="needsRegistry"
          id="registry-number"
          v-model="registryNumber"
          label="Номер в ЕРЛ"
          name="registryNumber"
          placeholder="14 цифр"
          :error="fieldErrors.registryNumber"
        />
        <UiField
          id="consultation"
          v-model="consultation"
          label="Юридическая консультация"
          name="consultation"
          placeholder="Место работы адвоката"
          :error="fieldErrors.consultation"
        />
        <UiField
          id="issued-by"
          v-model="issuedBy"
          label="Кем выдан"
          name="issuedBy"
          :error="fieldErrors.issuedBy"
        />
        <UiField
          id="issued-at"
          v-model="issuedAt"
          label="Дата выдачи"
          name="issuedAt"
          placeholder="ДД.ММ.ГГГГ"
          :error="fieldErrors.issuedAt"
        />
        <UiFileUpload
          id="scan"
          v-model="scan"
          label="Скан документа"
          button-label="Загрузить скан"
          name="scan"
          accept=".pdf,.jpg,.jpeg,.png"
          :max-size="10 * 1024 * 1024"
          hint="PDF, JPG или PNG, до 10 МБ"
          :error="fieldErrors.scan"
        />
        <RegistrationConsent v-model="accepted" />
      </UiForm>

      <div class="auth-links">
        <RouterLink to="/login">Уже есть аккаунт? Войти</RouterLink>
      </div>
    </section>
  </main>
</template>

<style scoped>
.auth-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px 16px;
  background: var(--color-surface-page);
}

.auth-card {
  width: 100%;
  max-width: 560px;
  padding: 20px 16px;
  background: var(--color-surface);
  border: 1px solid var(--color-line);
  border-radius: 12px;
}

h1 {
  margin: 0;
  font-size: 24px;
  font-weight: 600;
  color: var(--color-ink);
}

.auth-lead {
  margin: 8px 0 24px;
  font-size: 14px;
  color: var(--color-muted);
}

.auth-done {
  margin: 0 0 16px;
  font-size: 14px;
  color: var(--color-ink);
}

.auth-links {
  margin-top: 16px;
  font-size: 14px;
}

.auth-links a {
  color: var(--color-primary);
}
</style>