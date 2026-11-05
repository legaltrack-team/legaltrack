import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'

import UiField from './UiField.vue'
import UiForm, { type FormError } from './UiForm.vue'
import UiSelect from './UiSelect.vue'

const options = [
  { value: 'civil', label: 'Гражданское' },
  { value: 'family', label: 'Семейное' },
]

const meta = {
  title: 'Shared/UiForm',
  component: UiForm,
  args: {
    submitLabel: 'Сохранить',
    errors: [] as FormError[],
    pending: false,
  },
} satisfies Meta<typeof UiForm>

export default meta
type Story = StoryObj<typeof meta>

export const Ready: Story = {
  render: (args) => ({
    components: { UiForm, UiField },
    setup() {
      const name = ref('Иванов')
      return { args, name }
    },
    template: `
      <div class="max-w-sm">
        <UiForm v-bind="args">
          <UiField v-model="name" label="Фамилия" />
        </UiForm>
      </div>
    `,
  }),
}

export const WithErrors: Story = {
  render: () => ({
    components: { UiForm, UiField, UiSelect },
    setup() {
      const email = ref('не почта')
      const sphere = ref('')
      const emailError = ref('Введите почту в формате name@example.com')
      const sphereError = ref('Выберите сферу')
      const errors = ref<FormError[]>([
        { id: 'email', message: emailError.value },
        { id: 'sphere', message: sphereError.value },
      ])

      function submit() {
        emailError.value = email.value.includes('@')
          ? ''
          : 'Введите почту в формате name@example.com'
        sphereError.value = sphere.value ? '' : 'Выберите сферу'
        errors.value = [
          emailError.value ? { id: 'email', message: emailError.value } : undefined,
          sphereError.value ? { id: 'sphere', message: sphereError.value } : undefined,
        ].filter((item): item is FormError => Boolean(item))
      }

      return { email, sphere, emailError, sphereError, errors, options, submit }
    },
    template: `
      <div class="max-w-sm">
        <UiForm :errors="errors" submit-label="Сохранить" @submit="submit">
          <UiField
            id="email"
            v-model="email"
            type="email"
            label="Эл. почта"
            :error="emailError"
          />
          <UiSelect
            id="sphere"
            v-model="sphere"
            label="Сфера"
            placeholder="Выберите"
            :options="options"
            :error="sphereError"
          />
        </UiForm>
      </div>
    `,
  }),
}

export const Pending: Story = {
  args: { pending: true, submitLabel: 'Сохраняем…' },
  render: (args) => ({
    components: { UiForm, UiField },
    setup() {
      const name = ref('Иванов')
      return { args, name }
    },
    template: `
      <div class="max-w-sm">
        <UiForm v-bind="args">
          <UiField v-model="name" label="Фамилия" />
        </UiForm>
      </div>
    `,
  }),
}