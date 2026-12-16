const byId = (id) => document.getElementById(id);
const page = document.body.dataset.prototype;
const params = new URLSearchParams(location.search);
const stateSelect = byId('preview-state');
const announcement = byId('announcement');
const statePanel = byId('screen-state');

const templates = {
  inheritance: {
    name: 'Принятие наследства',
    stages: ['Консультация и сбор документов', 'Подача заявления нотариусу', 'Открытие наследственного дела', 'Сбор документов на имущество', 'Ожидание срока принятия наследства', 'Оценка имущества и госпошлина', 'Получение свидетельства о праве на наследство', 'Регистрация прав на недвижимость'],
  },
  bankruptcy: {
    name: 'Банкротство',
    stages: ['Анализ и сбор документов', 'Заявление в экономический суд', 'Принятие заявления к производству', 'Защитный период', 'Конкурсное производство', 'Реализация имущества и расчёты', 'Завершение'],
  },
  property: {
    name: 'Передача собственности',
    stages: ['Сбор документов', 'Проверка объекта и сторон', 'Подготовка договора', 'Удостоверение договора', 'Государственная регистрация', 'Получение документов'],
  },
  alimony: {
    name: 'Алименты',
    stages: ['Консультация и сбор документов', 'Попытка заключить нотариальное соглашение', 'Подготовка заявления и обращение в суд', 'Рассмотрение', 'Получение решения и исполнительного документа', 'Передача на исполнение'],
  },
  driving: {
    name: 'Возврат водительского удостоверения',
    stages: ['Проверка постановления и сроков', 'Оплата штрафов', 'Ожидание окончания срока лишения', 'Получение медсправки', 'Проверка знаний ПДД', 'Возврат удостоверения'],
  },
};

const messages = {
  FirmCabinetHiFi: {
    loading: ['Загружаем кабинет', 'Получаем профиль конторы и список работников.'],
    empty: ['Работников пока нет', 'Добавьте первого работника. После проверки его можно назначать на дела.', 'Добавить работника'],
    error: ['Не удалось загрузить кабинет', 'Проверьте соединение и запросите данные ещё раз.'],
  },
  CaseWizard: {
    loading: ['Загружаем типы дел и шаблоны', 'Вы сможете выбрать тип дела, когда список будет готов.'],
    empty: ['Нет доступных шаблонов', 'Для выбранного типа дела пока нет шаблона. Выберите другой тип.', 'Выбрать другой тип'],
    error: ['Не удалось загрузить данные мастера', 'Проверьте соединение и повторите загрузку.'],
  },
  LawyerWorkspaceHiFi: {
    loading: ['Загружаем дело', 'Получаем сведения о клиенте, этапах и документах.'],
    empty: ['Нет дела для просмотра', 'Создайте дело из шаблона или откройте существующее из списка.', 'Открыть мастер'],
    error: ['Не удалось загрузить дело', 'Проверьте соединение и повторите загрузку.'],
  },
  LawyerProfileEdit: {
    loading: ['Загружаем профиль', 'Получаем ваши данные и сведения о верификации.'],
    empty: ['Профиль ещё не заполнен', 'Укажите имя, сферы практики и контакты для каталога.', 'Заполнить профиль'],
    error: ['Не удалось загрузить профиль', 'Проверьте соединение и запросите данные ещё раз.'],
  },
};

function showState(state) {
  stateSelect.value = state;
  for (const section of document.querySelectorAll('[data-content]')) section.hidden = state !== 'ready';
  statePanel.hidden = state === 'ready';
  statePanel.dataset.state = state;
  byId('state-progress').hidden = state !== 'loading';
  const [title = '', description = '', actionLabel] = messages[page][state] ?? [];
  byId('state-heading').textContent = title;
  byId('state-description').textContent = description;
  byId('state-action').hidden = state !== 'error' && !actionLabel;
  byId('state-action').textContent = actionLabel ?? 'Повторить';
  announcement.textContent = title;
}

