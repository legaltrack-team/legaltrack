import type { Meta, StoryObj } from '@storybook/vue3-vite'

import UiMultiSelect from './UiMultiSelect.vue'

const options = [
  { value: 'civil', label: 'Гражданское' },
  { value: 'family', label: 'Семейное' },
  { value: 'inheritance', label: 'Наследственное' },
  { value: 'criminal', label: 'Уголовное' },
  { value: 'admin', label: 'Административное' },
  { value: 'labor', label: 'Трудовое' },
  { value: 'housing', label: 'Жилищное' },
  { value: 'commercial', label: 'Хозяйственное' },
]

const meta = {
  title: 'Shared/UiMultiSelect',
  component: UiMultiSelect,
  args: {
    label: 'Сферы',
    placeholder: 'Выберите сферы',
    options,
    modelValue: [] as string[],
    error: '',
    disabled: false,
  },
  render: (args) => ({
    components: { UiMultiSelect },
    setup() {
      return { args }
    },
    template:
      '<div class="max-w-sm pb-64"><UiMultiSelect v-bind="args" v-model="args.modelValue" /></div>',
  }),
} satisfies Meta<typeof UiMultiSelect>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Selected: Story = {
  args: { modelValue: ['civil', 'family'] },
}

export const Error: Story = {
  args: { error: 'Выберите хотя бы одну сферу' },
}

export const Disabled: Story = {
  args: { modelValue: ['inheritance'], disabled: true },
}