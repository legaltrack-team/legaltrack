<script setup lang="ts">
import { useId } from 'vue'

const model = defineModel<string>({ default: '' })

const props = withDefaults(
  defineProps<{
    label: string
    type?: 'text' | 'email' | 'password' | 'search' | 'tel' | 'number'
    name?: string
    placeholder?: string
    disabled?: boolean
    error?: string
    id?: string
    inputMode?: 'text' | 'numeric'
    autocomplete?: string
    maxlength?: number
  }>(),
  {
    type: 'text',
    placeholder: '',
    disabled: false,
    error: '',
  },
)

const autoId = useId()
const inputId = props.id ?? autoId
const errorId = `${inputId}-error`
</script>

<template>
  <div class="flex w-full flex-col gap-1.5">
    <label :for="inputId" class="text-[13px] text-muted">{{ label }}</label>
    <input
      :id="inputId"
      v-model="model"
      :type="type"
      :name="name"
      :placeholder="placeholder || undefined"
      :disabled="disabled"
      :aria-invalid="error ? true : undefined"
      :aria-describedby="error ? errorId : undefined"
      class="h-11 w-full rounded-md border bg-surface px-3 text-sm text-ink outline-none placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-muted"
      :class="error ? 'border-danger' : 'border-line-strong'"
      :inputmode="inputMode"
      :autocomplete="autocomplete || undefined"
      :maxlength="maxlength || undefined"
    />
    <p v-if="error" :id="errorId" class="text-[13px] text-danger">{{ error }}</p>
  </div>
</template>