let openEmpty = () => {};
stateSelect.addEventListener('change', () => showState(stateSelect.value));
byId('state-action').addEventListener('click', () => {
  const empty = stateSelect.value === 'empty';
  showState('ready');
  if (empty) openEmpty();
  else stateSelect.focus();
});

function action(label, callback, tone = '') {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'action' + (tone ? ' ' + tone : '');
  button.textContent = label;
  button.addEventListener('click', callback);
  return button;
}

function saved(id, text) {
  const result = byId(id);
  result.hidden = false;
  result.textContent = text;
}

for (const dialog of document.querySelectorAll('dialog')) {
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
}

if (page === 'FirmCabinetHiFi') initFirm();
if (page === 'CaseWizard') initWizard();
if (page === 'LawyerWorkspaceHiFi') initWorkspace();
if (page === 'LawyerProfileEdit') initProfile();

const initialState = params.get('state');
showState(Object.hasOwn(messages[page], initialState) ? initialState : 'ready');

function initFirm() {
  const buttons = [...document.querySelectorAll('[data-panel]')];
  function selectPanel(id) {
    for (const button of buttons) {
      const current = button.dataset.panel === id;
      button.setAttribute('aria-pressed', String(current));
      byId(button.dataset.panel).hidden = !current;
    }
  }

  for (const button of buttons) button.addEventListener('click', () => selectPanel(button.dataset.panel));
  selectPanel(params.get('tab') === 'profile' ? 'firm-profile' : 'firm-members');
  byId('firm-form').addEventListener('submit', (event) => {
    event.preventDefault();
    byId('firm-summary').textContent = event.currentTarget.elements['firm-name'].value;
    saved('firm-saved', 'Профиль сохранён в макете.');
  });

  const dialog = byId('member-dialog');
  const form = byId('member-dialog-form');
  const rows = byId('member-rows');
  let editing = null;
  let members = [
    { name: 'Анна Коваль', email: 'anna@example.com', phone: '', scopes: ['inheritance', 'family'], status: 'Лицензия проверена', cases: '3 / 8', rating: '4,9' },
    { name: 'Павел Орлов', email: 'pavel@example.com', phone: '', scopes: ['civil'], status: 'На проверке', cases: '0 / 0', rating: 'Нет оценок' },
  ];

  function openMember(member) {
    editing = member;
    form.reset();
    byId('member-dialog-heading').textContent = member ? 'Изменить данные работника' : 'Добавить работника';
    const credentials = byId('member-credential');
    credentials.hidden = Boolean(member);
    for (const input of credentials.querySelectorAll('input, select')) input.disabled = Boolean(member);
    const email = form.elements['member-email'];
    email.readOnly = Boolean(member);
    if (member) {
      form.elements['member-name'].value = member.name;
      email.value = member.email;
      form.elements['member-phone'].value = member.phone;
      for (const box of form.querySelectorAll('[name=member-scope]')) box.checked = member.scopes.includes(box.value);
    }
    dialog.showModal();
  }

  function renderMembers() {
    rows.replaceChildren();
    byId('members-empty').hidden = members.length !== 0;
    rows.closest('.table-scroll').hidden = members.length === 0;
    for (const member of members) {
      const row = rows.insertRow();
      const person = row.insertCell();
      const email = document.createElement('span');
      email.className = 'meta';
      email.textContent = member.email;
      person.append(member.name, document.createElement('br'), email);
      const scopeLabels = { inheritance: 'Наследственное', family: 'Семейное', civil: 'Гражданское' };
      row.insertCell().textContent = member.scopes.map((value) => scopeLabels[value]).join(', ') || 'Не указаны';
      const badge = document.createElement('span');
      badge.className = member.status === 'На проверке' ? 'badge waiting' : 'badge verified';
      badge.textContent = member.status;
      row.insertCell().append(badge);
      row.insertCell().textContent = member.cases;
      row.insertCell().textContent = member.rating;
      const edit = action('Изменить', () => openMember(member));
      edit.setAttribute('aria-label', 'Изменить данные работника ' + member.name);
      row.insertCell().append(edit);
    }
  }

  byId('member-add').addEventListener('click', () => openMember(null));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const fields = {
      name: data.get('member-name').trim(), email: data.get('member-email').trim(),
      phone: data.get('member-phone').trim(), scopes: data.getAll('member-scope'),
    };
    if (editing) Object.assign(editing, fields);
    else members.push({ ...fields, status: 'На проверке', cases: '0 / 0', rating: 'Нет оценок' });
    dialog.close();
    renderMembers();
    byId('member-add').focus();
    announcement.textContent = editing ? 'Данные работника обновлены в макете.' : 'Работник добавлен в макете. Статус «На проверке».';
  });

  openEmpty = () => {
    members = [];
    selectPanel('firm-members');
    renderMembers();
    byId('member-add').focus();
    openMember(null);
  };
  renderMembers();
}

