// =============================================
// REGISTRO DE HORAS - APLICACIÓN PRINCIPAL
// =============================================

const APP_VERSION = '1.0.0';

// =============================================
// UTILIDADES DE TIEMPO
// =============================================

function timeToMinutes(timeStr) {
    if (!timeStr) return 0;
    const [h, m] = timeStr.split(':').map(Number);
    return h * 60 + m;
}

function minutesToTime(minutes) {
    const sign = minutes < 0 ? '-' : '';
    const absMin = Math.abs(minutes);
    const h = Math.floor(absMin / 60);
    const m = absMin % 60;
    return `${sign}${h}:${m.toString().padStart(2, '0')}`;
}

function minutesToHours(minutes) {
    return minutes / 60;
}

function formatDate(date) {
    return date.toISOString().split('T')[0];
}

function getDayOfWeek(date) {
    return date.getDay();
}

function getDaysInMonth(year, month) {
    return new Date(year, month + 1, 0).getDate();
}

const MONTH_NAMES = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const DAY_NAMES_ES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

// =============================================
// GESTIÓN DE DATOS (LocalStorage)
// =============================================

const STORAGE_KEYS = {
    SETTINGS: 'horas_settings_v1',
    DAYS: 'horas_days_v1',
    CURRENT_YEAR: 'horas_current_year'
};

function loadFromStorage(key, defaultValue = null) {
    try {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : defaultValue;
    } catch (e) {
        console.error('Error loading from storage:', e);
        return defaultValue;
    }
}

function saveToStorage(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch (e) {
        console.error('Error saving to storage:', e);
        return false;
    }
}

// =============================================
// CONFIGURACIÓN POR DEFECTO
// =============================================

const DEFAULT_SETTINGS = {
    yourSchedule: {
        1: { start: '07:30', end: '16:45', break: 50 },
        2: { start: '07:30', end: '16:45', break: 50 },
        3: { start: '07:30', end: '16:45', break: 50 },
        4: { start: '07:30', end: '16:45', break: 50 },
        5: { start: '07:30', end: '13:00', break: 15 }
    },
    refSchedule: {
        1: { start: '07:30', end: '18:00', break: 70 },
        2: { start: '08:00', end: '18:00', break: 70 },
        3: { start: '08:00', end: '18:00', break: 70 },
        4: { start: '08:00', end: '18:00', break: 70 },
        5: { start: '08:00', end: '11:15', break: 0 }
    }
};

// =============================================
// ESTADO DE LA APLICACIÓN
// =============================================

let appState = {
    settings: loadFromStorage(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS),
    days: loadFromStorage(STORAGE_KEYS.DAYS, {}),
    currentYear: loadFromStorage(STORAGE_KEYS.CURRENT_YEAR, new Date().getFullYear()),
    currentMonth: new Date().getMonth(),
    selectedDay: null
};

// =============================================
// CÁLCULOS DE HORAS
// =============================================

function calculateWorkHours(startTime, endTime, breakMinutes) {
    const start = timeToMinutes(startTime);
    const end = timeToMinutes(endTime);
    const totalMinutes = end - start;
    const effectiveMinutes = totalMinutes - breakMinutes;
    return {
        total: totalMinutes,
        effective: Math.max(0, effectiveMinutes)
    };
}

function getDefaultDaySettings(date) {
    const dayOfWeek = date.getDay(); 
    const jsDayToAppDay = { 0: 7, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6 };
    const appDay = jsDayToAppDay[dayOfWeek];
    
    const yourSchedule = appState.settings.yourSchedule[appDay];
    const refSchedule = appState.settings.refSchedule[appDay];
    
    if (!yourSchedule || !refSchedule) {
        return null;
    }
    
    const yours = calculateWorkHours(yourSchedule.start, yourSchedule.end, yourSchedule.break);
    const ref = calculateWorkHours(refSchedule.start, refSchedule.end, refSchedule.break);
    
    return {
        yours: yours.effective,
        ref: ref.effective,
        balance: yours.effective - ref.effective,
        yourStart: yourSchedule.start,
        yourEnd: yourSchedule.end,
        yourBreak: yourSchedule.break,
        refStart: refSchedule.start,
        refEnd: refSchedule.end,
        refBreak: refSchedule.break
    };
}

function getDayData(dateKey) {
    return appState.days[dateKey] || null;
}

function getOrCalculateDay(dateKey, date) {
    const saved = getDayData(dateKey);
    if (saved) {
        return saved;
    }
    
    const defaults = getDefaultDaySettings(date);
    if (!defaults) {
        return null;
    }
    
    return {
        date: dateKey,
        isHoliday: false,
        yourStart: defaults.yourStart,
        yourEnd: defaults.yourEnd,
        yourBreak: defaults.yourBreak,
        refStart: defaults.refStart,
        refEnd: defaults.refEnd,
        refBreak: defaults.refBreak,
        useCustomRef: false,
        yours: defaults.yours,
        ref: defaults.ref,
        balance: defaults.balance
    };
}

function saveDayData(dateKey, data) {
    appState.days[dateKey] = {
        ...data,
        date: dateKey
    };
    saveToStorage(STORAGE_KEYS.DAYS, appState.days);
}

function deleteDayData(dateKey) {
    delete appState.days[dateKey];
    saveToStorage(STORAGE_KEYS.DAYS, appState.days);
}

// =============================================
// CÁLCULOS DE RESUMEN
// =============================================

