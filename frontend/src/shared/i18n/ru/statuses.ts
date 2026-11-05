export type StatusTone = 'primary' | 'warning' | 'muted' | 'dark' | 'outline' | 'danger'

export type StatusText = {
  label: string
  tone: StatusTone
  hint?: string
}

export const caseStatus = {
  DRAFT: {
    label: 'Ждёт подтверждения клиента',
    tone: 'warning',
    hint: 'Клиент видит: «Юрист [ФИО] добавил вас в дело — подтвердите»',
  },
  AWAITING_ASSIGNMENT: {
    label: 'Подбираем юриста',
    tone: 'warning',
    hint: 'Контора видит: «Ожидает распределения»',
  },
  IN_PROGRESS: {
    label: 'В работе',
    tone: 'primary',
    hint: 'Юрист ведёт дело',
  },
  WAITING: {
    label: 'Ждём ответа',
    tone: 'warning',
    hint: 'Ждём суд, нотариуса или госорган, от клиента ничего не нужно',
  },
  SUSPENDED: {
    label: 'Приостановлено',
    tone: 'muted',
    hint: 'Причина — в пояснении этапа',
  },
  COMPLETED: {
    label: 'Завершено',
    tone: 'dark',
    hint: 'Дело в архиве, клиенту предложен отзыв',
  },
  CANCELLED: {
    label: 'Отменено',
    tone: 'muted',
    hint: 'Клиент отклонил привязку или черновик отменён',
  },
} as const satisfies Record<string, StatusText>

export const stageStatus = {
  PENDING: {
    label: 'Впереди',
    tone: 'outline',
    hint: 'Этап не начался',
  },
  ACTIVE: {
    label: 'Сейчас',
    tone: 'primary',
    hint: 'Под ним — «Что сделать» и «Плановый срок»',
  },
  DONE: {
    label: 'Готово',
    tone: 'dark',
    hint: 'Показывается дата окончания',
  },
  SKIPPED: {
    label: 'Не требуется',
    tone: 'muted',
    hint: 'Этап пропущен',
  },
} as const satisfies Record<string, StatusText>

export const documentStatus = {
  SCANNING: {
    label: 'Проверяем файл',
    tone: 'muted',
    hint: 'Антивирус, скачать пока нельзя',
  },
  PENDING_REVIEW: {
    label: 'На проверке у юриста',
    tone: 'warning',
    hint: 'Клиент может удалить документ, пока он в этом статусе',
  },
  ACCEPTED: {
    label: 'Принят',
    tone: 'primary',
    hint: 'Документ в деле',
  },
  REJECTED: {
    label: 'Нужно заменить',
    tone: 'danger',
    hint: 'Комментарий юриста и кнопка «Загрузить новую версию»',
  },
  INFECTED: {
    label: 'Файл заблокирован',
    tone: 'danger',
    hint: 'Не прошёл проверку безопасности',
  },
} as const satisfies Record<string, StatusText>

export const verificationStatus = {
  PENDING: {
    label: 'На проверке',
    tone: 'warning',
    hint: 'До 2 рабочих дней, в каталоге не виден',
  },
  APPROVED: {
    label: 'Лицензия проверена',
    tone: 'primary',
    hint: 'Бейдж в каталоге: «Лицензия проверена · Адвокат / Юридические услуги»',
  },
  REJECTED: {
    label: 'Отклонено',
    tone: 'danger',
    hint: 'Можно исправить и отправить снова',
  },
  SUSPENDED: {
    label: 'Приостановлено',
    tone: 'muted',
    hint: 'Карточка скрыта, новые дела недоступны',
  },
} as const satisfies Record<string, StatusText>

export const clientLinkStatus = {
  PENDING: {
    label: 'Ждём подтверждения',
    tone: 'warning',
  },
  ACCEPTED: {
    label: 'Клиент подтвердил',
    tone: 'primary',
  },
  DECLINED: {
    label: 'Клиент отклонил',
    tone: 'muted',
  },
  EXPIRED: {
    label: 'Приглашение истекло',
    tone: 'muted',
  },
} as const satisfies Record<string, StatusText>

export const chatStatus = {
  ACTIVE: null,
  FROZEN: {
    label: 'Только чтение',
    tone: 'muted',
    hint: 'Дело передано другому юристу. Переписка сохранена',
  },
} as const satisfies Record<string, StatusText | null>