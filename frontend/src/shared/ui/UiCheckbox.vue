<script setup lang="ts">
import { useId } from 'vue'

const model = defineModel<boolean>({ default: false })

const props = withDefaults(
  defineProps<{
    label?: string
    name?: string
    disabled?: boolean
    id?: string
  }>(),
  {
    label: '',
    disabled: false,
  },
)

const autoId = useId()
const inputId = props.id ?? autoId
</script>

<template>
  <label
    :for="inputId"
    class="inline-flex items-start gap-2.5 text-sm"
    :class="disabled ? 'cursor-not-allowed text-muted' : 'cursor-pointer text-ink'"
  >
    <input
      :id="inputId"
      v-model="model"
      type="checkbox"
      :name="name"
      :disabled="disabled"
      class="mt-0.5 h-[18px] w-[18px] shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed"
    />
    <slot>{{ label }}</slot>
  </label>
</template>