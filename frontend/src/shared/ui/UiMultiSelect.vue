<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId } from 'vue'

import type { SelectOption } from './UiSelect.vue'

const model = defineModel<string[]>({ default: () => [] })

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
const listId = `${selectId}-list`
const errorId = `${selectId}-error`

const root = ref<HTMLElement | null>(null)
const triggerRef = ref<HTMLButtonElement | null>(null)
const optionRefs = ref<HTMLElement[]>([])
const open = ref(false)
const activeIndex = ref(0)

const summary = computed(() =>
  props.options
    .filter((option) => model.value.includes(option.value))
    .map((option) => option.label)
    .join(', '),
)

function isSelected(value: string) {
  return model.value.includes(value)
}

function toggleValue(value: string) {
  model.value = isSelected(value)
    ? model.value.filter((item) => item !== value)
    : [...model.value, value]
}

function setOptionRef(element: unknown, index: number) {
  if (element instanceof HTMLElement) optionRefs.value[index] = element
}

function openList() {
  if (props.disabled) return
  open.value = true
  const selectedIndex = props.options.findIndex((option) => isSelected(option.value))
  activeIndex.value = selectedIndex >= 0 ? selectedIndex : 0
  nextTick(() => optionRefs.value[activeIndex.value]?.focus())
}

function closeList() {
  open.value = false
  triggerRef.value?.focus()
}

function toggleOpen() {
  if (props.disabled) return
  if (open.value) {
    open.value = false
    return
  }
  openList()
}

function onTriggerKeydown(event: KeyboardEvent) {
  if (props.disabled) return
  if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    openList()
  }
}

function onOptionKeydown(event: KeyboardEvent, index: number) {
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    const next = Math.min(index + 1, props.options.length - 1)
    activeIndex.value = next
    optionRefs.value[next]?.focus()
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    const next = Math.max(index - 1, 0)
    activeIndex.value = next
    optionRefs.value[next]?.focus()
  } else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    const option = props.options[index]
    if (option) toggleValue(option.value)
  } else if (event.key === 'Escape') {
    event.preventDefault()
    closeList()
  }
}

function onPointerDown(event: PointerEvent) {
  if (!root.value?.contains(event.target as Node)) open.value = false
}

onMounted(() => document.addEventListener('pointerdown', onPointerDown))
onBeforeUnmount(() => document.removeEventListener('pointerdown', onPointerDown))
</script>

<template>
  <div ref="root" class="relative flex w-full flex-col gap-1.5">
    <span :id="`${selectId}-label`" class="text-[13px] text-muted">{{ label }}</span>
    <button
      :id="selectId"
      ref="triggerRef"
      type="button"
      :disabled="disabled"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :aria-controls="listId"
      :aria-labelledby="`${selectId}-label`"
      :aria-invalid="error ? true : undefined"
      :aria-describedby="error ? errorId : undefined"
      class="inline-flex h-11 w-full items-center rounded-md border bg-surface px-3 text-left text-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-muted"
      :class="[
        error ? 'border-danger' : 'border-line-strong',
        summary ? 'text-ink' : 'text-muted',
      ]"
      @click="toggleOpen"
      @keydown="onTriggerKeydown"
    >
      <span class="truncate">{{ summary || placeholder }}</span>
    </button>

    <input
      v-for="value in model"
      :key="value"
      type="hidden"
      :name="name"
      :value="value"
    />

    <ul
      v-if="open"
      :id="listId"
      role="listbox"
      aria-multiselectable="true"
      class="absolute top-full z-10 mt-1 max-h-60 w-full overflow-auto rounded-md border border-line bg-surface py-1"
    >
      <li v-for="(option, index) in options" :key="option.value" role="presentation">
        <button
          :ref="(element) => setOptionRef(element, index)"
          type="button"
          role="option"
          :aria-selected="isSelected(option.value)"
          class="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-ink focus-visible:bg-primary-subtle focus-visible:outline-none"
          @click="toggleValue(option.value)"
          @keydown="onOptionKeydown($event, index)"
        >
          <span
            class="flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border"
            :class="
              isSelected(option.value)
                ? 'border-primary bg-primary text-white'
                : 'border-line-strong bg-surface'
            "
            aria-hidden="true"
          >
            <svg
              v-if="isSelected(option.value)"
              viewBox="0 0 16 16"
              class="h-3 w-3"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M3 8.5 6.5 12 13 4" />
            </svg>
          </span>
          {{ option.label }}
        </button>
      </li>
    </ul>

    <p v-if="error" :id="errorId" class="text-[13px] text-danger">{{ error }}</p>
  </div>
</template>