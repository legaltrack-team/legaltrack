<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

const route = useRoute()

const token = computed(() => (typeof route.query.token === 'string' ? route.query.token : ''))
</script>

<template>
  <main class="auth-page">
    <section class="auth-card">
      <h1>Подтверждение email</h1>
      <p v-if="token" class="auth-lead">
        Ссылка принята. Когда сервер подтверждения подключат, этот адрес станет рабочим.
      </p>
      <p v-else class="auth-lead">В ссылке нет кода. Откройте письмо ещё раз и нажмите кнопку в нём.</p>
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
  margin: 8px 0 0;
  font-size: 14px;
  color: var(--color-muted);
}

.auth-links {
  margin-top: 16px;
  font-size: 14px;
}

.auth-links a {
  color: var(--color-primary);
}
</style>