function getMonthSummary(year, month) {
    const daysInMonth = getDaysInMonth(year, month);
    let totalYours = 0;
    let totalRef = 0;
    let workDays = 0;
    
    const monthData = [];
    
    for (let day = 1; day <= daysInMonth; day++) {
        const date = new Date(year, month, day);
        const dateKey = formatDate(date);
        const dayData = getOrCalculateDay(dateKey, date);
        
        if (dayData) {
            if (dayData.isHoliday) {
                monthData.push({
                    day,
                    dateKey,
                    isHoliday: true,
                    yours: 0,
                    ref: 0,
                    balance: 0
                });
            } else {
                totalYours += dayData.yours;
                totalRef += dayData.ref;
                workDays++;
                monthData.push({
                    day,
                    dateKey,
                    isHoliday: false,
                    yours: dayData.yours,
                    ref: dayData.ref,
                    balance: dayData.balance
                });
            }
        }
    }
    
    return {
        totalYours,
        totalRef,
        balance: totalYours - totalRef,
        workDays,
        days: monthData
    };
}

function getYearSummary(year) {
    let totalYours = 0;
    let totalRef = 0;
    const months = [];
    
    for (let month = 0; month < 12; month++) {
        const monthSummary = getMonthSummary(year, month);
        totalYours += monthSummary.totalYours;
        totalRef += monthSummary.totalRef;
        months.push({
            month,
            name: MONTH_NAMES[month],
            ...monthSummary
        });
    }
    
    return {
        totalYours,
        totalRef,
        balance: totalYours - totalRef,
        months
    };
}

// =============================================
// INTERFAZ DE USUARIO - NAVEGACIÓN
// =============================================

function initTabs() {
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');
    
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetTab = btn.dataset.tab;
            
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            
            btn.classList.add('active');
            document.getElementById(targetTab).classList.add('active');
            
            if (targetTab === 'dashboard') {
                updateDashboard();
            } else if (targetTab === 'calendar') {
                renderCalendar();
            } else if (targetTab === 'comparativa') {
                renderComparisonView();
            } else if (targetTab === 'settings') {
                loadSettingsToForm();
            }
        });
    });
}

// =============================================
// INTERFAZ - DASHBOARD
// =============================================

function updateDashboard() {
    const now = new Date();
    const year = appState.currentYear;
    const month = now.getMonth();
    
    // Mes actual
    const monthSummary = getMonthSummary(year, month);
    document.getElementById('currentMonthTitle').textContent = 
        `Resumen - ${MONTH_NAMES[month]} ${year}`;
    document.getElementById('yourHoursMonth').textContent = minutesToTime(monthSummary.totalYours);
    document.getElementById('refHoursMonth').textContent = minutesToTime(monthSummary.totalRef);
    updateBalanceElement('balanceMonth', monthSummary.balance);
    
    // Año completo
    const yearSummary = getYearSummary(year);
    document.getElementById('yourHoursYear').textContent = minutesToTime(yearSummary.totalYours);
    document.getElementById('refHoursYear').textContent = minutesToTime(yearSummary.totalRef);
    updateBalanceElement('balanceYear', yearSummary.balance);
    
    // Desglose mensual
    renderMonthlyBreakdown(yearSummary);
    
    // Fecha por defecto en quick add
    document.getElementById('quickDate').value = formatDate(new Date());
}

function updateBalanceElement(elementId, balanceMinutes) {
    const el = document.getElementById(elementId);
    el.textContent = minutesToTime(balanceMinutes);
    el.classList.remove('balance-positive', 'balance-negative', 'balance-neutral');
    
    if (balanceMinutes > 0) {
        el.classList.add('balance-positive');
    } else if (balanceMinutes < 0) {
        el.classList.add('balance-negative');
    } else {
        el.classList.add('balance-neutral');
    }
}

function renderMonthlyBreakdown(yearSummary) {
    const container = document.getElementById('monthlyBreakdown');
    container.innerHTML = '';
    
    yearSummary.months.forEach((month, idx) => {
        if (month.workDays > 0 || Math.abs(month.balance) > 0) {
            const item = document.createElement('div');
            item.className = 'monthly-item';
            
            let balanceClass = '';
            if (month.balance > 0) balanceClass = 'balance-positive';
            else if (month.balance < 0) balanceClass = 'balance-negative';
            
            item.innerHTML = `
                <span class="monthly-name">${month.name}</span>
                <span class="monthly-balance ${balanceClass}">${minutesToTime(month.balance)}</span>
            `;
            container.appendChild(item);
        }
    });
}

// =============================================
// INTERFAZ - CALENDARIO
// =============================================

function renderCalendar() {
    const year = appState.currentYear;
    const month = appState.currentMonth;
    
    document.getElementById('calendarMonthTitle').textContent = 
        `${MONTH_NAMES[month]} ${year}`;
    
    const container = document.getElementById('calendarDays');
    container.innerHTML = '';
    
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    
    const startDayOfWeek = firstDay.getDay();
    const firstDayMonday = startDayOfWeek === 0 ? 6 : startDayOfWeek - 1;
    
    for (let i = 0; i < firstDayMonday; i++) {
        const emptyCell = document.createElement('div');
        emptyCell.className = 'calendar-day calendar-day-other-month';
        container.appendChild(emptyCell);
    }
    
    const today = new Date();
    const todayKey = formatDate(today);
    
    for (let day = 1; day <= daysInMonth; day++) {
        const date = new Date(year, month, day);
        const dateKey = formatDate(date);
        const dayOfWeek = date.getDay();
        const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
        const isToday = dateKey === todayKey;
        
        const dayData = getOrCalculateDay(dateKey, date);
        
        const cell = document.createElement('div');
        cell.className = 'calendar-day';
        cell.dataset.date = dateKey;
        
        if (isWeekend) {
            cell.classList.add('weekend');
        }
        if (isToday) {
            cell.classList.add('today');
        }
        
        if (dayData) {
            if (dayData.isHoliday) {
                cell.classList.add('holiday');
                cell.innerHTML = `<div class="calendar-day-number">${day}</div><div class="calendar-day-balance">🎄</div>`;
            } else {
                const balance = dayData.balance;
                if (balance > 0) {
                    cell.classList.add('positive');
                } else if (balance < 0) {
                    cell.classList.add('negative');
                }
                cell.innerHTML = `
                    <div class="calendar-day-number">${day}</div>
                    <div class="calendar-day-balance">${minutesToTime(balance)}</div>
                `;
            }
        } else {
            cell.innerHTML = `<div class="calendar-day-number">${day}</div>`;
        }
        
        cell.addEventListener('click', () => openDayModal(dateKey, date));
        container.appendChild(cell);
    }
}

