import type { Meta, StoryObj } from '@storybook/vue3-vite'

import UiField from './UiField.vue'

const meta = {
  title: 'Shared/UiField',
  component: UiField,
  args: {
    label: 'Фамилия',
    placeholder: 'Иванов',
    modelValue: '',
    error: '',
    disabled: false,
    type: 'text',
  },
  render: (args) => ({
    components: { UiField },
    setup() {
      return { args }
    },
    template:
      '<div class="max-w-sm"><UiField v-bind="args" v-model="args.modelValue" /></div>',
  }),
} satisfies Meta<typeof UiField>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Filled: Story = {
  args: { modelValue: 'Иванов' },
}

export const Error: Story = {
  args: {
    label: 'Эл. почта',
    type: 'email',
    modelValue: 'не почта',
    error: 'Введите почту в формате name@example.com',
  },
}

export const Disabled: Story = {
  args: {
    label: 'УНП',
    modelValue: '123456789',
    disabled: true,
  },
}