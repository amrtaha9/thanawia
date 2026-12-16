'use strict';

      // Render: Settings
      async function renderSettings() {
        $('settings-name-input').value = appData.user.name;
        settingsElectiveBtns.forEach(function (btn) {
          btn.setAttribute('aria-pressed', String(btn.getAttribute('data-elective') === appData.user.elective));
        });
        syncPdfModeRadiosUI(getPdfOpenMode());
        syncAutoReviewToggleUI();

        let taskCount = 0;
        getActiveSubjectIds().forEach(function (subjId) {
          const subj = appData.subjects[subjId];
          if (subj && Array.isArray(subj.tasks)) taskCount += subj.tasks.length;
        });

        let fileCount = 0;
        let totalFileBytes = 0;
        try {
          const allFiles = await getAllFilesFromDB();
          fileCount = allFiles.length;
          allFiles.forEach(function (f) { totalFileBytes += Number(f.size) || (f.blob ? f.blob.size : 0); });
        } catch (err) {}

        $('backup-stats').textContent = 'البيانات الحالية: ' + taskCount + ' مهمة، و ' + fileCount + ' ملف (' + formatBytes(totalFileBytes) + ').';
        const alertEl = $('backup-size-alert');
        if (totalFileBytes > LARGE_BACKUP_WARN_BYTES) {
          alertEl.textContent = 'تنبيه: حجم الملفات كبير (' + formatBytes(totalFileBytes) + ')، تصديرها جوه ملف JSON هينتج ملف أكبر شوية وممكن ياخد كام ثانية.';
          alertEl.classList.remove('hidden');
        } else {
          alertEl.classList.add('hidden');
          alertEl.textContent = '';
        }
        updateInstallCardUI();
      }

      // Backup Export / Import
      function blobToBase64(blob) {
        return new Promise(function (resolve, reject) {
          const reader = new FileReader();
          reader.onload = function () {
            const dataUrl = typeof reader.result === 'string' ? reader.result : '';
            const idx = dataUrl.indexOf(',');
            if (idx === -1) reject(new Error('Invalid DataURL'));
            else resolve(dataUrl.slice(idx + 1));
          };
          reader.onerror = function () { reject(reader.error || new Error('FileReader error')); };
          reader.readAsDataURL(blob);
        });
      }

      function base64ToBlob(base64Str, mimeType) {
        const binary = window.atob(base64Str);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
        return new Blob([bytes], { type: mimeType || 'application/octet-stream' });
      }

      async function handleExportBackup() {
        const btn = $('btn-export-backup');
        btn.disabled = true;
        const originalText = btn.textContent;
        btn.textContent = 'جاري التصدير...';

        try {
          const exportedData = { user: { name: appData.user.name, elective: appData.user.elective }, subjects: {} };
          const validFoldersBySubject = {};
          Object.keys(appData.subjects).forEach(function (subjId) {
            if (!ALL_SUBJECT_IDS.includes(subjId)) return;
            const subj = appData.subjects[subjId];
            const tasks = subj && Array.isArray(subj.tasks) ? subj.tasks : [];
            const folders = subj ? normalizeFoldersList(subj.folders) : [];
            const schedule = subj ? normalizeScheduleList(subj.schedule) : [];
            validFoldersBySubject[subjId] = new Set(folders.map(function (f) { return f.id; }));
            const exportedSubj = {
              tasks: tasks.map(function (t) {
                const taskObj = { id: t.id, title: t.title, type: t.type, done: Boolean(t.done), createdAt: t.createdAt };
                const due = normalizeDateString(t.dueDate);
                if (due) taskObj.dueDate = due;
                if (t.reviewsOffered === true) taskObj.reviewsOffered = true;
                return taskObj;
              }),
              folders: folders.map(function (f) {
                return { id: f.id, name: f.name, createdAt: f.createdAt };
              }),
              schedule: schedule.map(function (s) {
                return {
                  id: s.id,
                  title: s.title,
                  type: s.type,
                  weekdays: s.weekdays.slice(),
                  startDate: s.startDate,
                  lastGeneratedDate: s.lastGeneratedDate || '',
                  createdAt: s.createdAt
                };
              })
            };
            const examDate = subj ? normalizeDateString(subj.examDate) : '';
            if (examDate) exportedSubj.examDate = examDate;
            exportedData.subjects[subjId] = exportedSubj;
          });

          const payload = { app: 'thanwya-tracker', version: 2, exportedAt: new Date().toISOString(), data: exportedData };
          if ($('export-include-files').checked) {
            const allFiles = await getAllFilesFromDB();
            payload.files = [];
            for (let i = 0; i < allFiles.length; i += 1) {
              const rec = allFiles[i];
              if (!(rec.blob instanceof Blob)) continue;
              const fileEntry = {
                id: rec.id,
                subjectId: rec.subjectId,
                name: rec.name,
                type: rec.type || rec.blob.type || 'application/octet-stream',
                size: Number(rec.size) || rec.blob.size,
                uploadedAt: rec.uploadedAt || Date.now(),
                base64: await blobToBase64(rec.blob)
              };
              const validSet = validFoldersBySubject[rec.subjectId];
              if (validSet && typeof rec.folderId === 'string' && validSet.has(rec.folderId)) {
                fileEntry.folderId = rec.folderId;
              }
              payload.files.push(fileEntry);
            }
          }

          const url = URL.createObjectURL(new Blob([JSON.stringify(payload)], { type: 'application/json;charset=utf-8' }));
          const link = document.createElement('a');
          link.href = url;
          link.download = 'thanwya-backup-' + new Date().toISOString().slice(0, 10) + '.json';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          window.setTimeout(function () { safeRevokeUrl(url); }, 1500);
          setLastBackupTimestamp(Date.now());
          $('backup-reminder').classList.add('hidden');
          showToast('تم تنزيل النسخة الاحتياطية بنجاح ✅', 'success');
        } catch (err) {
          showToast('حصلت مشكلة أثناء تصدير النسخة الاحتياطية', 'error');
        } finally {
          btn.disabled = false;
          btn.textContent = originalText;
        }
      }

      function validateAndParseBackup(rawText) {
        let parsed;
        try { parsed = JSON.parse(rawText); } catch (err) { return { ok: false, error: 'الملف مش JSON سليم.' }; }
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { ok: false, error: 'شكل الملف غير صحيح.' };

        const root = parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
        if (!root.user || typeof root.user.name !== 'string' || !root.user.name.trim()) return { ok: false, error: 'اسم الطالب غير صالح.' };
        if (root.user.elective !== 'biology' && root.user.elective !== 'math') return { ok: false, error: 'الشعبة غير صالحة.' };
        if (!root.subjects || typeof root.subjects !== 'object' || Array.isArray(root.subjects)) return { ok: false, error: 'بيانات المواد ناقصة.' };

        const required = CORE_SUBJECT_IDS.concat([root.user.elective]);
        for (let i = 0; i < required.length; i += 1) {
          const s = root.subjects[required[i]];
          if (!s || typeof s !== 'object' || !Array.isArray(s.tasks)) return { ok: false, error: 'بيانات مادة أساسية ناقصة.' };
        }

        const cleanedSubjects = {};
        const validFoldersBySubject = {};
        const keys = Object.keys(root.subjects);
        for (let i = 0; i < keys.length; i += 1) {
          const key = keys[i];
          if (!ALL_SUBJECT_IDS.includes(key)) continue;
          const subjObj = root.subjects[key];
          if (!subjObj || !Array.isArray(subjObj.tasks)) return { ok: false, error: 'تنسيق مهام غير صحيح.' };
          const cleanedTasks = [];
          for (let j = 0; j < subjObj.tasks.length; j += 1) {
            const t = subjObj.tasks[j];
            if (!t || typeof t !== 'object' || typeof t.title !== 'string' || !t.title.trim()) return { ok: false, error: 'مهمة بدون عنوان.' };
            if (!VALID_TASK_TYPES.includes(t.type) || typeof t.done !== 'boolean') return { ok: false, error: 'بيانات مهمة غير صالحة.' };
            const cleanedTask = {
              id: t.id !== undefined && t.id !== null && String(t.id).trim() !== '' ? String(t.id) : generateId(),
              title: t.title.trim().slice(0, 160),
              type: t.type,
              done: t.done,
              dueDate: normalizeDateString(t.dueDate),
              createdAt: typeof t.createdAt === 'number' || typeof t.createdAt === 'string' ? t.createdAt : Date.now()
            };
            if (t.reviewsOffered === true) cleanedTask.reviewsOffered = true;
            cleanedTasks.push(cleanedTask);
          }

          let cleanedFolders = [];
          if (subjObj.folders !== undefined) {
            if (!Array.isArray(subjObj.folders)) return { ok: false, error: 'بيانات الفولدرات غير صالحة.' };
            const seenFolderNames = new Set();
            const seenFolderIds = new Set();
            for (let k = 0; k < subjObj.folders.length; k += 1) {
              const rawFld = subjObj.folders[k];
              if (!rawFld || typeof rawFld !== 'object' || typeof rawFld.name !== 'string' || !rawFld.name.trim()) {
                return { ok: false, error: 'بيانات فولدر غير صالحة.' };
              }
              const normFld = normalizeFolder(rawFld);
              if (!normFld) return { ok: false, error: 'بيانات فولدر غير صالحة.' };
              const lowerName = normFld.name.toLowerCase();
              if (seenFolderNames.has(lowerName)) continue;
              if (seenFolderIds.has(normFld.id)) normFld.id = generateId();
              seenFolderNames.add(lowerName);
              seenFolderIds.add(normFld.id);
              cleanedFolders.push(normFld);
            }
          }

          let cleanedSchedule = [];
          if (subjObj.schedule !== undefined) {
            if (!Array.isArray(subjObj.schedule)) return { ok: false, error: 'بيانات الجدول الأسبوعي غير صالحة.' };
            const seenSchedIds = new Set();
            for (let k = 0; k < subjObj.schedule.length; k += 1) {
              const rawEntry = subjObj.schedule[k];
              if (!rawEntry || typeof rawEntry !== 'object' || typeof rawEntry.title !== 'string' || !rawEntry.title.trim()) {
                return { ok: false, error: 'بيانات موعد أسبوعي غير صالحة.' };
              }
              if (!VALID_TASK_TYPES.includes(rawEntry.type)) {
                return { ok: false, error: 'نوع الموعد الأسبوعي غير صالح.' };
              }
              const normEntry = normalizeScheduleEntry(rawEntry);
              if (!normEntry) return { ok: false, error: 'أيام الموعد الأسبوعي غير صالحة.' };
              if (seenSchedIds.has(normEntry.id)) normEntry.id = generateId();
              seenSchedIds.add(normEntry.id);
              cleanedSchedule.push(normEntry);
            }
          }

          validFoldersBySubject[key] = new Set(cleanedFolders.map(function (f) { return f.id; }));
          cleanedSubjects[key] = { tasks: cleanedTasks, examDate: normalizeDateString(subjObj.examDate), folders: cleanedFolders, schedule: cleanedSchedule };
        }

        let validatedFiles = null;
        if (parsed.files !== undefined) {
          if (!Array.isArray(parsed.files)) return { ok: false, error: 'قائمة الملفات غير صالحة.' };
          validatedFiles = [];
          for (let i = 0; i < parsed.files.length; i += 1) {
            const f = parsed.files[i];
            if (!f || typeof f.name !== 'string' || !f.name.trim() || !ALL_SUBJECT_IDS.includes(f.subjectId)) {
              return { ok: false, error: 'بيانات ملف غير صالحة.' };
            }
            const rawB64 = typeof f.base64 === 'string' && f.base64
              ? f.base64
              : (typeof f.dataUrl === 'string' && f.dataUrl.includes(',') ? f.dataUrl.split(',')[1] : '');
            if (!rawB64) return { ok: false, error: 'محتوى ملف مفقود.' };
            const mime = typeof f.type === 'string' ? f.type : 'application/octet-stream';
            let blob;
            try { blob = base64ToBlob(rawB64, mime); } catch (err) { return { ok: false, error: 'تعذر قراءة ملف مشفر.' }; }
            const subjFolderSet = validFoldersBySubject[f.subjectId];
            const validFolderId = (subjFolderSet && typeof f.folderId === 'string' && subjFolderSet.has(f.folderId))
              ? f.folderId
              : null;
            const restoredRec = {
              id: typeof f.id === 'string' && f.id.trim() ? f.id : generateId(),
              subjectId: f.subjectId,
              name: f.name.trim(),
              type: mime,
              size: blob.size,
              uploadedAt: typeof f.uploadedAt === 'number' || typeof f.uploadedAt === 'string' ? f.uploadedAt : Date.now(),
              blob: blob
            };
            if (validFolderId) restoredRec.folderId = validFolderId;
            validatedFiles.push(restoredRec);
          }
        }

        return {
          ok: true,
          state: { user: { name: root.user.name.trim().slice(0, 50), elective: root.user.elective }, subjects: cleanedSubjects },
          files: validatedFiles
        };
      }

      async function handleImportBackup(file) {
        if (!file) return;
        let text;
        try { text = await file.text(); } catch (err) { showToast('تعذر قراءة الملف المختار', 'error'); return; }
        const result = validateAndParseBackup(text);
        if (!result.ok) { showToast('ملف النسخة الاحتياطية غير صالح: ' + result.error, 'error'); return; }

        const filesSummary = result.files !== null
          ? ' و' + result.files.length + ' ملف'
          : ' (بدون تغيير الملفات الحالية)';
        const ok = await showConfirmModal(
          'استيراد النسخة الاحتياطية',
          'هيتم استبدال بياناتك الحالية ببيانات "' + result.state.user.name + '"' + filesSummary + '. متأكد؟',
          'استيراد الآن'
        );
        if (!ok) return;

        try {
          appData = result.state;
          editingTaskId = null;
          editingScheduleId = null;
          currentFolderId = null;
          generateScheduledTasks();
          saveState();
          if (result.files !== null) await replaceAllFilesInDB(result.files);
          await renderSettings();
          showToast('تم استيراد النسخة الاحتياطية بنجاح ✅', 'success');
        } catch (err) {
          showToast('حصلت مشكلة أثناء حفظ الملفات المستوردة', 'error');
        }
      }
