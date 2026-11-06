<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import RegistrationConsent from './RegistrationConsent.vue'

import UiField from '@/shared/ui/UiField.vue'
import UiForm from '@/shared/ui/UiForm.vue'
import type { FormError } from '@/shared/ui/UiForm.vue'

const fullName = ref('')
const email = ref('')
const phone = ref('')
const password = ref('')
const accepted = ref(false)

const fieldErrors = ref({ fullName: '', email: '', password: '' })
const formErrors = ref<FormError[]>([])
const done = ref(false)

function submit() {
  if (!accepted.value) return
  fieldErrors.value = { fullName: '', email: '', password: '' }
  const errors: FormError[] = []

  if (!fullName.value.trim()) {
    fieldErrors.value.fullName = 'Укажите ФИО'
    errors.push({ id: 'full-name', message: 'Укажите ФИО' })
  }
  if (!email.value.includes('@')) {
    fieldErrors.value.email = 'Укажите email'
    errors.push({ id: 'email', message: 'Укажите email' })
  }
  if (!password.value) {
    fieldErrors.value.password = 'Укажите пароль'
    errors.push({ id: 'password', message: 'Укажите пароль' })
  }

  formErrors.value = errors
  done.value = errors.length === 0
}
</script>

<template>
  <main class="auth-page">
    <section class="auth-card">
      <h1>Регистрация клиента</h1>
      <p class="auth-lead">После регистрации пришлём ссылку для подтверждения email.</p>

      <p v-if="done" class="auth-done">
        Данные заполнены. Когда сервер регистрации подключат, на этот email уйдёт письмо со ссылкой.
      </p>

      <UiForm
        v-else
        submit-label="Зарегистрироваться"
        :disabled="!accepted"
        :errors="formErrors"
        @submit="submit"
      >
        <UiField
          id="full-name"
          v-model="fullName"
          label="ФИО"
          name="fullName"
          :error="fieldErrors.fullName"
        />
        <UiField
          id="email"
          v-model="email"
          label="Email"
          type="email"
          name="email"
          :error="fieldErrors.email"
        />
        <UiField
          id="phone"
          v-model="phone"
          label="Телефон"
          type="tel"
          name="phone"
          placeholder="Необязательно"
        />
        <UiField
          id="password"
          v-model="password"
          label="Пароль"
          type="password"
          name="password"
          :error="fieldErrors.password"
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
  max-width: 420px;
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
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 16px;
  font-size: 14px;
}

.auth-links a {
  color: var(--color-primary);
}
</style>