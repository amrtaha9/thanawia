'use strict';

      // Auto Reviews & Unified Task Completion
      function isAutoReviewEnabled() {
        if (autoReviewEnabledFallback !== null) return autoReviewEnabledFallback;
        try {
          const val = window.localStorage.getItem(AUTO_REVIEW_STORAGE_KEY);
          if (val === 'false' || val === '0') return false;
          return true;
        } catch (err) {
          return true;
        }
      }

      function syncAutoReviewToggleUI() {
        const btn = $('btn-toggle-auto-review');
        const label = $('auto-review-status-label');
        if (!btn || !label) return;
        const enabled = isAutoReviewEnabled();
        btn.setAttribute('aria-checked', String(enabled));
        label.textContent = enabled ? 'شغالة' : 'مقفولة';
      }

      function setAutoReviewEnabled(enabled) {
        const clean = Boolean(enabled);
        try {
          window.localStorage.setItem(AUTO_REVIEW_STORAGE_KEY, clean ? 'true' : 'false');
          autoReviewEnabledFallback = null;
        } catch (err) {
          autoReviewEnabledFallback = clean;
        }
        syncAutoReviewToggleUI();
      }

      async function maybeOfferAutoReviews(subjId, task) {
        if (!task || task.type !== 'lesson' || task.reviewsOffered === true) return;
        if (!isAutoReviewEnabled()) return;

        const subj = ensureSubjectObj(subjId);
        const todayStr = getTodayDateStr();
        const examDate = normalizeDateString(subj.examDate);
        const hasUpcomingExam = Boolean(examDate && examDate >= todayStr);

        const candidates = [];
        AUTO_REVIEW_OFFSETS.forEach(function (item) {
          const dueStr = addLocalDays(todayStr, item.days);
          if (!dueStr) return;
          if (hasUpcomingExam && dueStr >= examDate) return;
          candidates.push({
            num: item.num,
            dueDate: dueStr,
            title: ('مراجعة ' + item.num + ': ' + task.title).slice(0, 160)
          });
        });

        if (candidates.length === 0) return;

        task.reviewsOffered = true;
        saveState();

        const questionText = candidates.length < 3
          ? 'تحب تضيف مراجعات بعد يوم وأسبوع وشهر؟ (هيتضاف ' + candidates.length + ' قبل معاد الامتحان)'
          : 'تحب تضيف مراجعات بعد يوم وأسبوع وشهر؟';

        const accepted = await showConfirmModal(
          'إضافة مراجعات تلقائية',
          questionText,
          'أيوه، ضيفهم',
          { primary: true, cancelLabel: 'لأ، شكرًا' }
        );
        if (!accepted) return;

        const targetTasks = getSubjectTasks(subjId);
        for (let i = candidates.length - 1; i >= 0; i -= 1) {
          const c = candidates[i];
          targetTasks.unshift({
            id: generateId(),
            title: c.title,
            type: 'review',
            done: false,
            dueDate: c.dueDate,
            createdAt: Date.now()
          });
        }
        justCheckedTaskId = null;
        saveState();

        if (currentView === 'home') {
          await renderHome();
        } else if (currentView === 'subject' && currentSubjectId === subjId && currentTab === 'tasks') {
          renderSubjectTasks();
        }

        const toastMsg = candidates.length === 1
          ? 'تمت إضافة مراجعة تلقائية ✅'
          : (candidates.length === 2
            ? 'تمت إضافة مراجعتين تلقائيتين ✅'
            : 'تمت إضافة 3 مراجعات تلقائية ✅');
        showToast(toastMsg, 'success');
      }

      async function toggleTaskDone(subjId, taskId, source) {
        const tasks = getSubjectTasks(subjId);
        const task = tasks.find(function (t) { return t.id === taskId; });
        if (!task) return;

        const nextDone = !task.done;
        task.done = nextDone;
        if (source === 'subject') {
          justCheckedTaskId = nextDone ? task.id : null;
        }
        saveState();

        if (source === 'home') {
          if (nextDone) showToast('عاش! خلّصت المهمة ✅', 'success');
          await renderHome();
        } else {
          renderSubjectTasks();
          if (justCheckedTaskId) {
            window.setTimeout(function () { justCheckedTaskId = null; }, 450);
          }
        }

        if (nextDone) {
          await maybeOfferAutoReviews(subjId, task);
        }
      }

      // Weekly Schedule Generation
      function generateScheduledTasks() {
        if (!appData || !appData.subjects) return false;
        const todayStr = getTodayDateStr();
        const windowMinStr = addLocalDays(todayStr, -6);
        let changed = false;

        getActiveSubjectIds().forEach(function (subjId) {
          const subj = ensureSubjectObj(subjId);
          if (!Array.isArray(subj.schedule) || subj.schedule.length === 0) return;

          const existingIds = new Set();
          subj.tasks.forEach(function (t) {
            if (t && t.id) existingIds.add(String(t.id));
          });

          subj.schedule.forEach(function (entry) {
            if (!entry || !entry.id || !Array.isArray(entry.weekdays) || entry.weekdays.length === 0) return;
            const startStr = normalizeDateString(entry.startDate) || todayStr;
            const lastGenStr = normalizeDateString(entry.lastGeneratedDate);
            const afterLastGenStr = lastGenStr ? addLocalDays(lastGenStr, 1) : '';

            let scanStart = windowMinStr;
            if (startStr > scanStart) scanStart = startStr;
            if (afterLastGenStr && afterLastGenStr > scanStart) scanStart = afterLastGenStr;

            if (scanStart > todayStr) return;

            const daysSet = new Set(entry.weekdays);
            const toInsert = [];
            let cursor = scanStart;
            let guard = 0;

            while (cursor && cursor <= todayStr && guard < 14) {
              guard += 1;
              const dt = parseLocalDate(cursor);
              if (dt && daysSet.has(dt.getDay())) {
                const genId = 'rec_' + entry.id + '_' + cursor;
                if (!existingIds.has(genId)) {
                  existingIds.add(genId);
                  toInsert.push({
                    id: genId,
                    title: entry.title,
                    type: VALID_TASK_TYPES.includes(entry.type) ? entry.type : 'lesson',
                    done: false,
                    dueDate: cursor,
                    createdAt: Date.now()
                  });
                }
              }
              cursor = addLocalDays(cursor, 1);
            }

            if (toInsert.length > 0) {
              for (let i = 0; i < toInsert.length; i += 1) {
                subj.tasks.unshift(toInsert[i]);
              }
              changed = true;
            }

            if (entry.lastGeneratedDate !== todayStr) {
              entry.lastGeneratedDate = todayStr;
              changed = true;
            }
          });
        });

        if (changed) {
          saveState();
        }
        return changed;
      }
