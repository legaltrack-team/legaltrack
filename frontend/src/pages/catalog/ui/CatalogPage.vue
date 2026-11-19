<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'

import {
  catalogExtra,
  filterCatalog,
  kindLabel,
  licenseBadge,
  pageCount,
  pageOf,
  reviewsLabel,
  sampleCatalog,
  spheres,
  type CatalogKind,
  type CatalogSort,
} from '../model/catalog'

const query = ref('')
const lawyers = ref(true)
const firms = ref(true)
const selectedSpheres = ref<string[]>([])
const sort = ref<CatalogSort>('rating')
const page = ref(1)

const kinds = computed(() => {
  const list: CatalogKind[] = []
  if (lawyers.value) list.push('PRIVATE_LAWYER')
  if (firms.value) list.push('FIRM')
  return list
})

const found = computed(() =>
  filterCatalog(sampleCatalog(), query.value, kinds.value, selectedSpheres.value, sort.value),
)
const pages = computed(() => pageCount(found.value.length))
const visible = computed(() => pageOf(found.value, page.value))

watch([query, lawyers, firms, selectedSpheres, sort], () => {
  page.value = 1
})

function toggleSphere(sphere: string) {
  selectedSpheres.value = selectedSpheres.value.includes(sphere)
    ? selectedSpheres.value.filter((item) => item !== sphere)
    : [...selectedSpheres.value, sphere]
}

function reset() {
  query.value = ''
  lawyers.value = true
  firms.value = true
  selectedSpheres.value = []
  sort.value = 'rating'
  page.value = 1
}
</script>

<template>
  <main class="catalog-page">
    <div class="catalog-toolbar">
      <h1>Юристы и конторы</h1>
      <label class="catalog-search">
        Поиск по имени или названию
        <input v-model="query" type="search" placeholder="Например, Иванов" />
      </label>
      <label class="catalog-sort">
        Сортировка
        <select v-model="sort">
          <option value="rating">По рейтингу</option>
          <option value="completed">По завершённым делам</option>
          <option value="newest">Сначала новые</option>
        </select>
      </label>
    </div>

    <div class="catalog-layout">
      <aside class="catalog-filters" aria-label="Фильтры">
        <fieldset>
          <legend>Тип</legend>
          <label><input v-model="lawyers" type="checkbox" /> Частные юристы</label>
          <label><input v-model="firms" type="checkbox" /> Конторы</label>
        </fieldset>
        <fieldset>
          <legend>Сферы права</legend>
          <label v-for="sphere in spheres" :key="sphere">
            <input
              type="checkbox"
              :checked="selectedSpheres.includes(sphere)"
              @change="toggleSphere(sphere)"
            />
            {{ sphere }}
          </label>
        </fieldset>
        <button type="button" @click="reset">Сбросить фильтры</button>
      </aside>

      <section class="catalog-results" aria-label="Результаты">
        <p class="catalog-count">Найдено: {{ found.length }}</p>
        <p v-if="found.length === 0" class="catalog-empty">
          Никого не нашли. Измените поиск или сбросьте фильтры.
        </p>
        <ul v-else class="catalog-grid">
          <li v-for="item in visible" :key="item.id">
            <RouterLink
              class="catalog-card"
              :to="item.kind === 'FIRM' ? `/firms/${item.id}` : `/lawyers/${item.id}`"
            >
            <div class="catalog-person">
              <div
                class="catalog-photo"
                :class="{ 'catalog-photo--firm': item.kind === 'FIRM' }"
                aria-hidden="true"
              ></div>
              <div>
                <h2>{{ item.name }}</h2>
                <p>{{ kindLabel(item.kind) }}</p>
              </div>
            </div>
            <span class="catalog-badge">{{ licenseBadge(item.license) }}</span>
            <div class="catalog-spheres">
              <span v-for="sphere in item.spheres" :key="sphere">{{ sphere }}</span>
            </div>
            <div class="catalog-meta">
              <span><b>★ {{ item.rating }}</b> · {{ reviewsLabel(item.reviews) }}</span>
              <span>Завершено дел: {{ item.completedCases }}</span>
              <span>{{ catalogExtra(item) }}</span>
            </div>
            </RouterLink>
          </li>
        </ul>
        <nav v-if="pages > 1" class="catalog-pages" aria-label="Страницы">
          <button
            v-for="number in pages"
            :key="number"
            type="button"
            :aria-current="number === page ? 'page' : undefined"
            :class="{ 'catalog-pages--current': number === page }"
            @click="page = number"
          >
            {{ number }}
          </button>
        </nav>
      </section>
    </div>
    <p class="catalog-disclaimer">
        Каталог носит справочный характер. Платформа не оказывает юридических услуг и не отвечает за их
        качество. Написать юристу можно по контактам в его профиле.
    </p>
  </main>