function initWizard() {
  const form = byId('wizard-form');
  const type = byId('case-type');
  const template = byId('case-template');
  const title = form.elements['case-title'];
  const client = byId('client-value');
  const steps = [...form.querySelectorAll('[data-step]')];
  const indicators = [...document.querySelectorAll('.steps li')];
  for (const [id, entry] of Object.entries(templates)) type.add(new Option(entry.name, id));
  let step = 0;

  function preview() {
    byId('preview-type').textContent = type.value ? type.selectedOptions[0].textContent : 'Не выбран';
    byId('preview-template').textContent = template.value ? template.selectedOptions[0].textContent : 'Не выбран';
    byId('preview-name').textContent = title.value.trim() || 'Не указано';
    byId('preview-stages').hidden = !template.value;
    byId('preview-stage-list').replaceChildren(...(templates[template.value]?.stages ?? []).map((name) => {
      const stage = document.createElement('li');
      stage.textContent = name;
      return stage;
    }));
  }

  function renderStep(focus = true) {
    steps.forEach((section, index) => {
      section.hidden = step !== index;
      for (const field of section.querySelectorAll('input, select')) field.disabled = section.hidden;
      if (section.hidden) indicators[index].removeAttribute('aria-current');
      else indicators[index].setAttribute('aria-current', 'step');
    });
    byId('wizard-back').hidden = step === 0;
    byId('wizard-next').textContent = step === 3 ? 'Создать дело' : 'Дальше';
    if (focus) steps[step].querySelector('h2').focus();
  }

  function updateTemplates() {
    template.replaceChildren(new Option('Выберите шаблон', ''));
    if (type.value) template.add(new Option(templates[type.value].name + ' · системный', type.value));
    preview();
  }

  function updateClient() {
    const email = form.elements['client-mode'].value === 'email';
    client.type = email ? 'email' : 'text';
    client.placeholder = email ? 'name@example.com' : 'Например, CL-123456';
    byId('client-label').textContent = email ? 'Email клиента' : 'Код клиента';
    byId('client-hint').textContent = email
      ? 'Если аккаунта ещё нет, клиент получит приглашение на регистрацию.'
      : 'Клиент найдёт код в своём профиле.';
  }

  function reset() {
    form.reset();
    title.setCustomValidity('');
    form.hidden = false;
    byId('wizard-success').hidden = true;
    document.querySelector('.steps').hidden = false;
    step = 0;
    updateTemplates();
    updateClient();
    renderStep();
  }

  type.addEventListener('change', updateTemplates);
  template.addEventListener('change', preview);
  title.addEventListener('input', () => {
    title.setCustomValidity(title.value.trim().length < 3 ? 'Введите не менее трёх символов.' : '');
    preview();
  });
  for (const radio of form.querySelectorAll('[name=client-mode]')) radio.addEventListener('change', () => {
    client.value = '';
    updateClient();
  });
  byId('wizard-back').addEventListener('click', () => {
    step -= 1;
    renderStep();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (step < 3) {
      step += 1;
      renderStep();
      return;
    }
    const email = form.elements['client-mode'].value === 'email';
    byId('wizard-result').textContent = email
      ? 'По email отправляется запрос на участие или приглашение на регистрацию.'
      : 'По коду клиента отправляется запрос на подтверждение участия.';
    const next = new URLSearchParams({ draft: '1', title: title.value.trim(), type: type.value });
    byId('wizard-success').querySelector('a').href = 'LawyerWorkspaceHiFi.html?' + next;
    form.hidden = true;
    document.querySelector('.steps').hidden = true;
    byId('wizard-success').hidden = false;
    byId('wizard-success').querySelector('h2').focus();
  });
  byId('wizard-reset').addEventListener('click', reset);
  openEmpty = reset;
  updateTemplates();
  updateClient();
  renderStep(false);
}

