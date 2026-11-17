const screen = document.body.dataset.screen;
const main = document.querySelector('main');
const states = {
  ready: 'Данные',
  loading: 'Загрузка',
  empty: 'Пусто',
  error: 'Ошибка',
};
const copy = {
  Catalog: ['Загружаем каталог', 'Юристы и конторы не найдены', 'Не удалось загрузить каталог'],
  ClientCases: ['Загружаем дела', 'У вас пока нет дел', 'Не удалось загрузить дела'],
  Profile: ['Загружаем профиль', 'Профиль недоступен', 'Не удалось загрузить профиль'],
  AdminVerification: ['Загружаем заявки', 'Заявок на проверку нет', 'Не удалось загрузить заявки'],
  Login: ['Проверяем данные', 'Введите email и пароль', 'Не удалось войти. Проверьте данные и повторите попытку'],
  registration: ['Отправляем заявку', 'Заполните данные для регистрации', 'Не удалось зарегистрироваться'],
  case: ['Загружаем дело', 'В этом разделе пока нет данных', 'Не удалось загрузить дело'],
};

function statePanel(container, messages, onRetry) {
  const panel = document.createElement('section');
  panel.className = 'panel state-panel';
  panel.hidden = true;
  const heading = document.createElement('h2');
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'action';
  retry.textContent = 'Повторить';
  retry.addEventListener('click', () => {
    onRetry();
    const target = container === main ? stateSelect : container.querySelector('button');
    target.focus();
  });
  const announcement = document.createElement('div');
  announcement.className = 'visually-hidden';
  announcement.setAttribute('role', 'status');
  container.after(announcement);
  if (container.tagName === 'DIALOG') container.append(announcement);
  panel.append(heading, retry);
  container.append(panel);

  return (state) => {
    panel.hidden = state === 'ready';
    panel.dataset.state = state;
    heading.textContent = messages[['loading', 'empty', 'error'].indexOf(state)] ?? '';
    announcement.textContent = heading.textContent;
    retry.hidden = state !== 'error';
  };
}

const toolbar = document.createElement('div');
toolbar.className = 'preview-controls';
const home = document.createElement('a');
home.href = 'index.html';
home.textContent = 'Все макеты';
const label = document.createElement('label');
label.textContent = 'Состояние';
const stateSelect = document.createElement('select');
for (const [value, name] of Object.entries(states)) {
  stateSelect.add(new Option(name, value));
}
label.append(stateSelect);
toolbar.append(home, label);
main.before(toolbar);

const params = new URLSearchParams(location.search);
const login = main.querySelector('[data-login]');
const twoFactor = main.querySelector('[data-two-factor]');
if (login && twoFactor) {
  login.hidden = params.get('step') === '2fa';
  twoFactor.hidden = !login.hidden;
}
const form = main.querySelector('form:not([hidden])');
const firmKind = form?.querySelector('[data-firm-kind]');
function updateFirmFields() {
  const licence = form.querySelector('fieldset');
  licence.hidden = firmKind.selectedIndex === 1;
  licence.disabled = licence.hidden;
}
if (firmKind) firmKind.addEventListener('change', updateFirmFields);
const body = [...main.children].filter((child) => child.tagName !== 'H1');
const setMessage = statePanel(main, copy[screen] ?? copy.registration, () => changeState('ready'));

function changeState(state) {
  stateSelect.value = state;
  for (const child of body) child.hidden = !form && state !== 'ready';
  main.setAttribute('aria-busy', String(state === 'loading'));
  if (form) {
    for (const field of form.elements) field.disabled = state === 'loading';
    if (state === 'empty') form.reset();
    if (firmKind) updateFirmFields();
  }
  setMessage(state);
}

stateSelect.addEventListener('change', () => changeState(stateSelect.value));
const initialState = params.get('state');
changeState(Object.hasOwn(states, initialState) ? initialState : 'ready');

form?.addEventListener('submit', (event) => {
  event.preventDefault();
  changeState('loading');
  window.setTimeout(() => {
    if (stateSelect.value !== 'loading') return;
    changeState('error');
    main.querySelector('.state-panel button').focus();
  }, 650);
});

if (screen === 'Catalog') {
  const grid = main.querySelector('.catalog-grid');
  const cards = [...grid.children];
  const results = grid.parentElement;
  const count = results.querySelector('p');
  const search = main.querySelector('input[type=search]');
  const filters = [...main.querySelectorAll('aside input')];
  const showEmpty = statePanel(results, copy.Catalog, () => {});
  const filter = () => {
    const query = search.value.trim().toLocaleLowerCase('ru');
    const practices = filters.slice(2).filter((input) => input.checked)
      .map((input) => input.parentElement.textContent.trim());
    let found = 0;
    for (const card of cards) {
      const text = card.textContent;
      const isFirm = text.includes('Контора');
      const matches = filters[isFirm ? 1 : 0].checked
        && (!practices.length || practices.some((practice) => text.includes(practice)))
        && text.toLocaleLowerCase('ru').includes(query);
      card.hidden = !matches;
      if (matches) found += 1;
    }
    count.textContent = `Найдено: ${found}`;
    showEmpty(found ? 'ready' : 'empty');
  };
  count.setAttribute('aria-live', 'polite');
  search.addEventListener('input', filter);
  for (const input of filters) input.addEventListener('change', filter);
  main.querySelector('aside button').addEventListener('click', () => {
    filters.forEach((input, index) => { input.checked = index < 2; });
    search.value = '';
    filter();
  });
  for (const card of cards) {
    const avatar = card.querySelector('.avatar');
    if (avatar) {
      avatar.textContent = avatar.nextElementSibling.firstElementChild.textContent
        .trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join('');
    }
  }
  filter();
}

const dialog = document.querySelector('.case-dialog');
if (dialog) {
  const stages = dialog.querySelector('[data-stages]');
  const documents = dialog.querySelector('[data-documents]');
  const heading = dialog.querySelector('h2');
  const details = heading.nextElementSibling;
  let hasDetails = false;
  const [stagesButton, documentsButton] = dialog.querySelectorAll('.dialog-tabs button');
  const close = dialog.querySelector('button[aria-label="Закрыть"]');
  const showMessage = statePanel(dialog, copy.case, () => showSection(stagesButton, hasDetails ? 'ready' : 'empty'));

  function showSection(button, state) {
    for (const tab of [stagesButton, documentsButton]) {
      tab.setAttribute('aria-pressed', String(tab === button));
    }
    stages.hidden = state !== 'ready' || button !== stagesButton;
    documents.hidden = state !== 'ready' || button !== documentsButton;
    showMessage(state);
  }

  function openCase(card) {
    const title = card.querySelector('span > span').textContent;
    const state = params.get('case');
    heading.textContent = title;
    hasDetails = card === cards[0];
    details.hidden = !hasDetails;
    showSection(stagesButton, ['loading', 'empty', 'error'].includes(state) ? state : hasDetails ? 'ready' : 'empty');
    dialog.showModal();
    close.focus();
  }

  const cards = [...main.querySelectorAll('.case-grid button')];
  for (const card of cards) card.addEventListener('click', () => openCase(card));
  stagesButton.addEventListener('click', () => showSection(stagesButton, hasDetails ? 'ready' : 'empty'));
  documentsButton.addEventListener('click', () => showSection(documentsButton, hasDetails ? 'ready' : 'empty'));
  close.addEventListener('click', () => dialog.close());
  if (params.has('case') && stateSelect.value === 'ready') openCase(cards[0]);
}
