import type { Meta, StoryObj } from '@storybook/vue3-vite'

import UiButton from './UiButton.vue'

const meta = {
  title: 'Shared/UiButton',
  component: UiButton,
  args: {
    label: 'Кнопка',
  },
} satisfies Meta<typeof UiButton>

export default meta
type Story = StoryObj<typeof meta>

export const Primary: Story = {}
