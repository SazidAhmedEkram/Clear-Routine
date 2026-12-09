const STORAGE_KEY = 'clear-routine-data-v1';
const DAY_IN_MS = 24 * 60 * 60 * 1000;
const DEFAULT_TREATMENT_START = '2026-12-10';

const medicines = [
  {
    id: 'zimax',
    name: 'Zimax',
    detail: '500 mg · 1 tablet',
    instruction: 'Take in the morning · 3 days on, 4 days off',
    timeOfDay: 'morning',
    illustration: 'tablet',
    tone: 'green',
    defaultReminder: '09:00',
    schedule: 'cycle',
  },
  {
    id: 'clindex',
    name: 'Clindex-B gel',
    detail: 'Topical gel · Nights',
    instruction: 'Apply a thin layer at night',
    timeOfDay: 'night',
    illustration: 'gel',
    tone: 'peach',
    defaultReminder: '21:00',
    schedule: 'twoMonths',
  },
  {
    id: 'nizoder',
    name: 'Nizoder shampoo',
    detail: 'Shampoo · every other day',
    instruction: 'Use any time of day · leave the lather on for 5 minutes',
    timeOfDay: 'flexible',
    illustration: 'shampoo',
    tone: 'lavender',
    defaultReminder: '08:00',
    schedule: 'alternate',
  },
  {
    id: 'cosmotrain',
    name: 'Cosmotrain cream',
    detail: 'Topical cream · Nights',
    instruction: 'Apply at night · starts after 2 months',
    timeOfDay: 'night',
    illustration: 'cream',
    tone: 'rose',
    defaultReminder: '21:00',
    schedule: 'cosmo',
  },
];

const routineGroups = [
  {
    id: 'morning',
    title: 'Morning',
    description: 'Scheduled on Zimax course days',
  },
  {
    id: 'night',
    title: 'Night',
    description: 'Evening topical treatment',
  },
  {
    id: 'flexible',
    title: 'Flexible time',
    description: 'Nizoder every other day · timing not specified',
  },
];

const today = startOfDay(new Date());
let appData = loadData();
let state = getActiveProfile();
let selectedDate = startOfDay(new Date());
let toastTimer;
const sentReminders = new Set();

// Date helpers use local dates so the tracker follows the user's timezone.
function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function toDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function fromDateKey(dateKey) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function addDays(date, numberOfDays) {
  const result = new Date(date);
  result.setDate(result.getDate() + numberOfDays);
  return result;
}

function addMonths(date, numberOfMonths) {
  const result = new Date(date);
  const originalDay = result.getDate();

  result.setDate(1);
  result.setMonth(result.getMonth() + numberOfMonths);

  const lastDayOfMonth = new Date(
    result.getFullYear(),
    result.getMonth() + 1,
    0,
  ).getDate();

  result.setDate(Math.min(originalDay, lastDayOfMonth));
  return result;
}

function formatDate(date, options = { weekday: 'long', month: 'long', day: 'numeric' }) {
  return date.toLocaleDateString(undefined, options);
}

