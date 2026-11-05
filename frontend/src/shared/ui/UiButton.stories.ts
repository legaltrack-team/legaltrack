import type { Meta, StoryObj } from '@storybook/vue3-vite'

import UiButton from './UiButton.vue'

const meta = {
  title: 'Shared/UiButton',
  component: UiButton,
  args: {
    label: 'Кнопка',
    variant: 'primary',
    disabled: false,
  },
  argTypes: {
    variant: {
      control: 'select',
      options: ['primary', 'secondary', 'danger'],
    },
  },
} satisfies Meta<typeof UiButton>

export default meta
type Story = StoryObj<typeof meta>

export const Primary: Story = {
  args: { variant: 'primary', label: 'Сохранить' },
}

export const Secondary: Story = {
  args: { variant: 'secondary', label: 'Отмена' },
}

export const Danger: Story = {
  args: { variant: 'danger', label: 'Уволить' },
}

export const Disabled: Story = {
  args: { disabled: true, label: 'Недоступно' },
}