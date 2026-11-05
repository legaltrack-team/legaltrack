import type { Meta, StoryObj } from '@storybook/vue3-vite'

import UiCheckbox from './UiCheckbox.vue'

const meta = {
  title: 'Shared/UiCheckbox',
  component: UiCheckbox,
  args: {
    label: 'Наследственное',    
    modelValue: false,
    disabled: false,
  },
  render: (args) => ({
    components: { UiCheckbox },
    setup() {
      return { args }
    },
    template: '<UiCheckbox v-bind="args" v-model="args.modelValue" />',
  }),
} satisfies Meta<typeof UiCheckbox>

export default meta
type Story = StoryObj<typeof meta>

export const Unchecked: Story = {}

export const Checked: Story = {
  args: { modelValue: true },
}

export const Disabled: Story = {
  args: { modelValue: true, disabled: true },
}