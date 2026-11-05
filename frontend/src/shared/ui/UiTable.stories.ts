import type { Meta, StoryObj } from '@storybook/vue3-vite'

import UiTable from './UiTable.vue'

const columns = [
  { key: 'name', label: 'Работник' },
  { key: 'check', label: 'Проверка' },
  { key: 'active', label: 'Активные', align: 'right' as const },
  { key: 'done', label: 'Завершено', align: 'right' as const },
  { key: 'rating', label: 'Оценка', align: 'right' as const },
]

const rows = [
  {
    name: 'Иванова Мария',
    check: 'Лицензия проверена',
    active: '3',
    done: '12',
    rating: '4.8',
  },
  {
    name: 'Петров Алексей',
    check: 'На проверке',
    active: '1',
    done: '4',
    rating: '—',
  },
]

const meta = {
  title: 'Shared/UiTable',
  component: UiTable,
  args: {
    columns,
    rows,
    caption: 'Работники',
    empty: 'Нет записей',
  },
} satisfies Meta<typeof UiTable>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Empty: Story = {
  args: { rows: [] },
}