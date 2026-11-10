import type { VerificationRequest } from './queue'

export interface CheckItem {
  id: string
  label: string
}

export function checkItems(item: VerificationRequest): CheckItem[] {
  if (!item.unp && !item.registryNumber) {
    return [{ id: 'scan', label: 'Скан свидетельства читается и совпадает с заявкой' }]
  }

  const items: CheckItem[] = []

  if (item.unp) {
    items.push({ id: 'egr', label: 'В ЕГР субъект действует' })
  }

  items.push(
    { id: 'status', label: 'Статус лицензии — «Действующая»' },
    {
      id: 'activity',
      label: item.unp
        ? 'Вид деятельности — «Оказание юридических услуг»'
        : 'Вид деятельности — «Адвокатская деятельность»',
    },
    { id: 'licensee', label: 'Лицензиат совпадает с заявителем' },
  )

  return items
}