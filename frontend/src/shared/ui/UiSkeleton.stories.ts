import type { Meta, StoryObj } from '@storybook/vue3-vite'

import UiSkeleton from './UiSkeleton.vue'

const meta = {
  title: 'Shared/UiSkeleton',
  component: UiSkeleton,
  args: {
    shape: 'line',
    width: '100%',
    height: '',
  },
} satisfies Meta<typeof UiSkeleton>

export default meta
type Story = StoryObj<typeof meta>

export const Line: Story = {}

export const Block: Story = {
  args: { shape: 'block' },
}

export const Circle: Story = {
  args: { shape: 'circle', width: '40px' },
}

export const Card: Story = {
  render: () => ({
    components: { UiSkeleton },
    template: `
      <div
        role="status"
        aria-busy="true"
        style="display: flex; flex-direction: column; gap: 12px; max-width: 360px; padding: 16px; background: #fff; border: 1px solid #d0d7de; border-radius: 12px"
      >
        <span class="ui-sr">Загрузка</span>
        <div style="display: flex; align-items: center; gap: 12px">
          <UiSkeleton shape="circle" width="40px" />
          <div style="flex: 1; display: flex; flex-direction: column; gap: 8px">
            <UiSkeleton width="70%" />
            <UiSkeleton width="40%" />
          </div>
        </div>
        <UiSkeleton shape="block" />
      </div>
    `,
  }),
}