'use strict';

      // Render: Home
      function renderTodayTasks(todayStr) {
        const container = $('today-tasks-container');
        const countEl = $('today-tasks-count');
        container.textContent = '';

        const items = [];
        getActiveSubjectIds().forEach(function (subjId) {
          const subj = appData.subjects[subjId];
          const tasks = subj && Array.isArray(subj.tasks) ? subj.tasks : [];
          tasks.forEach(function (task) {
            if (!task.done && task.dueDate && task.dueDate <= todayStr) {
              items.push({ subjId: subjId, task: task });
            }
          });
        });

        items.sort(function (a, b) {
          if (a.task.dueDate < b.task.dueDate) return -1;
          if (a.task.dueDate > b.task.dueDate) return 1;
          return (Number(a.task.createdAt) || 0) - (Number(b.task.createdAt) || 0);
        });

        if (items.length === 0) {
          countEl.classList.add('hidden');
          const emptyBox = createEl('div', 'today-empty-state');
          const emptyIcon = createEl('span', 'today-empty-icon');
          emptyIcon.setAttribute('aria-hidden', 'true');
          emptyIcon.appendChild(createSvgIcon('checkCircle', 20));
          emptyBox.appendChild(emptyIcon);
          emptyBox.appendChild(createEl('span', '', 'يومك رايق! مفيش مهام متأخرة أو معادها النهارده.'));
          container.appendChild(emptyBox);
          return;
        }

        countEl.textContent = String(items.length);
        countEl.classList.remove('hidden');

        const list = createEl('div', 'today-tasks-list');
        items.forEach(function (entry) {
          const subjId = entry.subjId;
          const task = entry.task;
          const isOverdue = task.dueDate < todayStr;
          const row = createEl('div', 'today-task-row' + (isOverdue ? ' is-overdue' : ''));
          row.setAttribute('data-subject', subjId);

          const checkBtn = createEl('button', 'task-check-btn');
          checkBtn.type = 'button';
          checkBtn.setAttribute('role', 'checkbox');
          checkBtn.setAttribute('aria-checked', 'false');
          checkBtn.setAttribute('aria-label', 'إتمام ' + task.title);
          checkBtn.addEventListener('click', function () {
            toggleTaskDone(subjId, task.id, 'home');
          });

          const content = createEl('div', 'today-task-content');
          content.appendChild(createEl('p', 'today-task-title', task.title));

          const meta = createEl('div', 'today-task-meta');
          const subjLink = createEl('button', 'today-subj-link', SUBJECT_CATALOG[subjId].name);
          subjLink.type = 'button';
          subjLink.addEventListener('click', function () { openSubjectPage(subjId, false); });
          meta.appendChild(subjLink);

          const typeBadge = createEl('span', 'task-type-badge', TASK_TYPES[task.type] || 'درس');
          typeBadge.setAttribute('data-type', task.type);
          meta.appendChild(typeBadge);

          const dueBadge = createEl('span', 'task-due-badge ' + (isOverdue ? 'is-overdue' : 'is-today'));
          dueBadge.appendChild(createSvgIcon('calendar', 13));
          const duePrefix = isOverdue ? 'متأخرة · ' : 'النهارده · ';
          dueBadge.appendChild(document.createTextNode(duePrefix + formatShortArabicDate(task.dueDate)));
          meta.appendChild(dueBadge);

          content.appendChild(meta);
          row.appendChild(checkBtn);
          row.appendChild(content);
          list.appendChild(row);
        });
        container.appendChild(list);
      }

      function renderHomeWeeklySchedule(todayStr) {
        const container = $('weekly-schedule-container');
        const rangeEl = $('weekly-schedule-range');
        if (!container || !rangeEl) return;
        container.textContent = '';

        const todayDt = parseLocalDate(todayStr) || new Date();
        const satOffset = (todayDt.getDay() + 1) % 7;
        const weekStartStr = addLocalDays(todayDt, -satOffset);
        const weekEndStr = addLocalDays(weekStartStr, 6);

        const activeSubjs = getActiveSubjectIds();
        let totalEntries = 0;
        const byWeekday = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };

        activeSubjs.forEach(function (subjId) {
          const subj = ensureSubjectObj(subjId);
          subj.schedule.forEach(function (entry) {
            totalEntries += 1;
            if (!Array.isArray(entry.weekdays)) return;
            entry.weekdays.forEach(function (dayNum) {
              if (byWeekday[dayNum]) {
                byWeekday[dayNum].push({ subjId: subjId, entry: entry });
              }
            });
          });
        });

        if (totalEntries === 0) {
          rangeEl.classList.add('hidden');
          const emptyBox = createEl('div', 'today-empty-state');
          const emptyIcon = createEl('span', 'today-empty-icon');
          emptyIcon.setAttribute('aria-hidden', 'true');
          emptyIcon.appendChild(createSvgIcon('calendar', 20));
          emptyBox.appendChild(emptyIcon);
          emptyBox.appendChild(createEl('span', '', 'لسه مفيش مواعيد ثابتة — افتح أي مادة وضيف جدولك من تاب "الجدول".'));
          container.appendChild(emptyBox);
          return;
        }

        rangeEl.textContent = formatShortArabicDate(weekStartStr) + ' - ' + formatShortArabicDate(weekEndStr);
        rangeEl.classList.remove('hidden');

        const list = createEl('div', 'weekly-days-list');
        for (let i = 0; i < 7; i += 1) {
          const dateStr = addLocalDays(weekStartStr, i);
          const dt = parseLocalDate(dateStr);
          const weekday = dt ? dt.getDay() : WEEKDAYS_SAT_FIRST[i].day;
          const isToday = dateStr === todayStr;

          const row = createEl('div', 'weekly-day-row' + (isToday ? ' is-today' : ''));
          const head = createEl('div', 'weekly-day-head');
          head.appendChild(createEl('span', 'weekly-day-name', WEEKDAY_LABELS[weekday] || WEEKDAYS_SAT_FIRST[i].label));
          head.appendChild(createEl('span', 'weekly-day-date', formatShortArabicDate(dateStr)));
          if (isToday) {
            head.appendChild(createEl('span', 'weekly-day-today-pill', 'النهارده'));
          }

          const itemsWrap = createEl('div', 'weekly-day-items');
          const dayItems = byWeekday[weekday] || [];
          if (dayItems.length === 0) {
            itemsWrap.appendChild(createEl('span', 'weekly-day-empty', 'مفيش مواعيد'));
          } else {
            dayItems.forEach(function (item) {
              const chip = createEl('button', 'weekly-entry-chip');
              chip.type = 'button';
              chip.setAttribute('data-subject', item.subjId);
              chip.setAttribute('aria-label', SUBJECT_CATALOG[item.subjId].name + ': ' + item.entry.title + ' — فتح جدول المادة');
              chip.appendChild(createEl('span', 'weekly-entry-subj', SUBJECT_CATALOG[item.subjId].name));
              chip.appendChild(document.createTextNode('·'));
              chip.appendChild(createEl('span', 'weekly-entry-title', item.entry.title));
              const badge = createEl('span', 'task-type-badge', TASK_TYPES[item.entry.type] || 'درس');
              badge.setAttribute('data-type', item.entry.type);
              chip.appendChild(badge);
              chip.addEventListener('click', function () {
                openSubjectPage(item.subjId, false, 'schedule');
              });
              itemsWrap.appendChild(chip);
            });
          }

          row.appendChild(head);
          row.appendChild(itemsWrap);
          list.appendChild(row);
        }
        container.appendChild(list);
      }

      function drawHomeContent() {
        const todayStr = getTodayDateStr();
        const greetingEl = $('home-greeting');
        greetingEl.textContent = '';
        greetingEl.appendChild(document.createTextNode('أهلًا يا ' + appData.user.name));
        const waveWrap = createEl('span', 'greeting-wave-icon');
        waveWrap.setAttribute('aria-hidden', 'true');
        waveWrap.appendChild(createSvgIcon('wave', 23));
        greetingEl.appendChild(waveWrap);

        const grid = $('subjects-grid');
        grid.textContent = '';

        let totalTasks = 0;
        let doneTasks = 0;
        let totalFiles = 0;

        getActiveSubjectIds().forEach(function (subjId) {
          const meta = SUBJECT_CATALOG[subjId];
          const subjData = appData.subjects[subjId] || { tasks: [], examDate: '' };
          const tasks = Array.isArray(subjData.tasks) ? subjData.tasks : [];
          const subjTotal = tasks.length;
          const subjDone = tasks.filter(function (t) { return t.done; }).length;
          const remainingExams = tasks.filter(function (t) { return t.type === 'exam' && !t.done; }).length;
          const percent = subjTotal > 0 ? Math.round((subjDone / subjTotal) * 100) : 0;
          const fileCount = fileCountsCache[subjId] || 0;
          const examDaysLeft = getDaysDiffFromToday(subjData.examDate);

          totalTasks += subjTotal;
          doneTasks += subjDone;
          totalFiles += fileCount;

          const card = createEl('div', 'subject-card');
          card.setAttribute('role', 'button');
          card.tabIndex = 0;
          card.setAttribute('data-subject', subjId);

          const topRow = createEl('div', 'subject-card-top');
          const titleWrap = createEl('div', 'subject-card-title-wrap');
          const iconCircle = createEl('span', 'subject-icon-circle');
          iconCircle.setAttribute('aria-hidden', 'true');
          iconCircle.appendChild(createSvgIcon(subjId, 26));
          titleWrap.appendChild(iconCircle);
          titleWrap.appendChild(createEl('h3', 'subject-card-name', meta.name));

          topRow.appendChild(titleWrap);
          topRow.appendChild(createEl('span', 'subject-card-percent', percent + '%'));

          const track = createEl('div', 'progress-track');
          const fill = createEl('div', 'progress-fill');
          fill.style.width = percent + '%';
          track.appendChild(fill);

          const metaRow = createEl('div', 'subject-card-meta');
          if (subjTotal === 0) {
            const addFirstBtn = createEl('button', 'card-add-first-btn', '+ ضيف أول مهمة');
            addFirstBtn.type = 'button';
            addFirstBtn.addEventListener('click', function (e) {
              e.stopPropagation();
              openSubjectPage(subjId, true);
            });
            metaRow.appendChild(addFirstBtn);
          } else {
            metaRow.appendChild(createEl('span', '', subjDone + ' من ' + subjTotal + ' مهام خلصت'));
          }

          const badgesWrap = createEl('div', 'subject-card-badges');
          if (examDaysLeft !== null && examDaysLeft >= 0) {
            const countdownText = examDaysLeft === 0 ? 'الامتحان النهارده' : 'باقي ' + examDaysLeft + ' يوم';
            const countdownPill = createEl('span', 'exam-countdown-pill' + (examDaysLeft === 0 ? ' is-today' : ''));
            countdownPill.appendChild(createSvgIcon('calendar', 13));
            countdownPill.appendChild(document.createTextNode(countdownText));
            badgesWrap.appendChild(countdownPill);
          }
          if (remainingExams > 0) {
            badgesWrap.appendChild(createEl('span', 'exam-rem-pill', formatExamsRemaining(remainingExams)));
          }
          if (fileCount > 0) {
            badgesWrap.appendChild(createEl('span', 'file-count-pill', '📎 ' + fileCount));
          }
          metaRow.appendChild(badgesWrap);

          card.appendChild(topRow);
          card.appendChild(track);
          card.appendChild(metaRow);
          card.addEventListener('click', function () { openSubjectPage(subjId, false); });
          card.addEventListener('keydown', function (e) {
            if (e.target === card && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              openSubjectPage(subjId, false);
            }
          });
          grid.appendChild(card);
        });

        const hasUserData = totalTasks > 0 || totalFiles > 0;
        $('backup-reminder').classList.toggle('hidden', !isBackupReminderDue(hasUserData));

        renderNearestExamBanner();
        renderTodayTasks(todayStr);
        renderHomeWeeklySchedule(todayStr);

        const remainingTasks = Math.max(0, totalTasks - doneTasks);
        const overallPercent = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
        const offset = overallPercent === 0
          ? RING_CIRCUMFERENCE - 1
          : RING_CIRCUMFERENCE * (1 - overallPercent / 100);

        const ringFill = $('overall-ring-fill');
        ringFill.style.strokeDasharray = String(RING_CIRCUMFERENCE);
        ringFill.style.strokeDashoffset = String(offset);

        $('overall-ring-percent').textContent = overallPercent + '%';
        $('overall-progressbar').setAttribute('aria-valuenow', String(overallPercent));
        $('stat-total').textContent = String(totalTasks);
        $('stat-done').textContent = String(doneTasks);
        $('stat-remaining').textContent = String(remainingTasks);
        $('overall-motivation').textContent = getMotivationText(overallPercent, totalTasks);
      }

      async function renderHome() {
        const myHomeToken = ++homeRenderToken;
        updateInstallCardUI();
        if (generateScheduledTasks()) saveState();
        const prevSnap = getActiveSubjectIds().map(function (id) { return id + ':' + (fileCountsCache[id] || 0); }).join(',');
        drawHomeContent();
        await refreshFileCountsCache();
        if (myHomeToken !== homeRenderToken || currentView !== 'home') return;
        const nextSnap = getActiveSubjectIds().map(function (id) { return id + ':' + (fileCountsCache[id] || 0); }).join(',');
        if (nextSnap !== prevSnap) {
          drawHomeContent();
        }
      }

      function renderNearestExamBanner() {
        const banner = $('nearest-exam-banner');
        if (!banner) return;
        banner.textContent = '';

        const plans = [];
        getActiveSubjectIds().forEach(function (subjId) {
          const plan = getExamPlan(subjId);
          if (plan && plan.state !== 'none') {
            plans.push(plan);
          }
        });

        if (plans.length === 0) {
          banner.classList.add('hidden');
          return;
        }

        let minDays = plans[0].daysLeft;
        for (let i = 1; i < plans.length; i += 1) {
          if (plans[i].daysLeft < minDays) minDays = plans[i].daysLeft;
        }

        const nearestPlans = plans.filter(function (p) { return p.daysLeft === minDays; });
        const nearestExamDate = nearestPlans[0].examDate;
        const isToday = minDays === 0;

        const header = createEl('div', 'nearest-exam-header');
        const headingWrap = createEl('div', 'nearest-exam-heading-wrap');
        const titleEl = createEl('h2', 'nearest-exam-title', 'أقرب امتحان');
        titleEl.id = 'nearest-exam-title';
        headingWrap.appendChild(titleEl);
        headingWrap.appendChild(createEl('span', 'nearest-exam-date', formatFullArabicDate(nearestExamDate)));

        const pill = createEl('span', 'exam-countdown-pill' + (isToday ? ' is-today' : ''));
        pill.appendChild(createSvgIcon('calendar', 13));
        pill.appendChild(document.createTextNode(isToday ? 'الامتحان النهارده' : ('باقي ' + minDays + ' يوم')));

        header.appendChild(headingWrap);
        header.appendChild(pill);

        const list = createEl('div', 'nearest-exam-list');
        nearestPlans.forEach(function (plan) {
          const texts = getExamPlanTexts(plan);
          if (!texts) return;
          const subjId = plan.subjectId;
          const subjName = SUBJECT_CATALOG[subjId] ? SUBJECT_CATALOG[subjId].name : subjId;

          const row = createEl('button', 'nearest-exam-row');
          row.type = 'button';
          row.setAttribute('data-subject', subjId);
          row.setAttribute('aria-label', subjName + ' — ' + texts.main);
          row.addEventListener('click', function () {
            openSubjectPage(subjId, false);
          });

          const iconCircle = createEl('span', 'subject-icon-circle nearest-exam-icon');
          iconCircle.setAttribute('aria-hidden', 'true');
          iconCircle.appendChild(createSvgIcon(subjId, 22));

          const body = createEl('div', 'nearest-exam-body');
          body.appendChild(createEl('span', 'nearest-exam-subj', subjName));
          body.appendChild(createEl('p', 'nearest-exam-main', texts.main));
          if (texts.sub) {
            body.appendChild(createEl('p', 'nearest-exam-sub', texts.sub));
          }

          const chevron = createEl('span', 'nearest-exam-arrow');
          chevron.setAttribute('aria-hidden', 'true');
          chevron.appendChild(createSvgIcon('chevronLeft', 18));

          row.appendChild(iconCircle);
          row.appendChild(body);
          row.appendChild(chevron);
          list.appendChild(row);
        });

        banner.appendChild(header);
        banner.appendChild(list);
        banner.classList.remove('hidden');
      }

      function renderSubjectExamPlan() {
        const planEl = $('subject-exam-plan');
        const mainEl = $('subject-exam-plan-main');
        const subEl = $('subject-exam-plan-sub');
        if (!planEl || !mainEl || !subEl) return;

        const plan = currentSubjectId ? getExamPlan(currentSubjectId) : null;
        const texts = getExamPlanTexts(plan);
        if (!texts) {
          planEl.classList.add('hidden');
          mainEl.textContent = '';
          subEl.textContent = '';
          subEl.classList.add('hidden');
          return;
        }

        mainEl.textContent = texts.main;
        if (texts.sub) {
          subEl.textContent = texts.sub;
          subEl.classList.remove('hidden');
        } else {
          subEl.textContent = '';
          subEl.classList.add('hidden');
        }
        planEl.classList.remove('hidden');
      }

      function renderSubjectExamBar() {
        const subj = appData.subjects[currentSubjectId];
        const examDate = subj ? normalizeDateString(subj.examDate) : '';
        if (examDatePicker) examDatePicker.setValue(examDate, false);

        const statusEl = $('subject-exam-status');
        const daysLeft = getDaysDiffFromToday(examDate);
        if (daysLeft === null || daysLeft < 0) {
          statusEl.textContent = '';
          statusEl.className = 'subject-exam-status hidden';
        } else if (daysLeft === 0) {
          statusEl.textContent = 'الامتحان النهارده';
          statusEl.className = 'subject-exam-status is-today';
        } else {
          statusEl.textContent = 'باقي ' + daysLeft + ' يوم';
          statusEl.className = 'subject-exam-status';
        }
        renderSubjectExamPlan();
      }

      // Render: Subject Page
      function ensureSubjectObj(subjId) {
        if (!appData.subjects[subjId]) appData.subjects[subjId] = { tasks: [], examDate: '', folders: [], schedule: [] };
        if (!Array.isArray(appData.subjects[subjId].tasks)) appData.subjects[subjId].tasks = [];
        if (!Array.isArray(appData.subjects[subjId].folders)) appData.subjects[subjId].folders = [];
        if (!Array.isArray(appData.subjects[subjId].schedule)) appData.subjects[subjId].schedule = [];
        return appData.subjects[subjId];
      }

      function getSubjectFolders(subjId) {
        return ensureSubjectObj(subjId).folders;
      }

      function getSubjectSchedule(subjId) {
        return ensureSubjectObj(subjId).schedule;
      }

      function openSubjectPage(subjId, shouldFocusAdd, initialTab) {
        currentSubjectId = subjId;
        const targetTab = (initialTab === 'files' || initialTab === 'schedule') ? initialTab : 'tasks';
        currentTab = targetTab;
        currentFilter = 'all';
        editingTaskId = null;
        editingScheduleId = null;
        justCheckedTaskId = null;
        currentFolderId = null;
        isFileSelectMode = false;
        selectedFileIds.clear();
        ensureSubjectObj(subjId);

        const meta = SUBJECT_CATALOG[subjId];
        views.subject.setAttribute('data-subject', subjId);
        $('subject-banner').setAttribute('data-subject', subjId);
        const bannerIcon = $('subject-banner-icon');
        bannerIcon.textContent = '';
        bannerIcon.appendChild(createSvgIcon(subjId, 26));
        $('subject-title').textContent = meta.name;
        if (newTaskDuePicker) newTaskDuePicker.setValue('', false);

        renderSubjectExamBar();
        switchView('subject');
        setSubjectTab(targetTab);
        if (shouldFocusAdd && targetTab === 'tasks') {
          window.setTimeout(focusAddTaskInput, 40);
        }
      }

      function setSubjectTab(tabName) {
        const normalizedTab = (tabName === 'files' || tabName === 'schedule') ? tabName : 'tasks';
        currentTab = normalizedTab;
        const isTasks = normalizedTab === 'tasks';
        const isFiles = normalizedTab === 'files';
        const isSchedule = normalizedTab === 'schedule';

        $('tab-tasks').setAttribute('aria-selected', String(isTasks));
        $('tab-files').setAttribute('aria-selected', String(isFiles));
        $('tab-schedule').setAttribute('aria-selected', String(isSchedule));
        $('panel-tasks').classList.toggle('hidden', !isTasks);
        $('panel-files').classList.toggle('hidden', !isFiles);
        $('panel-schedule').classList.toggle('hidden', !isSchedule);

        if (!isTasks) editingTaskId = null;
        if (!isSchedule) editingScheduleId = null;
        if (!isFiles) {
          isFileSelectMode = false;
          selectedFileIds.clear();
          revokeUrlList(activeThumbnailUrls);
        }

        if (isTasks) {
          renderSubjectTasks();
        } else if (isFiles) {
          renderSubjectFiles();
        } else {
          renderSubjectSchedule();
        }
      }

      function getSubjectTasks(subjId) {
        return ensureSubjectObj(subjId).tasks;
      }

      function focusAddTaskInput() {
        const input = $('new-task-title');
        const card = $('add-task-card');
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        input.focus();
        card.classList.remove('pulse-highlight');
        void card.offsetWidth;
        card.classList.add('pulse-highlight');
      }

      function renderTaskFilters(tasks) {
        const counts = { all: tasks.length, lesson: 0, review: 0, exam: 0, homework: 0 };
        tasks.forEach(function (t) { if (counts[t.type] !== undefined) counts[t.type] += 1; });

        const filterDefs = [
          { key: 'all', label: 'الكل' },
          { key: 'lesson', label: 'دروس' },
          { key: 'review', label: 'مراجعات' },
          { key: 'exam', label: 'امتحانات' },
          { key: 'homework', label: 'واجبات' }
        ];

        const bar = $('task-filters');
        bar.textContent = '';
        filterDefs.forEach(function (item) {
          const btn = createEl('button', 'filter-pill', item.label + ' (' + counts[item.key] + ')');
          btn.type = 'button';
          btn.setAttribute('aria-pressed', String(currentFilter === item.key));
          btn.addEventListener('click', function () {
            currentFilter = item.key;
            editingTaskId = null;
            renderSubjectTasks();
          });
          bar.appendChild(btn);
        });
      }

      function buildTaskEditItem(task) {
        const editForm = createEl('form', 'task-edit-form');
        const titleInput = createEl('input', 'input-field');
        titleInput.type = 'text';
        titleInput.maxLength = 160;
        titleInput.value = task.title;
        titleInput.setAttribute('aria-label', 'تعديل عنوان المهمة');

        const controls = createEl('div', 'task-edit-controls');
        const typeSelect = createEl('select', 'select-field');
        typeSelect.setAttribute('aria-label', 'تعديل نوع المهمة');
        VALID_TASK_TYPES.forEach(function (k) {
          const opt = createEl('option', '', TASK_TYPES[k]);
          opt.value = k;
          if (task.type === k) opt.selected = true;
          typeSelect.appendChild(opt);
        });

        const editPickerMount = createEl('div', 'task-edit-picker-mount');
        const editDuePicker = createDatePicker({
          ariaLabel: 'تعديل تاريخ المهمة',
          value: normalizeDateString(task.dueDate)
        });
        editPickerMount.appendChild(editDuePicker.el);

        const saveBtn = createEl('button', 'btn btn-primary btn-sm', 'حفظ');
        saveBtn.type = 'submit';
        const cancelBtn = createEl('button', 'btn btn-secondary btn-sm', 'إلغاء');
        cancelBtn.type = 'button';
        cancelBtn.addEventListener('click', function () {
          closeActiveDatePicker({ restoreFocus: false });
          editingTaskId = null;
          renderSubjectTasks();
        });

        editForm.addEventListener('submit', function (e) {
          e.preventDefault();
          closeActiveDatePicker({ restoreFocus: false });
          const updated = titleInput.value.trim();
          if (!updated) {
            showToast('اكتب عنوان المهمة الأول', 'error');
            titleInput.focus();
            return;
          }
          task.title = updated;
          task.type = typeSelect.value;
          task.dueDate = editDuePicker.getValue();
          editingTaskId = null;
          saveState();
          renderSubjectTasks();
          showToast('تم تعديل المهمة ✅', 'success');
        });

        titleInput.addEventListener('keydown', function (e) {
          if (e.key === 'Escape') {
            closeActiveDatePicker({ restoreFocus: false });
            editingTaskId = null;
            renderSubjectTasks();
          }
        });

        controls.appendChild(typeSelect);
        controls.appendChild(editPickerMount);
        controls.appendChild(saveBtn);
        controls.appendChild(cancelBtn);
        editForm.appendChild(titleInput);
        editForm.appendChild(controls);
        window.setTimeout(function () { titleInput.focus(); }, 0);
        return editForm;
      }

      function renderSubjectTasks() {
        closeActiveDatePicker({ restoreFocus: false });
        const tasks = getSubjectTasks(currentSubjectId);
        const total = tasks.length;
        const done = tasks.filter(function (t) { return t.done; }).length;
        const percent = total > 0 ? Math.round((done / total) * 100) : 0;

        $('subject-header-percent').textContent = percent + '%';
        $('subject-progress-fill').style.width = percent + '%';
        $('subject-progressbar').setAttribute('aria-valuenow', String(percent));
        $('subject-banner-sub').textContent = total === 0
          ? 'ابدأ سجل دروسك وامتحاناتك'
          : 'خلصت ' + done + ' من ' + total + ' مهمة';

        $('subject-congrats').classList.toggle('hidden', !(total > 0 && done === total));

        const cachedFiles = fileCountsCache[currentSubjectId] || 0;
        updateSubjectTabLabels(total, cachedFiles, getSubjectSchedule(currentSubjectId).length);
        renderSubjectExamPlan();
        refreshFileCountsCache().then(function () {
          if (currentView === 'subject' && currentSubjectId) {
            updateSubjectTabLabels(getSubjectTasks(currentSubjectId).length, fileCountsCache[currentSubjectId] || 0, getSubjectSchedule(currentSubjectId).length);
          }
        });

        renderTaskFilters(tasks);

        const filtered = currentFilter === 'all' ? tasks : tasks.filter(function (t) { return t.type === currentFilter; });
        const listEl = $('tasks-list');
        listEl.textContent = '';

        if (filtered.length === 0) {
          const empty = createEl('div', 'empty-state');
          const iconWrap = createEl('div', 'empty-state-icon');
          iconWrap.setAttribute('aria-hidden', 'true');
          iconWrap.appendChild(createSvgIcon(tasks.length === 0 ? 'clipboard' : 'tasks', 26));
          empty.appendChild(iconWrap);

          if (tasks.length === 0) {
            empty.appendChild(createEl('p', 'empty-state-text', 'مادتك جاهزة! لسه مفيش مهام متسجلة'));
            empty.appendChild(createEl('p', 'empty-state-sub', 'سجّل أول درس أو مراجعة أو امتحان عشان تتابع إنجازك بسهولة.'));
            const addFirstBtn = createEl('button', 'btn btn-primary', '+ ضيف أول مهمة');
            addFirstBtn.type = 'button';
            addFirstBtn.addEventListener('click', focusAddTaskInput);
            empty.appendChild(addFirstBtn);
          } else {
            empty.appendChild(createEl('p', 'empty-state-text', 'مفيش مهام من النوع ده دلوقتي.'));
            const showAllBtn = createEl('button', 'btn btn-secondary btn-sm', 'عرض كل المهام');
            showAllBtn.type = 'button';
            showAllBtn.addEventListener('click', function () {
              currentFilter = 'all';
              renderSubjectTasks();
            });
            empty.appendChild(showAllBtn);
          }
          listEl.appendChild(empty);
          return;
        }

        const todayStr = getTodayDateStr();
        filtered.forEach(function (task) {
          const dueDate = normalizeDateString(task.dueDate);
          const isOverdue = Boolean(!task.done && dueDate && dueDate < todayStr);
          const isDueToday = Boolean(!task.done && dueDate && dueDate === todayStr);
          const itemClass = 'task-item' + (task.done ? ' is-done' : (isOverdue ? ' is-overdue' : ''));
          const itemEl = createEl('div', itemClass);
          if (editingTaskId === task.id) {
            itemEl.appendChild(buildTaskEditItem(task));
            listEl.appendChild(itemEl);
            return;
          }

          const checkBtn = createEl('button', 'task-check-btn');
          checkBtn.type = 'button';
          checkBtn.setAttribute('role', 'checkbox');
          checkBtn.setAttribute('aria-checked', String(task.done));
          checkBtn.setAttribute('aria-label', (task.done ? 'إلغاء إتمام ' : 'إتمام ') + task.title);
          if (task.done) {
            checkBtn.appendChild(createSvgIcon('check', 22));
            if (justCheckedTaskId === task.id) {
              checkBtn.classList.add('just-checked');
            }
          }
          checkBtn.addEventListener('click', function () {
            toggleTaskDone(currentSubjectId, task.id, 'subject');
          });

          const bodyEl = createEl('div', 'task-body');
          bodyEl.appendChild(createEl('p', 'task-title', task.title));
          const badgesRow = createEl('div', 'task-meta-badges');
          const typeBadge = createEl('span', 'task-type-badge', TASK_TYPES[task.type] || 'درس');
          typeBadge.setAttribute('data-type', task.type);
          badgesRow.appendChild(typeBadge);
          if (dueDate) {
            const dueBadgeClass = 'task-due-badge' + (isOverdue ? ' is-overdue' : (isDueToday ? ' is-today' : ''));
            const dueBadge = createEl('span', dueBadgeClass);
            dueBadge.appendChild(createSvgIcon('calendar', 13));
            const labelPrefix = isOverdue ? 'متأخرة · ' : (isDueToday ? 'النهارده · ' : '');
            dueBadge.appendChild(document.createTextNode(labelPrefix + formatShortArabicDate(dueDate)));
            badgesRow.appendChild(dueBadge);
          }
          bodyEl.appendChild(badgesRow);

          const actionsEl = createEl('div', 'task-actions');
          const editBtn = createEl('button', 'icon-action-btn', 'تعديل');
          editBtn.type = 'button';
          editBtn.setAttribute('aria-label', 'تعديل ' + task.title);
          editBtn.addEventListener('click', function () { editingTaskId = task.id; renderSubjectTasks(); });

          const deleteBtn = createEl('button', 'icon-action-btn delete-btn', 'حذف');
          deleteBtn.type = 'button';
          deleteBtn.setAttribute('aria-label', 'حذف ' + task.title);
          deleteBtn.addEventListener('click', async function () {
            const ok = await showConfirmModal('حذف المهمة', 'متأكد إنك عايز تحذف "' + task.title + '"؟', 'احذف');
            if (!ok) return;
            const list = getSubjectTasks(currentSubjectId);
            const idx = list.findIndex(function (t) { return t.id === task.id; });
            if (idx !== -1) {
              list.splice(idx, 1);
              saveState();
              renderSubjectTasks();
              showToast('تم حذف المهمة');
            }
          });

          actionsEl.appendChild(editBtn);
          actionsEl.appendChild(deleteBtn);
          itemEl.appendChild(checkBtn);
          itemEl.appendChild(bodyEl);
          itemEl.appendChild(actionsEl);
          listEl.appendChild(itemEl);
        });
      }

      function buildScheduleEditItem(entry) {
        const editForm = createEl('form', 'task-edit-form');
        const titleInput = createEl('input', 'input-field');
        titleInput.type = 'text';
        titleInput.maxLength = 160;
        titleInput.value = entry.title;
        titleInput.setAttribute('aria-label', 'تعديل عنوان الموعد الأسبوعي');

        const editDays = new Set(Array.isArray(entry.weekdays) ? entry.weekdays : []);
        const weekdaysGroup = createEl('div', 'weekday-selector-group');
        weekdaysGroup.setAttribute('role', 'group');
        weekdaysGroup.setAttribute('aria-label', 'تعديل أيام التكرار');

        WEEKDAYS_SAT_FIRST.forEach(function (wd) {
          const dBtn = createEl('button', 'weekday-choice-btn', wd.label);
          dBtn.type = 'button';
          dBtn.setAttribute('aria-pressed', String(editDays.has(wd.day)));
          dBtn.addEventListener('click', function () {
            if (editDays.has(wd.day)) editDays.delete(wd.day);
            else editDays.add(wd.day);
            dBtn.setAttribute('aria-pressed', String(editDays.has(wd.day)));
          });
          weekdaysGroup.appendChild(dBtn);
        });

        const controls = createEl('div', 'task-edit-controls');
        const typeSelect = createEl('select', 'select-field');
        typeSelect.setAttribute('aria-label', 'تعديل نوع الموعد');
        VALID_TASK_TYPES.forEach(function (k) {
          const opt = createEl('option', '', TASK_TYPES[k]);
          opt.value = k;
          if (entry.type === k) opt.selected = true;
          typeSelect.appendChild(opt);
        });

        const saveBtn = createEl('button', 'btn btn-primary btn-sm', 'حفظ');
        saveBtn.type = 'submit';
        const cancelBtn = createEl('button', 'btn btn-secondary btn-sm', 'إلغاء');
        cancelBtn.type = 'button';

        cancelBtn.addEventListener('click', function () {
          editingScheduleId = null;
          renderSubjectSchedule();
        });

        editForm.addEventListener('submit', function (e) {
          e.preventDefault();
          const newTitle = titleInput.value.trim().slice(0, 160);
          if (!newTitle) {
            showToast('اكتب عنوان الموعد الأول', 'error');
            titleInput.focus();
            return;
          }
          const newWeekdays = normalizeScheduleWeekdays(Array.from(editDays));
          if (newWeekdays.length === 0) {
            showToast('اختار يوم واحد على الأقل للتكرار', 'error');
            return;
          }

          const prevDaysSet = new Set(Array.isArray(entry.weekdays) ? entry.weekdays : []);
          const todayStr = getTodayDateStr();
          const todayDt = parseLocalDate(todayStr);
          const todayWeekday = todayDt ? todayDt.getDay() : -1;

          entry.title = newTitle;
          entry.type = VALID_TASK_TYPES.includes(typeSelect.value) ? typeSelect.value : entry.type;
          entry.weekdays = newWeekdays;

          if (
            entry.lastGeneratedDate === todayStr &&
            todayWeekday !== -1 &&
            !prevDaysSet.has(todayWeekday) &&
            newWeekdays.includes(todayWeekday)
          ) {
            entry.lastGeneratedDate = addLocalDays(todayStr, -1);
          }

          editingScheduleId = null;
          generateScheduledTasks();
          saveState();
          renderSubjectSchedule();
          showToast('تم تعديل الموعد الأسبوعي', 'success');
        });

        controls.appendChild(typeSelect);
        controls.appendChild(saveBtn);
        controls.appendChild(cancelBtn);
        editForm.appendChild(titleInput);
        editForm.appendChild(weekdaysGroup);
        editForm.appendChild(controls);
        window.setTimeout(function () { titleInput.focus(); }, 0);
        return editForm;
      }

      function renderSubjectSchedule() {
        const tasks = getSubjectTasks(currentSubjectId);
        const total = tasks.length;
        const done = tasks.filter(function (t) { return t.done; }).length;
        const percent = total > 0 ? Math.round((done / total) * 100) : 0;

        $('subject-header-percent').textContent = percent + '%';
        $('subject-progress-fill').style.width = percent + '%';
        $('subject-progressbar').setAttribute('aria-valuenow', String(percent));
        $('subject-banner-sub').textContent = total === 0
          ? 'ابدأ سجل دروسك وامتحاناتك'
          : 'خلصت ' + done + ' من ' + total + ' مهمة';
        $('subject-congrats').classList.toggle('hidden', !(total > 0 && done === total));

        const scheduleEntries = getSubjectSchedule(currentSubjectId);
        const cachedFiles = fileCountsCache[currentSubjectId] || 0;
        updateSubjectTabLabels(total, cachedFiles, scheduleEntries.length);
        renderSubjectExamPlan();
        refreshFileCountsCache().then(function () {
          if (currentView === 'subject' && currentSubjectId) {
            updateSubjectTabLabels(getSubjectTasks(currentSubjectId).length, fileCountsCache[currentSubjectId] || 0, getSubjectSchedule(currentSubjectId).length);
          }
        });

        const listEl = $('schedule-list');
        listEl.textContent = '';

        if (scheduleEntries.length === 0) {
          const empty = createEl('div', 'empty-state');
          const iconWrap = createEl('div', 'empty-state-icon');
          iconWrap.setAttribute('aria-hidden', 'true');
          iconWrap.appendChild(createSvgIcon('calendar', 26));
          empty.appendChild(iconWrap);
          empty.appendChild(createEl('p', 'empty-state-text', 'مفيش مواعيد ثابتة متسجلة للمادة دي'));
          empty.appendChild(createEl('p', 'empty-state-sub', 'ضيف مواعيد حصصك أو مراجعاتك الأسبوعية فوق، وهتظهرلك تلقائياً في مهام النهارده في يومها.'));
          listEl.appendChild(empty);
          return;
        }

        scheduleEntries.forEach(function (entry) {
          const itemEl = createEl('div', 'task-item');
          if (editingScheduleId === entry.id) {
            itemEl.appendChild(buildScheduleEditItem(entry));
            listEl.appendChild(itemEl);
            return;
          }

          const bodyEl = createEl('div', 'task-body');
          bodyEl.appendChild(createEl('p', 'task-title', entry.title));

          const badgesRow = createEl('div', 'task-meta-badges');
          const typeBadge = createEl('span', 'task-type-badge', TASK_TYPES[entry.type] || 'درس');
          typeBadge.setAttribute('data-type', entry.type);
          badgesRow.appendChild(typeBadge);
          bodyEl.appendChild(badgesRow);

          const daysRow = createEl('div', 'schedule-weekdays-badges');
          normalizeScheduleWeekdays(entry.weekdays).forEach(function (dayNum) {
            daysRow.appendChild(createEl('span', 'schedule-weekday-badge', WEEKDAY_LABELS[dayNum] || ''));
          });
          bodyEl.appendChild(daysRow);

          const actionsEl = createEl('div', 'task-actions');
          const editBtn = createEl('button', 'icon-action-btn', 'تعديل');
          editBtn.type = 'button';
          editBtn.setAttribute('aria-label', 'تعديل موعد ' + entry.title);
          editBtn.addEventListener('click', function () {
            editingScheduleId = entry.id;
            renderSubjectSchedule();
          });

          const deleteBtn = createEl('button', 'icon-action-btn delete-btn', 'حذف');
          deleteBtn.type = 'button';
          deleteBtn.setAttribute('aria-label', 'حذف موعد ' + entry.title);
          deleteBtn.addEventListener('click', async function () {
            const ok = await showConfirmModal(
              'حذف الموعد الأسبوعي',
              'متأكد إنك عايز تحذف "' + entry.title + '" من الجدول الأسبوعي؟ المهام اللي اتولدت قبل كده هتفضل موجودة زي ما هي.',
              'احذف'
            );
            if (!ok) return;
            const list = getSubjectSchedule(currentSubjectId);
            const idx = list.findIndex(function (s) { return s.id === entry.id; });
            if (idx !== -1) {
              list.splice(idx, 1);
              if (editingScheduleId === entry.id) editingScheduleId = null;
              saveState();
              renderSubjectSchedule();
              showToast('تم حذف الموعد من الجدول');
            }
          });

          actionsEl.appendChild(editBtn);
          actionsEl.appendChild(deleteBtn);
          itemEl.appendChild(bodyEl);
          itemEl.appendChild(actionsEl);
          listEl.appendChild(itemEl);
        });
      }
