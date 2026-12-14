(() => {
  'use strict';

  const taskManager = new TaskManager();
  const $ = id => document.getElementById(id);

  const form = $('taskForm');
  const taskList = $('taskList');
  const filter = $('filter');
  const FIELD_NAMES = ['title', 'description', 'category', 'priority', 'status', 'dueDate', 'reference'];
  const fields = Object.fromEntries(FIELD_NAMES.map(name => [name, $(name)]));

  // Acepta un CVE (CVE-2024-12345) o un ticket (SEC-102)
  const REFERENCE_REGEX = /^(CVE-\d{4}-\d{4,}|(?!CVE-)[A-Z]{2,10}-\d{1,8})$/i;

  let editingId = null; // id de la tarea en edición, o null si se está creando

  taskManager.load();
  taskManager.render();
  fields.dueDate.min = localISODate();

  // ---------- Validación ----------
  // originalDate permite editar una tarea vencida sin obligar a cambiar su fecha
  function validFormFieldInput(data, originalDate) {
    const errors = {};
    const title = (data.title || '').trim();
    const description = (data.description || '').trim();
    const reference = (data.reference || '').trim();

    if (title.length === 0) errors.title = 'El nombre de la tarea no puede estar vacío.';
    else if (title.length < 5) errors.title = 'El nombre debe tener mínimo 5 caracteres.';
    else if (title.length > 80) errors.title = 'El nombre debe tener máximo 80 caracteres.';

    if (description.length === 0) errors.description = 'La descripción no puede estar vacía.';
    else if (description.length > 250) errors.description = 'La descripción debe tener máximo 250 caracteres.';

    if (!data.category) errors.category = 'Selecciona un área.';
    if (!data.priority) errors.priority = 'Selecciona la severidad.';
    if (!data.status) errors.status = 'Selecciona un estado.';

    if (!data.dueDate) errors.dueDate = 'Debes indicar una fecha de entrega.';
    else if (data.dueDate < localISODate() && data.dueDate !== originalDate) {
      errors.dueDate = 'La fecha de entrega no puede ser anterior a hoy.';
    }

    if (reference && !REFERENCE_REGEX.test(reference)) {
      errors.reference = 'Usa CVE-AAAA-NNNN o un ticket como SEC-102.';
    }

    return { valid: Object.keys(errors).length === 0, errors };
  }

  const readFormData = () =>
    Object.fromEntries(FIELD_NAMES.map(name => [name, fields[name].value.trim()]));

  const validate = () =>
    validFormFieldInput(readFormData(), taskManager.getTaskById(editingId)?.dueDate);

  function paintField(name, errors) {
    const input = fields[name];
    input.classList.toggle('is-invalid', Boolean(errors[name]));
    input.classList.toggle('is-valid', !errors[name] && input.value.trim() !== '');
    if (errors[name]) $(`${name}Error`).textContent = errors[name];
  }

  function showAlert(errors) {
    const messages = Object.values(errors);
    $('formAlertTitle').textContent = messages.length === 1
      ? 'Hay 1 dato por corregir:'
      : `Hay ${messages.length} datos por corregir:`;
    $('formAlertList').replaceChildren(...messages.map(msg => {
      const li = document.createElement('li');
      li.textContent = msg;
      return li;
    }));
    $('formAlert').classList.toggle('d-none', messages.length === 0);
  }

  FIELD_NAMES.forEach(name => {
    const input = fields[name];
    const eventName = (input.tagName === 'SELECT' || input.type === 'date') ? 'change' : 'input';
    input.addEventListener(eventName, () => {
      const { errors } = validate();
      paintField(name, errors);
      if (!$('formAlert').classList.contains('d-none')) showAlert(errors);
    });
  });

  // ---------- Modo crear / editar ----------
  function setMode(id) {
    editingId = id;
    const editing = id !== null;
    $('formTitle').textContent = editing ? '[ Editar tarea ]' : '[ Nueva tarea ]';
    $('btnSubmit').textContent = editing ? 'Guardar cambios' : '+ Agregar tarea';
    $('btnReset').textContent = editing ? 'Cancelar' : 'Limpiar';
  }

  function startEdit(task) {
    form.reset();
    FIELD_NAMES.forEach(name => { fields[name].value = task[name] || ''; });
    setMode(task.id);
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    fields.title.focus({ preventScroll: true });
  }

  // "Limpiar", "Cancelar" y form.reset() vuelven al modo crear
  form.addEventListener('reset', () => {
    setMode(null);
    FIELD_NAMES.forEach(name => fields[name].classList.remove('is-valid', 'is-invalid'));
    showAlert({});
  });

  function saveAndRender() {
    taskManager.save();
    taskManager.render();
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    const { valid, errors } = validate();
    FIELD_NAMES.forEach(name => paintField(name, errors));

    if (!valid) {
      showAlert(errors);
      form.querySelector('.is-invalid')?.focus();
      return;
    }

    const data = readFormData();
    data.reference = data.reference.toUpperCase();

    if (editingId === null) taskManager.addTask(data);
    else taskManager.updateTask(editingId, data);

    filter.value = 'todas'; // así la tarea guardada siempre queda a la vista
    saveAndRender();
    form.reset();
  });

  // Un solo listener para todos los botones de las tarjetas
  taskList.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;

    const taskId = Number(button.closest('[data-task-id]').dataset.taskId);
    const task = taskManager.getTaskById(taskId);
    if (!task) return;

    if (button.classList.contains('edit-button')) {
      startEdit(task);
      return;
    }

    if (button.classList.contains('done-button')) {
      taskManager.toggleTaskStatus(taskId);
    } else if (button.classList.contains('delete-button')) {
      if (!confirm(`¿Eliminar la tarea "${task.title}"?`)) return;
      taskManager.deleteTask(taskId);
    }

    if (taskId === editingId) form.reset();
    saveAndRender();
  });

  filter.addEventListener('change', () => taskManager.render());
})();