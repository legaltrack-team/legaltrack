<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'

const open = defineModel<boolean>({ default: false })

const props = withDefaults(
  defineProps<{
    message: string
    tone?: 'info' | 'warning' | 'danger'
    duration?: number
  }>(),
  {
    tone: 'info',
    duration: 5000,
  },
)

const paused = ref(false)
let timer = 0

function clearTimer() {
  window.clearTimeout(timer)
  timer = 0
}

function schedule() {
  clearTimer()
  if (!open.value || paused.value || props.duration <= 0) return
  timer = window.setTimeout(() => {
    open.value = false
  }, props.duration)
}

function close() {
  open.value = false
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    close()
  }
}

watch(
  open,
  (isOpen) => {
    if (isOpen) {
      document.addEventListener('keydown', onKeydown)
      schedule()
      return
    }
    document.removeEventListener('keydown', onKeydown)
    clearTimer()
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown)
  clearTimer()
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="ui-toast"
      :class="tone === 'info' ? undefined : `is-${tone}`"
      :role="tone === 'danger' ? 'alert' : 'status'"
      @mouseenter="paused = true; schedule()"
      @mouseleave="paused = false; schedule()"
      @focusin="paused = true; schedule()"
      @focusout="paused = false; schedule()"
    >
      <p class="ui-toast-text">{{ message }}</p>
      <button type="button" class="ui-toast-close" aria-label="Закрыть" @click="close">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  </Teleport>
</template>