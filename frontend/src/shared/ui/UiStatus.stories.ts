import type { Meta, StoryObj } from '@storybook/vue3-vite'

import UiStatus from './UiStatus.vue'

const meta = {
  title: 'Shared/UiStatus',
  component: UiStatus,
  args: {
    label: 'Приостановлено',
    tone: 'muted',
  },
  argTypes: {
    tone: {
      control: 'select',
      options: ['primary', 'warning', 'muted', 'dark', 'outline', 'danger'],
    },
  },
} satisfies Meta<typeof UiStatus>

export default meta
type Story = StoryObj<typeof meta>

export const Primary: Story = {
  args: { label: 'В работе', tone: 'primary' },
}

export const Warning: Story = {
  args: { label: 'Ждём ответа', tone: 'warning' },
}

export const Muted: Story = {
  args: { label: 'Приостановлено', tone: 'muted' },
}

export const Dark: Story = {
  args: { label: 'Завершено', tone: 'dark' },
}

export const Outline: Story = {
  args: { label: 'Впереди', tone: 'outline' },
}

export const Danger: Story = {
  args: { label: 'Нужно заменить', tone: 'danger' },
}

export const All: Story = {
  render: () => ({
    components: { UiStatus },
    template: `
      <div class="stack" style="align-items: flex-start">
        <UiStatus label="В работе" tone="primary" />
        <UiStatus label="Ждём ответа" tone="warning" />
        <UiStatus label="Приостановлено" tone="muted" />
        <UiStatus label="Завершено" tone="dark" />
        <UiStatus label="Впереди" tone="outline" />
        <UiStatus label="Нужно заменить" tone="danger" />
      </div>
    `,
  }),
}