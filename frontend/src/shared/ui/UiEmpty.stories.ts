import type { Meta, StoryObj } from '@storybook/vue3-vite'

import UiButton from './UiButton.vue'
import UiEmpty from './UiEmpty.vue'

const meta = {
  title: 'Shared/UiEmpty',
  component: UiEmpty,
  args: {
    title: 'Дел пока нет',
    description: 'Когда юрист добавит вас в дело, оно появится здесь.',
  },
} satisfies Meta<typeof UiEmpty>

export default meta
type Story = StoryObj<typeof meta>

export const Plain: Story = {}

export const WithAction: Story = {
  args: {
    title: 'Никого не нашли',
    description: 'По этому запросу в каталоге никого нет. Сбросьте фильтры или измените поиск.',
  },
  render: (args) => ({
    components: { UiEmpty, UiButton },
    setup() {
      return { args }
    },
    template: `
      <UiEmpty v-bind="args">
        <UiButton label="Сбросить фильтры" variant="secondary" />
      </UiEmpty>
    `,
  }),
}