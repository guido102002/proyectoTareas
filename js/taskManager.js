// Fecha local en formato AAAA-MM-DD, con un desplazamiento opcional en días
function localISODate(daysFromToday = 0) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().split('T')[0];
}

class TaskManager {
  constructor() {
    this.tasks = [];
    this.currentId = 1;
    this.SEV_LABEL = { critica: 'Crítica', alta: 'Alta', media: 'Media', baja: 'Baja' };
    this.STATUS_LABEL = { pendiente: 'Pendiente', 'en-proceso': 'En proceso', finalizada: 'Finalizada' };
  }

  // Datos de ejemplo: las fechas se calculan desde hoy para que no nazcan vencidas
  getSampleTasks() {
    this.currentId = 1;
    const samples = [
      { title: 'Parchear Log4Shell en producción', description: 'Actualizar las librerías afectadas y validar con un escaneo posterior.', category: 'AppSec / DevSecOps', priority: 'critica', dueDate: localISODate(3), reference: 'CVE-2021-44228', status: 'en-proceso' },
      { title: 'Triage de alertas del SIEM', description: 'Clasificar las alertas de las últimas 24 horas y escalar los incidentes confirmados.', category: 'Blue Team / SOC', priority: 'alta', dueDate: localISODate(1), reference: 'SEC-102', status: 'pendiente' },
      { title: 'Pentest a la API de pagos', description: 'Probar autenticación, autorización y validación de entradas según OWASP API Top 10.', category: 'Pentesting / Red Team', priority: 'alta', dueDate: localISODate(10), reference: '', status: 'pendiente' },
      { title: 'Informe de inteligencia de amenazas', description: 'Resumir las campañas de phishing del mes y sus indicadores de compromiso.', category: 'Threat Intelligence', priority: 'media', dueDate: localISODate(7), reference: '', status: 'en-proceso' },
      { title: 'Revisar política de contraseñas', description: 'Comparar la política vigente con los controles ISO 27001 y proponer ajustes.', category: 'GRC / Cumplimiento', priority: 'baja', dueDate: localISODate(15), reference: '', status: 'finalizada' }
    ];
    return samples.map(task => ({ id: this.currentId++, ...task }));
  }

  // Convierte tareas de versiones anteriores (campo "done") al campo "status"
  normalizeTask(t) {
    const { done, ...rest } = t;
    const status = this.STATUS_LABEL[rest.status] ? rest.status : (done ? 'finalizada' : 'pendiente');
    return { ...rest, status };
  }

  save() {
    try {
      localStorage.setItem('tasks', JSON.stringify(this.tasks));
      localStorage.setItem('currentId', String(this.currentId));
    } catch {
      // Sin almacenamiento disponible: la app sigue funcionando en memoria
    }
  }

  load() {
    try {
      const tasksJson = localStorage.getItem('tasks');
      if (tasksJson === null) {
        this.tasks = this.getSampleTasks();
        this.save();
        return;
      }
      const data = JSON.parse(tasksJson);
      this.tasks = Array.isArray(data) ? data.map(t => this.normalizeTask(t)) : [];
      const storedId = Number(localStorage.getItem('currentId')) || 1;
      const maxId = this.tasks.reduce((max, t) => Math.max(max, Number(t.id) || 0), 0);
      this.currentId = Math.max(storedId, maxId + 1);
    } catch {
      this.tasks = this.getSampleTasks();
    }
  }

  addTask(data) {
    const task = { id: this.currentId++, ...data };
    this.tasks.unshift(task);
    return task;
  }

  getTaskById(taskId) {
    return this.tasks.find(task => task.id === taskId);
  }

  // Edita una tarea conservando su id
  updateTask(taskId, data) {
    const task = this.getTaskById(taskId);
    if (!task) return;
    if (data.status === 'finalizada' && task.status !== 'finalizada') {
      task.previousStatus = task.status;
    }
    Object.assign(task, data);
  }

  // Al desmarcar, la tarea recupera el estado que tenía antes
  toggleTaskStatus(taskId) {
    const task = this.getTaskById(taskId);
    if (!task) return;
    if (task.status === 'finalizada') {
      task.status = task.previousStatus || 'pendiente';
    } else {
      task.previousStatus = task.status;
      task.status = 'finalizada';
    }
  }

  deleteTask(taskId) {
    this.tasks = this.tasks.filter(task => task.id !== taskId);
  }

  // Se usa textContent (nunca innerHTML) para evitar XSS
  el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  button(className, text) {
    const btn = this.el('button', `${className} btn btn-sm`, text);
    btn.type = 'button';
    return btn;
  }

  createTaskHtml(task) {
    const isDone = task.status === 'finalizada';
    const card = this.el('article', `task-card sev-${task.priority}${isDone ? ' done' : ''}`);
    card.dataset.taskId = task.id;

    const top = this.el('div', 'd-flex justify-content-between align-items-start gap-2 mb-1');
    const title = this.el('h3', 'h6 task-title mb-0');
    if (isDone) title.appendChild(this.el('span', 'check-icon me-1', '✔'));
    title.appendChild(this.el('span', 'task-title-text', task.title));

    const badges = this.el('div', 'd-flex flex-wrap justify-content-end gap-1 flex-shrink-0');
    badges.append(
      this.el('span', `badge badge-sev-${task.priority}`, this.SEV_LABEL[task.priority]),
      this.el('span', `badge badge-status-${task.status}`, this.STATUS_LABEL[task.status])
    );
    top.append(title, badges);

    const meta = this.el('div', 'task-meta d-flex flex-wrap gap-3 mb-3');
    meta.append(
      this.el('span', '', `🛡 ${task.category}`),
      this.el('span', '', `⏱ ${task.dueDate}`)
    );
    if (task.reference) meta.appendChild(this.el('span', 'ref-tag', task.reference));

    const actions = this.el('div', 'd-flex flex-wrap gap-2');
    actions.append(
      this.button(
        `done-button ${isDone ? 'btn-outline-warning' : 'btn-outline-success'}`,
        isDone ? '↩ Desmarcar' : '✔ Marcar como completada'
      ),
      this.button('edit-button btn-outline-info', 'Editar'),
      this.button('delete-button btn-outline-danger', 'Eliminar')
    );

    card.append(top, this.el('p', 'task-desc mb-2', task.description), meta, actions);
    return card;
  }

  render() {
    const mode = document.getElementById('filter').value;
    const visible = this.tasks.filter(t => mode === 'todas' || t.status === mode);

    document.getElementById('taskList').replaceChildren(...visible.map(t => this.createTaskHtml(t)));
    document.getElementById('emptyState').classList.toggle('d-none', visible.length > 0);

    const count = status => this.tasks.filter(t => t.status === status).length;
    document.getElementById('countTotal').textContent = this.tasks.length;
    document.getElementById('countPending').textContent = count('pendiente');
    document.getElementById('countProgress').textContent = count('en-proceso');
    document.getElementById('countDone').textContent = count('finalizada');
  }
}