function initCalendarNav() {
    document.getElementById('prevMonth').addEventListener('click', () => {
        appState.currentMonth--;
        if (appState.currentMonth < 0) {
            appState.currentMonth = 11;
            appState.currentYear--;
        }
        renderCalendar();
    });
    
    document.getElementById('nextMonth').addEventListener('click', () => {
        appState.currentMonth++;
        if (appState.currentMonth > 11) {
            appState.currentMonth = 0;
            appState.currentYear++;
        }
        renderCalendar();
    });
}

// =============================================
// INTERFAZ - MODAL DE EDICIÓN DE DÍA
// =============================================

let currentEditingDate = null;
let currentEditingDateObj = null;

function openDayModal(dateKey, date) {
    currentEditingDate = dateKey;
    currentEditingDateObj = date;
    
    const dayData = getOrCalculateDay(dateKey, date);
    if (!dayData) {
        showToast('No se puede editar este día');
        return;
    }
    
    const dayOfWeek = date.getDay();
    const dayName = DAY_NAMES_ES[dayOfWeek];
    
    document.getElementById('modalDateTitle').textContent = 
        `${dayName}, ${date.getDate()} de ${MONTH_NAMES[date.getMonth()]} de ${date.getFullYear()}`;
    
    const holidayCheckbox = document.getElementById('dayIsHoliday');
    const workForm = document.getElementById('dayWorkForm');
    
    holidayCheckbox.checked = dayData.isHoliday;
    workForm.classList.toggle('hidden', dayData.isHoliday);
    
    document.getElementById('dayStart').value = dayData.yourStart;
    document.getElementById('dayEnd').value = dayData.yourEnd;
    document.getElementById('dayBreak').value = dayData.yourBreak;
    
    const customRefCheckbox = document.getElementById('useCustomRef');
    const refCustomForm = document.getElementById('refCustomForm');
    
    customRefCheckbox.checked = dayData.useCustomRef;
    refCustomForm.classList.toggle('hidden', !dayData.useCustomRef);
    
    document.getElementById('refStart').value = dayData.refStart;
    document.getElementById('refEnd').value = dayData.refEnd;
    document.getElementById('refBreak').value = dayData.refBreak;
    
    updateDayPreview();
    document.getElementById('dayModal').classList.remove('hidden');
}

function closeDayModal() {
    document.getElementById('dayModal').classList.add('hidden');
    currentEditingDate = null;
    currentEditingDateObj = null;
}

function updateDayPreview() {
    const isHoliday = document.getElementById('dayIsHoliday').checked;
    
    if (isHoliday) {
        document.getElementById('dayPreviewYours').textContent = '0:00';
        document.getElementById('dayPreviewRef').textContent = '0:00';
        updateBalanceElement('dayPreviewBalance', 0);
        return;
    }
    
    const start = document.getElementById('dayStart').value;
    const end = document.getElementById('dayEnd').value;
    const breakMin = parseInt(document.getElementById('dayBreak').value) || 0;
    
    const yours = calculateWorkHours(start, end, breakMin);
    
    let ref;
    const useCustomRef = document.getElementById('useCustomRef').checked;
    
    if (useCustomRef) {
        const refStart = document.getElementById('refStart').value;
        const refEnd = document.getElementById('refEnd').value;
        const refBreak = parseInt(document.getElementById('refBreak').value) || 0;
        ref = calculateWorkHours(refStart, refEnd, refBreak);
    } else if (currentEditingDateObj) {
        const defaults = getDefaultDaySettings(currentEditingDateObj);
        ref = { effective: defaults ? defaults.ref : 0 };
    } else {
        ref = { effective: 0 };
    }
    
    document.getElementById('dayPreviewYours').textContent = minutesToTime(yours.effective);
    document.getElementById('dayPreviewRef').textContent = minutesToTime(ref.effective);
    updateBalanceElement('dayPreviewBalance', yours.effective - ref.effective);
}

function saveCurrentDay() {
    if (!currentEditingDate) return;
    
    const isHoliday = document.getElementById('dayIsHoliday').checked;
    
    if (isHoliday) {
        const dayData = {
            isHoliday: true,
            yours: 0,
            ref: 0,
            balance: 0
        };
        saveDayData(currentEditingDate, dayData);
    } else {
        const start = document.getElementById('dayStart').value;
        const end = document.getElementById('dayEnd').value;
        const breakMin = parseInt(document.getElementById('dayBreak').value) || 0;
        const useCustomRef = document.getElementById('useCustomRef').checked;
        
        const yours = calculateWorkHours(start, end, breakMin);
        
        let refStart, refEnd, refBreak;
        if (useCustomRef) {
            refStart = document.getElementById('refStart').value;
            refEnd = document.getElementById('refEnd').value;
            refBreak = parseInt(document.getElementById('refBreak').value) || 0;
        } else {
            const defaults = getDefaultDaySettings(currentEditingDateObj);
            if (defaults) {
                refStart = defaults.refStart;
                refEnd = defaults.refEnd;
                refBreak = defaults.refBreak;
            } else {
                refStart = '08:00';
                refEnd = '18:00';
                refBreak = 70;
            }
        }
        
        const ref = calculateWorkHours(refStart, refEnd, refBreak);
        
        const dayData = {
            isHoliday: false,
            yourStart: start,
            yourEnd: end,
            yourBreak: breakMin,
            useCustomRef,
            refStart,
            refEnd,
            refBreak,
            yours: yours.effective,
            ref: ref.effective,
            balance: yours.effective - ref.effective
        };
        
        saveDayData(currentEditingDate, dayData);
    }
    
    showToast('Día guardado correctamente');
    closeDayModal();
    renderCalendar();
    updateDashboard();
}

