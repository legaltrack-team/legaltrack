<script setup lang="ts">
withDefaults(
  defineProps<{
    shape?: 'line' | 'block' | 'circle'
    width?: string
    height?: string
  }>(),
  {
    shape: 'line',
    width: '100%',
    height: '',
  },
)
</script>

<template>
  <span
    class="ui-skeleton"
    :class="`is-${shape}`"
    :style="{ width, height: height || undefined }"
    aria-hidden="true"
  />
</template>