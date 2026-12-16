'use strict';

      const FALLBACK_AR_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
      const FALLBACK_AR_MONTHS = [
        'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
        'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
      ];

      function tryFormatIntl(dt, options) {
        try {
          if (typeof Intl === 'undefined' || typeof Intl.DateTimeFormat !== 'function') return null;
          const fmt = new Intl.DateTimeFormat('ar-EG', Object.assign({ numberingSystem: 'latn' }, options));
          const out = fmt.format(dt);
          if (!out || /[٠-٩]/.test(out)) return null;
          return out.replace(/[،,]/g, '').replace(/\s+/g, ' ').trim();
        } catch (err) {
          return null;
        }
      }

      function formatDate(timestamp) {
        try {
          const dt = new Date(timestamp);
          if (Number.isNaN(dt.getTime())) return '';
          return tryFormatIntl(dt, { year: 'numeric', month: 'short', day: 'numeric' })
            || (dt.getDate() + ' ' + FALLBACK_AR_MONTHS[dt.getMonth()] + ' ' + dt.getFullYear());
        } catch (err) {
          return '';
        }
      }

      function toLocalDateStr(dt) {
        const y = String(dt.getFullYear());
        const m = String(dt.getMonth() + 1).padStart(2, '0');
        const d = String(dt.getDate()).padStart(2, '0');
        return y + '-' + m + '-' + d;
      }

      function getTodayDateStr() {
        return toLocalDateStr(new Date());
      }

      function parseLocalDate(dateStr) {
        if (typeof dateStr !== 'string') return null;
        const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
        if (!match) return null;
        const y = Number(match[1]);
        const m = Number(match[2]);
        const d = Number(match[3]);
        if (y < 1900 || m < 1 || m > 12 || d < 1 || d > 31) return null;
        const dt = new Date(y, m - 1, d);
        if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
        return dt;
      }

      function normalizeDateString(val) {
        if (typeof val !== 'string') return '';
        const trimmed = val.trim();
        return parseLocalDate(trimmed) ? trimmed : '';
      }

      function addLocalDays(dateOrStr, deltaDays) {
        const base = dateOrStr instanceof Date ? new Date(dateOrStr.getFullYear(), dateOrStr.getMonth(), dateOrStr.getDate()) : parseLocalDate(dateOrStr);
        if (!base) return '';
        return toLocalDateStr(new Date(base.getFullYear(), base.getMonth(), base.getDate() + deltaDays));
      }

      function getDaysDiffFromToday(dateStr) {
        const target = parseLocalDate(dateStr);
        if (!target) return null;
        const now = new Date();
        const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        return Math.round((target.getTime() - todayMidnight.getTime()) / 86400000);
      }

      function formatFullArabicDate(dateStr) {
        const dt = parseLocalDate(dateStr);
        if (!dt) return '';
        return tryFormatIntl(dt, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
          || (FALLBACK_AR_DAYS[dt.getDay()] + ' ' + dt.getDate() + ' ' + FALLBACK_AR_MONTHS[dt.getMonth()] + ' ' + dt.getFullYear());
      }

      function formatShortArabicDate(dateStr) {
        const dt = parseLocalDate(dateStr);
        if (!dt) return '';
        return tryFormatIntl(dt, { year: 'numeric', month: 'short', day: 'numeric' })
          || (dt.getDate() + ' ' + FALLBACK_AR_MONTHS[dt.getMonth()] + ' ' + dt.getFullYear());
      }

      function formatMonthYearArabic(year, monthIndex) {
        const dt = new Date(year, monthIndex, 1);
        return tryFormatIntl(dt, { month: 'long', year: 'numeric' })
          || (FALLBACK_AR_MONTHS[monthIndex] + ' ' + year);
      }

      function getArabicWeekdaysSatFirst() {
        const names = [];
        for (let i = 0; i < 7; i += 1) {
          // 2026-12-12 is a Saturday
          const sample = new Date(2026, 11, 12 + i);
          const name = tryFormatIntl(sample, { weekday: 'long' }) || FALLBACK_AR_DAYS[sample.getDay()];
          names.push(name);
        }
        return names;
      }

      // Shared Custom Date Picker Component
      function renderDatePickerDialog() {
        if (!dpOverlay || !activeDatePicker) return;
        dpOverlay.monthLabel.textContent = formatMonthYearArabic(dpViewYear, dpViewMonth);

        const todayStr = getTodayDateStr();
        const selectedVal = activeDatePicker.getValue();
        const firstOfMonth = new Date(dpViewYear, dpViewMonth, 1);
        const leadingDays = (firstOfMonth.getDay() + 1) % 7;

        const gridFocusTarget = dpFocusedDateStr || selectedVal || todayStr;
        dpOverlay.weeksEl.textContent = '';

        for (let weekIdx = 0; weekIdx < 6; weekIdx += 1) {
          const weekRow = createEl('div', 'date-picker-week');
          weekRow.setAttribute('role', 'row');

          for (let colIdx = 0; colIdx < 7; colIdx += 1) {
            const offsetDays = weekIdx * 7 + colIdx - leadingDays;
            const cellDate = new Date(dpViewYear, dpViewMonth, 1 + offsetDays);
            const cellStr = toLocalDateStr(cellDate);
            const isOutside = cellDate.getMonth() !== dpViewMonth || cellDate.getFullYear() !== dpViewYear;
            const isToday = cellStr === todayStr;
            const isSelected = cellStr === selectedVal;

            let cls = 'date-picker-day';
            if (isOutside) cls += ' is-outside-month';
            if (isToday) cls += ' is-today';
            if (isSelected) cls += ' is-selected';

            const dayBtn = createEl('button', cls, String(cellDate.getDate()));
            dayBtn.type = 'button';
            dayBtn.setAttribute('role', 'gridcell');
            dayBtn.setAttribute('data-date', cellStr);
            dayBtn.setAttribute('aria-selected', String(isSelected));
            dayBtn.setAttribute('aria-label', formatFullArabicDate(cellStr) + (isToday ? ' (النهارده)' : ''));
            dayBtn.tabIndex = cellStr === gridFocusTarget ? 0 : -1;

            dayBtn.addEventListener('click', function () {
              commitDatePickerSelection(cellStr);
            });

            weekRow.appendChild(dayBtn);
          }

          dpOverlay.weeksEl.appendChild(weekRow);
        }

        // Ensure at least one day cell is tabbable even if dpFocusedDateStr falls in another month
        if (!dpOverlay.weeksEl.querySelector('.date-picker-day[tabindex="0"]')) {
          const fallbackCell = dpOverlay.weeksEl.querySelector('.date-picker-day:not(.is-outside-month)')
            || dpOverlay.weeksEl.querySelector('.date-picker-day');
          if (fallbackCell) {
            fallbackCell.tabIndex = 0;
            dpFocusedDateStr = fallbackCell.getAttribute('data-date') || '';
          }
        }
      }

      function focusActiveCalendarCell() {
        if (!dpOverlay) return;
        const target = dpOverlay.weeksEl.querySelector('.date-picker-day[data-date="' + dpFocusedDateStr + '"]')
          || dpOverlay.weeksEl.querySelector('.date-picker-day[tabindex="0"]');
        if (target) target.focus();
      }

      function stepCalendarMonth(deltaMonths, keepFocusInGrid) {
        const currentFocus = parseLocalDate(dpFocusedDateStr) || new Date(dpViewYear, dpViewMonth, 1);
        const targetFirst = new Date(dpViewYear, dpViewMonth + deltaMonths, 1);
        dpViewYear = targetFirst.getFullYear();
        dpViewMonth = targetFirst.getMonth();

        const maxDayInMonth = new Date(dpViewYear, dpViewMonth + 1, 0).getDate();
        const clampedDay = Math.min(currentFocus.getDate(), maxDayInMonth);
        dpFocusedDateStr = toLocalDateStr(new Date(dpViewYear, dpViewMonth, clampedDay));

        renderDatePickerDialog();
        positionDatePickerDialog();
        if (keepFocusInGrid) focusActiveCalendarCell();
      }

      function moveCalendarFocusToDate(nextDateStr) {
        const parsed = parseLocalDate(nextDateStr);
        if (!parsed) return;
        dpFocusedDateStr = toLocalDateStr(parsed);
        dpViewYear = parsed.getFullYear();
        dpViewMonth = parsed.getMonth();
        renderDatePickerDialog();
        positionDatePickerDialog();
        focusActiveCalendarCell();
      }

      function positionDatePickerDialog() {
        if (!dpOverlay || !activeDatePicker) return;
        const dialog = dpOverlay.dialog;
        if (window.innerWidth < 640) {
          dialog.style.top = '';
          dialog.style.left = '';
          return;
        }
        const rect = activeDatePicker.triggerBtn.getBoundingClientRect();
        const dW = dialog.offsetWidth || 344;
        const dH = dialog.offsetHeight || 390;
        const margin = 8;

        let top = rect.bottom + 6;
        if (top + dH > window.innerHeight - margin && rect.top - 6 - dH >= margin) {
          top = rect.top - 6 - dH;
        } else {
          top = Math.max(margin, Math.min(top, window.innerHeight - dH - margin));
        }

        let left = rect.right - dW;
        left = Math.max(margin, Math.min(left, window.innerWidth - dW - margin));

        dialog.style.top = Math.round(top) + 'px';
        dialog.style.left = Math.round(left) + 'px';
      }

      function commitDatePickerSelection(dateStr) {
        const picker = activeDatePicker;
        const cleanVal = normalizeDateString(dateStr);
        closeActiveDatePicker({ restoreFocus: true });
        if (picker) picker.setValue(cleanVal, true);
      }

      function closeActiveDatePicker(opts) {
        const shouldRestore = Boolean(opts && opts.restoreFocus);
        const prevPicker = activeDatePicker;
        if (prevPicker && prevPicker.triggerBtn) {
          prevPicker.triggerBtn.setAttribute('aria-expanded', 'false');
        }
        activeDatePicker = null;
        if (dpOverlay && !dpOverlay.backdrop.classList.contains('hidden')) {
          dpOverlay.backdrop.classList.add('hidden');
        }
        window.removeEventListener('resize', positionDatePickerDialog);
        if (shouldRestore && prevPicker && prevPicker.triggerBtn && document.body.contains(prevPicker.triggerBtn)) {
          prevPicker.triggerBtn.focus();
        }
      }

      function ensureDatePickerOverlay() {
        if (dpOverlay) return dpOverlay;

        const backdrop = createEl('div', 'date-picker-backdrop hidden');
        const dialog = createEl('div', 'date-picker-dialog');
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-modal', 'true');
        dialog.setAttribute('aria-label', 'اختيار التاريخ');

        const handleBar = createEl('div', 'date-picker-sheet-handle');
        handleBar.setAttribute('aria-hidden', 'true');
        dialog.appendChild(handleBar);

        const header = createEl('div', 'date-picker-header');
        // In RTL, Previous month points Right (>) and Next month points Left (<)
        const prevBtn = createEl('button', 'date-picker-nav-btn');
        prevBtn.type = 'button';
        prevBtn.setAttribute('data-nav', 'prev');
        prevBtn.setAttribute('aria-label', 'الشهر السابق');
        prevBtn.appendChild(createSvgIcon('chevronRight', 18));
        prevBtn.addEventListener('click', function () { stepCalendarMonth(-1, false); });

        const monthLabel = createEl('div', 'date-picker-month-label');
        monthLabel.id = 'dp-month-label';
        monthLabel.setAttribute('aria-live', 'polite');

        const nextBtn = createEl('button', 'date-picker-nav-btn');
        nextBtn.type = 'button';
        nextBtn.setAttribute('data-nav', 'next');
        nextBtn.setAttribute('aria-label', 'الشهر التالي');
        nextBtn.appendChild(createSvgIcon('chevronLeft', 18));
        nextBtn.addEventListener('click', function () { stepCalendarMonth(1, false); });

        header.appendChild(prevBtn);
        header.appendChild(monthLabel);
        header.appendChild(nextBtn);
        dialog.appendChild(header);

        const presetsBar = createEl('div', 'date-picker-presets');
        presetsBar.setAttribute('role', 'group');
        presetsBar.setAttribute('aria-label', 'اختيارات سريعة');
        const presetDefs = [
          { key: 'today', label: 'النهارده', delta: 0 },
          { key: 'tomorrow', label: 'بكره', delta: 1 },
          { key: 'week', label: 'بعد أسبوع', delta: 7 },
          { key: 'clear', label: 'بدون تاريخ', delta: null }
        ];
        presetDefs.forEach(function (item) {
          const btn = createEl('button', 'date-preset-btn' + (item.key === 'clear' ? ' is-clear' : ''), item.label);
          btn.type = 'button';
          btn.setAttribute('data-preset', item.key);
          btn.addEventListener('click', function () {
            if (item.delta === null) {
              commitDatePickerSelection('');
            } else {
              commitDatePickerSelection(addLocalDays(new Date(), item.delta));
            }
          });
          presetsBar.appendChild(btn);
        });
        dialog.appendChild(presetsBar);

        const grid = createEl('div', 'date-picker-grid');
        grid.setAttribute('role', 'grid');
        grid.setAttribute('aria-labelledby', 'dp-month-label');

        const weekdaysRow = createEl('div', 'date-picker-weekdays');
        weekdaysRow.setAttribute('role', 'row');
        getArabicWeekdaysSatFirst().forEach(function (wd) {
          const colHeader = createEl('div', 'date-picker-weekday', wd);
          colHeader.setAttribute('role', 'columnheader');
          weekdaysRow.appendChild(colHeader);
        });
        grid.appendChild(weekdaysRow);

        const weeksEl = createEl('div', 'date-picker-weeks');
        grid.appendChild(weeksEl);
        dialog.appendChild(grid);

        grid.addEventListener('keydown', function (e) {
          const cell = e.target && e.target.closest ? e.target.closest('.date-picker-day') : null;
          if (!cell) return;
          const dateStr = cell.getAttribute('data-date') || dpFocusedDateStr;
          const dt = parseLocalDate(dateStr);
          if (!dt) return;

          if (e.key === 'ArrowLeft') {
            e.preventDefault();
            moveCalendarFocusToDate(addLocalDays(dt, 1));
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            moveCalendarFocusToDate(addLocalDays(dt, -1));
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            moveCalendarFocusToDate(addLocalDays(dt, 7));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            moveCalendarFocusToDate(addLocalDays(dt, -7));
          } else if (e.key === 'Home') {
            e.preventDefault();
            const satOffset = (dt.getDay() + 1) % 7;
            moveCalendarFocusToDate(addLocalDays(dt, -satOffset));
          } else if (e.key === 'End') {
            e.preventDefault();
            const satOffset = (dt.getDay() + 1) % 7;
            moveCalendarFocusToDate(addLocalDays(dt, 6 - satOffset));
          } else if (e.key === 'PageUp') {
            e.preventDefault();
            dpFocusedDateStr = dateStr;
            stepCalendarMonth(-1, true);
          } else if (e.key === 'PageDown') {
            e.preventDefault();
            dpFocusedDateStr = dateStr;
            stepCalendarMonth(1, true);
          } else if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            commitDatePickerSelection(dateStr);
          }
        });

        dialog.addEventListener('keydown', function (e) {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            closeActiveDatePicker({ restoreFocus: true });
            return;
          }
          if (e.key === 'Tab') {
            const focusables = Array.from(dialog.querySelectorAll('button')).filter(function (b) {
              return b.tabIndex >= 0 && !b.disabled;
            });
            if (focusables.length === 0) return;
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault();
              last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault();
              first.focus();
            }
          }
        });

        backdrop.addEventListener('click', function (e) {
          if (e.target === backdrop) closeActiveDatePicker({ restoreFocus: true });
        });

        backdrop.appendChild(dialog);
        document.body.appendChild(backdrop);

        dpOverlay = {
          backdrop: backdrop,
          dialog: dialog,
          monthLabel: monthLabel,
          weeksEl: weeksEl,
          prevBtn: prevBtn,
          nextBtn: nextBtn
        };
        return dpOverlay;
      }

      function openDatePicker(controller) {
        if (activeDatePicker === controller) {
          closeActiveDatePicker({ restoreFocus: true });
          return;
        }
        closeActiveDatePicker({ restoreFocus: false });

        const overlay = ensureDatePickerOverlay();
        activeDatePicker = controller;
        controller.triggerBtn.setAttribute('aria-expanded', 'true');

        const subjAncestor = controller.el.closest('[data-subject]');
        if (subjAncestor) {
          overlay.dialog.setAttribute('data-subject', subjAncestor.getAttribute('data-subject'));
        } else {
          overlay.dialog.removeAttribute('data-subject');
        }

        const currentVal = controller.getValue();
        const seedDate = parseLocalDate(currentVal) || new Date();
        dpViewYear = seedDate.getFullYear();
        dpViewMonth = seedDate.getMonth();
        dpFocusedDateStr = toLocalDateStr(seedDate);

        overlay.backdrop.classList.remove('hidden');
        renderDatePickerDialog();
        positionDatePickerDialog();
        window.addEventListener('resize', positionDatePickerDialog);
        window.setTimeout(focusActiveCalendarCell, 0);
      }

      function createDatePicker(options) {
        const opts = options || {};
        const baseLabel = opts.ariaLabel || 'التاريخ';
        let currentValue = normalizeDateString(opts.value || '');

        const field = createEl('div', 'date-picker-field');

        const triggerBtn = createEl('button', 'date-picker-trigger');
        triggerBtn.type = 'button';
        if (opts.id) triggerBtn.id = opts.id;
        triggerBtn.setAttribute('aria-haspopup', 'dialog');
        triggerBtn.setAttribute('aria-expanded', 'false');

        const valueSpan = createEl('span', 'date-picker-value');
        const iconSpan = createEl('span', 'date-picker-icon');
        iconSpan.setAttribute('aria-hidden', 'true');
        iconSpan.appendChild(createSvgIcon('calendar', 18));

        triggerBtn.appendChild(valueSpan);
        triggerBtn.appendChild(iconSpan);

        const clearBtn = createEl('button', 'date-picker-clear', '×');
        clearBtn.type = 'button';
        clearBtn.setAttribute('aria-label', 'مسح ' + baseLabel);

        function updateUI() {
          if (currentValue) {
            const formatted = formatFullArabicDate(currentValue);
            valueSpan.textContent = formatted;
            triggerBtn.classList.remove('is-empty');
            triggerBtn.setAttribute('aria-label', baseLabel + ': ' + formatted);
            clearBtn.classList.remove('hidden');
          } else {
            valueSpan.textContent = 'اختر التاريخ';
            triggerBtn.classList.add('is-empty');
            triggerBtn.setAttribute('aria-label', baseLabel + ': اختر التاريخ');
            clearBtn.classList.add('hidden');
          }
        }

        function setValue(nextVal, notify) {
          const clean = normalizeDateString(nextVal);
          const changed = clean !== currentValue;
          currentValue = clean;
          updateUI();
          if (notify && typeof opts.onChange === 'function') {
            opts.onChange(clean, changed);
          }
        }

        const controller = {
          el: field,
          triggerBtn: triggerBtn,
          clearBtn: clearBtn,
          getValue: function () { return currentValue; },
          setValue: setValue,
          focus: function () { triggerBtn.focus(); }
        };

        triggerBtn.addEventListener('click', function () {
          openDatePicker(controller);
        });

        clearBtn.addEventListener('click', function () {
          if (activeDatePicker === controller) {
            closeActiveDatePicker({ restoreFocus: false });
          }
          setValue('', true);
          triggerBtn.focus();
        });

        field.appendChild(triggerBtn);
        field.appendChild(clearBtn);
        updateUI();
        return controller;
      }
