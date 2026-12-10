(() => {
  'use strict';
  const months = ['Январь', 'Февраль', 'Март'];
  const weekdays = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
  const today = new Date();
  const initial = today.getFullYear() === 2027 && today.getMonth() <= 2 ? today : new Date(2027, 0, 1);
  let month = initial.getMonth();
  let day = initial.getDate();
  const calendar = document.getElementById('calendar-days');
  const previous = document.getElementById('previous');
  const next = document.getElementById('next');

  const storageKey = 'planner2027.tasks';
  const categories = { personal: 'Личное', work: 'Рабочее', travel: 'Отпуск', trip: 'Поездка' };
  let tasks = [];
  let editing = null;
  let lastFormDate = dateString();
  let loadFailed = false;
  const dialog = document.getElementById('task-dialog');
  const form = document.getElementById('task-form');
  const fields = form.elements;
  const error = document.getElementById('form-error');
  const storageError = document.getElementById('storage-error');
  try { const saved = localStorage.getItem(storageKey); if (saved) tasks = JSON.parse(saved); if (!Array.isArray(tasks)) throw new Error(); }
  catch { loadFailed = true; storageError.hidden = false; storageError.textContent = 'Не удалось прочитать сохранённые задачи. Проверьте доступ к хранилищу браузера.'; }
  function save(nextTasks) {
    if (loadFailed) { storageError.hidden = false; storageError.textContent = 'Сохранение недоступно: не удалось прочитать прежние задачи.'; return false; }
    try { localStorage.setItem(storageKey, JSON.stringify(nextTasks)); tasks = nextTasks; storageError.hidden = true; return true; }
    catch { storageError.hidden = false; storageError.textContent = 'Не удалось сохранить задачи. Проверьте доступ к хранилищу браузера.'; return false; }
  }
  function dateString(m = month, d = day) { return `2027-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`; }
  function currentDate() { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`; }
  function isValidDate(value) {
    if (!/^2027-0[1-3]-\d{2}$/.test(value)) return false;
    const [y, m, d] = value.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
  }
  function isRange(task) { return Boolean(task.endDate && task.endDate > task.date); }
  function occursOn(task, date) { return task.date <= date && date <= (task.endDate || task.date); }
  function hasVacation(items, date, excludeId = null) { return items.some(t => t.id !== excludeId && ['travel', 'trip'].includes(t.category) && occursOn(t, date)); }
  function canSchedule(date) { const [, m, d] = date.split('-').map(Number); return details(m - 1, d).schedule && !hasVacation(tasks, date, editing); }
  function asLarge(task) {
    if (task.slot === 'large') return task;
    const time = task.slot.startsWith('hour-') ? `${task.slot.slice(5).padStart(2, '0')}:00` : task.time;
    return { ...task, slot: 'large', time };
  }
  function scheduleGroups(items, date) {
    const groups = new Map();
    const add = (slot, task) => { if (!groups.has(slot)) groups.set(slot, []); groups.get(slot).push(task); };
    const matching = items.filter(t => t.date === date);
    matching.filter(t => t.slot !== 'large').forEach(t => add(t.slot, t));
    for (const task of matching.filter(t => t.slot === 'large' && t.time).sort((a, b) => a.time.localeCompare(b.time))) {
      let slot;
      if (task.time < '09:00' || task.time >= '18:00') {
        const prefix = task.time < '09:00' ? 'morning' : 'evening';
        slot = (groups.get(`${prefix}-1`) || []).length === 0 ? `${prefix}-1` : `${prefix}-2`;
      } else slot = `hour-${Number(task.time.slice(0, 2))}`;
      add(slot, task);
    }
    return groups;
  }
  function fitsSchedule(before, after, date) {
    const [, m, d] = date.split('-').map(Number);
    if (!details(m - 1, d).schedule || hasVacation(after, date)) return true;
    const previous = scheduleGroups(before, date), next = scheduleGroups(after, date);
    for (const [slot, entries] of next) {
      const limit = slot.startsWith('hour-') ? 2 : 1;
      if (entries.length > limit && entries.length > (previous.get(slot) || []).length) return false;
    }
    return true;
  }
  function migrateVacationTasks(items) {
    const now = currentDate();
    return items.map(task => task.date >= now && task.slot !== 'large' && hasVacation(items, task.date) ? asLarge(task) : task);
  }
  const migrated = migrateVacationTasks(tasks);
  if (migrated.some((task, i) => task !== tasks[i])) save(migrated);
  function validateBackup(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data) || ![1, 2].includes(data.version) || !Array.isArray(data.tasks)) return false;
    const ids = new Set(), counts = new Map();
    for (const t of data.tasks) {
      if (!t || typeof t !== 'object' || Array.isArray(t) || typeof t.id !== 'string' || !t.id.trim() || ids.has(t.id)) return false;
      ids.add(t.id);
      if (typeof t.title !== 'string' || !t.title.trim() || t.title.length > 200 || t.title !== t.title.trim()) return false;
      if (typeof t.category !== 'string' || !Object.hasOwn(categories, t.category)) return false;
      if (typeof t.date !== 'string' || !isValidDate(t.date) || typeof t.done !== 'boolean') return false;
      if (typeof t.slot !== 'string' || !/^(large|morning-[12]|evening-[12]|hour-(9|1[0-7]))$/.test(t.slot)) return false;
      if (typeof t.time !== 'string' || (t.time !== '' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(t.time))) return false;
      if (Object.hasOwn(t, 'endDate')) {
        if (typeof t.endDate !== 'string' || !isValidDate(t.endDate) || t.endDate <= t.date || !['travel', 'trip'].includes(t.category) || t.slot !== 'large' || t.time !== '' || t.done) return false;
      }
      if (t.slot !== 'large') {
        const [, m, d] = t.date.split('-').map(Number);
        if (!details(m - 1, d).schedule) return false;
        if (t.slot.startsWith('hour-') && t.time !== '') return false;
        if (t.slot.startsWith('morning-') && (!t.time || t.time >= '09:00')) return false;
        if (t.slot.startsWith('evening-') && (!t.time || t.time < '18:00')) return false;
        const key = `${t.date}/${t.slot}`, count = (counts.get(key) || 0) + 1;
        if (count > (t.slot.startsWith('hour-') ? 2 : 1)) return false;
        counts.set(key, count);
      }
    }
    if (data.version === 2) {
      if (!Array.isArray(data.legacyExceptions) || data.legacyExceptions.some(item => typeof item !== 'string')) return false;
      const exceptions = backupExceptions(data.tasks);
      if (JSON.stringify([...data.legacyExceptions].sort()) !== JSON.stringify(exceptions)) return false;
    }
    return true;
  }
  function backupExceptions(items) {
    const exceptions = [];
    for (const task of items) if (task.category === 'trip' && (task.slot !== 'large' || task.time !== '')) exceptions.push(JSON.stringify(['trip', task.id, task.date, task.slot, task.time]));
    for (const date of new Set(items.map(task => task.date))) {
      const [, m, d] = date.split('-').map(Number);
      if (!details(m - 1, d).schedule || hasVacation(items, date)) continue;
      for (const [slot, occupants] of scheduleGroups(items, date)) {
        if (occupants.length > (slot.startsWith('hour-') ? 2 : 1)) exceptions.push(JSON.stringify(['capacity', date, slot, occupants.map(task => task.id).sort()]));
      }
    }
    return exceptions.sort();
  }
  const backupStatus = document.getElementById('backup-status');
  const backupFile = document.getElementById('backup-file');
  document.getElementById('backup-export').addEventListener('click', () => {
    if (loadFailed) { backupStatus.textContent = 'Не удалось прочитать задачи, поэтому копия не создана.'; return; }
    const blob = new Blob([JSON.stringify({ version: 2, tasks, legacyExceptions: backupExceptions(tasks) }, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = 'планировщик-2027-копия.json'; document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    backupStatus.textContent = 'Резервная копия подготовлена к скачиванию.';
  });
  document.getElementById('backup-import').addEventListener('click', () => { backupFile.value = ''; backupFile.click(); });
  backupFile.addEventListener('change', async () => {
    const file = backupFile.files[0]; if (!file) return;
    backupStatus.textContent = '';
    let data;
    try { data = JSON.parse(await file.text()); }
    catch { backupStatus.textContent = 'Не удалось прочитать файл. Выберите корректную резервную копию JSON.'; return; }
    if (!validateBackup(data)) { backupStatus.textContent = 'Некорректная или неподдерживаемая резервная копия. Текущие задачи не изменены.'; return; }
    const legacyWarning = backupExceptions(data.tasks).length ? '\n\nВ копии есть старые записи, которые не соответствуют текущим ограничениям времени или вместимости. Они будут сохранены.' : '';
    if (!confirm(`Текущие задачи будут полностью заменены содержимым резервной копии.${legacyWarning} Продолжить?`)) { backupStatus.textContent = 'Загрузка отменена. Текущие задачи не изменены.'; return; }
    if (!save(migrateVacationTasks(data.tasks))) { backupStatus.textContent = 'Не удалось сохранить копию. Текущие задачи не изменены.'; return; }
    render(); backupStatus.textContent = 'Задачи восстановлены из резервной копии.';
  });
  function updateOptions(selected = fields.slot.value) {
    fields.slot.replaceChildren();
    const options = [['large', 'Крупные задачи']];
    if (!['travel', 'trip'].includes(fields.category.value) && isValidDate(fields.date.value) && canSchedule(fields.date.value)) {
      options.push(['morning-1', 'Утро — строка 1'], ['morning-2', 'Утро — строка 2']);
      for (let h = 9; h < 18; h++) options.push([`hour-${h}`, `${String(h).padStart(2, '0')}:00–${String(h + 1).padStart(2, '0')}:00`]);
      options.push(['evening-1', 'Вечер — строка 1'], ['evening-2', 'Вечер — строка 2']);
    }
    for (const [value, label] of options) fields.slot.add(new Option(label, value));
    fields.slot.value = options.some(item => item[0] === selected) ? selected : 'large';
    updateTime();
  }
  function populateTimes(existing = '') {
    fields.time.replaceChildren(new Option('Не указано', ''));
    for (let minutes = 6 * 60; minutes <= 22 * 60; minutes += 30) {
      const value = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
      fields.time.add(new Option(value, value));
    }
    if (existing && !Array.from(fields.time.options).some(option => option.value === existing)) {
      fields.time.add(new Option(`${existing} (ранее сохранено)`, existing));
    }
    fields.time.value = existing;
  }
  function updateTime() { document.getElementById('time-label').hidden = fields.multi.checked || fields.category.value === 'trip' || fields.slot.value.startsWith('hour-'); }
  function updateRange() {
    const travel = ['travel', 'trip'].includes(fields.category.value);
    if (travel && fields.slot.value.startsWith('hour-')) fields.time.value = `${fields.slot.value.slice(5).padStart(2, '0')}:00`;
    updateOptions(travel ? 'large' : fields.slot.value);
    document.getElementById('range-choice').hidden = !travel;
    if (!travel) fields.multi.checked = false;
    document.getElementById('end-date-label').hidden = !fields.multi.checked;
    document.getElementById('slot-label').hidden = fields.multi.checked;
    updateTime();
  }
  function openForm(task = null, slot = 'large') {
    if ((task ? task.date : dateString()) < currentDate()) { render(); return; }
    editing = task ? task.id : null;
    form.reset(); error.textContent = '';
    document.getElementById('form-title').textContent = task ? 'Изменить задачу' : 'Новая задача';
    fields.title.value = task?.title || '';
    if (task) fields.category.value = task.category;
    fields.date.min = currentDate() > '2027-01-01' ? currentDate() : '2027-01-01';
    fields.date.value = task?.date || dateString();
    lastFormDate = fields.date.value;
    fields.multi.checked = task ? isRange(task) : false;
    fields.endDate.value = task?.endDate || '';
    populateTimes(task?.time || '');
    updateOptions(task?.slot || slot);
    updateRange();
    dialog.showModal(); fields.title.focus();
  }
  fields.date.addEventListener('change', () => {
    const previousSlot = fields.slot.value;
    if (!fields.multi.checked && previousSlot !== 'large' && isValidDate(fields.date.value) && !canSchedule(fields.date.value)) {
      const message = 'На эту дату нет почасового плана. Перенести задачу в крупные?';
      if (!confirm(message)) { fields.date.value = lastFormDate; return; }
      if (previousSlot.startsWith('hour-')) fields.time.value = `${previousSlot.slice(5).padStart(2, '0')}:00`;
    }
    updateOptions(previousSlot);
    if (isValidDate(fields.date.value)) lastFormDate = fields.date.value;
  });
  fields.slot.addEventListener('change', updateTime);
  form.addEventListener('change', event => { if (event.target.name === 'category') updateRange(); });
  fields.multi.addEventListener('change', updateRange);
  document.getElementById('cancel-task').addEventListener('click', () => dialog.close());
  document.getElementById('add-task').addEventListener('click', () => openForm());
  form.addEventListener('submit', event => {
    event.preventDefault(); error.textContent = '';
    const title = fields.title.value.trim(), category = fields.category.value, date = fields.date.value;
    const multi = ['travel', 'trip'].includes(category) && fields.multi.checked;
    const endDate = multi ? fields.endDate.value : '';
    const range = multi && isValidDate(endDate) && endDate > date;
    const slot = multi ? 'large' : fields.slot.value;
    const time = multi || category === 'trip' || slot.startsWith('hour-') ? '' : fields.time.value;
    if (!title || title.length > 200) { error.textContent = 'Укажите название до 200 символов.'; return; }
    if (!isValidDate(date)) { error.textContent = 'Выберите дату с 1 января по 31 марта 2027 года.'; return; }
    if (date < currentDate()) { error.textContent = 'Нельзя добавить или перенести задачу на прошедшую дату.'; return; }
    if (editing && tasks.find(t => t.id === editing)?.date < currentDate()) { error.textContent = 'Прошедшую задачу можно только отметить выполненной.'; return; }
    if (multi && (!isValidDate(endDate) || endDate < date)) { error.textContent = 'Укажите дату окончания не раньше начала и в пределах квартала.'; return; }
    if (!categories[category]) { error.textContent = 'Выберите категорию.'; return; }
    if (slot !== 'large' && !canSchedule(date)) { error.textContent = 'На эту дату почасовой план недоступен.'; return; }
    if (time && !Array.from(fields.time.options).some(option => option.value === time)) { error.textContent = 'Выберите время из списка.'; return; }
    if ((slot.startsWith('morning-') && (!time || time >= '09:00')) || (slot.startsWith('evening-') && (!time || time < '18:00'))) { error.textContent = 'Укажите время в пределах выбранной строки.'; return; }
    const existing = tasks.filter(t => t.id !== editing && t.date === date && t.slot === slot);
    if ((slot.startsWith('hour-') && existing.length >= 2) || ((slot.startsWith('morning-') || slot.startsWith('evening-')) && existing.length >= 1)) { error.textContent = 'В этой строке нет свободного места.'; return; }
    const old = tasks.find(t => t.id === editing);
    const task = { id: editing || `${Date.now()}-${Math.random().toString(36).slice(2)}`, title, category, date, slot, time, done: range || (old && isRange(old)) ? false : old?.done || false };
    if (range) task.endDate = endDate;
    const updated = editing ? tasks.map(t => t.id === editing ? task : t) : [...tasks, task];
    const normalized = migrateVacationTasks(updated);
    if (!fitsSchedule(tasks, normalized, date)) { error.textContent = 'В этом времени нет свободного места.'; return; }
    if (save(normalized)) { const parts = date.split('-').map(Number); month = parts[1] - 1; day = parts[2]; dialog.close(); render(); }
    else error.textContent = 'Задача не сохранена: хранилище недоступно.';
  });
  function taskElement(task) {
    const range = isRange(task);
    const row = document.createElement('div'); row.className = `task category-${task.category}${range ? '' : task.done ? ' done' : task.date < currentDate() ? ' overdue' : ''}`; row.dataset.taskId = task.id;
    const check = document.createElement('input'); check.type = 'checkbox'; check.checked = task.done; check.setAttribute('aria-label', `Выполнено: ${task.title}`);
    check.addEventListener('change', () => { if (save(tasks.map(t => t.id === task.id ? { ...t, done: check.checked } : t))) { render(); const restored = Array.from(document.querySelectorAll('.task')).find(row => row.dataset.taskId === task.id); restored?.querySelector('input[type=checkbox]')?.focus(); } else check.checked = task.done; });
    const content = document.createElement('div'); content.className = 'task-content';
    const name = document.createElement('span'); name.className = 'task-name'; name.textContent = task.title;
    const meta = document.createElement('small');
    const displayDate = value => value.split('-').reverse().join('.');
    meta.textContent = range ? `${categories[task.category]} · ${displayDate(task.date)} — ${displayDate(task.endDate)}` : `${categories[task.category]}${task.done ? ' · Выполнено' : task.date < currentDate() ? ' · Не выполнено' : ''}`;
    content.append(name, meta);
    const time = document.createElement('span'); time.className = 'task-time'; time.textContent = task.time;
    const edit = document.createElement('button'); edit.type = 'button'; edit.className = 'task-action'; edit.textContent = 'Изменить'; edit.addEventListener('click', () => openForm(task));
    const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'task-action'; remove.textContent = 'Удалить'; remove.addEventListener('click', () => { if (task.date < currentDate()) { render(); return; } if (confirm(range ? `Удалить запись «${categories[task.category]}»? Отметки исчезнут на всех датах диапазона.` : 'Удалить эту задачу?') && task.date >= currentDate() && save(tasks.filter(t => t.id !== task.id))) render(); });
    if (!range) row.append(check);
    row.append(content, time);
    if (task.date >= currentDate()) row.append(edit, remove);
    return row;
  }
  function details(m, d) {
    const weekday = new Date(2027, m, d).getDay();
    const holiday = (m === 0 && d <= 8) || (m === 1 && d === 23) || (m === 2 && d === 8);
    const specialWork = m === 1 && d === 20;
    const transferred = m === 1 && d === 22;
    const weekend = (weekday === 0 || weekday === 6) && !specialWork;
    const off = holiday || transferred || weekend;
    return { off, work: !off, schedule: !off && weekday >= 1 && weekday <= 5,
      label: specialWork ? 'Рабочая суббота, сокращённый день' : transferred ? 'Перенесённый выходной' : holiday ? 'Праздничный день' : weekend ? 'Выходной день' : 'Рабочий день' };
  }
  let displayedDate = currentDate();
  function render() {
    displayedDate = currentDate();
    document.getElementById('month').textContent = `${months[month]} 2027`;
    previous.disabled = month === 0;
    next.disabled = month === 2;
    calendar.replaceChildren();
    const offset = (new Date(2027, month, 1).getDay() + 6) % 7;
    for (let i = 0; i < offset; i++) {
      const blank = document.createElement('span'); blank.className = 'blank'; blank.setAttribute('aria-hidden', 'true'); calendar.append(blank);
    }
    const count = new Date(2027, month + 1, 0).getDate();
    for (let n = 1; n <= count; n++) {
      const info = details(month, n);
      const button = document.createElement('button');
      button.type = 'button'; button.className = `day${info.off ? ' off' : ''}${n === day ? ' selected' : ''}`;
      button.dataset.date = `2027-${String(month + 1).padStart(2, '0')}-${String(n).padStart(2, '0')}`;
      button.setAttribute('aria-label', `${n} ${months[month].toLowerCase()} 2027, ${info.label}`);
      button.setAttribute('aria-pressed', String(n === day));
      const number = document.createElement('span'); number.textContent = n; button.append(number);
      if (info.off || (month === 1 && n === 20)) {
        const mark = document.createElement('small'); mark.textContent = month === 1 && n === 20 ? 'рабочий' : info.label === 'Праздничный день' ? 'праздник' : 'выходной'; button.append(mark);
      }
      const dayTasks = tasks.filter(t => occursOn(t, button.dataset.date));
      if (dayTasks.some(t => t.category === 'travel')) {
        button.classList.add('vacation');
        const mark = document.createElement('small'); mark.textContent = 'Отпуск'; mark.className = 'vacation-label'; button.append(mark);
      }
      if (dayTasks.some(t => t.category === 'trip')) {
        button.classList.add('trip');
        const mark = document.createElement('small'); mark.textContent = 'Поездка'; mark.className = 'trip-label'; button.append(mark);
      }
      if (dayTasks.length) {
        const dots = document.createElement('span'); dots.className = 'category-dots';
        for (const category of ['personal', 'work']) if (dayTasks.some(t => t.category === category)) { const dot = document.createElement('i'); dot.className = `dot dot-${category}`; dot.setAttribute('title', categories[category]); dots.append(dot); }
        button.append(dots);
        button.setAttribute('aria-label', `${button.getAttribute('aria-label')}, задачи: ${[...new Set(dayTasks.map(t => categories[t.category]))].join(', ')}`);
      }
      button.addEventListener('click', () => { day = n; render(); calendar.querySelector('[aria-pressed="true"]').focus(); });
      calendar.append(button);
    }
    const info = details(month, day);
    document.getElementById('day-title').textContent = `${day} ${['января', 'февраля', 'марта'][month]}, ${weekdays[new Date(2027, month, day).getDay()]}`;
    const kind = document.getElementById('day-kind'); kind.textContent = info.label; kind.classList.toggle('off', info.off);
    const isPast = dateString() < currentDate();
    document.getElementById('past-notice').hidden = !isPast;
    document.getElementById('add-task').disabled = isPast;
    const dailyTasks = tasks.filter(t => occursOn(t, dateString()));
    const large = document.getElementById('large-tasks'); large.replaceChildren();
    const vacation = hasVacation(tasks, dateString());
    const hasSchedule = info.schedule && !vacation;
    const largeTasks = hasSchedule ? dailyTasks.filter(t => t.slot === 'large' && !t.time) : dailyTasks.map(asLarge).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
    const groups = hasSchedule ? scheduleGroups(tasks, dateString()) : new Map();
    if (!largeTasks.length) { const empty = document.createElement('p'); empty.className = 'empty'; empty.textContent = 'Здесь будут ваши планы на день'; large.append(empty); }
    else largeTasks.forEach(task => large.append(taskElement(task)));
    const schedule = document.getElementById('schedule'); schedule.replaceChildren();
    if (hasSchedule) {
      const heading = document.createElement('div'); heading.className = 'section-heading';
      const title = document.createElement('h3'); title.textContent = 'Почасовой план'; heading.append(title); schedule.append(heading);
      function slot(time, label, type, slotId) {
        const row = document.createElement('div'); row.className = 'slot'; row.dataset.slot = type;
        const a = document.createElement('span'); a.className = 'slot-time'; a.textContent = time;
        const b = document.createElement('div'); b.className = 'slot-content';
        const occupants = groups.get(slotId) || []; occupants.forEach(task => b.append(taskElement(task)));
        const capacity = type === 'hour' ? 2 : 1;
        if (!isPast && occupants.length < capacity) { const add = document.createElement('button'); add.type = 'button'; add.className = 'slot-add'; add.textContent = '+ Добавить'; add.setAttribute('aria-label', `Добавить задачу: ${time}${type === 'hour' ? '' : `, строка ${slotId.slice(-1)}`}`); add.addEventListener('click', () => openForm(null, slotId)); b.append(add); }
        row.append(a, b); schedule.append(row);
      }
      for (let i = 0; i < 2; i++) slot('До 09:00', 'Свободно', 'morning', `morning-${i + 1}`);
      for (let hour = 9; hour < 18; hour++) slot(`${String(hour).padStart(2, '0')}:00–${String(hour + 1).padStart(2, '0')}:00`, 'Свободно', 'hour', `hour-${hour}`);
      for (let i = 0; i < 2; i++) slot('С 18:00', 'Свободно', 'evening', `evening-${i + 1}`);
    }
  }
  function refreshDateOnInteraction() { if (displayedDate !== currentDate()) render(); }
  document.addEventListener('click', refreshDateOnInteraction);
  document.addEventListener('keydown', () => { if (displayedDate !== currentDate()) setTimeout(refreshDateOnInteraction, 0); });
  previous.addEventListener('click', () => { if (month > 0) { month--; day = 1; render(); } });
  next.addEventListener('click', () => { if (month < 2) { month++; day = 1; render(); } });
  render();
})();