function deleteCurrentDay() {
    if (!currentEditingDate) return;
    
    if (confirm('¿Estás seguro de que quieres eliminar los datos de este día?')) {
        deleteDayData(currentEditingDate);
        showToast('Día eliminado');
        closeDayModal();
        renderCalendar();
        updateDashboard();
    }
}

function initDayModal() {
    document.getElementById('dayIsHoliday').addEventListener('change', (e) => {
        document.getElementById('dayWorkForm').classList.toggle('hidden', e.target.checked);
        updateDayPreview();
    });
    
    document.getElementById('useCustomRef').addEventListener('change', (e) => {
        document.getElementById('refCustomForm').classList.toggle('hidden', !e.target.checked);
        updateDayPreview();
    });
    
    ['dayStart', 'dayEnd', 'dayBreak', 'refStart', 'refEnd', 'refBreak'].forEach(id => {
        document.getElementById(id).addEventListener('input', updateDayPreview);
        document.getElementById(id).addEventListener('change', updateDayPreview);
    });
    
    document.getElementById('daySchedule').addEventListener('change', (e) => {
        const value = e.target.value;
        if (value === 'custom') return;
        
        const presets = {
            lunes: { day: 1, desc: 'Lunes normal' },
            martes: { day: 2, desc: 'Martes normal' },
            miercoles: { day: 3, desc: 'Miércoles normal' },
            jueves: { day: 4, desc: 'Jueves normal' },
            viernes: { day: 5, desc: 'Viernes normal' },
            lunes_completo: { 
                custom: true, 
                start: '07:30', end: '18:00', break: 30,
                refStart: '07:30', refEnd: '18:00', refBreak: 70
            },
            especial_jueves: {
                custom: true,
                start: '07:30', end: '14:00', break: 0,
                refStart: '08:00', refEnd: '14:00', refBreak: 0
            }
        };
        
        const preset = presets[value];
        if (!preset) return;
        
        if (preset.custom) {
            document.getElementById('dayStart').value = preset.start;
            document.getElementById('dayEnd').value = preset.end;
            document.getElementById('dayBreak').value = preset.break;
            document.getElementById('useCustomRef').checked = true;
            document.getElementById('refCustomForm').classList.remove('hidden');
            document.getElementById('refStart').value = preset.refStart;
            document.getElementById('refEnd').value = preset.refEnd;
            document.getElementById('refBreak').value = preset.refBreak;
        } else {
            const yourSched = appState.settings.yourSchedule[preset.day];
            const refSched = appState.settings.refSchedule[preset.day];
            
            if (yourSched) {
                document.getElementById('dayStart').value = yourSched.start;
                document.getElementById('dayEnd').value = yourSched.end;
                document.getElementById('dayBreak').value = yourSched.break;
            }
            if (refSched) {
                document.getElementById('useCustomRef').checked = true;
                document.getElementById('refCustomForm').classList.remove('hidden');
                document.getElementById('refStart').value = refSched.start;
                document.getElementById('refEnd').value = refSched.end;
                document.getElementById('refBreak').value = refSched.break;
            }
        }
        
        updateDayPreview();
    });
    
    document.getElementById('cancelDayBtn').addEventListener('click', closeDayModal);
    document.getElementById('saveDayBtn').addEventListener('click', saveCurrentDay);
    document.getElementById('deleteDayBtn').addEventListener('click', deleteCurrentDay);
    
    document.getElementById('dayModal').addEventListener('click', (e) => {
        if (e.target.id === 'dayModal') {
            closeDayModal();
        }
    });
}

// =============================================
// INTERFAZ - CONFIGURACIÓN
// =============================================

function loadSettingsToForm() {
    const settings = appState.settings;
    
    const dayMap = {
        mon: 1, tue: 2, wed: 3, thu: 4, fri: 5
    };
    
    for (const [prefix, day] of Object.entries(dayMap)) {
        const yours = settings.yourSchedule[day];
        const ref = settings.refSchedule[day];
        
        if (yours) {
            document.getElementById(`${prefix}Start`).value = yours.start;
            document.getElementById(`${prefix}End`).value = yours.end;
            document.getElementById(`${prefix}Break`).value = yours.break;
        }
        if (ref) {
            document.getElementById(`ref${prefix.charAt(0).toUpperCase() + prefix.slice(1)}Start`).value = ref.start;
            document.getElementById(`ref${prefix.charAt(0).toUpperCase() + prefix.slice(1)}End`).value = ref.end;
            document.getElementById(`ref${prefix.charAt(0).toUpperCase() + prefix.slice(1)}Break`).value = ref.break;
        }
    }
}

function saveSettingsFromForm() {
    const dayMap = {
        mon: 1, tue: 2, wed: 3, thu: 4, fri: 5
    };
    
    const settings = {
        yourSchedule: {},
        refSchedule: {}
    };
    
    for (const [prefix, day] of Object.entries(dayMap)) {
        settings.yourSchedule[day] = {
            start: document.getElementById(`${prefix}Start`).value,
            end: document.getElementById(`${prefix}End`).value,
            break: parseInt(document.getElementById(`${prefix}Break`).value) || 0
        };
        
        settings.refSchedule[day] = {
            start: document.getElementById(`ref${prefix.charAt(0).toUpperCase() + prefix.slice(1)}Start`).value,
            end: document.getElementById(`ref${prefix.charAt(0).toUpperCase() + prefix.slice(1)}End`).value,
            break: parseInt(document.getElementById(`ref${prefix.charAt(0).toUpperCase() + prefix.slice(1)}Break`).value) || 0
        };
    }
    
    appState.settings = settings;
    saveToStorage(STORAGE_KEYS.SETTINGS, settings);
    showToast('Configuración guardada');
    updateDashboard();
    renderCalendar();
}

