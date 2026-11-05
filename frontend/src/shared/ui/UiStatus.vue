<script setup lang="ts">
withDefaults(
  defineProps<{
    label: string
    tone?: 'primary' | 'warning' | 'muted' | 'dark' | 'outline' | 'danger'
  }>(),
  {
    tone: 'muted',
  },
)
</script>

<template>
  <span class="ui-status" :class="`is-${tone}`">{{ label }}</span>
</template>