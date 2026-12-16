const byId = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const role = byId('role');
const state = byId('state');
role.value = params.get('role') === 'lawyer' ? 'lawyer' : 'client';
if ([...state.options].some((option) => option.value === params.get('state'))) {
  state.value = params.get('state');
}
const labels = {
  SCANNING: ['Проверяем файл', 'scanning'],
  PENDING_REVIEW: ['На проверке у юриста', 'pending'],
  ACCEPTED: ['Принят', 'accepted'],
  REJECTED: ['Нужно заменить', 'rejected'],
  INFECTED: ['Файл заблокирован', 'infected'],
};
let consentGranted = false;
let replacesId = null;
let activeId = null;
let opener = null;
let nextId = 10;
const documents = [
  { id: 1, name: 'Паспорт.pdf', owner: 'client', status: 'PENDING_REVIEW', size: '1,2 МБ' },
  { id: 2, name: 'Заявление нотариусу.docx', owner: 'lawyer', status: 'ACCEPTED', size: '240 КБ' },
  { id: 3, name: 'Свидетельство.jpg', owner: 'client', status: 'REJECTED', size: '3,1 МБ', comment: 'Нижняя часть страницы обрезана. Сфотографируйте документ целиком, чтобы были видны номер и дата.' },
  { id: 4, name: 'Выписка из реестра.pdf', owner: 'client', status: 'SCANNING', size: '820 КБ' },
  { id: 5, name: 'Приложение.docx', owner: 'client', status: 'INFECTED', size: '48 КБ' },
];

function announce(message) {
  byId('announcement').textContent = message;
}
function make(tag, text, className) {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  return element;
}
function showDialog(id, trigger) {
  opener = trigger;
  byId(id).returnValue = '';
  byId(id).showModal();
}
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.addEventListener('close', () => {
    if (opener?.isConnected && !opener.disabled) opener.focus();
    else byId('upload').focus();
  });
}

function action(label, handler, className = '') {
  const button = make('button', label, 'action ' + className);
  button.type = 'button';
  button.addEventListener('click', () => handler(button));
  return button;
}

function beginUpload(id = null, trigger = byId('upload')) {
  replacesId = id;
  if (role.value === 'client' && !consentGranted) {
    byId('consent-check').checked = false;
    byId('consent-continue').disabled = true;
    byId('consent-error').hidden = true;
    showDialog('consent', trigger);
    return;
  }
  byId('file').click();
}
function render() {
  const lawyer = role.value === 'lawyer';
  const revoked = !lawyer && state.value === 'revoked';
  byId('back-link').textContent = lawyer ? '← Все дела' : '← Мои дела';
  byId('back-link').href = lawyer ? 'LawyerWorkspace.html' : 'ClientCases.html';
  byId('stages-link').href = lawyer ? 'LawyerWorkspace.html' : 'ClientCases.html?case=ready';
  byId('case-owner').textContent = lawyer
    ? 'Клиент Мария Савицкая · Обновлено 16.12.2026'
    : 'Юрист Анна Коваль · Обновлено 16.12.2026';
  byId('role-hint').textContent = lawyer
    ? 'Проверьте документы клиента. При отклонении укажите, что нужно исправить.'
    : 'Здесь все документы вашего дела, включая отправленные на проверку.';
  byId('consent-note').hidden = lawyer;
  byId('withdrawn').hidden = !revoked;
  byId('upload').disabled = revoked || state.value === 'uploading';
  byId('upload-progress').hidden = state.value !== 'uploading';
  byId('upload-name').textContent = 'Свидетельство.jpg';
  const panel = byId('list-state');
  panel.hidden = !['loading', 'empty', 'error', 'upload-error'].includes(state.value);
  const messages = {
    loading: ['Загружаем документы', 'Дождитесь загрузки списка.'],
    empty: ['Документов пока нет', lawyer ? 'Загрузите документ для клиента.' : 'Загрузите первый документ или дождитесь файла от юриста.'],
    error: ['Не удалось загрузить документы', 'Проверьте соединение и повторите попытку.'],
    'upload-error': ['Не удалось загрузить файл', 'Выберите файл ещё раз. Документ появится в списке после успешной загрузки.'],
  };
  const message = messages[state.value];
  byId('state-title').textContent = message?.[0] ?? '';
  byId('state-text').textContent = message?.[1] ?? '';
  panel.dataset.state = state.value.includes('error') ? 'error' : state.value;
  byId('retry').hidden = !['error', 'upload-error'].includes(state.value);
  byId('document-list').hidden = ['loading', 'empty', 'error'].includes(state.value);
  byId('document-list').setAttribute('aria-busy', String(state.value === 'loading'));
  byId('document-list').replaceChildren();
  for (const document of documents) {
    const item = make('li', '', 'document-item');
    const heading = make('div', '', 'file-heading');
    const [label, tone] = labels[document.status];
    heading.append(make('h3', document.name), make('span', label, 'badge ' + tone));
    item.append(heading);
    item.append(make('p', `${document.size} · ${document.owner === 'client' ? 'Мария Савицкая, клиент' : 'Анна Коваль, юрист'} · 16.12.2026`, 'muted'));
    if (document.comment) item.append(make('p', document.comment, 'review-note'));
    if (document.replacesId) item.append(make('p', 'Новая версия документа «Свидетельство.jpg». Предыдущая версия сохранена.', 'muted'));
    if (document.status === 'SCANNING') item.append(make('p', 'Проверяем безопасность. Скачивание и проверка юристом станут доступны после завершения проверки.'));
    if (document.status === 'INFECTED') item.append(make('p', 'Файл не прошёл проверку безопасности. Скачивание недоступно. Проверьте исходный файл и загрузите безопасную копию.'));
    const controls = make('div', '', 'actions');
    const safe = !['SCANNING', 'INFECTED'].includes(document.status);
    if (safe) controls.append(action('Скачать', () => announce('Демонстрация. В приложении откроется ссылка на файл, действующая 5 минут. Скачивание фиксируется в аудите.')));
    if (!lawyer && document.owner === 'client' && document.status === 'REJECTED' && !revoked) {
      controls.append(action('Загрузить новую версию', (button) => beginUpload(document.id, button), 'primary'));
    }
    if (lawyer && document.owner === 'client' && document.status === 'PENDING_REVIEW') {
      controls.append(action('Принять', () => {
        document.status = 'ACCEPTED';
        render();
        byId('documents-title').focus();
        announce('Документ принят. Клиент получит уведомление.');
      }, 'primary'));
      controls.append(action('Отклонить', (button) => {
        activeId = document.id;
        byId('reject-name').textContent = document.name;
        byId('reject-comment').value = '';
        showDialog('reject-dialog', button);
      }, 'danger'));
    }
    const owned = document.owner === role.value;
    if (owned && (lawyer || document.status === 'PENDING_REVIEW')) {
      controls.append(action('Удалить', (button) => {
        activeId = document.id;
        byId('delete-name').textContent = document.name;
        showDialog('delete-dialog', button);
      }, 'danger'));
    }
    item.append(controls);
    byId('document-list').append(item);
  }
  byId('documents-title').tabIndex = -1;
}

