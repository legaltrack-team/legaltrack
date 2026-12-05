export const emailSubjects = {
  EMAIL_CONFIRMATION: 'Подтверждение email',
  PASSWORD_RESET: 'Сброс пароля',
  PASSWORD_SETUP: 'Установка пароля',
  CLIENT_LINK_REQUEST: 'Запрос на привязку к делу',
  CLIENT_LINK_ACCEPTED: 'Клиент подтвердил привязку к делу',
  CLIENT_LINK_DECLINED: 'Клиент отклонил привязку к делу',
  CASE_STAGE_ACTIVATED: 'Изменился текущий этап дела',
  CASE_STAGE_NOTE_UPDATED: 'Изменилось пояснение к этапу дела',
  CASE_STATUS_CHANGED: 'Изменился статус дела',
  CASE_ASSIGNED: 'Вам назначено дело',
  CASE_UNASSIGNED: 'Вы сняты с дела',
  CASE_LAWYER_CHANGED: 'Изменился ведущий юрист',
  CASE_AWAITING_ASSIGNMENT: 'Дело ожидает назначения юриста',
  CASE_REVIEW_INVITATION: 'Оставьте отзыв по завершённому делу',
  DOCUMENT_PENDING_REVIEW: 'Новый документ на рассмотрении',
  DOCUMENT_ACCEPTED: 'Ваш документ принят',
  DOCUMENT_REJECTED: 'Ваш документ отклонён',
  DOCUMENT_FROM_LAWYER: 'Юрист загрузил документ',
  CHAT_MESSAGE: 'Новое сообщение в чате',
  FIRM_CHAT_MESSAGE: 'Новое сообщение в чате конторы',
  VERIFICATION_SUBMITTED: 'Новая заявка на верификацию',
  VERIFICATION_DECIDED: 'Результат верификации',
  VERIFICATION_SUSPENDED: 'Верификация работника приостановлена',
  VERIFICATION_RECHECK: 'Требуется перепроверка верификации',
  TEMPLATE_SUBMITTED: 'Шаблон на модерации',
  TEMPLATE_DECIDED: 'Результат модерации шаблона',
  WEEKLY_STALE_CASES: 'Дела без обновлений более 14 дней',
} as const;

export type EmailTemplate = keyof typeof emailSubjects;
export const optionalCategories = [
  'CHAT_MESSAGE',
  'CASE_STAGE_NOTE_UPDATED',
] as const;
export const mandatoryCategories = [
  'EMAIL_CONFIRMATION',
  'PASSWORD_RESET',
  'PASSWORD_SETUP',
  'CLIENT_LINK_REQUEST',
] as const;

export interface EmailData {
  code?: string;
  token?: string;
  caseNumber?: string;
  stageTitle?: string;
  clientNote?: string | null;
  plannedEnd?: string | null;
  detail?: string;
  cases?: Array<{ number: string; lastUpdatedAt: string }>;
}

export const minskDate = new Intl.DateTimeFormat('ru-BY', {
  timeZone: 'Europe/Minsk',
  dateStyle: 'short',
});

export function renderEmail(
  template: EmailTemplate,
  data: EmailData,
  email: string,
  frontend: string,
) {
  const title = emailSubjects[template];
  const lines: string[] = [title];
  if (data.caseNumber) lines.push(`Дело № ${data.caseNumber}`);

  if (template === 'EMAIL_CONFIRMATION') {
    const link = new URL('/verify-email', frontend);
    link.searchParams.set('email', email);
    link.searchParams.set('code', data.code ?? '');
    lines.push(`Код подтверждения: ${data.code}`, link.href);
  } else if (template === 'PASSWORD_RESET' || template === 'PASSWORD_SETUP') {
    const link = new URL(
      template === 'PASSWORD_RESET' ? '/reset-password' : '/set-password',
      frontend,
    );
    link.searchParams.set('token', data.token ?? '');
    lines.push(link.href);
  } else if (template === 'CLIENT_LINK_REQUEST') {
    lines.push(
      data.caseNumber
        ? 'Войдите в LegalTrack и откройте входящие запросы на привязку.'
        : 'Зарегистрируйтесь в LegalTrack с этим email и откройте входящие запросы на привязку.',
      new URL('/', frontend).href,
    );
  } else if (
    template === 'CASE_STAGE_ACTIVATED' ||
    template === 'CASE_STAGE_NOTE_UPDATED'
  ) {
    lines.push(`Текущий этап: ${data.stageTitle}`);
    if (data.clientNote?.trim())
      lines.push(`Что сделать: ${data.clientNote.trim()}`);
    lines.push(
      `Плановый срок: ${data.plannedEnd ? minskDate.format(new Date(data.plannedEnd)) : 'не указан'}`,
    );
  } else if (template === 'WEEKLY_STALE_CASES') {
    for (const record of data.cases ?? []) {
      lines.push(
        `№ ${record.number} — последнее обновление ${minskDate.format(new Date(record.lastUpdatedAt))}`,
      );
    }
  } else {
    if (data.detail) lines.push(data.detail);
    lines.push('Подробности доступны в LegalTrack.');
  }
  return { subject: `${title} — LegalTrack`, text: lines.join('\n\n') };
}
