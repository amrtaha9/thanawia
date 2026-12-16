'use strict';

      // Events
      welcomeElectiveBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          selectedWelcomeElective = btn.getAttribute('data-elective');
          welcomeElectiveBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
          $('welcome-elective-error').classList.add('hidden');
        });
      });

      $('welcome-name').addEventListener('input', function () {
        if ($('welcome-name').value.trim()) $('welcome-name-error').classList.add('hidden');
      });

      $('welcome-form').addEventListener('submit', function (e) {
        e.preventDefault();
        const name = $('welcome-name').value.trim();
        let valid = true;
        if (!name) {
          $('welcome-name-error').textContent = 'لازم تكتب اسمك عشان نبدأ.';
          $('welcome-name-error').classList.remove('hidden');
          $('welcome-name').focus();
          valid = false;
        }
        if (selectedWelcomeElective !== 'biology' && selectedWelcomeElective !== 'math') {
          $('welcome-elective-error').textContent = 'اختر علمي علوم أو علمي رياضة عشان نجهز لك موادك.';
          $('welcome-elective-error').classList.remove('hidden');
          valid = false;
        }
        if (!valid) return;
        appData = ensureEmptyState(name, selectedWelcomeElective);
        saveState();
        setLastBackupTimestamp(Date.now());
        switchView('home');
        renderHome();
      });

      $('btn-open-settings').addEventListener('click', function () { switchView('settings'); renderSettings(); });
      $('btn-reminder-export').addEventListener('click', async function () {
        switchView('settings');
        await renderSettings();
        const backupCard = $('backup-card');
        backupCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        backupCard.classList.remove('pulse-highlight');
        void backupCard.offsetWidth;
        backupCard.classList.add('pulse-highlight');
        window.setTimeout(function () { $('btn-export-backup').focus(); }, 60);
      });
      $('btn-back-from-subject').addEventListener('click', function () { switchView('home'); renderHome(); });
      $('btn-back-from-settings').addEventListener('click', function () { switchView('home'); renderHome(); });
      $('tab-tasks').addEventListener('click', function () { setSubjectTab('tasks'); });
      $('tab-files').addEventListener('click', function () { setSubjectTab('files'); });
      $('tab-schedule').addEventListener('click', function () { setSubjectTab('schedule'); });

      function initDatePickers() {
        examDatePicker = createDatePicker({
          id: 'subject-exam-date',
          ariaLabel: 'تاريخ الامتحان',
          onChange: function (val) {
            if (!currentSubjectId) return;
            if (!appData.subjects[currentSubjectId]) appData.subjects[currentSubjectId] = { tasks: [], examDate: '', folders: [], schedule: [] };
            appData.subjects[currentSubjectId].examDate = val;
            saveState();
            renderSubjectExamBar();
            showToast(val ? 'تم حفظ تاريخ الامتحان ✅' : 'تم مسح تاريخ الامتحان', val ? 'success' : '');
          }
        });
        $('subject-exam-picker-mount').appendChild(examDatePicker.el);

        newTaskDuePicker = createDatePicker({
          id: 'new-task-due-date',
          ariaLabel: 'تاريخ المهمة (اختياري)'
        });
        $('new-task-due-picker-mount').appendChild(newTaskDuePicker.el);
      }

      typeChoiceBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          selectedAddTaskType = btn.getAttribute('data-task-type') || 'lesson';
          typeChoiceBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
        });
      });

      $('add-task-form').addEventListener('submit', function (e) {
        e.preventDefault();
        const titleInput = $('new-task-title');
        const title = titleInput.value.trim();
        if (!title) { showToast('اكتب اسم الدرس أو المهمة الأول', 'error'); titleInput.focus(); return; }

        const dueDate = newTaskDuePicker ? newTaskDuePicker.getValue() : '';
        const newTask = {
          id: generateId(),
          title: title,
          type: VALID_TASK_TYPES.includes(selectedAddTaskType) ? selectedAddTaskType : 'lesson',
          done: false,
          dueDate: normalizeDateString(dueDate),
          createdAt: Date.now()
        };
        getSubjectTasks(currentSubjectId).unshift(newTask);
        if (currentFilter !== 'all' && currentFilter !== newTask.type) currentFilter = 'all';
        titleInput.value = '';
        if (newTaskDuePicker) newTaskDuePicker.setValue('', false);
        saveState();
        renderSubjectTasks();
        showToast('تمت إضافة المهمة ✅', 'success');
      });

      function initScheduleControls() {
        const weekdaysContainer = $('new-schedule-weekdays');
        weekdaysContainer.textContent = '';
        WEEKDAYS_SAT_FIRST.forEach(function (wd) {
          const btn = createEl('button', 'weekday-choice-btn', wd.label);
          btn.type = 'button';
          btn.setAttribute('data-weekday', String(wd.day));
          btn.setAttribute('aria-pressed', String(selectedAddScheduleWeekdays.has(wd.day)));
          btn.addEventListener('click', function () {
            if (selectedAddScheduleWeekdays.has(wd.day)) selectedAddScheduleWeekdays.delete(wd.day);
            else selectedAddScheduleWeekdays.add(wd.day);
            btn.setAttribute('aria-pressed', String(selectedAddScheduleWeekdays.has(wd.day)));
          });
          weekdaysContainer.appendChild(btn);
        });

        scheduleTypeChoiceBtns.forEach(function (btn) {
          btn.addEventListener('click', function () {
            selectedAddScheduleType = btn.getAttribute('data-task-type') || 'lesson';
            scheduleTypeChoiceBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
          });
        });

        $('add-schedule-form').addEventListener('submit', function (e) {
          e.preventDefault();
          if (!currentSubjectId) return;
          const titleInput = $('new-schedule-title');
          const title = titleInput.value.trim().slice(0, 160);
          if (!title) {
            showToast('اكتب عنوان الموعد الأول', 'error');
            titleInput.focus();
            return;
          }
          const weekdays = normalizeScheduleWeekdays(Array.from(selectedAddScheduleWeekdays));
          if (weekdays.length === 0) {
            showToast('اختار يوم واحد على الأقل للتكرار', 'error');
            const firstDayBtn = weekdaysContainer.querySelector('.weekday-choice-btn');
            if (firstDayBtn) firstDayBtn.focus();
            return;
          }

          const newEntry = {
            id: generateId(),
            title: title,
            type: VALID_TASK_TYPES.includes(selectedAddScheduleType) ? selectedAddScheduleType : 'lesson',
            weekdays: weekdays,
            startDate: getTodayDateStr(),
            lastGeneratedDate: '',
            createdAt: Date.now()
          };
          getSubjectSchedule(currentSubjectId).unshift(newEntry);
          titleInput.value = '';
          selectedAddScheduleWeekdays.clear();
          weekdaysContainer.querySelectorAll('.weekday-choice-btn').forEach(function (b) {
            b.setAttribute('aria-pressed', 'false');
          });
          generateScheduledTasks();
          saveState();
          renderSubjectSchedule();
          showToast('تمت إضافة الموعد للجدول الأسبوعي ✅', 'success');
        });
      }

      $('btn-upload-files').addEventListener('click', function () { $('file-upload-input').click(); });
      $('btn-new-folder').addEventListener('click', function () {
        if (!currentSubjectId) return;
        openFolderModal({ mode: 'create', subjectId: currentSubjectId });
      });
      $('btn-folder-back').addEventListener('click', function () { openFolderView(null); });
      $('file-upload-input').addEventListener('change', async function (e) {
        await handleFilesUpload(e.target.files);
        e.target.value = '';
      });

      $('folder-modal-input').addEventListener('input', function () {
        if ($('folder-modal-input').value.trim()) {
          $('folder-modal-error').classList.add('hidden');
        }
      });
      $('folder-modal-cancel').addEventListener('click', function () { closeFolderModal(true); });
      $('folder-modal').addEventListener('click', function (e) { if (e.target === $('folder-modal')) closeFolderModal(true); });
      $('folder-modal-form').addEventListener('submit', async function (e) {
        e.preventDefault();
        if (!folderModalState) return;
        const input = $('folder-modal-input');
        const errEl = $('folder-modal-error');
        const rawName = input.value.trim().slice(0, MAX_FOLDER_NAME_LEN);
        if (!rawName) {
          errEl.textContent = 'اكتب اسم الفولدر الأول.';
          errEl.classList.remove('hidden');
          input.focus();
          return;
        }

        const folders = getSubjectFolders(folderModalState.subjectId);
        const lower = rawName.toLowerCase();
        const duplicate = folders.some(function (f) {
          return f.id !== folderModalState.folderId && f.name.toLowerCase() === lower;
        });
        if (duplicate) {
          errEl.textContent = 'في فولدر بنفس الاسم بالفعل في المادة دي.';
          errEl.classList.remove('hidden');
          input.focus();
          return;
        }

        const subjId = folderModalState.subjectId;
        if (folderModalState.mode === 'rename') {
          const target = folders.find(function (f) { return f.id === folderModalState.folderId; });
          if (target) {
            target.name = rawName;
            saveState();
            closeFolderModal(true);
            await renderSubjectFiles();
            showToast('تم تعديل اسم الفولدر ✅', 'success');
          } else {
            closeFolderModal(true);
          }
          return;
        }

        const newFolder = { id: generateId(), name: rawName, createdAt: Date.now() };
        folders.push(newFolder);
        saveState();

        const moveIds = folderModalState.onCreatedMoveIds;
        closeFolderModal(!moveIds || moveIds.length === 0);
        if (moveIds && moveIds.length > 0) {
          await executeMoveFiles(moveIds, newFolder.id, subjId);
        } else {
          await renderSubjectFiles();
          showToast('تم إنشاء الفولدر ✅', 'success');
        }
      });

      $('folder-delete-modal').addEventListener('click', function (e) {
        if (e.target === $('folder-delete-modal')) closeFolderDeleteModal('cancel', true);
      });
      $('move-modal-cancel').addEventListener('click', function () { closeMoveModal(true); });
      $('move-modal').addEventListener('click', function (e) {
        if (e.target === $('move-modal')) closeMoveModal(true);
      });

      $('settings-name-form').addEventListener('submit', function (e) {
        e.preventDefault();
        const nameInput = $('settings-name-input');
        const newName = nameInput.value.trim();
        if (!newName) { showToast('الاسم مينفعش يكون فاضي', 'error'); nameInput.focus(); return; }
        appData.user.name = newName.slice(0, 50);
        saveState();
        showToast('تم تحديث الاسم ✅', 'success');
      });

      settingsElectiveBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          const next = btn.getAttribute('data-elective');
          if ((next !== 'biology' && next !== 'math') || appData.user.elective === next) return;
          const prev = appData.user.elective;
          appData.user.elective = next;
          if (!appData.subjects[next]) appData.subjects[next] = { tasks: [], examDate: '', folders: [], schedule: [] };
          const prevSubj = appData.subjects[prev];
          if (
            prevSubj &&
            (!Array.isArray(prevSubj.tasks) || prevSubj.tasks.length === 0) &&
            !prevSubj.examDate &&
            (!Array.isArray(prevSubj.folders) || prevSubj.folders.length === 0) &&
            (!Array.isArray(prevSubj.schedule) || prevSubj.schedule.length === 0)
          ) {
            delete appData.subjects[prev];
          }
          generateScheduledTasks();
          saveState();
          renderSettings();
          showToast('تم تغيير الشعبة إلى ' + (next === 'biology' ? 'علمي علوم (الأحياء)' : 'علمي رياضة (الرياضيات)') + ' ✅', 'success');
        });
      });

      $('btn-toggle-auto-review').addEventListener('click', function () {
        const next = !isAutoReviewEnabled();
        setAutoReviewEnabled(next);
        showToast(next ? 'تم تشغيل المراجعات التلقائية ✅' : 'تم إيقاف المراجعات التلقائية', next ? 'success' : '');
      });

      pdfModeRadios.forEach(function (radio) {
        radio.addEventListener('change', function () {
          if (!radio.checked) return;
          setPdfOpenMode(radio.value);
          showToast('تم حفظ طريقة فتح ملفات PDF ✅', 'success');
        });
      });

      $('pdf-choice-cancel').addEventListener('click', function () { closePdfChoiceModal(true); });
      $('pdf-choice-modal').addEventListener('click', function (e) {
        if (e.target === $('pdf-choice-modal')) closePdfChoiceModal(true);
      });
      $('pdf-choice-modal').addEventListener('keydown', function (e) {
        trapFocusOnTab(e, $('pdf-choice-modal'));
      });
      $('pdf-choice-inline').addEventListener('click', function () {
        if (!pdfChoiceState) return;
        const rec = pdfChoiceState.record;
        const triggerEl = pdfChoiceState.restoreEl;
        const remember = $('pdf-choice-remember').checked;
        if (remember) setPdfOpenMode('inline');
        closePdfChoiceModal(false);
        openPdfViewer(rec, triggerEl);
      });
      $('pdf-choice-external').addEventListener('click', function () {
        if (!pdfChoiceState) return;
        const rec = pdfChoiceState.record;
        const remember = $('pdf-choice-remember').checked;
        if (remember) setPdfOpenMode('external');
        closePdfChoiceModal(true);
        openFileExternal(rec);
      });

      $('pdf-viewer-close').addEventListener('click', function () {
        closePdfViewer({ fromPopstate: false });
      });
      $('pdf-viewer-zoom-out').addEventListener('click', function () {
        const next = Math.round((pdfViewerState.zoomMultiplier - PDF_ZOOM_STEP) * 100) / 100;
        applyPdfZoom(next, false);
      });
      $('pdf-viewer-zoom-in').addEventListener('click', function () {
        const next = Math.round((pdfViewerState.zoomMultiplier + PDF_ZOOM_STEP) * 100) / 100;
        applyPdfZoom(next, false);
      });
      $('pdf-viewer-fit-width').addEventListener('click', function () {
        applyPdfZoom(1, true);
      });
      $('pdf-viewer-download').addEventListener('click', function () {
        if (pdfViewerState.record) downloadFileRecord(pdfViewerState.record);
      });
      $('pdf-viewer-external').addEventListener('click', function () {
        if (pdfViewerState.record) openFileExternal(pdfViewerState.record);
      });
      $('pdf-viewer-scroll').addEventListener('scroll', function () {
        if (!pdfViewerState.isOpen || pdfViewerState.scrollRafId !== null) return;
        pdfViewerState.scrollRafId = window.requestAnimationFrame(function () {
          pdfViewerState.scrollRafId = null;
          updatePdfCurrentPageIndicator();
        });
      }, { passive: true });
      $('pdf-viewer-modal').addEventListener('keydown', function (e) {
        trapFocusOnTab(e, $('pdf-viewer-modal'));
      });

      window.addEventListener('popstate', function () {
        if (pdfViewerState.isOpen) {
          pdfViewerState.hasHistoryEntry = false;
          closePdfViewer({ fromPopstate: true });
        }
      });

      $('btn-export-backup').addEventListener('click', handleExportBackup);
      $('btn-import-backup').addEventListener('click', function () { $('import-backup-input').click(); });
      $('import-backup-input').addEventListener('change', async function (e) {
        const file = e.target.files && e.target.files[0];
        e.target.value = '';
        if (file) await handleImportBackup(file);
      });

      $('confirm-modal-cancel').addEventListener('click', function () { closeConfirmModal(false); });
      $('confirm-modal-ok').addEventListener('click', function () { closeConfirmModal(true); });
      $('confirm-modal').addEventListener('click', function (e) { if (e.target === $('confirm-modal')) closeConfirmModal(false); });
      $('confirm-modal').addEventListener('keydown', function (e) { trapFocusOnTab(e, $('confirm-modal')); });

      $('preview-modal-close').addEventListener('click', closeImagePreview);
      $('preview-modal').addEventListener('click', function (e) { if (e.target === $('preview-modal')) closeImagePreview(); });
      $('preview-modal-download').addEventListener('click', function () { if (activePreviewRecord) downloadFileRecord(activePreviewRecord); });
      $('preview-modal-newtab').addEventListener('click', function () {
        if (!activePreviewRecord) return;
        const url = URL.createObjectURL(activePreviewRecord.blob);
        const tab = window.open(url, '_blank');
        if (!tab) { safeRevokeUrl(url); showToast('المتصفح منع فتح تبويب جديد', 'warning'); return; }
        scheduleTabUrlRevoke(url);
      });

      document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape') return;
        if (activeDatePicker) closeActiveDatePicker({ restoreFocus: true });
        else if (!$('pdf-choice-modal').classList.contains('hidden')) closePdfChoiceModal(true);
        else if (pdfViewerState.isOpen) closePdfViewer({ fromPopstate: false });
        else if (!$('folder-delete-modal').classList.contains('hidden')) closeFolderDeleteModal('cancel', true);
        else if (!$('folder-modal').classList.contains('hidden')) closeFolderModal(true);
        else if (!$('move-modal').classList.contains('hidden')) closeMoveModal(true);
        else if (!$('confirm-modal').classList.contains('hidden')) closeConfirmModal(false);
        else if (!$('preview-modal').classList.contains('hidden')) closeImagePreview();
      });

      window.addEventListener('pagehide', function () {
        if (pdfViewerState.isOpen) {
          pdfViewerState.isOpen = false;
          cleanupPdfViewerResources();
        }
        revokeUrlList(activeThumbnailUrls);
        safeRevokeUrl(activePreviewUrl);
        revokeUrlList(openedTabUrls);
      });

      // PWA: Service Worker & Install Card
      function isRunningStandalone() {
        try {
          if (window.navigator && window.navigator.standalone === true) return true;
          if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
        } catch (err) {}
        return false;
      }

      function isIosDevice() {
        try {
          const ua = navigator.userAgent || '';
          const platform = navigator.platform || '';
          if (/iPhone|iPad|iPod/i.test(ua)) return true;
          if (platform === 'MacIntel' && Number(navigator.maxTouchPoints) > 1) return true;
        } catch (err) {}
        return false;
      }

      function isInstallBannerDismissed() {
        if (installBannerSessionDismissed) return true;
        try {
          const raw = window.localStorage.getItem(INSTALL_BANNER_DISMISSED_STORAGE_KEY);
          if (!raw || !raw.trim()) return false;
          const ts = Number(raw);
          if (!Number.isFinite(ts) || ts <= 0) return false;
          const elapsed = Date.now() - ts;
          if (elapsed < 0) return false;
          return elapsed < INSTALL_BANNER_DISMISS_MS;
        } catch (err) {
          return false;
        }
      }

      function dismissInstallBanner() {
        try {
          window.localStorage.setItem(INSTALL_BANNER_DISMISSED_STORAGE_KEY, String(Date.now()));
          installBannerSessionDismissed = false;
        } catch (err) {
          installBannerSessionDismissed = true;
        }
        updateInstallCardUI();
      }

      function getInstallMode() {
        if (appInstalledFlag || isRunningStandalone()) return 'installed';
        if (deferredInstallPrompt) return 'prompt';
        if (isIosDevice()) return 'ios';
        return 'unsupported';
      }

      function updateHomeInstallBannerUI(mode) {
        const banner = $('home-install-banner');
        const homeInstallBtn = $('btn-home-install-app');
        const homeIosBox = $('home-install-ios-box');
        if (!banner || !homeInstallBtn || !homeIosBox) return;

        const wasHidden = banner.classList.contains('hidden');
        const prevScrollY = window.scrollY;
        const prevScrollH = document.documentElement.scrollHeight;

        if (mode === 'installed' || mode === 'unsupported' || isInstallBannerDismissed()) {
          banner.classList.add('hidden');
          homeInstallBtn.classList.add('hidden');
          homeIosBox.classList.add('hidden');
          return;
        }

        if (mode === 'prompt') {
          banner.classList.remove('hidden');
          homeInstallBtn.classList.remove('hidden');
          homeIosBox.classList.add('hidden');
        } else if (mode === 'ios') {
          banner.classList.remove('hidden');
          homeInstallBtn.classList.add('hidden');
          homeIosBox.classList.remove('hidden');
        }

        if (wasHidden && !banner.classList.contains('hidden') && currentView === 'home' && prevScrollY > 20) {
          const delta = document.documentElement.scrollHeight - prevScrollH;
          if (delta > 0 && window.scrollY === prevScrollY) {
            window.scrollBy(0, delta);
          }
        }
      }

      function updateInstallCardUI() {
        const mode = getInstallMode();
        const card = $('install-app-card');
        const installBtn = $('btn-install-app');
        const iosBox = $('install-ios-instructions');

        if (card && installBtn && iosBox) {
          if (mode === 'prompt') {
            card.classList.remove('hidden');
            installBtn.classList.remove('hidden');
            iosBox.classList.add('hidden');
          } else if (mode === 'ios') {
            card.classList.remove('hidden');
            installBtn.classList.add('hidden');
            iosBox.classList.remove('hidden');
          } else {
            card.classList.add('hidden');
            installBtn.classList.add('hidden');
            iosBox.classList.add('hidden');
          }
        }

        updateHomeInstallBannerUI(mode);
      }

      async function handleInstallPromptClick() {
        if (!deferredInstallPrompt || installPromptInFlight) return;
        const promptEvt = deferredInstallPrompt;
        const settingsBtn = $('btn-install-app');
        const homeBtn = $('btn-home-install-app');

        installPromptInFlight = true;
        if (settingsBtn) settingsBtn.disabled = true;
        if (homeBtn) homeBtn.disabled = true;

        try {
          await promptEvt.prompt();
          const choice = promptEvt.userChoice ? await promptEvt.userChoice : null;
          deferredInstallPrompt = null;
          if (choice && choice.outcome === 'accepted') {
            const wasInstalled = appInstalledFlag;
            appInstalledFlag = true;
            if (!wasInstalled) {
              showToast('تم تثبيت مذاكرتي على جهازك ✅', 'success');
            }
          }
        } catch (err) {
          deferredInstallPrompt = null;
        } finally {
          installPromptInFlight = false;
          if (settingsBtn) settingsBtn.disabled = false;
          if (homeBtn) homeBtn.disabled = false;
          updateInstallCardUI();
        }
      }

      function initInstallPrompt() {
        updateInstallCardUI();

        window.addEventListener('beforeinstallprompt', function (e) {
          try { e.preventDefault(); } catch (err) {}
          deferredInstallPrompt = e;
          updateInstallCardUI();
        });

        window.addEventListener('appinstalled', function () {
          const wasInstalled = appInstalledFlag;
          deferredInstallPrompt = null;
          appInstalledFlag = true;
          updateInstallCardUI();
          if (!wasInstalled) {
            showToast('تم تثبيت مذاكرتي على جهازك ✅', 'success');
          }
        });

        if (window.matchMedia) {
          try {
            const mqStandalone = window.matchMedia('(display-mode: standalone)');
            if (typeof mqStandalone.addEventListener === 'function') mqStandalone.addEventListener('change', updateInstallCardUI);
            else if (typeof mqStandalone.addListener === 'function') mqStandalone.addListener(updateInstallCardUI);
          } catch (err) {}
        }

        const installBtn = $('btn-install-app');
        if (installBtn) {
          installBtn.addEventListener('click', handleInstallPromptClick);
        }

        const homeInstallBtn = $('btn-home-install-app');
        if (homeInstallBtn) {
          homeInstallBtn.addEventListener('click', handleInstallPromptClick);
        }

        const dismissBtn = $('btn-dismiss-install-banner');
        if (dismissBtn) {
          dismissBtn.addEventListener('click', function (e) {
            const wasKeyboard = e.detail === 0 && document.activeElement === dismissBtn;
            dismissInstallBanner();
            if (wasKeyboard) {
              const fallbackFocus = $('btn-open-settings') || $('btn-theme-toggle');
              if (fallbackFocus && !fallbackFocus.classList.contains('hidden')) {
                try { fallbackFocus.focus({ preventScroll: true }); } catch (err) { fallbackFocus.focus(); }
              }
            }
          });
        }
      }

      function registerServiceWorker() {
        const register = function () {
          try {
            const proto = window.location.protocol;
            const host = window.location.hostname;
            const isAllowedOrigin = proto === 'https:' || host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
            if (isAllowedOrigin && 'serviceWorker' in navigator && navigator.serviceWorker && typeof navigator.serviceWorker.register === 'function') {
              navigator.serviceWorker.register('sw.js').catch(function () {});
            }
          } catch (err) {}
        };
        if (document.readyState === 'complete') register();
        else window.addEventListener('load', register, { once: true });
      }

      function isEditingInProgress() {
        if (editingTaskId !== null || editingScheduleId !== null || activeDatePicker !== null) return true;
        if (confirmResolver !== null || folderModalState !== null || folderDeleteResolver !== null || moveModalState !== null) return true;
        if (pdfChoiceState !== null || pdfViewerState.isOpen) return true;
        if (!$('confirm-modal').classList.contains('hidden')) return true;
        if (!$('folder-modal').classList.contains('hidden')) return true;
        if (!$('folder-delete-modal').classList.contains('hidden')) return true;
        if (!$('move-modal').classList.contains('hidden')) return true;
        if (!$('preview-modal').classList.contains('hidden')) return true;
        if (!$('pdf-choice-modal').classList.contains('hidden')) return true;
        if (!$('pdf-viewer-modal').classList.contains('hidden')) return true;
        const activeEl = document.activeElement;
        if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'SELECT')) {
          if (activeEl.closest && (activeEl.closest('#tasks-list') || activeEl.closest('#schedule-list') || activeEl.closest('#settings-name-form'))) {
            return true;
          }
        }
        return false;
      }

      async function handlePageReturn(evt) {
        if (evt && evt.type === 'storage') {
          if (
            evt.key &&
            evt.key !== STORAGE_KEY &&
            evt.key !== AUTO_REVIEW_STORAGE_KEY &&
            evt.key !== INSTALL_BANNER_DISMISSED_STORAGE_KEY
          ) {
            return;
          }
        }

        syncAutoReviewToggleUI();
        updateInstallCardUI();

        if (isEditingInProgress()) return;

        const latestSaved = loadStateFromLocalStorage();
        if (latestSaved) {
          appData = latestSaved;
          if (generateScheduledTasks()) {
            saveState();
          }
          if (currentView === 'welcome') {
            switchView('home');
            await renderHome();
            return;
          }
        } else {
          if (currentView === 'welcome' || !appData || !appData.user || !appData.user.name) return;
          if (generateScheduledTasks()) {
            saveState();
          }
        }

        if (currentView === 'home') {
          await renderHome();
        } else if (currentView === 'subject' && currentSubjectId) {
          if (!getActiveSubjectIds().includes(currentSubjectId)) {
            switchView('home');
            await renderHome();
            return;
          }
          renderSubjectExamBar();
          if (currentTab === 'tasks') renderSubjectTasks();
          else if (currentTab === 'files') await renderSubjectFiles();
          else renderSubjectSchedule();
        } else if (currentView === 'settings') {
          await renderSettings();
        }
      }

      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') {
          handlePageReturn({ type: 'visibilitychange' });
        }
      });
      window.addEventListener('focus', function () {
        handlePageReturn({ type: 'focus' });
      });
      window.addEventListener('pageshow', function (e) {
        if (e && e.persisted) {
          handlePageReturn({ type: 'pageshow' });
        }
      });
      window.addEventListener('storage', function (e) {
        handlePageReturn(e);
      });
