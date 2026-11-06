<script setup lang="ts">
import { ref } from 'vue'
import { RouterLink } from 'vue-router'

import UiField from '@/shared/ui/UiField.vue'
import UiForm from '@/shared/ui/UiForm.vue'
import type { FormError } from '@/shared/ui/UiForm.vue'

const email = ref('')
const errors = ref<FormError[]>([])
const done = ref(false)

function submit() {
  if (!email.value.includes('@')) {
    errors.value = [{ id: 'email', message: 'Укажите email' }]
    done.value = false
    return
  }
  errors.value = []
  done.value = true
}
</script>

<template>
  <main class="auth-page">
    <section class="auth-card">
      <h1>Сброс пароля</h1>
      <p class="auth-lead">Напишите email аккаунта. Ссылка для нового пароля придёт письмом.</p>

      <p v-if="done" class="auth-done">
        Если такой email есть в LegalTrack, на него уйдёт ссылка. Проверьте почту.
      </p>

      <UiForm v-else submit-label="Отправить ссылку" :errors="errors" @submit="submit">
        <UiField id="email" v-model="email" label="Email" type="email" name="email" />
      </UiForm>

      <div class="auth-links">
        <RouterLink to="/login">Вернуться ко входу</RouterLink>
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