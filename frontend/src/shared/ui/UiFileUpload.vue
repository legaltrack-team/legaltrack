<script setup lang="ts">
import { computed, ref, useId } from 'vue'

import UiButton from './UiButton.vue'

const model = defineModel<File | null>({ default: null })

const props = withDefaults(
  defineProps<{
    label?: string
    buttonLabel?: string
    name?: string
    accept?: string
    maxSize?: number
    hint?: string
    disabled?: boolean
    error?: string
    id?: string
  }>(),
  {
    label: '',
    buttonLabel: 'Загрузить',
    accept: '.pdf,.jpg,.jpeg,.png,.docx',
    maxSize: 20 * 1024 * 1024,
    hint: 'PDF, JPG, PNG или DOCX, до 20 МБ',
    disabled: false,
    error: '',
  },
)

const autoId = useId()
const inputId = props.id ?? autoId
const errorId = `${inputId}-error`
const hintId = `${inputId}-hint`
const inputRef = ref<HTMLInputElement | null>(null)
const localError = ref('')

const message = computed(() => props.error || localError.value)

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} КБ`
  const mb = bytes / (1024 * 1024)
  return `${mb.toFixed(mb >= 10 ? 0 : 1)} МБ`
}

function isAllowed(file: File) {
  const rules = props.accept
    .split(',')
    .map((rule) => rule.trim().toLowerCase())
    .filter(Boolean)
  if (rules.length === 0) return true
  const name = file.name.toLowerCase()
  const mime = file.type.toLowerCase()
  return rules.some((rule) => {
    if (rule.startsWith('.')) return name.endsWith(rule)
    if (rule.endsWith('/*')) return mime.startsWith(rule.slice(0, -1))
    return mime === rule
  })
}

function onChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0] ?? null
  if (!file) return
  if (!isAllowed(file)) {
    localError.value = 'Этот тип файла загружать нельзя'
    model.value = null
    input.value = ''
    return
  }
  if (file.size > props.maxSize) {
    localError.value = `Файл больше ${formatSize(props.maxSize)}`
    model.value = null
    input.value = ''
    return
  }
  localError.value = ''
  model.value = file
}

function pick() {
  inputRef.value?.click()
}

function clear() {
  model.value = null
  localError.value = ''
  if (inputRef.value) inputRef.value.value = ''
}
</script>

<template>
  <div class="flex w-full flex-col items-start gap-1.5">
    <label v-if="label" :for="inputId" class="text-[13px] text-muted">{{ label }}</label>
    <input
      :id="inputId"
      ref="inputRef"
      type="file"
      class="sr-only"
      tabindex="-1"
      :name="name"
      :accept="accept"
      :disabled="disabled"
      :aria-invalid="message ? true : undefined"
      :aria-describedby="message ? `${hintId} ${errorId}` : hintId"
      @change="onChange"
    />
    <UiButton :label="buttonLabel" variant="secondary" :disabled="disabled" @click="pick" />
    <p v-if="model" class="flex w-full items-center justify-between gap-3 text-sm text-ink">
      <span class="min-w-0 truncate">{{ model.name }}</span>
      <button
        type="button"
        class="shrink-0 text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        :disabled="disabled"
        @click="clear"
      >
        Убрать
      </button>
    </p>
    <p :id="hintId" class="text-[13px] text-muted">{{ hint }}</p>
    <p v-if="message" :id="errorId" class="text-[13px] text-danger">{{ message }}</p>
  </div>
</template>