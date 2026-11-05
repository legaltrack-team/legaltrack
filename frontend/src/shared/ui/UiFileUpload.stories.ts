import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'

import UiFileUpload from './UiFileUpload.vue'

const meta = {
  title: 'Shared/UiFileUpload',
  component: UiFileUpload,
  args: {
    label: 'Документ',
    buttonLabel: 'Загрузить',
    modelValue: null,
    error: '',
    disabled: false,
  },
  render: (args) => ({
    components: { UiFileUpload },
    setup() {
      return { args }
    },
    template:
      '<div class="max-w-sm"><UiFileUpload v-bind="args" v-model="args.modelValue" /></div>',
  }),
} satisfies Meta<typeof UiFileUpload>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Selected: Story = {
  render: () => ({
    components: { UiFileUpload },
    setup() {
      const model = ref(
        new File([new Uint8Array(24_000)], 'паспорт_клиента.pdf', {
          type: 'application/pdf',
        }),
      )
      return { model }
    },
    template: '<div class="max-w-sm"><UiFileUpload v-model="model" label="Документ" /></div>',
  }),
}

export const Error: Story = {
  args: { error: 'Файл больше 20 МБ' },
}

export const Disabled: Story = {
  args: { disabled: true },
}