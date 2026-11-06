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

const firmKinds: SelectOption[] = [
  { value: 'commercial', label: 'Коммерческая организация' },
  { value: 'consultation', label: 'Юридическая консультация коллегии адвокатов' },
]

const name = ref('')
const email = ref('')
const password = ref('')
const firmKind = ref('commercial')
const unp = ref('')
const selectedSpheres = ref<string[]>([])
const description = ref('')
const contacts = ref('')
const logo = ref<File | null>(null)
const licenseNumber = ref('')
const registryNumber = ref('')
const issuedBy = ref('')
const issuedAt = ref('')
const scan = ref<File | null>(null)
const accepted = ref(false)

const needsLicense = computed(() => firmKind.value === 'commercial')

const fieldErrors = ref({
  name: '',
  email: '',
  password: '',
  unp: '',
  spheres: '',
  licenseNumber: '',
  registryNumber: '',
  issuedBy: '',
  issuedAt: '',
  scan: '',
})
const formErrors = ref<FormError[]>([])
const done = ref(false)

function submit() {
  if (!accepted.value) return
  const next = {
    name: '',
    email: '',
    password: '',
    unp: '',
    spheres: '',
    licenseNumber: '',
    registryNumber: '',
    issuedBy: '',
    issuedAt: '',
    scan: '',
  }
  const errors: FormError[] = []

  function fail(key: keyof typeof next, id: string, message: string) {
    next[key] = message
    errors.push({ id, message })
  }

  if (!name.value.trim()) fail('name', 'name', 'Укажите наименование')
  if (!email.value.includes('@')) fail('email', 'email', 'Укажите email')
  if (!password.value) fail('password', 'password', 'Укажите пароль')
  if (!/^\d{9}$/.test(unp.value.trim())) fail('unp', 'unp', 'УНП — 9 цифр')
  if (selectedSpheres.value.length === 0) fail('spheres', 'spheres', 'Выберите хотя бы одну сферу')

  if (needsLicense.value) {
    if (!licenseNumber.value.trim()) fail('licenseNumber', 'license-number', 'Укажите номер лицензии')
    if (!/^\d{14}$/.test(registryNumber.value.trim())) {
      fail('registryNumber', 'registry-number', 'Номер в ЕРЛ — 14 цифр')
    }
    if (!issuedBy.value.trim()) fail('issuedBy', 'issued-by', 'Укажите, кем выдана лицензия')
    if (!issuedAt.value.trim()) fail('issuedAt', 'issued-at', 'Укажите дату выдачи')
    if (!scan.value) fail('scan', 'scan', 'Загрузите скан лицензии')
  }

  fieldErrors.value = next
  formErrors.value = errors
  done.value = errors.length === 0
}
</script>

<template>
  <main class="auth-page">
    <section class="auth-card">
      <h1>Регистрация конторы</h1>
      <p class="auth-lead">
        Заявка ждёт проверки. В каталоге контора появится только после одобрения.
      </p>

      <p v-if="done" class="auth-done">
        Данные собраны. Когда сервер регистрации подключат, заявка уйдёт на проверку.
      </p>

      <UiForm
        v-else
        submit-label="Зарегистрироваться"
        :disabled="!accepted"
        :errors="formErrors"
        @submit="submit"
      >
        <UiField id="name" v-model="name" label="Наименование" name="name" :error="fieldErrors.name" />
        <UiField id="email" v-model="email" label="Email" type="email" name="email" :error="fieldErrors.email" />
        <UiField id="password" v-model="password" label="Пароль" type="password" name="password" :error="fieldErrors.password" />
        <UiSelect id="firm-kind" v-model="firmKind" label="Вид конторы" :options="firmKinds" />
        <UiField id="unp" v-model="unp" label="УНП" name="unp" placeholder="9 цифр" :error="fieldErrors.unp" />
        <UiMultiSelect
          id="spheres"
          v-model="selectedSpheres"
          label="Сферы"
          placeholder="Выберите сферы"
          :options="spheres"
          :error="fieldErrors.spheres"
        />
        <UiField id="description" v-model="description" label="О конторе" name="description" placeholder="Необязательно" />
        <UiField id="contacts" v-model="contacts" label="Контакты" name="contacts" placeholder="Телефон, адрес, сайт" />
        <UiFileUpload
          v-model="logo"
          label="Логотип"
          button-label="Выбрать логотип"
          name="logo"
          accept=".jpg,.jpeg,.png"
          hint="JPG или PNG. Необязательно"
        />

        <template v-if="needsLicense">
          <UiField
            id="license-number"
            v-model="licenseNumber"
            label="Номер лицензии"
            name="licenseNumber"
            :error="fieldErrors.licenseNumber"
          />
          <UiField
            id="registry-number"
            v-model="registryNumber"
            label="Номер в ЕРЛ"
            name="registryNumber"
            placeholder="14 цифр"
            :error="fieldErrors.registryNumber"
          />
          <UiField
            id="issued-by"
            v-model="issuedBy"
            label="Кем выдана"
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
            label="Скан лицензии"
            button-label="Загрузить скан"
            name="scan"
            accept=".pdf,.jpg,.jpeg,.png"
            :max-size="10 * 1024 * 1024"
            hint="PDF, JPG или PNG, до 10 МБ"
            :error="fieldErrors.scan"
          />
        </template>
        <p v-else class="auth-note">
          Лицензия консультации не нужна. Адвокатскую лицензию потом укажет каждый работник.
        </p>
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

.auth-done,
.auth-note {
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