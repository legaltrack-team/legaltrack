import { registries } from '@/shared/config/registries'

import type { VerificationRequest } from './queue'

export interface RegistryAction {
  id: 'egr' | 'erl'
  label: string
  url: string
  copyText: string
}

export function registryActions(item: VerificationRequest): RegistryAction[] {
  const actions: RegistryAction[] = []

  if (item.unp) {
    actions.push({
      id: 'egr',
      label: 'Открыть ЕГР · скопировать УНП',
      url: registries.egrSearch,
      copyText: item.unp,
    })
    actions.push({
      id: 'erl',
      label: 'Открыть ЕРЛ · скопировать номер',
      url: registries.erlSearch,
      copyText: item.registryNumber || item.unp,
    })
    return actions
  }

  if (item.registryNumber) {
    actions.push({
      id: 'erl',
      label: 'Открыть ЕРЛ · скопировать ФИО',
      url: registries.erlSearch,
      copyText: item.name,
    })
  }

  return actions
}