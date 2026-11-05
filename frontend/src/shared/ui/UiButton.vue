<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    label: string
    variant?: 'primary' | 'secondary' | 'danger'
    type?: 'button' | 'submit' | 'reset'
    disabled?: boolean
  }>(),
  {
    variant: 'primary',
    type: 'button',
    disabled: false,
  },
)

const variantClass = {
  primary: 'bg-primary text-white hover:bg-primary-hover focus-visible:outline-primary',
  secondary:
    'border border-line bg-surface text-ink hover:bg-surface-muted focus-visible:outline-primary',
  danger: 'bg-danger text-white hover:brightness-95 focus-visible:outline-danger',
} as const
</script>

<template>
  <button
    :type="type"
    :disabled="disabled"
    class="inline-flex h-11 cursor-pointer items-center justify-center rounded-md px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
    :class="variantClass[props.variant]"
  >
    {{ label }}
  </button>
</template>