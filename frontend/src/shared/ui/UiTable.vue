<script setup lang="ts">
export type TableColumn = {
  key: string
  label: string
  align?: 'left' | 'right'
}

withDefaults(
  defineProps<{
    columns: TableColumn[]
    rows: Record<string, string>[]
    caption?: string
    empty?: string
  }>(),
  {
    caption: '',
    empty: 'Нет записей',
  },
)
</script>

<template>
  <div class="ui-table-wrap">
    <table class="ui-table">
      <caption v-if="caption" class="sr-only">{{ caption }}</caption>
      <thead>
        <tr>
          <th
            v-for="column in columns"
            :key="column.key"
            scope="col"
            :class="{ 'is-right': column.align === 'right' }"
          >
            {{ column.label }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="rows.length === 0">
          <td :colspan="columns.length">{{ empty }}</td>
        </tr>
        <tr v-for="(row, index) in rows" :key="index">
          <td
            v-for="column in columns"
            :key="column.key"
            :class="{ 'is-right': column.align === 'right' }"
          >
            <slot name="cell" :row="row" :column="column" :value="row[column.key] ?? ''">
              {{ row[column.key] }}
            </slot>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>