function initWorkspace() {
  const status = byId('case-status');
  const draft = params.get('draft') === '1';
  const headings = { DRAFT: 'Ждёт подтверждения клиента', IN_PROGRESS: 'В работе', WAITING: 'Ждём ответа', SUSPENDED: 'Приостановлено', COMPLETED: 'Завершено' };
  const transitions = { DRAFT: [], IN_PROGRESS: ['WAITING', 'SUSPENDED', 'COMPLETED'], WAITING: ['IN_PROGRESS'], SUSPENDED: ['IN_PROGRESS'], COMPLETED: [] };
  const stageLabels = { DONE: 'Готово', ACTIVE: 'Сейчас', PENDING: 'Впереди' };
  let caseStatus = draft ? 'DRAFT' : 'IN_PROGRESS';
  const template = draft && Object.hasOwn(templates, params.get('type'))
    ? templates[params.get('type')]
    : templates.inheritance;
  const stages = template.stages.map((name, index) => {
    const status = draft || index > 3 ? 'PENDING' : index < 3 ? 'DONE' : 'ACTIVE';
    return { name, status };
  });
  if (draft) {
    byId('workspace-case-meta').textContent = 'LT-2026-000124 · ' + template.name;
    document.querySelector('h1').textContent = params.get('title')?.slice(0, 160) || template.name;
    byId('case-client-name').textContent = 'Запрос на участие отправлен';
    byId('case-client-state').textContent = 'Клиенту откроется доступ после подтверждения.';
    byId('workspace-files').hidden = true;
    byId('case-files-note').hidden = false;
  } else {
    stages[3].note = 'Загрузите документы о родстве и выписку из реестра. Проверьте, чтобы на снимках были видны все страницы.';
    stages[3].end = '2026-12-22';
  }
  const dialog = byId('stage-dialog');
  const stageForm = byId('stage-dialog-form');
  const noteForm = byId('note-form');
  const list = byId('stage-list');
  let editing = null;

  function renderStatus() {
    status.replaceChildren(...[caseStatus, ...transitions[caseStatus]].map((value) => new Option(headings[value], value)));
    status.disabled = transitions[caseStatus].length === 0;
  }
  function renderStages(focus = false) {
    const editable = !['COMPLETED', 'DRAFT'].includes(caseStatus);
    const active = stages.find((stage) => stage.status === 'ACTIVE');
    byId('stages-title').textContent = active ? 'Этапы · ' + (stages.indexOf(active) + 1) + ' из ' + stages.length : 'Этапы · ' + stages.length;
    byId('stage-add').disabled = !editable;
    byId('active-stage-name').textContent = active?.name ?? 'Текущий этап ещё не выбран.';
    noteForm.hidden = !active;
    byId('note-saved').hidden = true;
    if (active) {
      noteForm.elements['client-note'].value = active.note ?? '';
      noteForm.elements['planned-end'].value = active.end ?? '';
      for (const field of noteForm.querySelectorAll('textarea,input,button')) field.disabled = !editable;
    }
    list.replaceChildren();
    stages.forEach((stage, index) => {
      const item = document.createElement('li');
      item.className = 'stage';
      item.dataset.status = stage.status;
      const heading = document.createElement('div');
      heading.className = 'section-head';
      const name = document.createElement('h3');
      name.textContent = (index + 1) + '. ' + stage.name;
      const badge = document.createElement('span');
      badge.className = 'badge ' + ({ ACTIVE: 'verified', DONE: 'done' }[stage.status] ?? '');
      badge.textContent = stageLabels[stage.status];
      heading.append(name, badge);
      item.append(heading);
      if (editable) {
        const controls = document.createElement('div');
        controls.className = 'actions';
        controls.append(action('Изменить', () => openStage(stage)));
        if (stage.status === 'PENDING') controls.append(action('Сделать текущим', () => {
          stages.forEach((entry, position) => {
            entry.status = position < index ? 'DONE' : position === index ? 'ACTIVE' : 'PENDING';
          });
          renderStages(true);
        }));
        if (stage.status === 'PENDING') {
          const previous = stages[index - 1];
          if (previous?.status === 'PENDING') controls.append(action('Выше', () => move(index, index - 1)));
          if (stages[index + 1]?.status === 'PENDING') controls.append(action('Ниже', () => move(index, index + 1)));
          controls.append(action('Удалить', () => {
            stages.splice(index, 1);
            renderStages(true);
            announcement.textContent = 'Этап удалён из макета.';
          }, 'danger'));
        }
        item.append(controls);
      }
      list.append(item);
    });
    if (focus) byId('stages-title').focus();
  }
  function move(from, to) {
    [stages[from], stages[to]] = [stages[to], stages[from]];
    renderStages(true);
    announcement.textContent = 'Порядок этапов изменён в макете.';
  }
  function openStage(stage) {
    editing = stage;
    byId('stage-dialog-heading').textContent = stage ? 'Изменить этап' : 'Добавить этап';
    stageForm.elements['stage-name'].value = stage?.name ?? '';
    dialog.showModal();
  }
  status.addEventListener('change', () => {
    caseStatus = status.value;
    renderStatus();
    renderStages();
    if (status.disabled) byId('stages-title').focus();
    announcement.textContent = 'Статус дела изменён в макете.';
  });
  byId('stage-add').addEventListener('click', () => openStage(null));
  stageForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = stageForm.elements['stage-name'].value.trim();
    if (!name) return;
    if (editing) editing.name = name;
    else stages.push({ name, status: 'PENDING' });
    dialog.close();
    renderStages(true);
  });
  noteForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const stage = stages.find((item) => item.status === 'ACTIVE');
    stage.note = noteForm.elements['client-note'].value.trim();
    stage.end = noteForm.elements['planned-end'].value;
    saved('note-saved', 'Пояснение и срок сохранены в макете.');
  });
  openEmpty = () => { location.href = 'CaseWizard.html'; };
  renderStatus();
  renderStages();
}

function initProfile() {
  const form = byId('lawyer-form');
  function previewProfile() {
    const name = form.elements['lawyer-name'].value.trim();
    const year = form.elements['lawyer-since'].value;
    byId('lawyer-summary').textContent = name || 'Имя не указано';
    byId('lawyer-initials').textContent = name.split(/\s+/).slice(0, 2).map((word) => word.charAt(0)).join('') || '—';
    byId('lawyer-preview-since').textContent = year ? 'Практикует с ' + year : 'Год начала практики не указан';
  }
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    previewProfile();
    saved('lawyer-saved', 'Изменения сохранены в макете.');
  });
  openEmpty = () => {
    for (const field of form.querySelectorAll('input:not([type=checkbox]), textarea')) field.value = '';
    for (const field of form.querySelectorAll('input[type=checkbox]')) field.checked = false;
    byId('lawyer-saved').hidden = true;
    previewProfile();
    form.elements['lawyer-name'].focus();
  };
}
