'use strict';

      // Theme management
      function getSavedThemePreference() {
        try {
          const val = window.localStorage.getItem(THEME_STORAGE_KEY);
          return (val === 'dark' || val === 'light') ? val : null;
        } catch (err) {
          return null;
        }
      }

      function getCurrentTheme() {
        return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
      }

      function updateThemeButtonsUI(theme) {
        const isDark = theme === 'dark';
        const label = isDark ? 'التبديل إلى الوضع العادي' : 'التبديل إلى الوضع الليلي';
        themeToggleBtns.forEach(function (btn) {
          btn.textContent = '';
          btn.appendChild(createSvgIcon(isDark ? 'sun' : 'moon', 20));
          btn.setAttribute('aria-label', label);
          btn.setAttribute('title', label);
          btn.setAttribute('aria-pressed', String(isDark));
        });
      }

      function updateThemeColorMeta(theme, hasManualPref) {
        try {
          const metas = Array.from(document.querySelectorAll('meta[name="theme-color"]'));
          if (hasManualPref || getSavedThemePreference() !== null) {
            const color = theme === 'dark' ? '#0f172a' : '#3b82f6';
            metas.forEach(function (m) { m.setAttribute('content', color); });
          } else {
            metas.forEach(function (m) {
              const media = m.getAttribute('media') || '';
              m.setAttribute('content', media.includes('dark') ? '#0f172a' : '#3b82f6');
            });
          }
        } catch (err) {}
      }

      function applyTheme(theme, persist) {
        const cleanTheme = theme === 'dark' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', cleanTheme);
        document.documentElement.style.colorScheme = cleanTheme;
        updateThemeButtonsUI(cleanTheme);
        if (persist) {
          try { window.localStorage.setItem(THEME_STORAGE_KEY, cleanTheme); } catch (err) {}
        }
        updateThemeColorMeta(cleanTheme, Boolean(persist));
      }

      function initThemeSystem() {
        const initial = getCurrentTheme();
        updateThemeButtonsUI(initial);
        updateThemeColorMeta(initial, false);

        if (window.matchMedia) {
          const mq = window.matchMedia('(prefers-color-scheme: dark)');
          const handleOsChange = function (e) {
            if (getSavedThemePreference() === null) {
              applyTheme(e.matches ? 'dark' : 'light', false);
            }
          };
          if (typeof mq.addEventListener === 'function') mq.addEventListener('change', handleOsChange);
          else if (typeof mq.addListener === 'function') mq.addListener(handleOsChange);
        }

        themeToggleBtns.forEach(function (btn) {
          btn.addEventListener('click', function () {
            const nextTheme = getCurrentTheme() === 'dark' ? 'light' : 'dark';
            applyTheme(nextTheme, true);
          });
        });

        window.requestAnimationFrame(function () {
          document.documentElement.classList.add('theme-ready');
        });
      }

      function setupLogoFallback(imgEl) {
        if (!imgEl) return;
        const hideLogo = function () { imgEl.classList.add('hidden'); };
        if (imgEl.complete && imgEl.naturalWidth === 0) {
          hideLogo();
        }
        imgEl.addEventListener('error', hideLogo);
        imgEl.addEventListener('load', function () {
          if (imgEl.naturalWidth > 0) imgEl.classList.remove('hidden');
        });
      }

      function initStaticIcons() {
        setupLogoFallback($('welcome-logo'));
        setupLogoFallback($('home-logo'));
        setupLogoFallback($('install-banner-logo'));

        $('settings-btn-icon').appendChild(createSvgIcon('settings', 19));
        $('back-subject-icon').appendChild(createSvgIcon('arrowRight', 19));
        $('back-settings-icon').appendChild(createSvgIcon('arrowRight', 19));
        $('folder-back-icon').appendChild(createSvgIcon('arrowRight', 19));
        $('subtitle-check-icon').appendChild(createSvgIcon('checkCircle', 17));
        $('settings-warning-icon').appendChild(createSvgIcon('alert', 17));
        $('backup-reminder-icon').appendChild(createSvgIcon('alert', 18));
        $('subject-exam-icon').appendChild(createSvgIcon('calendar', 18));
        $('install-card-icon').appendChild(createSvgIcon('smartphone', 22));
        $('install-warning-icon').appendChild(createSvgIcon('alert', 17));
        $('home-install-warning-icon').appendChild(createSvgIcon('alert', 16));

        $('welcome-icon-biology').appendChild(createSvgIcon('biology', 24));
        $('welcome-icon-math').appendChild(createSvgIcon('math', 24));
        $('settings-icon-biology').appendChild(createSvgIcon('biology', 24));
        $('settings-icon-math').appendChild(createSvgIcon('math', 24));

        const uploadBtn = $('btn-upload-files');
        uploadBtn.textContent = '';
        uploadBtn.appendChild(createSvgIcon('upload', 20));
        uploadBtn.appendChild(document.createTextNode(' ارفع ملف أو صورة'));

        const pdfZoomOutBtn = $('pdf-viewer-zoom-out');
        pdfZoomOutBtn.textContent = '';
        pdfZoomOutBtn.appendChild(createSvgIcon('zoomOut', 19));

        const pdfZoomInBtn = $('pdf-viewer-zoom-in');
        pdfZoomInBtn.textContent = '';
        pdfZoomInBtn.appendChild(createSvgIcon('zoomIn', 19));

        const pdfDownloadBtn = $('pdf-viewer-download');
        pdfDownloadBtn.textContent = '';
        pdfDownloadBtn.appendChild(createSvgIcon('download', 18));
        pdfDownloadBtn.appendChild(createEl('span', 'pdf-viewer-btn-label', 'تحميل'));

        const pdfExternalBtn = $('pdf-viewer-external');
        pdfExternalBtn.textContent = '';
        pdfExternalBtn.appendChild(createSvgIcon('externalLink', 18));
        pdfExternalBtn.appendChild(createEl('span', 'pdf-viewer-btn-label', 'فتح برا الموقع'));

        updateSubjectTabLabels(0, 0, 0);
      }

      function updateSubjectTabLabels(tasksCount, filesCount, scheduleCount) {
        const tasksTab = $('tab-tasks');
        tasksTab.textContent = '';
        tasksTab.appendChild(createSvgIcon('tasks', 18));
        tasksTab.appendChild(document.createTextNode(' المهام' + (tasksCount > 0 ? ' (' + tasksCount + ')' : '')));

        const filesTab = $('tab-files');
        filesTab.textContent = '';
        filesTab.appendChild(createSvgIcon('folder', 18));
        filesTab.appendChild(document.createTextNode(' الملفات' + (filesCount > 0 ? ' (' + filesCount + ')' : '')));

        const scheduleTab = $('tab-schedule');
        if (scheduleTab) {
          scheduleTab.textContent = '';
          scheduleTab.appendChild(createSvgIcon('calendar', 18));
          scheduleTab.appendChild(document.createTextNode(' الجدول' + (scheduleCount > 0 ? ' (' + scheduleCount + ')' : '')));
        }
      }

      function generateId() {
        try {
          if (window.crypto && typeof window.crypto.randomUUID === 'function') {
            return window.crypto.randomUUID();
          }
        } catch (err) {}
        return 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
      }

      function safeRevokeUrl(url) {
        if (!url) return;
        try { URL.revokeObjectURL(url); } catch (err) {}
      }

      function revokeUrlList(list) {
        while (list.length > 0) safeRevokeUrl(list.pop());
      }

      function scheduleTabUrlRevoke(url) {
        openedTabUrls.push(url);
        window.setTimeout(function () {
          const idx = openedTabUrls.indexOf(url);
          if (idx !== -1) openedTabUrls.splice(idx, 1);
          safeRevokeUrl(url);
        }, 120000);
      }

      function showToast(message, variant) {
        const toast = createEl('div', 'toast' + (variant ? ' toast-' + variant : ''), message);
        $('toast-container').appendChild(toast);
        window.setTimeout(function () {
          if (toast.parentNode) toast.parentNode.removeChild(toast);
        }, variant === 'error' ? 4500 : 3000);
      }

      function showStorageWarning(message) {
        $('storage-banner-text').textContent = message;
        $('storage-banner').classList.remove('hidden');
      }

      function formatBytes(bytes) {
        if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
        if (bytes < 1024) return bytes + ' بايت';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' ك.ب';
        return (bytes / (1024 * 1024)).toFixed(2) + ' م.ب';
      }
