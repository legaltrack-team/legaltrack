<script setup lang="ts">
defineProps<{
  label: string
}>()
</script>

<template>
  <button type="button" class="rounded-md bg-primary px-4 py-2 text-white">
    {{ label }}
  </button>
</template>
