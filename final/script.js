(() => {
  'use strict';
  const KEY = 'okr-todo-v1';
  const CATEGORIES = new Set(['Навчання', 'Робота', 'Особисте', 'Інше']);
  const MAX_LENGTH = 160;
  const $ = (selector) => document.querySelector(selector);
  const list = $('#task-list');
  const storageMessage = $('#storage-message');
  const dialog = $('#edit-dialog');
  const tasks = new Map();
  const rows = new Map();
  let statusFilter = 'all';
  let categoryFilter = 'all';
  let editingId = null;
  const normalText = (text) => typeof text === 'string' ? text.trim() : '';

  function validTask(task) {
    return task && typeof task.id === 'string' && task.id.length > 0 &&
      normalText(task.text).length > 0 && normalText(task.text).length <= MAX_LENGTH &&
      CATEGORIES.has(task.category) && typeof task.done === 'boolean';
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw === null) return;
      const data = JSON.parse(raw);
      if (!Array.isArray(data)) throw new Error('Невірний формат');
      let skipped = false;
      for (const task of data) {
        if (!validTask(task) || tasks.has(task.id)) { skipped = true; continue; }
        tasks.set(task.id, { id: task.id, text: normalText(task.text), category: task.category, done: task.done });
      }
      if (skipped) storageMessage.textContent = 'Деякі некоректні записи пропущено.';
    } catch {
      storageMessage.textContent = 'Не вдалося завантажити збережені дані. Список доступний у поточному сеансі.';
    }
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify([...tasks.values()]));
      storageMessage.textContent = 'Завдання зберігаються у цьому браузері.';
    } catch {
      storageMessage.textContent = 'Не вдалося зберегти зміни. Дані доступні лише у поточному сеансі.';
    }
  }

  function createId() {
    let id;
    do {
      id = typeof crypto.randomUUID === 'function' ? crypto.randomUUID() :
        Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
    } while (tasks.has(id));
    return id;
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function createRow(task) {
    const row = element('li', 'task');
    row.dataset.id = task.id;
    const check = element('input', 'task-check');
    check.type = 'checkbox';
    check.dataset.action = 'toggle';
    const content = element('div', 'task-content');
    const title = element('span', 'task-title');
    const category = element('span', 'category');
    content.append(title, category);
    const actions = element('div', 'task-actions');
    const edit = element('button', '', 'Редагувати');
    edit.type = 'button';
    edit.dataset.action = 'edit';
    const remove = element('button', 'delete', 'Видалити');
    remove.type = 'button';
    remove.dataset.action = 'delete';
    actions.append(edit, remove);
    row.append(check, content, actions);
    rows.set(task.id, { row, check, title, category, edit, remove });
    updateRow(task);
    return row;
  }

  function isVisible(task) {
    return (statusFilter === 'all' || (statusFilter === 'done' ? task.done : !task.done)) &&
      (categoryFilter === 'all' || categoryFilter === task.category);
  }

  function updateRow(task) {
    const view = rows.get(task.id);
    view.title.textContent = task.text;
    view.category.textContent = task.category;
    view.check.checked = task.done;
    view.check.setAttribute('aria-label', 'Виконано: ' + task.text);
    view.edit.setAttribute('aria-label', 'Редагувати: ' + task.text);
    view.remove.setAttribute('aria-label', 'Видалити: ' + task.text);
    view.row.classList.toggle('completed', task.done);
    view.row.hidden = !isVisible(task);
  }

  function updateSummary() {
    let done = 0, visible = 0;
    for (const task of tasks.values()) {
      if (task.done) done++;
      if (isVisible(task)) visible++;
    }
    $('#total').textContent = tasks.size;
    $('#active').textContent = tasks.size - done;
    $('#done').textContent = done;
    $('#empty').hidden = visible > 0;
    $('#empty-message').textContent = tasks.size === 0 ?
      'Додайте перше завдання, щоб почати.' : 'Немає завдань за вибраними фільтрами.';
  }

  function applyFilters() {
    for (const task of tasks.values()) rows.get(task.id).row.hidden = !isVisible(task);
    updateSummary();
  }

  function setError(selector, message = '') {
    const error = $(selector);
    error.textContent = message;
    error.hidden = !message;
  }

  function validate(text, category) {
    if (!text) return 'Введіть назву завдання.';
    if (text.length > MAX_LENGTH) return 'Максимум 160 символів.';
    if (!CATEGORIES.has(category)) return 'Оберіть доступну категорію.';
    return '';
  }

  function commit() { updateSummary(); save(); }

  $('#task-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const text = normalText($('#task-text').value);
    const category = $('#task-category').value;
    const error = validate(text, category);
    setError('#form-error', error);
    if (error) return;
    const task = { id: createId(), text, category, done: false };
    tasks.set(task.id, task);
    list.append(createRow(task));
    $('#task-text').value = '';
    $('#task-text').focus();
    commit();
  });

  list.addEventListener('change', (event) => {
    if (!event.target.matches('[data-action="toggle"]')) return;
    const task = tasks.get(event.target.closest('.task')?.dataset.id);
    if (!task) return;
    task.done = event.target.checked;
    updateRow(task);
    commit();
  });

  list.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-action]');
    if (!button || !list.contains(button)) return;
    const id = button.closest('.task')?.dataset.id;
    const task = tasks.get(id);
    if (!task) return;
    if (button.dataset.action === 'delete') {
      rows.get(id).row.remove();
      rows.delete(id);
      tasks.delete(id);
      commit();
      $('#task-text').focus();
    } else if (button.dataset.action === 'edit') {
      editingId = id;
      $('#edit-text').value = task.text;
      $('#edit-category').value = task.category;
      setError('#edit-error');
      dialog.showModal();
      $('#edit-text').focus();
    }
  });

  $('#edit-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const task = tasks.get(editingId);
    if (!task) { dialog.close(); return; }
    const text = normalText($('#edit-text').value);
    const category = $('#edit-category').value;
    const error = validate(text, category);
    setError('#edit-error', error);
    if (error) return;
    task.text = text;
    task.category = category;
    updateRow(task);
    commit();
    dialog.close();
  });
  $('#cancel-edit').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { editingId = null; });

  $('.filters').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-filter]');
    if (!button) return;
    statusFilter = button.dataset.filter;
    for (const item of $('.filters').querySelectorAll('button')) {
      item.setAttribute('aria-pressed', String(item === button));
    }
    applyFilters();
  });
  $('#category-filter').addEventListener('change', (event) => {
    categoryFilter = event.target.value;
    applyFilters();
  });

  $('#date').textContent = new Intl.DateTimeFormat('uk-UA', {
    day: 'numeric', month: 'long', year: 'numeric'
  }).format(new Date());
  load();
  const fragment = document.createDocumentFragment();
  for (const task of tasks.values()) fragment.append(createRow(task));
  list.append(fragment);
  updateSummary();
})();
