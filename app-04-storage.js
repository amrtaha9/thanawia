'use strict';

      function getLastBackupTimestamp() {
        try {
          const raw = window.localStorage.getItem(LAST_BACKUP_STORAGE_KEY);
          if (!raw) return null;
          const ts = Number(raw);
          return Number.isFinite(ts) && ts > 0 ? ts : null;
        } catch (err) {
          return null;
        }
      }

      function setLastBackupTimestamp(ts) {
        if (!localStorageOk) return;
        try {
          window.localStorage.setItem(LAST_BACKUP_STORAGE_KEY, String(ts));
        } catch (err) {}
      }

      function getEarliestUserTimestamp() {
        let earliest = null;
        if (!appData || !appData.subjects) return null;
        getActiveSubjectIds().forEach(function (subjId) {
          const subj = appData.subjects[subjId];
          if (!subj || !Array.isArray(subj.tasks)) return;
          subj.tasks.forEach(function (t) {
            const ts = Number(t.createdAt);
            if (Number.isFinite(ts) && ts > 0 && (earliest === null || ts < earliest)) {
              earliest = ts;
            }
          });
        });
        return earliest;
      }

      function isBackupReminderDue(hasUserData) {
        const lastTs = getLastBackupTimestamp();
        if (lastTs !== null) {
          return (Date.now() - lastTs) > BACKUP_REMINDER_MS;
        }
        if (!hasUserData) return false;
        const earliest = getEarliestUserTimestamp();
        if (earliest !== null && (Date.now() - earliest) > BACKUP_REMINDER_MS) {
          return true;
        }
        setLastBackupTimestamp(Date.now());
        return false;
      }

      async function requestPersistentStorage() {
        try {
          if (navigator.storage && typeof navigator.storage.persist === 'function') {
            if (typeof navigator.storage.persisted === 'function') {
              const already = await navigator.storage.persisted();
              if (already) return true;
            }
            return await navigator.storage.persist();
          }
        } catch (err) {}
        return false;
      }

      function getActiveSubjectIds() {
        const elective = appData && appData.user && appData.user.elective === 'math' ? 'math' : 'biology';
        return CORE_SUBJECT_IDS.concat([elective]);
      }

      function ensureEmptyState(name, elective) {
        const chosen = elective === 'math' ? 'math' : 'biology';
        return {
          user: { name: name || '', elective: chosen },
          subjects: {
            arabic: { tasks: [], examDate: '', folders: [], schedule: [] },
            english: { tasks: [], examDate: '', folders: [], schedule: [] },
            chemistry: { tasks: [], examDate: '', folders: [], schedule: [] },
            physics: { tasks: [], examDate: '', folders: [], schedule: [] },
            [chosen]: { tasks: [], examDate: '', folders: [], schedule: [] }
          }
        };
      }

      const LESSON_COUNT_FORMS = { one: 'درس واحد', two: 'درسين', few: 'دروس', many: 'درس' };
      const DAY_COUNT_FORMS = { one: 'يوم واحد', two: 'يومين', few: 'أيام', many: 'يوم' };

      function formatArabicCount(n, forms) {
        if (n === 1) return forms.one;
        if (n === 2) return forms.two;
        if (n >= 3 && n <= 10) return n + ' ' + forms.few;
        return n + ' ' + forms.many;
      }

      function getExamPlan(subjectId) {
        const subj = appData && appData.subjects && appData.subjects[subjectId] ? appData.subjects[subjectId] : null;
        const examDate = subj ? normalizeDateString(subj.examDate) : '';
        const daysLeft = examDate ? getDaysDiffFromToday(examDate) : null;
        const tasks = subj && Array.isArray(subj.tasks) ? subj.tasks : [];

        let lessonsTotal = 0;
        let lessonsRemaining = 0;
        for (let i = 0; i < tasks.length; i += 1) {
          const t = tasks[i];
          if (t && t.type === 'lesson') {
            lessonsTotal += 1;
            if (t.done !== true) lessonsRemaining += 1;
          }
        }

        let state = 'plan';
        if (!examDate || daysLeft === null || daysLeft < 0) state = 'none';
        else if (daysLeft === 0) state = 'today';
        else if (lessonsTotal === 0) state = 'no-lessons';
        else if (lessonsRemaining === 0) state = 'all-done';

        const perDay = state === 'plan' ? Math.ceil(lessonsRemaining / daysLeft) : 0;
        return {
          subjectId: subjectId,
          examDate: examDate,
          daysLeft: daysLeft,
          lessonsTotal: lessonsTotal,
          lessonsRemaining: lessonsRemaining,
          perDay: perDay,
          state: state
        };
      }

      function getExamPlanTexts(plan) {
        if (!plan || plan.state === 'none') return null;
        if (plan.state === 'today') {
          return { main: 'الامتحان النهارده — بالتوفيق 🍀', sub: '' };
        }
        if (plan.state === 'all-done') {
          return { main: 'خلصت كل الدروس المسجلة 🎯 — ركّز على المراجعة', sub: '' };
        }
        if (plan.state === 'no-lessons') {
          return { main: 'سجّل دروس المادة عشان نحسب لك الخطة اليومية', sub: '' };
        }
        return {
          main: 'محتاج تخلص ' + formatArabicCount(plan.perDay, LESSON_COUNT_FORMS) + ' في اليوم عشان تلحق',
          sub: 'المتبقي ' + formatArabicCount(plan.lessonsRemaining, LESSON_COUNT_FORMS) + ' خلال ' + formatArabicCount(plan.daysLeft, DAY_COUNT_FORMS)
        };
      }

      function formatExamsRemaining(count) {
        if (count === 1) return 'باقي امتحان 1';
        if (count === 2) return 'باقي امتحانين';
        if (count >= 3 && count <= 10) return 'باقي ' + count + ' امتحانات';
        return 'باقي ' + count + ' امتحان';
      }

      function getMotivationText(percent, totalTasks) {
        if (totalTasks === 0) return 'يلا ابدأ بأول درس 💪';
        if (percent === 0) return 'يلا ابدأ بأول درس 💪';
        if (percent < 30) return 'بداية حلوة! كمّل بخطوات ثابتة ✨';
        if (percent < 60) return 'ماشي كويس جدًا — استمر 🚀';
        if (percent < 80) return 'عدّيت النص! عاش يا بطل ⚡';
        if (percent < 100) return 'قربت تخلص 🔥';
        return 'عاش! خلّصت كل المهام المسجلة 🏆';
      }

      // localStorage
      function probeLocalStorage() {
        try {
          const key = '__thanwya_probe__';
          window.localStorage.setItem(key, 'ok');
          window.localStorage.removeItem(key);
          return true;
        } catch (err) {
          return false;
        }
      }

      function isValidSavedData(obj) {
        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
        if (!obj.user || typeof obj.user !== 'object') return false;
        if (typeof obj.user.name !== 'string' || !obj.user.name.trim()) return false;
        if (obj.user.elective !== 'biology' && obj.user.elective !== 'math') return false;
        return Boolean(obj.subjects && typeof obj.subjects === 'object' && !Array.isArray(obj.subjects));
      }

      function normalizeTask(raw) {
        if (!raw || typeof raw !== 'object') return null;
        const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 160) : '';
        if (!title) return null;
        const task = {
          id: raw.id !== undefined && raw.id !== null && String(raw.id).trim() !== '' ? String(raw.id) : generateId(),
          title: title,
          type: VALID_TASK_TYPES.includes(raw.type) ? raw.type : 'lesson',
          done: Boolean(raw.done),
          dueDate: normalizeDateString(raw.dueDate),
          createdAt: typeof raw.createdAt === 'number' || typeof raw.createdAt === 'string' ? raw.createdAt : Date.now()
        };
        if (raw.reviewsOffered === true) task.reviewsOffered = true;
        return task;
      }

      function normalizeScheduleWeekdays(rawDays) {
        if (!Array.isArray(rawDays)) return [];
        const unique = new Set();
        rawDays.forEach(function (d) {
          if (typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6) {
            unique.add(d);
          }
        });
        return Array.from(unique).sort(function (a, b) {
          return WEEKDAY_ORDER_MAP[a] - WEEKDAY_ORDER_MAP[b];
        });
      }

      function normalizeScheduleEntry(raw) {
        if (!raw || typeof raw !== 'object') return null;
        const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 160) : '';
        if (!title) return null;
        const weekdays = normalizeScheduleWeekdays(raw.weekdays);
        if (weekdays.length === 0) return null;
        const createdAt = typeof raw.createdAt === 'number' || typeof raw.createdAt === 'string' ? raw.createdAt : Date.now();
        let startDate = normalizeDateString(raw.startDate);
        if (!startDate) {
          const dt = new Date(createdAt);
          startDate = !Number.isNaN(dt.getTime()) ? toLocalDateStr(dt) : getTodayDateStr();
        }
        return {
          id: raw.id !== undefined && raw.id !== null && String(raw.id).trim() !== '' ? String(raw.id) : generateId(),
          title: title,
          type: VALID_TASK_TYPES.includes(raw.type) ? raw.type : 'lesson',
          weekdays: weekdays,
          startDate: startDate,
          lastGeneratedDate: normalizeDateString(raw.lastGeneratedDate),
          createdAt: createdAt
        };
      }

      function normalizeScheduleList(rawSchedule) {
        if (!Array.isArray(rawSchedule)) return [];
        const seenIds = new Set();
        const cleaned = [];
        rawSchedule.forEach(function (item) {
          const entry = normalizeScheduleEntry(item);
          if (!entry) return;
          if (seenIds.has(entry.id)) entry.id = generateId();
          seenIds.add(entry.id);
          cleaned.push(entry);
        });
        return cleaned;
      }

      function normalizeFolder(raw) {
        if (!raw || typeof raw !== 'object') return null;
        const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, MAX_FOLDER_NAME_LEN) : '';
        if (!name) return null;
        return {
          id: raw.id !== undefined && raw.id !== null && String(raw.id).trim() !== '' ? String(raw.id) : generateId(),
          name: name,
          createdAt: typeof raw.createdAt === 'number' || typeof raw.createdAt === 'string' ? raw.createdAt : Date.now()
        };
      }

      function normalizeFoldersList(rawFolders) {
        if (!Array.isArray(rawFolders)) return [];
        const seenIds = new Set();
        const seenNames = new Set();
        const cleaned = [];
        rawFolders.forEach(function (item) {
          const folder = normalizeFolder(item);
          if (!folder) return;
          const lower = folder.name.toLowerCase();
          if (seenNames.has(lower)) return;
          if (seenIds.has(folder.id)) folder.id = generateId();
          seenIds.add(folder.id);
          seenNames.add(lower);
          cleaned.push(folder);
        });
        return cleaned;
      }

      function normalizeAppData(raw) {
        const elective = raw.user.elective === 'math' ? 'math' : 'biology';
        const normalized = { user: { name: raw.user.name.trim().slice(0, 50), elective: elective }, subjects: {} };
        ALL_SUBJECT_IDS.forEach(function (subjId) {
          const srcSubj = raw.subjects[subjId];
          const tasks = srcSubj && Array.isArray(srcSubj.tasks) ? srcSubj.tasks.map(normalizeTask).filter(Boolean) : [];
          const examDate = srcSubj ? normalizeDateString(srcSubj.examDate) : '';
          const folders = srcSubj ? normalizeFoldersList(srcSubj.folders) : [];
          const schedule = srcSubj ? normalizeScheduleList(srcSubj.schedule) : [];
          if (CORE_SUBJECT_IDS.includes(subjId) || subjId === elective || tasks.length > 0 || examDate || folders.length > 0 || schedule.length > 0) {
            normalized.subjects[subjId] = { tasks: tasks, examDate: examDate, folders: folders, schedule: schedule };
          }
        });
        return normalized;
      }

      function loadStateFromLocalStorage() {
        if (!localStorageOk) return null;
        try {
          const raw = window.localStorage.getItem(STORAGE_KEY);
          if (!raw) return null;
          const parsed = JSON.parse(raw);
          return isValidSavedData(parsed) ? normalizeAppData(parsed) : null;
        } catch (err) {
          showStorageWarning('حصلت مشكلة أثناء قراءة البيانات المحفوظة. ممكن يكون في تقييد من المتصفح.');
          return null;
        }
      }

      function saveState() {
        if (!appData || !localStorageOk) return false;
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
          return true;
        } catch (err) {
          showStorageWarning('تعذر الحفظ في المتصفح (localStorage ممتلئ أو مقفول). اعمل نسخة احتياطية فوراً.');
          showToast('فشل حفظ التغييرات في المتصفح', 'error');
          return false;
        }
      }

      // IndexedDB
      function openFilesDB() {
        return new Promise(function (resolve) {
          if (!('indexedDB' in window) || !window.indexedDB) {
            indexedDbOk = false;
            resolve(null);
            return;
          }
          try {
            const req = window.indexedDB.open(DB_NAME, DB_VERSION);
            req.onupgradeneeded = function (event) {
              const db = event.target.result;
              if (!db.objectStoreNames.contains(STORE_NAME)) {
                const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
                store.createIndex('subjectId', 'subjectId', { unique: false });
              }
            };
            req.onsuccess = function (event) {
              dbInstance = event.target.result;
              indexedDbOk = true;
              dbInstance.onversionchange = function () { dbInstance.close(); dbInstance = null; };
              resolve(dbInstance);
            };
            req.onerror = req.onblocked = function () { indexedDbOk = false; resolve(null); };
          } catch (err) {
            indexedDbOk = false;
            resolve(null);
          }
        });
      }

      function runIdbTx(mode, fn) {
        return new Promise(function (resolve, reject) {
          try {
            const tx = dbInstance.transaction(STORE_NAME, mode);
            const store = tx.objectStore(STORE_NAME);
            let reqResult;
            const maybeReq = fn(store, tx);
            if (maybeReq) {
              maybeReq.onsuccess = function () { reqResult = maybeReq.result; };
              maybeReq.onerror = function () { reject(maybeReq.error || new Error('IndexedDB request failed')); };
            }
            tx.oncomplete = function () { resolve(reqResult); };
            tx.onerror = tx.onabort = function () { reject(tx.error || new Error('IndexedDB transaction failed')); };
          } catch (err) {
            reject(err);
          }
        });
      }

      async function getFilesBySubject(subjectId) {
        const sortDesc = function (a, b) { return (b.uploadedAt || 0) - (a.uploadedAt || 0); };
        if (!indexedDbOk || !dbInstance) {
          return Array.from(memoryFiles.values()).filter(function (r) { return r.subjectId === subjectId; }).sort(sortDesc);
        }
        try {
          const items = await runIdbTx('readonly', function (store) {
            return store.index('subjectId').getAll(subjectId);
          });
          return (Array.isArray(items) ? items : []).sort(sortDesc);
        } catch (err) {
          return [];
        }
      }

      async function getFileByIdFromDB(fileId, fallbackRecord) {
        if (!fileId) return fallbackRecord || null;
        if (!indexedDbOk || !dbInstance) {
          return memoryFiles.get(fileId) || fallbackRecord || null;
        }
        try {
          const rec = await runIdbTx('readonly', function (store) {
            return store.get(fileId);
          });
          return rec || fallbackRecord || null;
        } catch (err) {
          return fallbackRecord || null;
        }
      }

      function getAllFilesFromDB() {
        if (!indexedDbOk || !dbInstance) return Promise.resolve(Array.from(memoryFiles.values()));
        return runIdbTx('readonly', function (store) { return store.getAll(); }).then(function (r) {
          return Array.isArray(r) ? r : [];
        });
      }

      function saveFileToDB(record) {
        if (!indexedDbOk || !dbInstance) { memoryFiles.set(record.id, record); return Promise.resolve(); }
        return runIdbTx('readwrite', function (store) { store.put(record); });
      }

      function deleteFileFromDB(fileId) {
        if (!indexedDbOk || !dbInstance) { memoryFiles.delete(fileId); return Promise.resolve(); }
        return runIdbTx('readwrite', function (store) { store.delete(fileId); });
      }

      function updateFilesFolderInDB(fileIds, folderId) {
        const uniqueIds = Array.from(new Set(fileIds));
        if (uniqueIds.length === 0) return Promise.resolve();
        const nextFolderId = typeof folderId === 'string' && folderId ? folderId : null;
        if (!indexedDbOk || !dbInstance) {
          uniqueIds.forEach(function (id) {
            const rec = memoryFiles.get(id);
            if (!rec) return;
            if (nextFolderId) rec.folderId = nextFolderId;
            else delete rec.folderId;
          });
          return Promise.resolve();
        }
        return runIdbTx('readwrite', function (store) {
          uniqueIds.forEach(function (id) {
            const req = store.get(id);
            req.onsuccess = function () {
              const rec = req.result;
              if (!rec) return;
              if (nextFolderId) rec.folderId = nextFolderId;
              else delete rec.folderId;
              store.put(rec);
            };
          });
        });
      }

      function deleteManyFilesFromDB(fileIds) {
        const uniqueIds = Array.from(new Set(fileIds));
        if (uniqueIds.length === 0) return Promise.resolve();
        if (!indexedDbOk || !dbInstance) {
          uniqueIds.forEach(function (id) { memoryFiles.delete(id); });
          return Promise.resolve();
        }
        return runIdbTx('readwrite', function (store) {
          uniqueIds.forEach(function (id) { store.delete(id); });
        });
      }

      function resolveRecordFolderId(record, validFolderIds) {
        if (record && typeof record.folderId === 'string' && validFolderIds.has(record.folderId)) {
          return record.folderId;
        }
        return null;
      }

      function replaceAllFilesInDB(records) {
        if (!indexedDbOk || !dbInstance) {
          memoryFiles.clear();
          records.forEach(function (rec) { memoryFiles.set(rec.id, rec); });
          return Promise.resolve();
        }
        return runIdbTx('readwrite', function (store) {
          store.clear();
          records.forEach(function (rec) { store.put(rec); });
        });
      }

      async function refreshFileCountsCache() {
        const counts = {};
        try {
          const allFiles = await getAllFilesFromDB();
          allFiles.forEach(function (f) { counts[f.subjectId] = (counts[f.subjectId] || 0) + 1; });
        } catch (err) {}
        fileCountsCache = counts;
      }

      // Image Processing (max width 1600px, JPEG 0.8)
      function toJpegFileName(name) {
        const dotIdx = name.lastIndexOf('.');
        return (dotIdx > 0 ? name.slice(0, dotIdx) : name) + '.jpg';
      }

      function processImageFile(file) {
        return new Promise(function (resolve) {
          const fallback = { blob: file, name: file.name, type: file.type || 'image/jpeg', size: file.size };
          const tempUrl = URL.createObjectURL(file);
          const img = new Image();

          img.onload = function () {
            try {
              const needsResize = img.width > IMAGE_MAX_WIDTH;
              const isLargeFile = file.size > 900 * 1024;
              if (!needsResize && !isLargeFile && file.type !== 'image/svg+xml') {
                safeRevokeUrl(tempUrl);
                resolve(fallback);
                return;
              }
              const scale = needsResize ? IMAGE_MAX_WIDTH / img.width : 1;
              const w = Math.max(1, Math.round(img.width * scale));
              const h = Math.max(1, Math.round(img.height * scale));
              const canvas = document.createElement('canvas');
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext('2d');
              if (!ctx) { safeRevokeUrl(tempUrl); resolve(fallback); return; }

              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, w, h);
              ctx.drawImage(img, 0, 0, w, h);

              canvas.toBlob(function (blob) {
                safeRevokeUrl(tempUrl);
                if (blob && (needsResize || blob.size < file.size || file.type === 'image/svg+xml')) {
                  resolve({ blob: blob, name: toJpegFileName(file.name), type: 'image/jpeg', size: blob.size });
                } else {
                  resolve(fallback);
                }
              }, 'image/jpeg', IMAGE_JPEG_QUALITY);
            } catch (err) {
              safeRevokeUrl(tempUrl);
              resolve(fallback);
            }
          };

          img.onerror = function () { safeRevokeUrl(tempUrl); resolve(fallback); };
          img.src = tempUrl;
        });
      }
