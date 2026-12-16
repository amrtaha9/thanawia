'use strict';

      const STORAGE_KEY = 'thanwya_study_tracker_v1';
      const THEME_STORAGE_KEY = 'thanwya_theme_v1';
      const LAST_BACKUP_STORAGE_KEY = 'thanwya_last_backup_v1';
      const PDF_OPEN_MODE_STORAGE_KEY = 'thanwya_pdf_open_mode_v1';
      const INSTALL_BANNER_DISMISSED_STORAGE_KEY = 'thanwya_install_banner_dismissed_v1';
      const AUTO_REVIEW_STORAGE_KEY = 'thanwya_auto_review_v1';
      const INSTALL_BANNER_DISMISS_MS = 14 * 24 * 60 * 60 * 1000;
      const BACKUP_REMINDER_MS = 7 * 24 * 60 * 60 * 1000;
      const DB_NAME = 'thanwya_study_files_db';
      const DB_VERSION = 1;
      const STORE_NAME = 'files';
      const MAX_FILE_BYTES = 10 * 1024 * 1024;
      const MAX_FOLDER_NAME_LEN = 40;
      const IMAGE_MAX_WIDTH = 1600;
      const IMAGE_JPEG_QUALITY = 0.8;
      const LARGE_BACKUP_WARN_BYTES = 12 * 1024 * 1024;
      const RING_CIRCUMFERENCE = 2 * Math.PI * 50;
      const PDF_MIN_ZOOM = 0.5;
      const PDF_MAX_ZOOM = 3.0;
      const PDF_ZOOM_STEP = 0.25;
      const PDF_MAX_CONCURRENT_RENDERS = 2;
      const PDF_MAX_CANVAS_PIXELS = 16000000;

      const SUBJECT_CATALOG = {
        arabic: { id: 'arabic', name: 'اللغة العربية' },
        english: { id: 'english', name: 'اللغة الإنجليزية' },
        chemistry: { id: 'chemistry', name: 'الكيمياء' },
        physics: { id: 'physics', name: 'الفيزياء' },
        biology: { id: 'biology', name: 'الأحياء' },
        math: { id: 'math', name: 'الرياضيات' }
      };

      const CORE_SUBJECT_IDS = ['arabic', 'english', 'chemistry', 'physics'];
      const ALL_SUBJECT_IDS = ['arabic', 'english', 'chemistry', 'physics', 'biology', 'math'];
      const TASK_TYPES = { lesson: 'درس', review: 'مراجعة', exam: 'امتحان', homework: 'واجب' };
      const VALID_TASK_TYPES = ['lesson', 'review', 'exam', 'homework'];
      const WEEKDAYS_SAT_FIRST = [
        { day: 6, label: 'السبت' },
        { day: 0, label: 'الأحد' },
        { day: 1, label: 'الاثنين' },
        { day: 2, label: 'الثلاثاء' },
        { day: 3, label: 'الأربعاء' },
        { day: 4, label: 'الخميس' },
        { day: 5, label: 'الجمعة' }
      ];
      const WEEKDAY_LABELS = { 0: 'الأحد', 1: 'الاثنين', 2: 'الثلاثاء', 3: 'الأربعاء', 4: 'الخميس', 5: 'الجمعة', 6: 'السبت' };
      const WEEKDAY_ORDER_MAP = { 6: 0, 0: 1, 1: 2, 2: 3, 3: 4, 4: 5, 5: 6 };
      const AUTO_REVIEW_OFFSETS = [
        { days: 1, num: 1 },
        { days: 7, num: 2 },
        { days: 30, num: 3 }
      ];

      // Uniform inline SVG path definitions (24x24, 1.9 stroke)
      const SVG_SHAPES = {
        arabic: [
          ['path', { d: 'M2 4.5A2.5 2.5 0 0 1 4.5 2H11v18H4.5A2.5 2.5 0 0 0 2 22V4.5Z' }],
          ['path', { d: 'M22 4.5A2.5 2.5 0 0 0 19.5 2H13v18h6.5a2.5 2.5 0 0 1 2.5 2V4.5Z' }]
        ],
        english: [
          ['circle', { cx: '12', cy: '12', r: '9' }],
          ['path', { d: 'M3 12h18' }],
          ['path', { d: 'M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18Z' }]
        ],
        chemistry: [
          ['path', { d: 'M9 3h6' }],
          ['path', { d: 'M10 3v5.2L4.8 17.6A2.2 2.2 0 0 0 6.7 21h10.6a2.2 2.2 0 0 0 1.9-3.4L14 8.2V3' }],
          ['path', { d: 'M7.2 15h9.6' }]
        ],
        physics: [
          ['path', { d: 'M13 2 4 14h7l-1 8 9-12h-7l1-8Z' }]
        ],
        biology: [
          ['path', { d: 'M7 3c0 4.5 10 4.5 10 9s-10 4.5-10 9' }],
          ['path', { d: 'M17 3c0 4.5-10 4.5-10 9s10 4.5 10 9' }],
          ['path', { d: 'M8.5 6.5h7' }],
          ['path', { d: 'M8.5 17.5h7' }]
        ],
        math: [
          ['path', { d: 'M4 20 12 4l8 16H4Z' }],
          ['path', { d: 'M9 14h6' }],
          ['circle', { cx: '12', cy: '10', r: '1.2' }]
        ],
        sun: [
          ['circle', { cx: '12', cy: '12', r: '4' }],
          ['path', { d: 'M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41' }]
        ],
        moon: [
          ['path', { d: 'M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z' }]
        ],
        settings: [
          ['circle', { cx: '12', cy: '12', r: '3' }],
          ['path', { d: 'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.78 1 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z' }]
        ],
        arrowRight: [
          ['path', { d: 'M5 12h14' }],
          ['path', { d: 'm13 6 6 6-6 6' }]
        ],
        tasks: [
          ['path', { d: 'M9 6h11M9 12h11M9 18h11' }],
          ['path', { d: 'M4 6h.01M4 12h.01M4 18h.01' }]
        ],
        folder: [
          ['path', { d: 'M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6Z' }]
        ],
        check: [
          ['path', { d: 'M5 12.5 9.5 17 19 7.5' }]
        ],
        upload: [
          ['path', { d: 'M12 16V4' }],
          ['path', { d: 'm7 9 5-5 5 5' }],
          ['path', { d: 'M4 18v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2' }]
        ],
        download: [
          ['path', { d: 'M12 4v12' }],
          ['path', { d: 'm7 11 5 5 5-5' }],
          ['path', { d: 'M4 18v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2' }]
        ],
        externalLink: [
          ['path', { d: 'M15 3h6v6' }],
          ['path', { d: 'M10 14 21 3' }],
          ['path', { d: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6' }]
        ],
        zoomIn: [
          ['circle', { cx: '11', cy: '11', r: '7' }],
          ['path', { d: 'm20 20-3.5-3.5' }],
          ['path', { d: 'M11 8v6M8 11h6' }]
        ],
        zoomOut: [
          ['circle', { cx: '11', cy: '11', r: '7' }],
          ['path', { d: 'm20 20-3.5-3.5' }],
          ['path', { d: 'M8 11h6' }]
        ],
        lock: [
          ['rect', { x: '5', y: '11', width: '14', height: '10', rx: '2' }],
          ['path', { d: 'M8 11V7a4 4 0 0 1 8 0v4' }]
        ],
        clipboard: [
          ['rect', { x: '6', y: '4', width: '12', height: '17', rx: '2' }],
          ['path', { d: 'M9 4V3h6v1M9 10h6M9 14h4' }]
        ],
        wave: [
          ['path', { d: 'M18 11V6a2 2 0 0 0-4 0v4' }],
          ['path', { d: 'M14 10V4a2 2 0 0 0-4 0v6' }],
          ['path', { d: 'M10 10.5V6a2 2 0 0 0-4 0v8' }],
          ['path', { d: 'M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-5.9-2.5L3.3 16a2 2 0 0 1 2.8-2.8L8 15' }]
        ],
        checkCircle: [
          ['circle', { cx: '12', cy: '12', r: '9' }],
          ['path', { d: 'm9 12 2 2 4-4' }]
        ],
        alert: [
          ['circle', { cx: '12', cy: '12', r: '9' }],
          ['path', { d: 'M12 8v4' }],
          ['path', { d: 'M12 16h.01' }]
        ],
        calendar: [
          ['rect', { x: '3', y: '4', width: '18', height: '18', rx: '2' }],
          ['path', { d: 'M16 2v4M8 2v4M3 10h18' }]
        ],
        chevronRight: [
          ['path', { d: 'm9 6 6 6-6 6' }]
        ],
        chevronLeft: [
          ['path', { d: 'm15 6-6 6 6 6' }]
        ],
        smartphone: [
          ['rect', { x: '6', y: '2', width: '12', height: '20', rx: '2.5' }],
          ['path', { d: 'M12 18h.01' }]
        ]
      };

      function createSvgIcon(name, size) {
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('class', 'svg-icon');
        svg.setAttribute('width', String(size || 22));
        svg.setAttribute('height', String(size || 22));
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', 'none');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '2');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        svg.setAttribute('aria-hidden', 'true');

        const shapes = SVG_SHAPES[name] || SVG_SHAPES.clipboard;
        shapes.forEach(function (item) {
          const el = document.createElementNS(ns, item[0]);
          const attrs = item[1];
          Object.keys(attrs).forEach(function (k) { el.setAttribute(k, attrs[k]); });
          svg.appendChild(el);
        });
        return svg;
      }

      let appData = null;
      let currentView = 'welcome';
      let currentSubjectId = null;
      let currentTab = 'tasks';
      let currentFilter = 'all';
      let selectedAddTaskType = 'lesson';
      let selectedAddScheduleType = 'lesson';
      const selectedAddScheduleWeekdays = new Set();
      let selectedWelcomeElective = null;
      let editingTaskId = null;
      let editingScheduleId = null;
      let justCheckedTaskId = null;
      let currentFolderId = null;
      let isFileSelectMode = false;
      const selectedFileIds = new Set();

      let localStorageOk = false;
      let indexedDbOk = false;
      let dbInstance = null;
      const memoryFiles = new Map();
      let fileCountsCache = {};
      const activeThumbnailUrls = [];
      let filesRenderToken = 0;
      const openedTabUrls = [];
      let activePreviewUrl = null;
      let activePreviewRecord = null;
      let confirmResolver = null;
      let confirmRestoreEl = null;
      let folderModalState = null;
      let folderDeleteResolver = null;
      let lastFocusedBeforeFolderDelete = null;
      let moveModalState = null;
      let pdfChoiceState = null;
      let pdfJsModulePromise = null;
      let deferredInstallPrompt = null;
      let appInstalledFlag = false;
      let installPromptInFlight = false;
      let installBannerSessionDismissed = false;
      let autoReviewEnabledFallback = null;
      let homeRenderToken = 0;
      let examDatePicker = null;
      let newTaskDuePicker = null;
      let activeDatePicker = null;
      let dpViewYear = 0;
      let dpViewMonth = 0;
      let dpFocusedDateStr = '';
      let dpOverlay = null;

      const pdfViewerState = {
        isOpen: false,
        openToken: 0,
        renderEpoch: 0,
        sessionId: null,
        hasHistoryEntry: false,
        record: null,
        loadingTask: null,
        pdfDoc: null,
        pages: [],
        observer: null,
        resizeObserver: null,
        resizeTimer: null,
        scrollRafId: null,
        lastObservedWidth: 0,
        fitScale: 1,
        zoomMultiplier: 1,
        isFitWidth: true,
        currentPageNum: 1,
        restoreFocusEl: null,
        savedScrollY: 0
      };

      const $ = function (id) { return document.getElementById(id); };
      const views = {
        welcome: $('view-welcome'),
        home: $('view-home'),
        subject: $('view-subject'),
        settings: $('view-settings')
      };

      const welcomeElectiveBtns = Array.from(document.querySelectorAll('#view-welcome .elective-btn'));
      const typeChoiceBtns = Array.from(document.querySelectorAll('.type-choice-btn'));
      const scheduleTypeChoiceBtns = Array.from(document.querySelectorAll('.schedule-type-choice-btn'));
      const settingsElectiveBtns = Array.from(document.querySelectorAll('.settings-elective-btn'));
      const themeToggleBtns = Array.from(document.querySelectorAll('.theme-toggle-btn'));
      const pdfModeRadios = Array.from(document.querySelectorAll('input[name="pdf-open-mode"]'));

      function createEl(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined && text !== null) node.textContent = text;
        return node;
      }