function loadApril2026Preset() {
    const april2026Data = {
        '2026-04-02': {
            date: '2026-04-02',
            isHoliday: false,
            yourStart: '07:30',
            yourEnd: '14:00',
            yourBreak: 0,
            useCustomRef: true,
            refStart: '08:00',
            refEnd: '14:00',
            refBreak: 0,
            yours: 390,
            ref: 360,
            balance: 30
        },
        '2026-04-03': {
            date: '2026-04-03',
            isHoliday: true,
            yours: 0,
            ref: 0,
            balance: 0
        },
        '2026-04-06': {
            date: '2026-04-06',
            isHoliday: false,
            yourStart: '07:30',
            yourEnd: '18:00',
            yourBreak: 50,
            useCustomRef: true,
            refStart: '07:30',
            refEnd: '18:00',
            refBreak: 70,
            yours: 580,
            ref: 560,
            balance: 20
        }
    };
    
    appState.days = { ...appState.days, ...april2026Data };
    saveToStorage(STORAGE_KEYS.DAYS, appState.days);
    
    appState.currentYear = 2026;
    appState.currentMonth = 3;
    saveToStorage(STORAGE_KEYS.CURRENT_YEAR, 2026);
    
    document.getElementById('yearSelect').value = '2026';
    
    showToast('Datos de Abril 2026 cargados');
    updateDashboard();
    renderCalendar();
}

