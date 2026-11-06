<script setup lang="ts">
import UiButton from './UiButton.vue'

export type FormError = {
  id?: string
  message: string
}

withDefaults(
  defineProps<{
    errors?: FormError[]
    submitLabel?: string
    pending?: boolean
    disabled?: boolean
  }>(),
  {
    errors: () => [],
    submitLabel: 'Сохранить',
    pending: false,
    disabled: false,
  },
)

const emit = defineEmits<{
  submit: []
}>()

function onSubmit(event: Event) {
  event.preventDefault()
  emit('submit')
}

function focusField(id: string) {
  document.getElementById(id)?.focus()
}
</script>

<template>
  <form class="stack w-full" novalidate @submit="onSubmit">
    <div
      v-if="errors.length"
      role="alert"
      class="rounded-md border-2 border-danger bg-surface px-4 py-3"
    >
      <p class="text-sm font-semibold text-danger">Проверьте поля</p>
      <ul class="mt-2 flex flex-col gap-1">
        <li v-for="(item, index) in errors" :key="`${item.message}-${index}`">
          <button
            v-if="item.id"
            type="button"
            class="text-left text-sm text-ink underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            @click="focusField(item.id)"
          >
            {{ item.message }}
          </button>
          <span v-else class="text-sm text-ink">{{ item.message }}</span>
        </li>
      </ul>
    </div>

    <div class="stack">
      <slot />
    </div>

    <UiButton class="w-full" type="submit" :label="submitLabel" :disabled="pending || disabled" />
  </form>
</template>