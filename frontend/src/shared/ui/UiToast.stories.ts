import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'

import UiButton from './UiButton.vue'
import UiToast from './UiToast.vue'

const meta = {
  title: 'Shared/UiToast',
  component: UiToast,
  args: {
    message: 'Изменения сохранены',
    tone: 'info',
    duration: 5000,
    modelValue: false,
  },
} satisfies Meta<typeof UiToast>

export default meta
type Story = StoryObj<typeof meta>

export const Info: Story = {
  render: () => ({
    components: { UiToast, UiButton },
    setup() {
      const open = ref(false)
      return { open }
    },
    template: `
      <div>
        <UiButton label="Сохранить" @click="open = true" />
        <UiToast v-model="open" message="Изменения сохранены" />
      </div>
    `,
  }),
}

export const Warning: Story = {
  render: () => ({
    components: { UiToast },
    setup() {
      const open = ref(true)
      return { open }
    },
    template: `
      <UiToast v-model="open" tone="warning" :duration="0" message="Файл ещё на проверке у юриста" />
    `,
  }),
}

export const Danger: Story = {
  render: () => ({
    components: { UiToast },
    setup() {
      const open = ref(true)
      return { open }
    },
    template: `
      <UiToast v-model="open" tone="danger" :duration="0" message="Не удалось сохранить изменения" />
    `,
  }),
}