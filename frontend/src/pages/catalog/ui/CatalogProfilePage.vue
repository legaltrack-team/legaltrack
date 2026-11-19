<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

import {
  findCatalogEntry,
  initials,
  licenseBadge,
  profileSubtitle,
  reviewsLabel,
  siteLabel,
} from '../model/catalog'

const route = useRoute()
const profile = computed(() => findCatalogEntry(String(route.params.id)))
</script>

<template>
  <main class="profile-page">
    <RouterLink class="profile-back" to="/">← Назад к каталогу</RouterLink>

    <p v-if="!profile" class="profile-missing">Такой карточки нет.</p>

    <div v-else class="profile-body">
      <div class="profile-column">
    <section class="profile-head">
      <div
        class="profile-avatar"
        :class="{ 'profile-avatar--firm': profile.kind === 'FIRM' }"
        aria-hidden="true"
      >
        {{ initials(profile.name) }}
      </div>
      <div class="profile-main">
        <h1>{{ profile.name }}</h1>
        <p class="profile-line">{{ profileSubtitle(profile) }}</p>
        <span class="profile-badge">{{ licenseBadge(profile.license) }}</span>
        <div class="profile-spheres">
          <span v-for="sphere in profile.spheres" :key="sphere">{{ sphere }}</span>
        </div>
        <div class="profile-stats">
          <div>
            <strong>★ {{ String(profile.rating).replace('.', ',') }}</strong>
            <span>{{ reviewsLabel(profile.reviews) }}</span>
            <span class="profile-note">Только отзывы по делам, завершённым на платформе</span>
          </div>
          <div>
            <strong>{{ profile.completedCases }}</strong>
            <span>дел завершено на платформе</span>
          </div>
        </div>
      </div>
    </section>
        <section class="profile-about">
          <h2>О себе</h2>
          <p>{{ profile.description }}</p>
        </section>
        <section class="profile-reviews" aria-label="Отзывы">
          <div class="profile-reviews-head">
            <h2>Отзывы</h2>
            <p>Только отзывы клиентов по делам, завершённым на платформе. Один отзыв на дело.</p>
          </div>
          <p class="profile-reviews-empty">Список отзывов появится в задаче S5-FE-01.</p>
        </section>
      </div>

      <aside class="profile-contacts" aria-label="Контакты">
        <h2>Контакты</h2>
        <dl>
          <dt>Телефон</dt>
          <dd><a :href="`tel:${profile.phone}`">{{ profile.phone }}</a></dd>
          <dt>Email</dt>
          <dd><a :href="`mailto:${profile.email}`">{{ profile.email }}</a></dd>
          <dt>Адрес</dt>
          <dd>{{ profile.address }}</dd>
          <dt>Сайт</dt>
          <dd><a :href="profile.site">{{ siteLabel(profile.site) }}</a></dd>
        </dl>
        <p class="profile-chat">
          Свяжитесь с юристом напрямую. Чат появится, когда юрист добавит вас в дело по коду клиента.
        </p>
      </aside>
    </div>
  </main>
</template>

<style scoped>
.profile-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: 24px 24px 40px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.profile-back {
  font-size: 14px;
  font-weight: 500;
  color: var(--color-primary);
  text-decoration: none;
}

.profile-missing {
  margin: 0;
  color: var(--color-muted);
}

.profile-head {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
  padding: 24px;
  background: var(--color-surface);
  border: 1px solid var(--color-line);
  border-radius: 12px;
}

.profile-avatar {
  width: 120px;
  height: 120px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--color-surface-muted);
  color: var(--color-ink-secondary);
  font-size: 28px;
  font-weight: 700;
}

.profile-avatar--firm {
  border-radius: 16px;
}

.profile-main {
  flex: 1 1 320px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

h1 {
  margin: 0;
  font-size: 28px;
  font-weight: 700;
  color: var(--color-ink);
}

.profile-line,
.profile-stats span,
.profile-note {
  margin: 0;
  font-size: 13px;
  color: var(--color-muted);
}

.profile-line {
  font-size: 15px;
}

.profile-badge {
  align-self: flex-start;
  padding: 4px 12px;
  border-radius: 999px;
  background: var(--color-primary-soft);
  color: var(--color-primary-hover);
  font-size: 13px;
  font-weight: 600;
}

.profile-spheres {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.profile-spheres span {
  padding: 4px 10px;
  border-radius: 6px;
  background: var(--color-surface-muted);
  color: var(--color-ink-secondary);
  font-size: 13px;
}

.profile-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  padding-top: 6px;
}

.profile-stats div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.profile-stats strong {
  font-size: 22px;
  color: var(--color-ink);
}

.profile-note {
  max-width: 280px;
}

.profile-body {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
  align-items: flex-start;
}

.profile-column {
  flex: 999 1 560px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.profile-about,
.profile-contacts {
  background: var(--color-surface);
  border: 1px solid var(--color-line);
  border-radius: 12px;
}

.profile-about {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 24px;
}

.profile-about h2,
.profile-contacts h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: var(--color-ink);
}

.profile-about p {
  margin: 0;
  font-size: 15px;
  line-height: 1.55;
  color: var(--color-ink-secondary);
}

.profile-contacts {
  flex: 1 1 280px;
  max-width: 360px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 20px;
}

.profile-contacts dl {
  margin: 0;
  display: grid;
  grid-template-columns: 80px minmax(0, 1fr);
  gap: 10px 12px;
  font-size: 14px;
}

.profile-contacts dt {
  color: var(--color-muted);
}

.profile-contacts dd {
  margin: 0;
  color: var(--color-ink);
}

.profile-contacts a {
  color: var(--color-primary);
}

.profile-chat {
  margin: 0;
  padding: 12px;
  background: var(--color-surface-page);
  border-radius: 8px;
  font-size: 13px;
  line-height: 1.45;
  color: var(--color-ink-secondary);
}

.profile-reviews {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 24px;
  background: var(--color-surface);
  border: 1px solid var(--color-line);
  border-radius: 12px;
}

.profile-reviews-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px 12px;
}

.profile-reviews h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: var(--color-ink);
}

.profile-reviews-head p,
.profile-reviews-empty {
  margin: 0;
  font-size: 13px;
  color: var(--color-muted);
}

.profile-reviews-empty {
  font-size: 14px;
}
</style>
