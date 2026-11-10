import { watch, type Directive, type DirectiveBinding } from 'vue'

import { canRole, useAuthStore, type UserRole } from '@/entities/auth'

type CanValue = UserRole | readonly UserRole[]

type CanElement = HTMLElement & {
  _stopCan?: () => void
  _canValue?: CanValue
}

function readAllowed(value: unknown): UserRole | readonly UserRole[] {
  if (typeof value === 'string') {
    return value as UserRole
  }

  if (Array.isArray(value)) {
    return value.filter((item): item is UserRole => typeof item === 'string')
  }

  return []
}

function apply(el: HTMLElement, value: unknown) {
  const allowed = readAllowed(value)
  el.hidden = !canRole(useAuthStore().role, allowed)
}

export const canDirective: Directive<CanElement, CanValue> = {
  mounted(el, binding: DirectiveBinding<CanValue>) {
    el._canValue = binding.value
    const auth = useAuthStore()
    el._stopCan = watch(
      () => auth.role,
      () => apply(el, el._canValue),
      { immediate: true },
    )
  },
  updated(el, binding: DirectiveBinding<CanValue>) {
    el._canValue = binding.value
    apply(el, binding.value)
  },
  unmounted(el) {
    el._stopCan?.()
    delete el._stopCan
  },
}