<script setup lang="ts">
defineProps<{
  title: string
  description?: string
}>()
</script>

<template>
  <div class="ui-empty">
    <p class="ui-empty-title">{{ title }}</p>
    <p v-if="description" class="ui-empty-text">{{ description }}</p>
    <div v-if="$slots.default" class="ui-empty-action">
      <slot />
    </div>
  </div>
</template>