function createId() {
  return globalThis.crypto?.randomUUID?.()
    ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function createProfile(name = 'My routine', id = createId()) {
  const reminders = Object.fromEntries(
    medicines.map((medicine) => [medicine.id, medicine.defaultReminder]),
  );

  return {
    id,
    name,
    startDate: toDateKey(today),
    reminders,
    logs: {},
  };
}

function normalizeProfile(profile) {
  const defaultReminders = Object.fromEntries(
    medicines.map((medicine) => [medicine.id, medicine.defaultReminder]),
  );

  return {
    ...profile,
    id: profile.id || createId(),
    name: profile.name || 'My routine',
    startDate: profile.startDate || toDateKey(today),
    reminders: { ...defaultReminders, ...profile.reminders },
    logs: profile.logs || {},
  };
}

// Upgrade older single-profile data without losing the user's checkoff history.
function loadData() {
  try {
    const savedData = JSON.parse(localStorage.getItem(STORAGE_KEY));

    if (savedData?.profiles?.length) {
      const profiles = savedData.profiles.map(normalizeProfile);
      const activeProfileExists = profiles.some(
        (profile) => profile.id === savedData.activeProfileId,
      );

      return {
        profiles,
        activeProfileId: activeProfileExists
          ? savedData.activeProfileId
          : profiles[0].id,
      };
    }

    if (savedData?.startDate && savedData?.logs) {
      const profile = normalizeProfile({
        ...savedData,
        id: createId(),
        name: savedData.name || 'My routine',
      });

      return { profiles: [profile], activeProfileId: profile.id };
    }
  } catch (error) {
    console.warn('Could not read the saved routine.', error);
  }

  const profile = createProfile();
  profile.startDate = DEFAULT_TREATMENT_START;
  return { profiles: [profile], activeProfileId: profile.id };
}

function getActiveProfile() {
  const profile = appData.profiles.find(
    (item) => item.id === appData.activeProfileId,
  ) || appData.profiles[0];

  appData.activeProfileId = profile.id;

  // The original starter profile uses the treatment date provided by the user.
  if (profile.name === 'My routine' && profile.startDate === toDateKey(today)) {
    profile.startDate = DEFAULT_TREATMENT_START;
  }

  return profile;
}

function saveData() {
  appData.activeProfileId = state.id;

  const profileIndex = appData.profiles.findIndex(
    (profile) => profile.id === state.id,
  );

  if (profileIndex === -1) {
    appData.profiles.push(state);
  } else {
    appData.profiles[profileIndex] = state;
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
  } catch (error) {
    console.warn('Could not save the routine.', error);
    showToast('Could not save on this device. Check browser storage.');
  }
}

function isMedicineScheduled(medicine, date) {
  const startDate = fromDateKey(state.startDate);
  const dayNumber = Math.floor(
    (startOfDay(date) - startOfDay(startDate)) / DAY_IN_MS,
  );

  if (dayNumber < 0) return false;

  switch (medicine.schedule) {
    case 'cycle':
      return dayNumber < 45 && dayNumber % 7 < 3;
    case 'twoMonths':
      return startOfDay(date) < addMonths(startDate, 2);
    case 'alternate':
      return dayNumber % 2 === 0;
    case 'cosmo':
      return startOfDay(date) >= addMonths(startDate, 2);
    default:
      return false;
  }
}

function medicinesForDate(date) {
  return medicines.filter((medicine) => isMedicineScheduled(medicine, date));
}

function logForDate(date) {
  return state.logs[toDateKey(date)] || {};
}

function render() {
  renderProfileName();
  renderDates();
  renderDailyRoutine();
  renderTreatmentPlan();
  renderWeek();
  renderStreak();
}

function renderProfileName() {
  document.getElementById('profile-name').textContent = state.name;
  document.getElementById('mobile-profile-name').textContent = state.name;

  const initial = state.name.trim().slice(0, 1).toUpperCase() || '•';
  document.getElementById('profile-avatar').textContent = initial;
  document.getElementById('mobile-profile-avatar').textContent = initial;
}

function renderDates() {
  document.getElementById('top-date').textContent = formatDate(today, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  document.getElementById('greeting-date').textContent = formatDate(
    selectedDate,
  ).toUpperCase();

  const treatmentStart = fromDateKey(state.startDate);
  const startText = today < treatmentStart ? 'Treatment starts' : 'Treatment started';
  const routineDateText = toDateKey(selectedDate) === toDateKey(today)
    ? `${startText} ${formatDate(treatmentStart, { month: 'short', day: 'numeric' })}. Your daily plan is below.`
    : formatDate(selectedDate, { month: 'long', day: 'numeric', year: 'numeric' });

  document.getElementById('routine-date').textContent = routineDateText;
  document.getElementById('selected-date-label').textContent =
    toDateKey(selectedDate) === toDateKey(today)
      ? 'Today'
      : formatDate(selectedDate, { month: 'short', day: 'numeric' });
  document.getElementById('date-picker').value = toDateKey(selectedDate);
}

function renderDailyRoutine() {
  const scheduledMedicines = medicinesForDate(selectedDate);
  const dailyLogs = logForDate(selectedDate);
  const list = document.getElementById('medication-list');
  const emptyState = document.getElementById('empty-day');

  list.replaceChildren();
  emptyState.hidden = scheduledMedicines.length > 0;

  if (!scheduledMedicines.length) {
    renderEmptyDay(emptyState);
  }

  for (const group of routineGroups) {
    const groupMedicines = scheduledMedicines.filter(
      (medicine) => medicine.timeOfDay === group.id,
    );

    if (!groupMedicines.length) continue;
    list.append(createRoutineGroup(group, groupMedicines, dailyLogs));
  }

  renderDailyProgress(scheduledMedicines, dailyLogs);
}

function renderEmptyDay(emptyState) {
  const isBeforeStartDate = selectedDate < fromDateKey(state.startDate);

  emptyState.querySelector('strong').textContent = isBeforeStartDate
    ? `Treatment starts ${formatDate(fromDateKey(state.startDate), { month: 'short', day: 'numeric' })}`
    : 'A rest day from your routine';
  emptyState.querySelector('p').textContent = isBeforeStartDate
    ? 'Your first scheduled medicines will appear here on the start date.'
    : 'Nothing is scheduled today. Take the day gently.';
}

function createRoutineGroup(group, groupMedicines, dailyLogs) {
  const section = document.createElement('section');
  section.className = `med-group ${group.id}`;

  const heading = document.createElement('div');
  heading.className = 'med-group-heading';
  heading.innerHTML = `<span>${group.title}</span><small>${group.description}</small>`;
  section.append(heading);

  for (const medicine of groupMedicines) {
    section.append(createMedicineCard(medicine, dailyLogs[medicine.id]));
  }

  return section;
}

function createMedicineCard(medicine, isTaken) {
  const card = document.createElement('article');
  card.className = `med-card${isTaken ? ' taken' : ''}`;

  const contactNote = medicine.id === 'nizoder'
    ? '<div class="med-note">5-minute foam contact time</div>'
    : '';

  card.innerHTML = `
    <div class="med-icon ${medicine.tone}">${medicineIllustration(medicine.illustration)}</div>
    <div class="med-copy">
      <h3>${medicine.name}</h3>
      <div class="med-meta">${medicine.detail}</div>
      <div class="med-instruction">${medicine.instruction}</div>
      ${contactNote}
    </div>
    <div class="med-right">
      <div class="med-time">
        <strong>${formatTime(state.reminders[medicine.id])}</strong>
        <span>${isTaken ? 'Taken' : 'Reminder'}</span>
      </div>
      <button
        class="check-button"
        aria-label="Mark ${medicine.name} as ${isTaken ? 'not taken' : 'taken'}"
        aria-pressed="${Boolean(isTaken)}"
        data-med="${medicine.id}"
      >${isTaken ? '✓' : ''}</button>
    </div>
  `;

  card.querySelector('.check-button').addEventListener('click', () => {
    toggleMedicine(medicine.id);
  });

  return card;
}

function renderDailyProgress(scheduledMedicines, dailyLogs) {
  const completedCount = scheduledMedicines.filter(
    (medicine) => dailyLogs[medicine.id],
  ).length;
  const totalCount = scheduledMedicines.length;
  const percentComplete = totalCount
    ? Math.round((completedCount / totalCount) * 100)
    : 0;

  document.getElementById('progress-count').textContent =
    `${completedCount} of ${totalCount} complete`;
  document.getElementById('progress-percent').textContent = `${percentComplete}%`;
  document.getElementById('progress-fill').style.width = `${percentComplete}%`;
  document.getElementById('progress-message').textContent = getProgressMessage(
    completedCount,
    totalCount,
    percentComplete,
  );
}

function getProgressMessage(completedCount, totalCount, percentComplete) {
  if (totalCount === 0) return 'A quiet day. Take it gently.';
  if (percentComplete === 100) return 'All done for today. Take a moment to feel good about it.';
  if (completedCount > 0) {
    const remainingCount = totalCount - completedCount;
    const noun = remainingCount === 1 ? 'step' : 'steps';
    return `${remainingCount} ${noun} left in today’s routine.`;
  }

  return 'A fresh start. You’ve got this.';
}

function toggleMedicine(medicineId) {
  const dateKey = toDateKey(selectedDate);
  state.logs[dateKey] ||= {};

  if (state.logs[dateKey][medicineId]) {
    delete state.logs[dateKey][medicineId];
  } else {
    state.logs[dateKey][medicineId] = true;
  }

  const isTaken = Boolean(state.logs[dateKey][medicineId]);
  saveData();
  render();

  if (isTaken) showToast('Marked as taken. Nice work.');
}

function getPhaseLabel(medicine) {
  const startDate = fromDateKey(state.startDate);
  const twoMonthMark = addMonths(startDate, 2);
  const todayStart = startOfDay(today);

  if (medicine.id === 'zimax') {
    const courseEnd = addDays(startDate, 45);
    if (todayStart < startDate) return `Starts ${formatDate(startDate, { month: 'short', day: 'numeric' })}`;
    if (todayStart >= courseEnd) return 'Course complete';
    return '3 days on · 4 days off';
  }

  if (medicine.id === 'clindex') {
    if (todayStart < startDate) return `Starts ${formatDate(startDate, { month: 'short', day: 'numeric' })}`;
    if (todayStart >= twoMonthMark) return '2-month phase complete';
    return `Until ${formatDate(twoMonthMark, { month: 'short', day: 'numeric' })}`;
  }

  if (medicine.id === 'cosmotrain') {
    return todayStart < twoMonthMark
      ? `Starts ${formatDate(twoMonthMark, { month: 'short', day: 'numeric' })}`
      : 'Nightly · ongoing';
  }

  return 'Every other day · ongoing';
}

function renderTreatmentPlan() {
  const grid = document.getElementById('plan-grid');
  const toneColors = {
    green: '#78a286',
    peach: '#d3a27c',
    lavender: '#9b8eb2',
    rose: '#c88e92',
  };

  grid.replaceChildren();

  for (const medicine of medicines) {
    const isUpcoming = (
      medicine.id === 'cosmotrain'
      && today < addMonths(fromDateKey(state.startDate), 2)
    ) || today < fromDateKey(state.startDate);
    const timing = medicine.timeOfDay === 'flexible'
      ? 'FLEXIBLE TIME'
      : medicine.timeOfDay.toUpperCase();
    const card = document.createElement('article');
    card.className = 'plan-card';
    card.innerHTML = `
      <span class="plan-dot" style="background:${toneColors[medicine.tone]}"></span>
      <div>
        <h3>${medicine.name}</h3>
        <span class="plan-time ${medicine.timeOfDay}">${timing}</span>
        <p>${medicine.instruction}</p>
        <span class="plan-status${isUpcoming ? ' upcoming' : ''}">${getPhaseLabel(medicine)}</span>
      </div>
    `;
    grid.append(card);
  }
}

function renderWeek() {
  const week = document.getElementById('week-card');
  const firstDay = addDays(today, -3);
  week.replaceChildren();

  for (let offset = 0; offset < 7; offset += 1) {
    const date = addDays(firstDay, offset);
    const scheduledMedicines = medicinesForDate(date);
    const dailyLogs = logForDate(date);
    const completedCount = scheduledMedicines.filter(
      (medicine) => dailyLogs[medicine.id],
    ).length;
    const dayStatus = getDayStatus(date, scheduledMedicines, completedCount);
    const cell = document.createElement('div');
    cell.className = 'day-cell';
    cell.innerHTML = `
      <span class="day-name">${date.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2)}</span>
      <span class="day-number">${date.getDate()}</span>
      <span class="day-dot ${dayStatus.className}">${dayStatus.symbol}</span>
    `;
    week.append(cell);
  }
}

function getDayStatus(date, scheduledMedicines, completedCount) {
  if (date > today) return { className: 'future', symbol: '–' };
  if (scheduledMedicines.length === 0) return { className: 'future', symbol: '–' };
  if (completedCount === scheduledMedicines.length) {
    return { className: 'complete', symbol: '✓' };
  }
  if (completedCount > 0) return { className: 'partial', symbol: '◐' };
  return { className: 'missed', symbol: '·' };
}

function renderStreak() {
  let streak = 0;
  let date = startOfDay(today);

  while (toDateKey(date) >= state.startDate) {
    const scheduledMedicines = medicinesForDate(date);
    const dailyLogs = logForDate(date);
    const allMedicinesTaken = scheduledMedicines.length > 0
      && scheduledMedicines.every((medicine) => dailyLogs[medicine.id]);

    if (allMedicinesTaken) {
      streak += 1;
    } else if (date < today) {
      break;
    }

    date = addDays(date, -1);
  }

  document.getElementById('streak-count').textContent = streak;
}

function formatTime(time) {
  if (!time) return '—';
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function medicineIllustration(type) {
  const shapes = {
    tablet: `
      <g transform="rotate(-35 24 24)">
        <rect x="11" y="12" width="26" height="24" rx="12" fill="#fff" stroke="currentColor" stroke-width="1.8" />
        <path d="M24 12v24" stroke="currentColor" stroke-width="1.8" />
        <path d="M13 24c0-5.5 4.5-10 10-10v20c-5.5 0-10-4.5-10-10" fill="currentColor" opacity=".3" />
      </g>`,
    gel: `
      <path d="M15 8h18l-2 25-6 5h-2l-6-5z" fill="#fff" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
      <path d="M17 8V5h14v3M21 38h6v4h-6z" fill="currentColor" opacity=".35" stroke="currentColor" stroke-width="1.4" />
      <path d="M18 17h12M19 21h10" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />`,
    shampoo: `
      <path d="M20 8V5h8v3l3 3v27H17V11z" fill="#fff" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
      <path d="M20 5h8M19 19h12v10H19z" fill="currentColor" opacity=".32" stroke="currentColor" stroke-width="1.3" />
      <path d="M21 23h8M21 26h6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" />`,
    cream: `
      <path d="M16 12h16l-2 22-5 5h-2l-5-5z" fill="#fff" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
      <path d="M20 39h8v4h-8zM18 12V8h12v4" fill="currentColor" opacity=".35" stroke="currentColor" stroke-width="1.4" />
      <path d="M19 21h10M20 25h8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
      <path d="M24 16v3m-1.5-1.5h3" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" />`,
  };

  return `
    <svg viewBox="0 0 48 48" role="img" aria-label="${type} medicine illustration" xmlns="http://www.w3.org/2000/svg">
      ${shapes[type] || ''}
    </svg>
  `;
}

function openSettings() {
  document.getElementById('start-date').value = state.startDate;
  renderReminderFields();
  updateNotificationButton();
  document.getElementById('settings-dialog').showModal();
}

function renderReminderFields() {
  const fields = document.getElementById('reminder-fields');
  fields.replaceChildren();

  for (const medicine of medicines) {
    const row = document.createElement('div');
    row.className = 'reminder-row';
    row.innerHTML = `
      <label for="time-${medicine.id}">${medicine.name}</label>
      <input
        type="time"
        id="time-${medicine.id}"
        value="${state.reminders[medicine.id] || medicine.defaultReminder}"
      />
    `;
    fields.append(row);
  }
}

function updateNotificationButton() {
  const button = document.getElementById('notification-button');
  const permission = 'Notification' in window ? Notification.permission : 'unsupported';

  button.textContent = permission === 'granted'
    ? 'Notifications enabled'
    : permission === 'denied'
      ? 'Notifications blocked'
      : 'Enable notifications';
  button.classList.toggle('enabled', permission === 'granted');
}

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
}

function openProfiles() {
  renderProfiles();
  document.getElementById('profiles-dialog').showModal();
}

function renderProfiles() {
  const list = document.getElementById('profile-list');
  list.replaceChildren();

  for (const profile of appData.profiles) {
    const row = document.createElement('div');
    row.className = `profile-row${profile.id === state.id ? ' current' : ''}`;

    const information = document.createElement('div');
    information.className = 'profile-row-info';

    const avatar = document.createElement('span');
    avatar.className = 'avatar';
    avatar.textContent = profile.name.trim().slice(0, 1).toUpperCase() || '•';

    const name = document.createElement('strong');
    name.textContent = profile.name;

    const status = document.createElement('small');
    status.textContent = profile.id === state.id ? 'Currently active' : 'Personal track';
    information.append(avatar, name, status);
    row.append(information);

    const actions = document.createElement('div');
    actions.className = 'profile-row-actions';

    if (profile.id !== state.id) {
      const switchButton = document.createElement('button');
      switchButton.className = 'secondary-button';
      switchButton.textContent = 'Switch';
      switchButton.addEventListener('click', () => switchProfile(profile.id));
      actions.append(switchButton);
    }

    if (appData.profiles.length > 1) {
      const removeButton = document.createElement('button');
      removeButton.className = 'secondary-button danger-button';
      removeButton.textContent = 'Remove';
      removeButton.addEventListener('click', () => removeProfile(profile.id));
      actions.append(removeButton);
    }

    row.append(actions);
    list.append(row);
  }
}

function switchProfile(profileId) {
  const profile = appData.profiles.find((item) => item.id === profileId);
  if (!profile) return;

  state = profile;
  appData.activeProfileId = profileId;
  saveData();

  selectedDate = startOfDay(new Date());
  document.getElementById('profiles-dialog').close();
  render();
  showToast(`Switched to ${state.name}’s track.`);
}

function removeProfile(profileId) {
  if (appData.profiles.length < 2) return;

  const profile = appData.profiles.find((item) => item.id === profileId);
  if (!profile) return;

  const confirmed = confirm(
    `Remove ${profile.name}’s personal track from this device? This cannot be undone.`,
  );
  if (!confirmed) return;

  appData.profiles = appData.profiles.filter((item) => item.id !== profileId);
  saveData();
  renderProfiles();
  showToast('Personal track removed from this device.');
}

function createProfileFromForm(event) {
  event.preventDefault();

  const input = document.getElementById('new-profile-name');
  const name = input.value.trim();
  if (!name) return;

  const profile = createProfile(name);
  appData.profiles.push(profile);
  state = profile;
  saveData();

  selectedDate = startOfDay(new Date());
  input.value = '';
  document.getElementById('profiles-dialog').close();
  render();
  showToast(`${name}’s personal track is ready.`);
}

function checkReminders() {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;

  const now = new Date();
  const dateKey = toDateKey(now);
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  for (const medicine of medicinesForDate(now)) {
    const reminderKey = `${dateKey}-${state.id}-${medicine.id}`;
    const reminderIsDue = state.reminders[medicine.id] === time;
    const reminderWasSent = sentReminders.has(reminderKey);
    const medicineIsTaken = logForDate(now)[medicine.id];

    if (reminderIsDue && !reminderWasSent && !medicineIsTaken) {
      new Notification(`Time for ${medicine.name}`, {
        body: medicine.instruction,
        tag: reminderKey,
      });
      sentReminders.add(reminderKey);
    }
  }
}

function saveSettings(event) {
  event.preventDefault();
  state.startDate = document.getElementById('start-date').value || state.startDate;

  for (const medicine of medicines) {
    const input = document.getElementById(`time-${medicine.id}`);
    state.reminders[medicine.id] = input.value || medicine.defaultReminder;
  }

  saveData();
  document.getElementById('settings-dialog').close();
  render();
  showToast('Your routine has been updated.');
}

function exportData() {
  const exportFile = new Blob(
    [JSON.stringify({ exportedAt: new Date().toISOString(), ...state }, null, 2)],
    { type: 'application/json' },
  );
  const downloadLink = document.createElement('a');
  downloadLink.href = URL.createObjectURL(exportFile);
  downloadLink.download = `clear-routine-${toDateKey(today)}.json`;
  downloadLink.click();
  URL.revokeObjectURL(downloadLink.href);
  showToast('Your data export is ready.');
}

function resetTracker() {
  const confirmed = confirm(
    `Reset ${state.name}’s track and remove its saved checkoffs and settings?`,
  );
  if (!confirmed) return;

  const newProfile = createProfile(state.name, state.id);
  if (state.name === 'My routine') {
    newProfile.startDate = DEFAULT_TREATMENT_START;
  }

  appData.profiles = appData.profiles.map((profile) => (
    profile.id === state.id ? newProfile : profile
  ));
  state = newProfile;
  saveData();

  selectedDate = startOfDay(new Date());
  document.getElementById('settings-dialog').close();
  render();
  showToast('Tracker reset.');
}

function requestNotifications() {
  if (!('Notification' in window)) {
    showToast('Notifications are not supported in this browser.');
    return;
  }

  Notification.requestPermission().then((permission) => {
    updateNotificationButton();
    if (permission === 'granted') {
      showToast('Reminders are enabled while this app is open.');
    }
  });
}

function handleDateChange(event) {
  if (!event.target.value) return;
  selectedDate = fromDateKey(event.target.value);
  render();
}

function goToToday() {
  selectedDate = startOfDay(new Date());
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function changeSelectedDate(numberOfDays) {
  selectedDate = addDays(selectedDate, numberOfDays);
  render();
}

function openDatePicker() {
  const input = document.getElementById('date-picker');
  if (input.showPicker) {
    input.showPicker();
  } else {
    input.click();
  }
}

function enableStoragePersistence() {
  navigator.storage?.persist?.().catch(() => {});
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (window.__routineReloaded) return;
    window.__routineReloaded = true;
    location.reload();
  });

  navigator.serviceWorker.register('./sw.js')
    .then((registration) => registration.update())
    .catch(() => {});
}

function bindEventListeners() {
  document.querySelectorAll('#settings-open-mobile, #edit-plan')
    .forEach((button) => button.addEventListener('click', openSettings));
  document.querySelectorAll('#profile-open, #profile-open-mobile')
    .forEach((button) => button.addEventListener('click', openProfiles));

  document.getElementById('close-profiles')
    .addEventListener('click', () => document.getElementById('profiles-dialog').close());
  document.getElementById('new-profile-form')
    .addEventListener('submit', createProfileFromForm);
  document.getElementById('prev-day')
    .addEventListener('click', () => changeSelectedDate(-1));
  document.getElementById('next-day')
    .addEventListener('click', () => changeSelectedDate(1));
  document.getElementById('date-picker-button')
    .addEventListener('click', openDatePicker);
  document.getElementById('date-picker')
    .addEventListener('change', handleDateChange);
  document.getElementById('go-today')
    .addEventListener('click', goToToday);
  document.getElementById('notification-button')
    .addEventListener('click', requestNotifications);
  document.getElementById('export-data')
    .addEventListener('click', exportData);
  document.getElementById('reset-data')
    .addEventListener('click', resetTracker);
  document.getElementById('save-settings')
    .closest('form')
    .addEventListener('submit', saveSettings);
  document.querySelector('.close-dialog')
    .addEventListener('click', () => document.getElementById('settings-dialog').close());

  document.querySelectorAll('.nav-item').forEach((link) => {
    link.addEventListener('click', () => {
      document.querySelectorAll('.nav-item')
        .forEach((item) => item.classList.remove('active'));
      link.classList.add('active');
    });
  });
}

function startApp() {
  bindEventListeners();
  enableStoragePersistence();
  registerServiceWorker();
  render();
  setInterval(checkReminders, 15_000);
}

startApp();
