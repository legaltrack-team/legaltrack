<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'

import { useAuthStore } from '@/entities/auth'

import { isTabActive, tabsForRole } from '../model/tabs'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const tabs = computed(() => tabsForRole(auth.role))
const isAdmin = computed(() => auth.role === 'ADMIN')

function exit() {
  auth.logout()
  void router.push('/login')
}
</script>

<template>
  <header class="app-header" :class="{ 'app-header--admin': isAdmin }">
    <div class="app-header-inner">
      <RouterLink class="app-brand" :to="isAdmin ? '/admin/verifications' : '/'">
        {{ isAdmin ? 'LegalTrack · Админ' : 'LegalTrack' }}
      </RouterLink>

      <nav class="app-nav" :aria-label="isAdmin ? 'Разделы админки' : 'Основная навигация'">
        <RouterLink
          v-for="tab in tabs"
          :key="tab.to"
          class="app-tab"
          :class="{ 'app-tab--active': isTabActive(tab.to, route.path) }"
          :to="tab.to"
          :aria-current="isTabActive(tab.to, route.path) ? 'page' : undefined"
        >
          {{ tab.label }}
        </RouterLink>
      </nav>

      <div v-if="!auth.accessToken" class="app-header-actions">
        <RouterLink class="header-login" to="/login">Войти</RouterLink>
        <RouterLink class="header-register" to="/register/client">Регистрация</RouterLink>
      </div>
      <button v-else class="header-logout" type="button" @click="exit">Выйти</button>
    </div>
  </header>
</template>

<style scoped>
.app-header {
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-line);
}

.app-header-inner {
  max-width: 1200px;
  margin: 0 auto;
  padding: 14px 16px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 24px;
}

.app-brand {
  font-size: 20px;
  font-weight: 700;
  color: var(--color-ink);
  text-decoration: none;
}

.app-nav {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  flex: 1 1 auto;
}

.app-tab {
  display: inline-flex;
  align-items: center;
  box-sizing: border-box;
  min-height: 44px;
  padding: 8px 12px;
  border-radius: 6px;
  color: var(--color-ink);
  text-decoration: none;
}

.app-tab--active {
  background: var(--color-primary-soft);
  color: var(--color-primary-hover);
  font-weight: 600;
}

.app-header-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.header-login,
.header-register,
.header-logout {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  min-height: 44px;
  padding: 10px 16px;
  border-radius: 8px;
  font: inherit;
  font-weight: 600;
  text-decoration: none;
}

.header-login {
  color: var(--color-ink);
  font-weight: 500;
}

.header-register {
  background: var(--color-primary);
  color: #ffffff;
}

.header-register:hover {
  background: var(--color-primary-hover);
}

.header-logout {
  border: 1px solid var(--color-line);
  background: var(--color-surface);
  color: var(--color-ink);
  cursor: pointer;
}

.app-header--admin {
  background: var(--color-ink);
  border-bottom: 0;
}

.app-header--admin .app-brand {
  color: #ffffff;
  font-size: 18px;
}

.app-header--admin .app-tab {
  color: var(--color-line-divider);
}

.app-header--admin .app-tab--active {
  background: var(--color-ink-secondary);
  color: #ffffff;
}

.app-header--admin .header-logout {
  background: transparent;
  border-color: var(--color-ink-secondary);
  color: #ffffff;
}

@media (max-width: 480px) {
  .app-header-actions,
  .header-logout {
    width: 100%;
  }

  .header-login,
  .header-register {
    flex: 1 1 140px;
  }
}
</style>
