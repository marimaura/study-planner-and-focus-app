/* =============================================
   STUDY PLANNER — SCRIPT.JS
   Timer + Tasks (AJAX через fetch)
   ============================================= */

/* =============================================
   НАСТРОЙКИ
   ============================================= */
const API_URL   = 'api.php';           // путь к PHP-файлу
let TIMER_SEC = 25 * 60;         

/* =============================================
   ТАЙМЕР
   ============================================= */
let timeLeft    = TIMER_SEC;          // текущее время
let timerInterval = null;             // интервал
let isRunning   = false;              // флаг работы

// SVG кольцо — добавляем градиент
(function setupRing() {
  const svg = document.querySelector('.progress-ring');
  const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
  defs.innerHTML = `
    <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%"   stop-color="#7c3aed"/>
      <stop offset="100%" stop-color="#06b6d4"/>
    </linearGradient>
  `;
  svg.prepend(defs);
  updateRing(timeLeft);
})();

// Обновить отображение кольца и цифр
function updateTimerDisplay(seconds) {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  document.getElementById('timerDisplay').textContent = `${m}:${s}`;
  updateRing(seconds);

  // Цветовые состояния
  const display = document.getElementById('timerDisplay');
  display.classList.remove('finishing', 'done');
  if (seconds <= 0) {
    display.classList.add('done');
  } else if (seconds <= 60) {
    display.classList.add('finishing');
  }
}

// Обновить кольцо SVG
function updateRing(seconds) {
  const ring = document.getElementById('ringProgress');
  const circumference = 2 * Math.PI * 96; // r=96
  const progress = seconds / TIMER_SEC;
  const offset = circumference * (1 - progress);
  ring.style.strokeDasharray  = circumference;
  ring.style.strokeDashoffset = offset;
}

// Старт
function startTimer() {
  if (isRunning) return;

  // 👉 Берём новое время ТОЛЬКО если таймер на нуле
  if (timeLeft <= 0) {
    const input = document.getElementById('timeInput').value;

    if (input && input > 0) {
      TIMER_SEC = input * 60;
      timeLeft  = TIMER_SEC;
    } else {
      timeLeft = TIMER_SEC;
    }
  }

  isRunning = true;
  document.getElementById('btnStart').disabled  = true;
  document.getElementById('btnPause').disabled  = false;
  document.getElementById('timerStatus').textContent = '⚡ Focusing...';

  timerInterval = setInterval(() => {
    timeLeft--;
    updateTimerDisplay(timeLeft);

    if (timeLeft <= 0) {
      clearInterval(timerInterval);
      isRunning = false;
      timerDone();
    }
  }, 1000);
}

// Пауза
function pauseTimer() {
  if (!isRunning) return;
  clearInterval(timerInterval);
  isRunning = false;
  document.getElementById('btnStart').disabled  = false;
  document.getElementById('btnPause').disabled  = true;
  document.getElementById('timerStatus').textContent = '⏸ Paused';
}

// Сброс
function resetTimer() {
  clearInterval(timerInterval);
  isRunning = false;
  const input = document.getElementById('timeInput').value;
if (input && input > 0) {
  TIMER_SEC = input * 60;
}
timeLeft = TIMER_SEC;
  updateTimerDisplay(timeLeft);
  document.getElementById('btnStart').disabled  = false;
  document.getElementById('btnPause').disabled  = true;
  document.getElementById('timerStatus').textContent = 'Ready to focus 🎯';
  document.getElementById('timerDisplay').classList.remove('finishing', 'done');
}

// Завершение таймера
function timerDone() {
  document.getElementById('timerStatus').textContent = '✅ Session complete!';
  document.getElementById('btnStart').disabled  = false;
  document.getElementById('btnPause').disabled  = true;

  // Попытка воспроизвести звук (может не работать без пользовательского жеста — это нормально)
  try { document.getElementById('doneSound').play(); } catch(e) {}

  // Алерт через небольшую задержку
  setTimeout(() => {
    showToast('🎉 25 minutes done! Take a break!');
  }, 200);
}

/* =============================================
   ЗАДАЧИ — РАБОТА С API
   ============================================= */

// Загрузить все задачи при старте страницы
window.addEventListener('DOMContentLoaded', () => {
  loadTasks();
});

// GET — получить задачи
async function loadTasks() {
  try {
    const res  = await fetch(API_URL);
    const data = await res.json();
    renderTasks(data);
  } catch (err) {
    showToast('⚠️ Cannot connect to server', true);
    console.error('Load error:', err);
  }
}

