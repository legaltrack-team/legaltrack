<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

import UiField from '@/shared/ui/UiField.vue'
import UiForm from '@/shared/ui/UiForm.vue'
import type { FormError } from '@/shared/ui/UiForm.vue'

const route = useRoute()
const token = computed(() => (typeof route.query.token === 'string' ? route.query.token : ''))

const password = ref('')
const repeat = ref('')
const errors = ref<FormError[]>([])
const done = ref(false)

function submit() {
  const next: FormError[] = []
  if (!password.value) next.push({ id: 'password', message: 'Укажите пароль' })
  if (password.value !== repeat.value) next.push({ id: 'repeat', message: 'Пароли не совпадают' })
  errors.value = next
  done.value = next.length === 0
}
</script>

<template>
  <main class="auth-page">
    <section class="auth-card">
      <h1>Установка пароля</h1>

      <p v-if="!token" class="auth-lead">
        В ссылке нет кода. Откройте письмо ещё раз и нажмите кнопку в нём.
      </p>

      <template v-else>
        <p class="auth-lead">Задайте пароль для входа. Это приглашение работника или клиента.</p>
        <p v-if="done" class="auth-done">
          Пароль записан на экране. Когда сервер приглашений подключат, им можно будет войти.
        </p>
        <UiForm v-else submit-label="Установить пароль" :errors="errors" @submit="submit">
          <UiField id="password" v-model="password" label="Пароль" type="password" name="password" />
          <UiField id="repeat" v-model="repeat" label="Пароль ещё раз" type="password" name="repeat" />
        </UiForm>
      </template>

      <div class="auth-links">
        <RouterLink to="/login">Перейти ко входу</RouterLink>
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
  margin: 0;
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