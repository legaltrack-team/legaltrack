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
const fieldErrors = ref({ email: '', password: '' })
const formErrors = ref<FormError[]>([])
const pending = ref(false)

const route = useRoute()
const router = useRouter()

function nextPath(): string {
  const redirect = route.query.redirect
  if (typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//')) {
    return redirect
  }
  return '/'
}
const auth = useAuthStore()

async function submit() {
  fieldErrors.value = { email: '', password: '' }
  formErrors.value = []
  pending.value = true

  try {
    await auth.login(email.value.trim(), password.value)
    await router.push(nextPath())
  } catch (error) {
    const problem = readProblem(error)
    fieldErrors.value = {
      email: problem.fields.email ?? '',
      password: problem.fields.password ?? '',
    }
    formErrors.value = [
      { message: problem.detail },
      ...Object.entries(problem.fields).map(([field, message]) => ({
        id: field,
        message,
      })),
    ]
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <main class="auth-page">
    <section class="auth-card">
      <h1>Вход</h1>
      <p class="auth-lead">Email и пароль от аккаунта LegalTrack.</p>

      <UiForm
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

      <div class="auth-links">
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
</style>