byId('upload').addEventListener('click', () => beginUpload());
byId('consent-check').addEventListener('change', (event) => {
  byId('consent-continue').disabled = !event.target.checked;
});
byId('consent-continue').addEventListener('click', () => {
  if (!byId('consent-check').checked) return;
  if (state.value === 'consent-error') {
    byId('consent-error').hidden = false;
    return;
  }
  consentGranted = true;
  byId('consent').close();
  byId('file').click();
});
byId('file').addEventListener('change', (event) => {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = '';
  if (!/\.(pdf|jpe?g|png|docx)$/i.test(file.name) || file.size > 20 * 1024 * 1024 || file.size === 0) {
    state.value = 'upload-error';
    render();
    byId('state-text').textContent = 'Выберите непустой PDF, JPG, PNG или DOCX размером до 20 МБ.';
    announce(byId('state-text').textContent);
    return;
  }
  byId('upload-name').textContent = file.name;
  documents.unshift({ id: nextId++, name: file.name, size: `${Math.max(1, Math.round(file.size / 1024))} КБ`, owner: role.value, status: 'SCANNING', replacesId });
  state.value = 'ready';
  render();
  announce('Демонстрация. Файл добавлен в макет со статусом «Проверяем файл». Данные остаются в этой вкладке.');
});
byId('reject-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const comment = byId('reject-comment').value.trim();
  if (!comment) {
    byId('reject-comment').setCustomValidity('Напишите, что нужно исправить.');
    byId('reject-comment').reportValidity();
    return;
  }
  const document = documents.find((item) => item.id === activeId);
  document.status = 'REJECTED';
  document.comment = comment;
  render();
  byId('reject-dialog').close();
  announce('Документ отклонён. Клиент увидит комментарий.');
});
byId('reject-comment').addEventListener('input', () => byId('reject-comment').setCustomValidity(''));
byId('reject-cancel').addEventListener('click', () => byId('reject-dialog').close());
byId('delete-dialog').addEventListener('close', () => {
  if (byId('delete-dialog').returnValue !== 'delete') return;
  documents.splice(documents.findIndex((item) => item.id === activeId), 1);
  render();
  byId('documents-title').focus();
  announce('Документ удалён.');
});
byId('retry').addEventListener('click', () => {
  const uploadFailed = state.value === 'upload-error';
  state.value = 'ready';
  render();
  byId('upload').focus();
  if (uploadFailed) beginUpload(replacesId);
});
role.addEventListener('change', () => {
  consentGranted = false;
  render();
});
state.addEventListener('change', () => {
  if (state.value === 'revoked') consentGranted = false;
  render();
  announce(byId('state-title').textContent || state.selectedOptions[0].textContent);
});
render();
if (params.get('consent') === 'open' && role.value === 'client') beginUpload();
