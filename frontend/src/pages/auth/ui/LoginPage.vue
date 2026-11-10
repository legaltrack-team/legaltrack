<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'

import { useAuthStore } from '@/entities/auth'
import { readProblem } from '@/shared/api'
import UiField from '@/shared/ui/UiField.vue'
import UiForm from '@/shared/ui/UiForm.vue'
import type { FormError } from '@/shared/ui/UiForm.vue'

const email = ref('')
const password = ref('')
const code = ref('')
const challengeToken = ref('')
const step = ref<'password' | 'totp'>('password')
const fieldErrors = ref({ email: '', password: '', code: '' })
const formErrors = ref<FormError[]>([])
const pending = ref(false)

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

function nextPath(): string {
  const redirect = route.query.redirect
  if (typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//')) {
    return redirect
  }
  if (auth.role === 'ADMIN') {
    return '/admin/verifications'
  }
  return '/'
}

function showProblem(error: unknown, field: 'password' | 'code') {
  const problem = readProblem(error)
  fieldErrors.value = {
    email: problem.fields.email ?? '',
    password: field === 'password' ? (problem.fields.password ?? '') : '',
    code: problem.fields.code ?? (field === 'code' ? '' : ''),
  }
  formErrors.value = [
    { message: problem.detail },
    ...Object.entries(problem.fields).map(([name, message]) => ({
      id: name,
      message,
    })),
  ]
}

async function submit() {
  fieldErrors.value = { email: '', password: '', code: '' }
  formErrors.value = []
  pending.value = true

  try {
    const result = await auth.login(email.value.trim(), password.value)
    if (result.status === 'twoFactor') {
      challengeToken.value = result.challengeToken
      code.value = ''
      step.value = 'totp'
      return
    }
    await router.push(nextPath())
  } catch (error) {
    showProblem(error, 'password')
  } finally {
    pending.value = false
  }
}

async function submitCode() {
  fieldErrors.value = { email: '', password: '', code: '' }
  formErrors.value = []
  const digits = code.value.trim()
  if (!/^\d{6}$/.test(digits)) {
    fieldErrors.value.code = 'Введите 6 цифр из приложения'
    return
  }

  pending.value = true
  try {
    await auth.verifyTotp(challengeToken.value, digits)
    await router.push(nextPath())
  } catch (error) {
    showProblem(error, 'code')
  } finally {
    pending.value = false
  }
}

function backToPassword() {
  step.value = 'password'
  code.value = ''
  challengeToken.value = ''
  fieldErrors.value.code = ''
  formErrors.value = []
}
</script>

<template>
  <main class="auth-page">
    <section class="auth-card">
      <h1>Вход</h1>
      <p v-if="step === 'password'" class="auth-lead">Email и пароль от аккаунта LegalTrack.</p>
      <p v-else class="auth-lead">Код из приложения-аутентификатора. Для администратора он обязателен.</p>

      <UiForm
        v-if="step === 'password'"
        submit-label="Войти"
        :pending="pending"
        :errors="formErrors"
        @submit="submit"
      >
        <UiField
          id="email"
          v-model="email"
          label="Email"
          type="email"
          name="email"
          :error="fieldErrors.email"
        />
        <UiField
          id="password"
          v-model="password"
          label="Пароль"
          type="password"
          name="password"
          :error="fieldErrors.password"
        />
      </UiForm>

      <UiForm
        v-else
        submit-label="Подтвердить"
        :pending="pending"
        :disabled="code.trim().length !== 6"
        :errors="formErrors"
        @submit="submitCode"
      >
        <UiField
          id="code"
          v-model="code"
          label="Код"
          name="code"
          placeholder="000000"
          input-mode="numeric"
          autocomplete="one-time-code"
          :maxlength="6"
          :error="fieldErrors.code"
        />
      </UiForm>

      <button v-if="step === 'totp'" class="auth-back" type="button" @click="backToPassword">
        Назад к паролю
      </button>

      <div v-else class="auth-links">
        <span>Нет аккаунта?</span>
        <RouterLink to="/register/client">Регистрация клиента</RouterLink>
        <RouterLink to="/register/lawyer">Регистрация юриста</RouterLink>
        <RouterLink to="/register/firm">Регистрация конторы</RouterLink>
        <RouterLink to="/forgot-password">Забыли пароль?</RouterLink>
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

.auth-links {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 16px;
  font-size: 14px;
  color: var(--color-muted);
}

.auth-links a {
  color: var(--color-primary);
}

.auth-back {
  margin-top: 16px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-primary);
  font: inherit;
  font-size: 14px;
  cursor: pointer;
}
</style>