</template>

<style scoped>
.catalog-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: 28px 24px 40px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.catalog-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 12px 16px;
}

h1 {
  margin: 0;
  flex: 1 1 280px;
  font-size: 28px;
  font-weight: 700;
  color: var(--color-ink);
}

.catalog-search,
.catalog-sort {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  color: var(--color-muted);
}

.catalog-search {
  flex: 2 1 360px;
}

.catalog-sort {
  flex: 1 1 200px;
}

input,
select,
.catalog-filters button,
.catalog-pages button {
  min-height: 44px;
  border: 1px solid var(--color-line-strong);
  border-radius: 8px;
  background: var(--color-surface);
  color: var(--color-ink);
  font: inherit;
  font-size: 15px;
}

input {
  padding: 0 12px;
}

select {
  padding: 0 10px;
}

.catalog-layout {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
  align-items: flex-start;
}

.catalog-filters {
  flex: 1 1 220px;
  max-width: 280px;
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 18px;
  background: var(--color-surface);
  border: 1px solid var(--color-line);
  border-radius: 12px;
}

fieldset {
  margin: 0;
  padding: 0;
  border: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

legend {
  margin-bottom: 8px;
  font-size: 14px;
  font-weight: 700;
  color: var(--color-ink);
}

.catalog-filters label {
  display: flex;
  gap: 10px;
  align-items: center;
  font-size: 14px;
  color: var(--color-ink);
}

.catalog-filters input[type='checkbox'] {
  width: 18px;
  height: 18px;
  min-height: 0;
}

.catalog-filters button {
  height: 40px;
  min-height: 40px;
  border-color: var(--color-line);
  font-size: 14px;
  cursor: pointer;
}

.catalog-results {
  flex: 999 1 560px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.catalog-count,
.catalog-empty {
  margin: 0;
  font-size: 14px;
  color: var(--color-muted);
}

.catalog-grid {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}

.catalog-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  background: var(--color-surface);
  border: 1px solid var(--color-line);
  border-radius: 12px;
  color: var(--color-ink);
  text-decoration: none;
}

.catalog-person {
  display: flex;
  gap: 12px;
  align-items: center;
}

.catalog-photo {
  width: 56px;
  height: 56px;
  flex: none;
  border-radius: 50%;
  background: var(--color-surface-muted);
}

.catalog-photo--firm {
  border-radius: 10px;
}

.catalog-person h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
}

.catalog-person p {
  margin: 2px 0 0;
  font-size: 13px;
  color: var(--color-muted);
}

.catalog-badge {
  align-self: flex-start;
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--color-primary-soft);
  color: var(--color-primary-hover);
  font-size: 12px;
  font-weight: 600;
}

.catalog-spheres {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.catalog-spheres span {
  padding: 3px 8px;
  border-radius: 6px;
  background: var(--color-surface-muted);
  color: var(--color-ink-secondary);
  font-size: 12px;
}

.catalog-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  padding-top: 10px;
  border-top: 1px solid var(--color-line-divider);
  font-size: 13px;
  color: var(--color-ink-secondary);
}

.catalog-meta b {
  color: var(--color-ink);
}

.catalog-pages {
  display: flex;
  gap: 6px;
  justify-content: center;
  padding-top: 8px;
}

.catalog-pages button {
  min-width: 44px;
  border-color: var(--color-line);
  cursor: pointer;
}

.catalog-pages--current {
  border: 0;
  background: var(--color-ink);
  color: #fff;
  font-weight: 600;
}

.catalog-disclaimer {
  margin: 8px 0 0;
  padding: 14px 16px;
  background: var(--color-surface-muted);
  border-radius: 8px;
  font-size: 13px;
  color: var(--color-ink-secondary);
}

@media (max-width: 720px) {
  .catalog-page {
    padding: 20px 16px 32px;
  }

  h1,
  .catalog-search,
  .catalog-sort,
  .catalog-filters,
  .catalog-results {
    flex: 1 1 100%;
    max-width: none;
  }

  .catalog-search input,
  .catalog-sort select {
    width: 100%;
    box-sizing: border-box;
  }
}
</style>