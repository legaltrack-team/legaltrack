<template>
  <div class="app-shell">
    <AppHeader />
    <RouterView />
    <footer class="app-footer">
      <RouterLink class="footer-button" to="/terms">Пользовательское соглашение</RouterLink>
      <RouterLink class="footer-button" to="/privacy">Политика обработки персональных данных</RouterLink>
</footer> 
  </div>
</template>

<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router'

import AppHeader from '@/widgets/app-header'
</script>

<style scoped>
.app-shell {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.app-footer {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  margin-top: auto;
  padding: 16px;
  border-top: 1px solid var(--color-line);
  background: var(--color-surface);
  font-size: 14px;
}

.app-footer a {
  color: var(--color-primary);
}

.footer-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  min-height: 44px;
  max-width: 100%;
  padding: 10px 16px;
  border: 1px solid var(--color-line);
  border-radius: 8px;
  background: var(--color-surface);
  color: var(--color-ink);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.3;
  text-align: center;
  text-decoration: none;
  white-space: normal;
}

.footer-button:hover {
  background: var(--color-surface-muted);
}

.footer-button:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

@media (max-width: 480px) {
  .app-footer {
    flex-direction: column;
  }

  .footer-button {
    width: 100%;
  }
}
</style>