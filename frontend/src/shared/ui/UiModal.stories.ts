import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'

import UiButton from './UiButton.vue'
import UiModal from './UiModal.vue'

const meta = {
  title: 'Shared/UiModal',
  component: UiModal,
  args: {
    title: 'Уволить работника',
    wide: false,
    modelValue: false,
  },
} satisfies Meta<typeof UiModal>

export default meta
type Story = StoryObj<typeof meta>

export const Closed: Story = {
  render: () => ({
    components: { UiModal, UiButton },
    setup() {
      const open = ref(false)
      return { open }
    },
    template: `
      <div>
        <UiButton label="Открыть" @click="open = true" />
        <UiModal v-model="open" title="Уволить работника">
          <p style="margin: 0">Активные дела вернутся в очередь «Ожидают распределения», чаты станут только для чтения.</p>
          <template #footer>
            <UiButton label="Отмена" variant="secondary" @click="open = false" />
            <UiButton label="Уволить" variant="danger" @click="open = false" />
          </template>
        </UiModal>
      </div>
    `,
  }),
}

export const Open: Story = {
  render: () => ({
    components: { UiModal, UiButton },
    setup() {
      const open = ref(true)
      return { open }
    },
    template: `
      <UiModal v-model="open" title="Уволить работника">
        <p style="margin: 0">Активные дела вернутся в очередь «Ожидают распределения», чаты станут только для чтения.</p>
        <template #footer>
          <UiButton label="Отмена" variant="secondary" @click="open = false" />
          <UiButton label="Уволить" variant="danger" @click="open = false" />
        </template>
      </UiModal>
    `,
  }),
}