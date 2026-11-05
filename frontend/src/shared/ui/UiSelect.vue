<script setup lang="ts">
import { useId } from 'vue'

export type SelectOption = {
  value: string
  label: string
}

const model = defineModel<string>({ default: '' })

const props = withDefaults(
  defineProps<{
    label: string
    options: SelectOption[]
    name?: string
    placeholder?: string
    disabled?: boolean
    error?: string
    id?: string
  }>(),
  {
    placeholder: '',
    disabled: false,
    error: '',
  },
)

const autoId = useId()
const selectId = props.id ?? autoId
const errorId = `${selectId}-error`
</script>

<template>
  <div class="flex w-full flex-col gap-1.5">
    <label :for="selectId" class="text-[13px] text-muted">{{ label }}</label>
    <select
      :id="selectId"
      v-model="model"
      :name="name"
      :disabled="disabled"
      :aria-invalid="error ? true : undefined"
      :aria-describedby="error ? errorId : undefined"
      class="h-11 w-full rounded-md border bg-surface px-3 text-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-muted"
      :class="[
        error ? 'border-danger' : 'border-line-strong',
        model ? 'text-ink' : 'text-muted',
      ]"
    >
      <option v-if="placeholder" value="">{{ placeholder }}</option>
      <option v-for="option in options" :key="option.value" :value="option.value">
        {{ option.label }}
      </option>
    </select>
    <p v-if="error" :id="errorId" class="text-[13px] text-danger">{{ error }}</p>
  </div>
</template>