function exportData() {
    const exportObj = {
        version: APP_VERSION,
        exportDate: new Date().toISOString(),
        settings: appState.settings,
        days: appState.days
    };
    
    const dataStr = JSON.stringify(exportObj, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `horas_${formatDate(new Date())}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    showToast('Datos exportados');
}

function importData(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);
            
            if (data.settings) {
                appState.settings = data.settings;
                saveToStorage(STORAGE_KEYS.SETTINGS, data.settings);
            }
            if (data.days) {
                appState.days = data.days;
                saveToStorage(STORAGE_KEYS.DAYS, data.days);
            }
            
            showToast('Datos importados correctamente');
            loadSettingsToForm();
            updateDashboard();
            renderCalendar();
        } catch (err) {
            showToast('Error al importar los datos');
            console.error(err);
        }
    };
    reader.readAsText(file);
}

function clearAllData() {
    if (confirm('¿Estás ABSOLUTAMENTE SEGURO de que quieres BORRAR TODOS los datos?\n\nEsta acción no se puede deshacer.')) {
        if (confirm('¿De verdad? Vuelve a confirmar.')) {
            appState.settings = DEFAULT_SETTINGS;
            appState.days = {};
            saveToStorage(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
            saveToStorage(STORAGE_KEYS.DAYS, {});
            
            showToast('Todos los datos han sido borrados');
            loadSettingsToForm();
            updateDashboard();
            renderCalendar();
        }
    }
}

function initSettings() {
    document.getElementById('saveSettingsBtn').addEventListener('click', saveSettingsFromForm);
    document.getElementById('loadApril2026Btn').addEventListener('click', loadApril2026Preset);
    document.getElementById('exportDataBtn').addEventListener('click', exportData);
    
    document.getElementById('importDataBtn').addEventListener('click', () => {
        document.getElementById('importFile').click();
    });
    
    document.getElementById('importFile').addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            importData(e.target.files[0]);
            e.target.value = '';
        }
    });
    
    document.getElementById('clearAllBtn').addEventListener('click', clearAllData);
    
    const yearSelect = document.getElementById('yearSelect');
    const currentYear = new Date().getFullYear();
    for (let y = currentYear - 5; y <= currentYear + 5; y++) {
        const option = document.createElement('option');
        option.value = y;
        option.textContent = y;
        if (y === appState.currentYear) {
            option.selected = true;
        }
        yearSelect.appendChild(option);
    }
    
    yearSelect.addEventListener('change', (e) => {
        appState.currentYear = parseInt(e.target.value);
        saveToStorage(STORAGE_KEYS.CURRENT_YEAR, appState.currentYear);
        updateDashboard();
        renderCalendar();
    });
}

// =============================================
// QUICK ADD
// =============================================

function initQuickAdd() {
    document.getElementById('quickSaveBtn').addEventListener('click', () => {
        const dateStr = document.getElementById('quickDate').value;
        if (!dateStr) {
            showToast('Selecciona una fecha');
            return;
        }
        
        const date = new Date(dateStr + 'T00:00:00');
        const start = document.getElementById('quickStart').value;
        const end = document.getElementById('quickEnd').value;
        const breakMin = parseInt(document.getElementById('quickBreak').value) || 0;
        
        const yours = calculateWorkHours(start, end, breakMin);
        
        const defaults = getDefaultDaySettings(date);
        const ref = { effective: defaults ? defaults.ref : 0 };
        
        const dayData = {
            isHoliday: false,
            yourStart: start,
            yourEnd: end,
            yourBreak: breakMin,
            useCustomRef: false,
            refStart: defaults ? defaults.refStart : '08:00',
            refEnd: defaults ? defaults.refEnd : '18:00',
            refBreak: defaults ? defaults.refBreak : 70,
            yours: yours.effective,
            ref: ref.effective,
            balance: yours.effective - ref.effective
        };
        
        saveDayData(dateStr, dayData);
        showToast('Día guardado');
        updateDashboard();
    });
}

// =============================================
// TOAST NOTIFICATIONS
// =============================================

let toastTimeout = null;

function showToast(message) {
    const toast = document.getElementById('toast');
    const toastMsg = document.getElementById('toastMessage');
    
    toastMsg.textContent = message;
    toast.classList.remove('hidden');
    
    if (toastTimeout) {
        clearTimeout(toastTimeout);
    }
    
    toastTimeout = setTimeout(() => {
        toast.classList.add('hidden');
    }, 3000);
}

// =============================================
// GRÁFICOS (Canvas)
// =============================================

function renderCharts() {
    const year = appState.currentYear;
    const yearSummary = getYearSummary(year);

    drawBalanceChart(yearSummary);
    drawHoursChart(yearSummary);
}

function drawBalanceChart(yearSummary) {
    const canvas = document.getElementById('balanceChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = rect.width - 32;
    const h = 180;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.scale(dpr, dpr);

    const months = yearSummary.months.filter(m => m.workDays > 0);
    if (months.length === 0) {
        ctx.fillStyle = '#9aa0a6';
        ctx.font = '14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Sin datos', w / 2, h / 2);
        return;
    }

    const pad = { top: 20, bottom: 30, left: 10, right: 10 };
    const chartW = w - pad.left - pad.right;
    const chartH = h - pad.top - pad.bottom;
    const barW = Math.min(24, chartW / months.length * 0.6);
    const gap = chartW / months.length;

    const balances = months.map(m => m.balance);
    const maxAbs = Math.max(1, ...balances.map(Math.abs));

    months.forEach((m, i) => {
        const x = pad.left + i * gap + (gap - barW) / 2;
        const barH = (Math.abs(m.balance) / maxAbs) * chartH * 0.9;
        const isPos = m.balance >= 0;
        const y = pad.top + chartH - (isPos ? barH : 0);

        ctx.fillStyle = isPos ? '#34a853' : '#d93025';
        ctx.beginPath();
        ctx.roundRect(x, y, barW, isPos ? barH : 0, [3, 3, 0, 0]);
        ctx.fill();

        if (!isPos) {
            ctx.fillRect(x, y, barW, barH);
        }

        ctx.fillStyle = '#5f6368';
        ctx.font = '9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(minutesToTime(m.balance), x + barW / 2, isPos ? y - 4 : y + barH + 14);

        ctx.fillStyle = '#9aa0a6';
        ctx.font = '8px sans-serif';
        ctx.fillText(m.name.slice(0, 3), x + barW / 2, h - 6);
    });

    // línea cero
    const zeroY = pad.top + chartH;
    ctx.strokeStyle = '#dadce0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.left, zeroY);
    ctx.lineTo(w - pad.right, zeroY);
    ctx.stroke();
}

function drawHoursChart(yearSummary) {
    const canvas = document.getElementById('hoursChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = rect.width - 32;
    const h = 180;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.scale(dpr, dpr);

    const months = yearSummary.months.filter(m => m.workDays > 0);
    if (months.length === 0) {
        ctx.fillStyle = '#9aa0a6';
        ctx.font = '14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Sin datos', w / 2, h / 2);
        return;
    }

    const pad = { top: 20, bottom: 30, left: 10, right: 10 };
    const chartW = w - pad.left - pad.right;
    const chartH = h - pad.top - pad.bottom;
    const groupW = chartW / months.length;
    const barW = Math.min(10, groupW * 0.3);

    const maxVal = Math.max(1, ...months.map(m => Math.max(m.totalYours, m.totalRef)));

    months.forEach((m, i) => {
        const cx = pad.left + i * groupW + groupW / 2;

        // Tus horas
        const h1 = (m.totalYours / maxVal) * chartH * 0.9;
        const y1 = pad.top + chartH - h1;
        ctx.fillStyle = '#1a73e8';
        ctx.beginPath();
        ctx.roundRect(cx - barW - 2, y1, barW, h1, [3, 3, 0, 0]);
        ctx.fill();

        // Horas ref
        const h2 = (m.totalRef / maxVal) * chartH * 0.9;
        const y2 = pad.top + chartH - h2;
        ctx.fillStyle = '#9aa0a6';
        ctx.beginPath();
        ctx.roundRect(cx + 2, y2, barW, h2, [3, 3, 0, 0]);
        ctx.fill();

        // label mes
        ctx.fillStyle = '#9aa0a6';
        ctx.font = '8px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(m.name.slice(0, 3), cx, h - 6);
    });

    // leyenda
    ctx.fillStyle = '#1a73e8';
    ctx.fillRect(w - 80, 6, 10, 10);
    ctx.fillStyle = '#5f6368';
    ctx.font = '9px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Tus horas', w - 66, 15);

    ctx.fillStyle = '#9aa0a6';
    ctx.fillRect(w - 80, 22, 10, 10);
    ctx.fillStyle = '#5f6368';
    ctx.fillText('Referencia', w - 66, 31);
}

function drawCompChart(compData) {
    const canvas = document.getElementById('compChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = rect.width - 32;
    const h = 200;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.scale(dpr, dpr);

    if (compData.length === 0) {
        ctx.fillStyle = '#9aa0a6';
        ctx.font = '14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Sin datos', w / 2, h / 2);
        return;
    }

    const pad = { top: 20, bottom: 30, left: 10, right: 10 };
    const chartW = w - pad.left - pad.right;
    const chartH = h - pad.top - pad.bottom;
    const groupW = chartW / compData.length;
    const barW = Math.min(10, groupW * 0.3);

    const maxVal = Math.max(1, ...compData.map(d => Math.max(d.yours, d.ref)));

    compData.forEach((d, i) => {
        const cx = pad.left + i * groupW + groupW / 2;

        const h1 = (d.yours / maxVal) * chartH * 0.9;
        const y1 = pad.top + chartH - h1;
        ctx.fillStyle = '#1a73e8';
        ctx.beginPath();
        ctx.roundRect(cx - barW - 2, y1, barW, h1, [3, 3, 0, 0]);
        ctx.fill();

        const h2 = (d.ref / maxVal) * chartH * 0.9;
        const y2 = pad.top + chartH - h2;
        ctx.fillStyle = '#9aa0a6';
        ctx.beginPath();
        ctx.roundRect(cx + 2, y2, barW, h2, [3, 3, 0, 0]);
        ctx.fill();

        ctx.fillStyle = '#9aa0a6';
        ctx.font = '8px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(d.name.slice(0, 3), cx, h - 6);
    });

    ctx.fillStyle = '#1a73e8';
    ctx.fillRect(w - 80, 6, 10, 10);
    ctx.fillStyle = '#5f6368';
    ctx.font = '9px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Tus horas', w - 66, 15);

    ctx.fillStyle = '#9aa0a6';
    ctx.fillRect(w - 80, 22, 10, 10);
    ctx.fillStyle = '#5f6368';
    ctx.fillText('Referencia', w - 66, 31);
}

// =============================================
// VISTA COMPARATIVA
// =============================================

function renderComparisonView() {
    const year = appState.currentYear;
    const yearSummary = getYearSummary(year);
    const tbody = document.getElementById('compTableBody');
    if (!tbody) return;

    tbody.innerHTML = '';

    const activeMonths = yearSummary.months.filter(m => m.workDays > 0);
    let totalYours = 0, totalRef = 0, totalDays = 0;

    activeMonths.forEach(m => {
        totalYours += m.totalYours;
        totalRef += m.totalRef;
        totalDays += m.workDays;

        const tr = document.createElement('tr');
        const diff = m.totalYours - m.totalRef;
        const diffStr = (diff >= 0 ? '' : '-') + minutesToTime(Math.abs(diff));
        const avgDaily = m.workDays > 0 ? minutesToTime(Math.round(m.totalYours / m.workDays)) : '0:00';

        tr.innerHTML = `
            <td class="month-name">${m.name}</td>
            <td>${minutesToTime(m.totalYours)}</td>
            <td>${minutesToTime(m.totalRef)}</td>
            <td class="${diff >= 0 ? 'comp-positive' : 'comp-negative'}">${diffStr}</td>
            <td>${m.workDays}</td>
            <td>${avgDaily}</td>
        `;
        tbody.appendChild(tr);
    });

    // Fila total
    const totalDiff = totalYours - totalRef;
    const totalDiffStr = (totalDiff >= 0 ? '' : '-') + minutesToTime(Math.abs(totalDiff));
    const totalAvg = totalDays > 0 ? minutesToTime(Math.round(totalYours / totalDays)) : '0:00';
    const trTotal = document.createElement('tr');
    trTotal.className = 'comp-total';
    trTotal.innerHTML = `
        <td class="month-name">TOTAL</td>
        <td>${minutesToTime(totalYours)}</td>
        <td>${minutesToTime(totalRef)}</td>
        <td>${totalDiffStr}</td>
        <td>${totalDays}</td>
        <td>${totalAvg}</td>
    `;
    tbody.appendChild(trTotal);

    // Gráfico comparativa
    drawCompChart(activeMonths);
}

// =============================================
// DASHBOARD MEJORADO
// =============================================

function updateExtendedStats() {
    const year = appState.currentYear;
    const yearSummary = getYearSummary(year);
    const now = new Date();
    const month = now.getMonth();

    const activeMonths = yearSummary.months.filter(m => m.workDays > 0);
    const currentMonth = yearSummary.months[month];

    // Media diaria del mes actual
    if (currentMonth && currentMonth.workDays > 0) {
        const avg = Math.round(currentMonth.totalYours / currentMonth.workDays);
        document.getElementById('avgDaily').textContent = minutesToTime(avg);
    } else {
        document.getElementById('avgDaily').textContent = '0:00';
    }

    // Mejor y peor mes (por balance)
    if (activeMonths.length > 0) {
        const sorted = [...activeMonths].sort((a, b) => b.balance - a.balance);
        const best = sorted[0];
        const worst = sorted[sorted.length - 1];
        document.getElementById('bestMonth').textContent = best.name + ' ' + minutesToTime(best.balance);
        document.getElementById('worstMonth').textContent = worst.name + ' ' + minutesToTime(worst.balance);
    } else {
        document.getElementById('bestMonth').textContent = '-';
        document.getElementById('worstMonth').textContent = '-';
    }
}

// =============================================
// EXPORTAR A EXCEL
// =============================================

function exportToExcel() {
    if (typeof XLSX === 'undefined') {
        showToast('La librería Excel no está disponible. Verifica tu conexión.');
        return;
    }

    try {
        const year = appState.currentYear;
        const yearSummary = getYearSummary(year);
        const wb = XLSX.utils.book_new();

        // --- Hoja COMPARATIVA ---
        const compData = [['Mes', 'Tus Horas (min)', 'Tus Horas', 'Horas Comp. (min)', 'Horas Comp.', 'Diferencia (min)', 'Diferencia', 'Días Trab.', 'Media Diaria']];
        let totalY = 0, totalR = 0, totalD = 0;

        yearSummary.months.forEach(m => {
            if (m.workDays === 0 && m.balance === 0) return;
            totalY += m.totalYours;
            totalR += m.totalRef;
            totalD += m.workDays;
            const avg = m.workDays > 0 ? Math.round(m.totalYours / m.workDays) : 0;
            compData.push([
                m.name,
                m.totalYours, minutesToTime(m.totalYours),
                m.totalRef, minutesToTime(m.totalRef),
                m.balance, minutesToTime(m.balance),
                m.workDays, minutesToTime(avg)
            ]);
        });
        compData.push(['TOTAL', totalY, minutesToTime(totalY), totalR, minutesToTime(totalR), totalY - totalR, minutesToTime(totalY - totalR), totalD, totalD > 0 ? minutesToTime(Math.round(totalY / totalD)) : '0:00']);

        const wsComp = XLSX.utils.aoa_to_sheet(compData);
        wsComp['!cols'] = [{ wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 16 }, { wch: 14 }, { wch: 12 }, { wch: 14 }];
        XLSX.utils.book_append_sheet(wb, wsComp, 'Comparativa');

        // --- Hoja DETALLE MENSUAL ---
        const detailData = [['Mes', 'Día', 'Día Semana', 'Entrada', 'Salida', 'Descanso', 'Tus Horas (min)', 'Tus Horas', 'Ref. Entrada', 'Ref. Salida', 'Ref. Desc.', 'Horas Ref. (min)', 'Horas Ref.', 'Balance (min)', 'Balance']];

        yearSummary.months.forEach(m => {
            const dim = getDaysInMonth(year, m.month);
            let monthRows = 0;
            for (let d = 1; d <= dim; d++) {
                const date = new Date(year, m.month, d);
                const dateKey = formatDate(date);
                const dd = getOrCalculateDay(dateKey, date);
                if (!dd || dd.isHoliday) continue;
                const dow = date.getDay();
                const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
                detailData.push([
                    m.name, d, dayNames[dow],
                    dd.yourStart || '', dd.yourEnd || '', dd.yourBreak || 0,
                    dd.yours, minutesToTime(dd.yours),
                    dd.refStart || '', dd.refEnd || '', dd.refBreak || 0,
                    dd.ref, minutesToTime(dd.ref),
                    dd.balance, minutesToTime(dd.balance)
                ]);
                monthRows++;
            }
            if (monthRows > 0) {
                detailData.push(['', '', '', '', '', '', '', '', '', '', '', '', '', '', '']);
            }
        });

        const wsDetail = XLSX.utils.aoa_to_sheet(detailData);
        wsDetail['!cols'] = [{ wch: 10 }, { wch: 6 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 14 }, { wch: 12 }, { wch: 14 }, { wch: 12 }];
        XLSX.utils.book_append_sheet(wb, wsDetail, 'Detalle_Mensual');

        // --- Hoja CONFIGURACIÓN ---
        const configData = [
            ['Configuración de Horarios'],
            ['', 'Día', 'Tu Entrada', 'Tu Salida', 'Tu Descanso', 'Ref. Entrada', 'Ref. Salida', 'Ref. Descanso'],
            ['', 'Lunes', appState.settings.yourSchedule[1]?.start || '', appState.settings.yourSchedule[1]?.end || '', appState.settings.yourSchedule[1]?.break || 0,
             appState.settings.refSchedule[1]?.start || '', appState.settings.refSchedule[1]?.end || '', appState.settings.refSchedule[1]?.break || 0],
            ['', 'Martes', appState.settings.yourSchedule[2]?.start || '', appState.settings.yourSchedule[2]?.end || '', appState.settings.yourSchedule[2]?.break || 0,
             appState.settings.refSchedule[2]?.start || '', appState.settings.refSchedule[2]?.end || '', appState.settings.refSchedule[2]?.break || 0],
            ['', 'Miércoles', appState.settings.yourSchedule[3]?.start || '', appState.settings.yourSchedule[3]?.end || '', appState.settings.yourSchedule[3]?.break || 0,
             appState.settings.refSchedule[3]?.start || '', appState.settings.refSchedule[3]?.end || '', appState.settings.refSchedule[3]?.break || 0],
            ['', 'Jueves', appState.settings.yourSchedule[4]?.start || '', appState.settings.yourSchedule[4]?.end || '', appState.settings.yourSchedule[4]?.break || 0,
             appState.settings.refSchedule[4]?.start || '', appState.settings.refSchedule[4]?.end || '', appState.settings.refSchedule[4]?.break || 0],
            ['', 'Viernes', appState.settings.yourSchedule[5]?.start || '', appState.settings.yourSchedule[5]?.end || '', appState.settings.yourSchedule[5]?.break || 0,
             appState.settings.refSchedule[5]?.start || '', appState.settings.refSchedule[5]?.end || '', appState.settings.refSchedule[5]?.break || 0],
        ];
        const wsConfig = XLSX.utils.aoa_to_sheet(configData);
        XLSX.utils.book_append_sheet(wb, wsConfig, 'Configuración');

        // Guardar
        XLSX.writeFile(wb, `Horas_${year}_${formatDate(new Date())}.xlsx`);
        showToast('Excel exportado correctamente');
    } catch (e) {
        console.error('Error al exportar Excel:', e);
        showToast('Error al exportar Excel: ' + e.message);
    }
}

// =============================================
// DASHBOARD MEJORADO (override)
// =============================================

// Extender updateDashboard original para incluir charts y stats
const _origUpdateDashboard = updateDashboard;
updateDashboard = function() {
    _origUpdateDashboard();
    renderCharts();
    updateExtendedStats();
};

// =============================================
// INICIALIZACIÓN
// =============================================

function initServiceWorker() {
    if ('serviceWorker' in navigator) {
    }
}

function initComparativa() {
    document.getElementById('exportExcelBtn')?.addEventListener('click', exportToExcel);
    document.getElementById('exportExcelSettingsBtn')?.addEventListener('click', exportToExcel);
}

function initApp() {
    initTabs();
    initCalendarNav();
    initDayModal();
    initSettings();
    initQuickAdd();
    initComparativa();
    
    updateDashboard();
    renderCalendar();
    renderComparisonView();
    loadSettingsToForm();
    
    initServiceWorker();
    
    console.log('Registro de Horas v' + APP_VERSION + ' iniciado');
}

document.addEventListener('DOMContentLoaded', initApp);
