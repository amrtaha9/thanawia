'use strict';

      async function init() {
        initThemeSystem();
        initStaticIcons();
        initDatePickers();
        initScheduleControls();
        initInstallPrompt();
        registerServiceWorker();
        syncPdfModeRadiosUI(getPdfOpenMode());
        syncAutoReviewToggleUI();

        localStorageOk = probeLocalStorage();
        await openFilesDB();
        requestPersistentStorage();

        if (!localStorageOk && !indexedDbOk) {
          showStorageWarning('تنبيه: التخزين في المتصفح (localStorage و IndexedDB) مش شغال — غالبًا بسبب التصفح الخاص أو إعدادات الأمان. التعديلات مش هتتحفظ بعد قفل الصفحة.');
        } else if (!localStorageOk) {
          showStorageWarning('تنبيه: localStorage مش متاح في المتصفح ده. المهام والإعدادات مش هتتحفظ بعد قفل الصفحة.');
        } else if (!indexedDbOk) {
          showStorageWarning('تنبيه: IndexedDB مش متاح في المتصفح ده. الصور والملفات هتشتغل مؤقتًا بس ومش هتتحفظ بعد قفل الصفحة.');
        }

        const saved = loadStateFromLocalStorage();
        if (saved) {
          appData = saved;
          if (generateScheduledTasks()) saveState();
          switchView('home');
          await renderHome();
        } else {
          switchView('welcome');
        }
      }

      init();
