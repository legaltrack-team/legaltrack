import type { Meta, StoryObj } from '@storybook/vue3-vite'

import UiSelect from './UiSelect.vue'

const options = [
  { value: 'rating', label: 'По рейтингу' },
  { value: 'cases', label: 'По завершённым делам' },
  { value: 'new', label: 'Сначала новые' },
]

const meta = {
  title: 'Shared/UiSelect',
  component: UiSelect,
  args: {
    label: 'Сортировка',
    placeholder: 'Выберите',
    options,
    modelValue: '',
    error: '',
    disabled: false,
  },
  render: (args) => ({
    components: { UiSelect },
    setup() {
      return { args }
    },
    template:
      '<div class="max-w-sm"><UiSelect v-bind="args" v-model="args.modelValue" /></div>',
  }),
} satisfies Meta<typeof UiSelect>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Selected: Story = {
  args: { modelValue: 'rating' },   
}

export const Error: Story = {
  args: {
    label: 'Юрист',
    placeholder: 'Выберите юриста',
    error: 'Выберите юриста',
  },
}

export const Disabled: Story = {
  args: { modelValue: 'cases', disabled: true },
}