// Отрисовать список задач
function renderTasks(tasks) {
  const list       = document.getElementById('taskList');
  const emptyState = document.getElementById('emptyState');
  list.innerHTML   = '';

  if (!tasks || tasks.length === 0) {
    emptyState.style.display = 'block';
    updateStats(0, 0);
    return;
  }

  emptyState.style.display = 'none';
  let doneCount = 0;

  tasks.forEach(task => {
    if (task.is_done == 1) doneCount++;
    const li = createTaskElement(task);
    list.appendChild(li);
  });

  updateStats(tasks.length, doneCount);
}

// Создать HTML-элемент задачи
function createTaskElement(task) {
  const li = document.createElement('li');
  li.classList.add('task-item');
  li.dataset.id = task.id;
  if (task.is_done == 1) li.classList.add('done');

  li.innerHTML = `
    <input
      type="checkbox"
      class="task-checkbox"
      ${task.is_done == 1 ? 'checked' : ''}
      onchange="toggleTask(${task.id}, this.checked)"
    />
    <span class="task-text">${escapeHtml(task.text)}</span>
    <button class="btn-delete" onclick="deleteTask(${task.id}, this)" title="Delete">
      <i class="fas fa-trash-alt"></i>
    </button>
  `;
  return li;
}

// POST — добавить задачу
async function addTask() {
  const input = document.getElementById('taskInput');
  const text  = input.value.trim();

  if (!text) {
    input.focus();
    return;
  }

  try {
    const res  = await fetch(API_URL, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ text })
    });
    const newTask = await res.json();

    if (newTask && newTask.id) {
      // Добавить в начало списка с анимацией
      const list = document.getElementById('taskList');
      document.getElementById('emptyState').style.display = 'none';
      const li = createTaskElement(newTask);
      list.prepend(li);

      // Обновить счётчики
      const total = list.querySelectorAll('.task-item').length;
      const done  = list.querySelectorAll('.task-item.done').length;
      updateStats(total, done);

      input.value = '';
      input.focus();
    }
  } catch (err) {
    showToast('⚠️ Failed to add task', true);
    console.error('Add error:', err);
  }
}

// PUT — переключить статус выполнения
async function toggleTask(id, isDone) {
  try {
    await fetch(API_URL, {
      method:  'PUT',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ id, is_done: isDone ? 1 : 0 })
    });

    // Обновить класс задачи
    const li = document.querySelector(`.task-item[data-id="${id}"]`);
    if (li) {
      li.classList.toggle('done', isDone);
    }

    // Пересчитать счётчики
    const list  = document.getElementById('taskList');
    const total = list.querySelectorAll('.task-item').length;
    const done  = list.querySelectorAll('.task-item.done').length;
    updateStats(total, done);

  } catch (err) {
    console.error('Toggle error:', err);
  }
}

// DELETE — удалить задачу
async function deleteTask(id, btn) {
  const li = btn.closest('.task-item');

  // Анимация удаления
  li.classList.add('removing');
  li.style.pointerEvents = 'none';

  try {
    await fetch(API_URL, {
      method:  'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ id })
    });

    // Удалить из DOM после анимации
    setTimeout(() => {
      li.remove();
      const list  = document.getElementById('taskList');
      const total = list.querySelectorAll('.task-item').length;
      const done  = list.querySelectorAll('.task-item.done').length;
      updateStats(total, done);

      if (total === 0) {
        document.getElementById('emptyState').style.display = 'block';
      }
    }, 320);

  } catch (err) {
    li.classList.remove('removing');
    li.style.pointerEvents = '';
    showToast('⚠️ Failed to delete task', true);
    console.error('Delete error:', err);
  }
}

/* =============================================
   ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
   ============================================= */

// Обновить счётчики задач
function updateStats(total, done) {
  document.getElementById('totalCount').textContent = `${total} task${total !== 1 ? 's' : ''}`;
  document.getElementById('doneCount').textContent  = `${done} done`;
}

// Защита от XSS — экранирование HTML
function escapeHtml(str) {
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(str));
  return div.innerHTML;
}

// Toast уведомление
let toastTimer = null;
function showToast(message, isError = false) {
  // Создаём toast если нет
  let toast = document.querySelector('.toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.toggle('error', isError);

  // Показать
  toast.classList.add('show');

  // Скрыть через 3 сек
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3000);
}