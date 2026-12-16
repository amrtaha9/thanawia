'use strict';

      // Render: Files Tab
      function getFileIcon(record) {
        const type = (record.type || '').toLowerCase();
        const name = (record.name || '').toLowerCase();
        if (type === 'application/pdf' || name.endsWith('.pdf')) return '📕';
        if (type.startsWith('image/')) return '🖼️';
        if (type.includes('word') || name.endsWith('.doc') || name.endsWith('.docx')) return '📘';
        if (type.includes('presentation') || name.endsWith('.ppt') || name.endsWith('.pptx')) return '📙';
        if (type.includes('sheet') || name.endsWith('.xls') || name.endsWith('.xlsx')) return '📗';
        if (type.startsWith('audio/')) return '🎧';
        if (type.startsWith('video/')) return '🎬';
        if (name.endsWith('.zip') || name.endsWith('.rar') || name.endsWith('.7z')) return '📦';
        return '📄';
      }

      // Render: Files Tab & Folders
      function formatFolderFilesCount(count) {
        if (count === 0) return 'فاضي';
        if (count === 1) return 'ملف 1';
        if (count === 2) return 'ملفين';
        if (count >= 3 && count <= 10) return count + ' ملفات';
        return count + ' ملف';
      }

      function openFolderView(folderId) {
        currentFolderId = folderId || null;
        isFileSelectMode = false;
        selectedFileIds.clear();
        renderSubjectFiles({ resetScroll: true });
      }

      function openFolderModal(opts) {
        closeActiveDatePicker({ restoreFocus: false });
        closeFolderDeleteModal('cancel', false);
        const isRename = opts && opts.mode === 'rename';
        const folders = getSubjectFolders(opts.subjectId);
        const existing = isRename ? folders.find(function (f) { return f.id === opts.folderId; }) : null;
        if (isRename && !existing) return;

        folderModalState = {
          mode: isRename ? 'rename' : 'create',
          subjectId: opts.subjectId,
          folderId: existing ? existing.id : null,
          onCreatedMoveIds: Array.isArray(opts.onCreatedMoveIds) ? opts.onCreatedMoveIds.slice() : null,
          restoreEl: document.activeElement
        };

        $('folder-modal-title').textContent = isRename ? 'تعديل اسم الفولدر' : 'فولدر جديد';
        $('folder-modal-ok').textContent = isRename ? 'حفظ التعديل' : (folderModalState.onCreatedMoveIds ? 'إنشاء ونقل' : 'إنشاء الفولدر');
        const input = $('folder-modal-input');
        input.value = existing ? existing.name : '';
        $('folder-modal-error').classList.add('hidden');
        $('folder-modal-error').textContent = '';
        $('folder-modal').classList.remove('hidden');
        window.setTimeout(function () { input.focus(); input.select(); }, 0);
      }

      function showFolderDeleteDialog(folder, fileCount) {
        closeActiveDatePicker({ restoreFocus: false });
        closeFolderModal(false);
        closeMoveModal(false);
        lastFocusedBeforeFolderDelete = document.activeElement;

        const titleEl = $('folder-delete-title');
        const msgEl = $('folder-delete-message');
        const actionsEl = $('folder-delete-actions');
        actionsEl.textContent = '';

        let cancelBtn;
        if (fileCount > 0) {
          titleEl.textContent = 'حذف فولدر "' + folder.name + '"';
          msgEl.textContent = 'الفولدر ده فيه ' + fileCount + ' ملفات. هل تريد حذف الملفات الموجودة بداخل "' + folder.name + '" كمان؟';

          const keepGroup = createEl('div', 'delete-choice-group');
          const keepBtn = createEl('button', 'btn btn-primary btn-block', 'احذف الفولدر وسيب الملفات');
          keepBtn.type = 'button';
          keepBtn.addEventListener('click', function () { closeFolderDeleteModal('keep', true); });
          keepGroup.appendChild(keepBtn);
          keepGroup.appendChild(createEl('p', 'delete-choice-hint', 'الملفات هترجع لقسم "ملفات بدون فولدر" ومش هتتمسح.'));

          const deleteGroup = createEl('div', 'delete-choice-group');
          const deleteBtn = createEl('button', 'btn btn-danger-solid btn-block', 'احذف الفولدر مع الملفات (' + fileCount + ')');
          deleteBtn.type = 'button';
          deleteBtn.addEventListener('click', function () { closeFolderDeleteModal('delete-all', true); });
          deleteGroup.appendChild(deleteBtn);
          deleteGroup.appendChild(createEl('p', 'delete-choice-hint is-danger-hint', 'لا يمكن التراجع عن ده'));

          cancelBtn = createEl('button', 'btn btn-secondary btn-block', 'إلغاء');
          cancelBtn.type = 'button';
          cancelBtn.addEventListener('click', function () { closeFolderDeleteModal('cancel', true); });

          actionsEl.appendChild(keepGroup);
          actionsEl.appendChild(deleteGroup);
          actionsEl.appendChild(cancelBtn);
        } else {
          titleEl.textContent = 'حذف فولدر "' + folder.name + '"؟';
          msgEl.textContent = 'الفولدر ده فاضي. متأكد إنك عايز تحذفه؟';

          const confirmEmptyBtn = createEl('button', 'btn btn-danger-solid btn-block', 'حذف');
          confirmEmptyBtn.type = 'button';
          confirmEmptyBtn.addEventListener('click', function () { closeFolderDeleteModal('delete-empty', true); });

          cancelBtn = createEl('button', 'btn btn-secondary btn-block', 'إلغاء');
          cancelBtn.type = 'button';
          cancelBtn.addEventListener('click', function () { closeFolderDeleteModal('cancel', true); });

          actionsEl.appendChild(confirmEmptyBtn);
          actionsEl.appendChild(cancelBtn);
        }

        $('folder-delete-modal').classList.remove('hidden');
        // Initial focus always starts on Cancel to prevent accidental Enter deletion
        cancelBtn.focus();

        return new Promise(function (resolve) {
          folderDeleteResolver = resolve;
        });
      }

      async function handleDeleteFolderClick(folder, subjectId) {
        const folders = getSubjectFolders(subjectId);
        const validIds = new Set(folders.map(function (f) { return f.id; }));
        const allSubjectFiles = await getFilesBySubject(subjectId);
        const insideIds = [];
        allSubjectFiles.forEach(function (rec) {
          if (resolveRecordFolderId(rec, validIds) === folder.id) insideIds.push(rec.id);
        });

        const choice = await showFolderDeleteDialog(folder, insideIds.length);
        if (choice === 'cancel') return;

        const targetFolders = getSubjectFolders(subjectId);
        const idx = targetFolders.findIndex(function (f) { return f.id === folder.id; });
        if (idx === -1) return;

        try {
          if (choice === 'keep') {
            targetFolders.splice(idx, 1);
            saveState();
            await updateFilesFolderInDB(insideIds, null);
            if (currentFolderId === folder.id) currentFolderId = null;
            showToast('تم حذف الفولدر وبقيت الملفات في "ملفات بدون فولدر" ✅', 'success');
          } else if (choice === 'delete-all' || choice === 'delete-empty') {
            targetFolders.splice(idx, 1);
            saveState();
            if (insideIds.length > 0) await deleteManyFilesFromDB(insideIds);
            if (currentFolderId === folder.id) currentFolderId = null;
            showToast(insideIds.length > 0 ? 'تم حذف الفولدر وملفاته' : 'تم حذف الفولدر');
          }
          isFileSelectMode = false;
          selectedFileIds.clear();
          await renderSubjectFiles();
        } catch (err) {
          showToast('حصلت مشكلة أثناء حذف الفولدر', 'error');
        }
      }

      async function executeMoveFiles(fileIds, targetFolderId, subjectId) {
        if (!fileIds || fileIds.length === 0) return;
        try {
          await updateFilesFolderInDB(fileIds, targetFolderId);
          isFileSelectMode = false;
          selectedFileIds.clear();
          await renderSubjectFiles();
          showToast(fileIds.length === 1 ? 'تم نقل الملف ✅' : 'تم نقل ' + fileIds.length + ' ملفات ✅', 'success');
        } catch (err) {
          showToast('حصلت مشكلة أثناء نقل الملفات', 'error');
        }
      }

      async function openMoveFilesModal(fileIds, subjectId) {
        const cleanIds = Array.from(new Set(fileIds || []));
        if (cleanIds.length === 0) return;
        closeActiveDatePicker({ restoreFocus: false });
        closeFolderModal(false);
        closeFolderDeleteModal('cancel', false);
        closePdfChoiceModal(false);

        const folders = getSubjectFolders(subjectId);
        const validIds = new Set(folders.map(function (f) { return f.id; }));
        const allSubjectFiles = await getFilesBySubject(subjectId);
        const targetSet = new Set(cleanIds);

        const folderCounts = {};
        const selectedCurrentFolders = new Set();
        let singleName = '';
        allSubjectFiles.forEach(function (rec) {
          const eff = resolveRecordFolderId(rec, validIds);
          if (eff) folderCounts[eff] = (folderCounts[eff] || 0) + 1;
          if (targetSet.has(rec.id)) {
            selectedCurrentFolders.add(eff);
            if (cleanIds.length === 1) singleName = rec.name;
          }
        });

        moveModalState = { fileIds: cleanIds, subjectId: subjectId, restoreEl: document.activeElement };
        $('move-modal-title').textContent = cleanIds.length === 1 ? 'نقل الملف' : 'نقل ' + cleanIds.length + ' ملفات';
        $('move-modal-sub').textContent = cleanIds.length === 1
          ? 'اختر المكان الجديد للملف "' + singleName + '"'
          : 'اختر الفولدر اللي عايز تنقل إليه الملفات المحددة';

        const listEl = $('move-modal-list');
        listEl.textContent = '';

        const allInRoot = selectedCurrentFolders.size === 1 && selectedCurrentFolders.has(null);
        const rootBtn = createEl('button', 'move-option-btn');
        rootBtn.type = 'button';
        rootBtn.disabled = allInRoot;
        const rootMain = createEl('span', 'move-option-main');
        rootMain.appendChild(createSvgIcon('tasks', 18));
        rootMain.appendChild(createEl('span', '', 'بدون فولدر'));
        rootBtn.appendChild(rootMain);
        if (allInRoot) rootBtn.appendChild(createEl('span', 'move-option-badge', 'المكان الحالي'));
        rootBtn.addEventListener('click', async function () {
          const idsToMove = moveModalState ? moveModalState.fileIds : cleanIds;
          const subj = moveModalState ? moveModalState.subjectId : subjectId;
          closeMoveModal(false);
          await executeMoveFiles(idsToMove, null, subj);
        });
        listEl.appendChild(rootBtn);

        folders.forEach(function (folder) {
          const alreadyHere = selectedCurrentFolders.size === 1 && selectedCurrentFolders.has(folder.id);
          const optBtn = createEl('button', 'move-option-btn');
          optBtn.type = 'button';
          optBtn.disabled = alreadyHere;
          const optMain = createEl('span', 'move-option-main');
          optMain.appendChild(createSvgIcon('folder', 18));
          optMain.appendChild(createEl('span', '', folder.name));
          optBtn.appendChild(optMain);
          optBtn.appendChild(createEl('span', 'move-option-badge', alreadyHere ? 'المكان الحالي' : formatFolderFilesCount(folderCounts[folder.id] || 0)));
          optBtn.addEventListener('click', async function () {
            const idsToMove = moveModalState ? moveModalState.fileIds : cleanIds;
            const subj = moveModalState ? moveModalState.subjectId : subjectId;
            closeMoveModal(false);
            await executeMoveFiles(idsToMove, folder.id, subj);
          });
          listEl.appendChild(optBtn);
        });

        const newFolderOpt = createEl('button', 'move-option-btn is-new-folder', '+ فولدر جديد…');
        newFolderOpt.type = 'button';
        newFolderOpt.addEventListener('click', function () {
          const idsToMove = moveModalState ? moveModalState.fileIds : cleanIds;
          const subj = moveModalState ? moveModalState.subjectId : subjectId;
          closeMoveModal(false);
          openFolderModal({ mode: 'create', subjectId: subj, onCreatedMoveIds: idsToMove });
        });
        listEl.appendChild(newFolderOpt);

        $('move-modal').classList.remove('hidden');
        const firstEnabled = listEl.querySelector('button:not(:disabled)') || $('move-modal-cancel');
        firstEnabled.focus();
      }

      function buildFileCardsGrid(records, subjectAtStart) {
        const grid = createEl('div', 'files-grid');
        records.forEach(function (record) {
          const isChecked = selectedFileIds.has(record.id);
          const card = createEl('div', 'file-card' + (isFileSelectMode && isChecked ? ' is-selected' : ''));
          card.setAttribute('data-file-id', record.id);

          if (isFileSelectMode) {
            const selectBar = createEl('div', 'file-select-bar');
            const selectBtn = createEl('button', 'file-select-btn');
            selectBtn.type = 'button';
            selectBtn.setAttribute('role', 'checkbox');
            selectBtn.setAttribute('aria-checked', String(isChecked));
            selectBtn.setAttribute('aria-label', (isChecked ? 'إلغاء تحديد ' : 'تحديد ') + record.name);
            if (isChecked) selectBtn.appendChild(createSvgIcon('check', 17));
            selectBtn.appendChild(document.createTextNode(isChecked ? 'محدد للنقل' : 'اختيار الملف'));
            selectBtn.addEventListener('click', function () {
              if (selectedFileIds.has(record.id)) selectedFileIds.delete(record.id);
              else selectedFileIds.add(record.id);
              renderSubjectFiles();
            });
            selectBar.appendChild(selectBtn);
            card.appendChild(selectBar);
          }

          const previewBox = createEl('div', 'file-preview-box');
          previewBox.title = isFileSelectMode ? 'اضغط للتحديد أو الفتح' : 'اضغط للفتح';
          previewBox.tabIndex = 0;
          previewBox.setAttribute('role', 'button');
          previewBox.setAttribute('aria-label', 'فتح ' + record.name);
          previewBox.addEventListener('click', function () {
            if (isFileSelectMode) {
              if (selectedFileIds.has(record.id)) selectedFileIds.delete(record.id);
              else selectedFileIds.add(record.id);
              renderSubjectFiles();
              return;
            }
            openFileRecord(record, previewBox);
          });
          previewBox.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              if (isFileSelectMode) {
                if (selectedFileIds.has(record.id)) selectedFileIds.delete(record.id);
                else selectedFileIds.add(record.id);
                renderSubjectFiles();
              } else {
                openFileRecord(record, previewBox);
              }
            }
          });

          if (record.type && record.type.startsWith('image/') && record.blob instanceof Blob) {
            const thumbUrl = URL.createObjectURL(record.blob);
            activeThumbnailUrls.push(thumbUrl);
            const img = createEl('img', 'file-thumb-img');
            img.src = thumbUrl;
            img.alt = record.name;
            img.addEventListener('error', function () {
              previewBox.textContent = '';
              previewBox.appendChild(createEl('span', 'file-doc-icon', '🖼️'));
            });
            previewBox.appendChild(img);
          } else {
            const docIcon = createEl('span', 'file-doc-icon', getFileIcon(record));
            docIcon.setAttribute('aria-hidden', 'true');
            previewBox.appendChild(docIcon);
          }

          const infoEl = createEl('div', 'file-info');
          const nameEl = createEl('p', 'file-name', record.name);
          nameEl.title = record.name;
          const dateLabel = formatDate(record.uploadedAt);
          infoEl.appendChild(nameEl);
          infoEl.appendChild(createEl('p', 'file-meta', formatBytes(record.size) + (dateLabel ? ' • ' + dateLabel : '')));

          const actionsEl = createEl('div', 'file-actions');
          const openBtn = createEl('button', 'btn btn-secondary btn-sm', 'فتح');
          openBtn.type = 'button';
          openBtn.setAttribute('aria-label', 'فتح ' + record.name);
          openBtn.addEventListener('click', function () { openFileRecord(record, openBtn); });

          const dlBtn = createEl('button', 'btn btn-secondary btn-sm', 'تحميل');
          dlBtn.type = 'button';
          dlBtn.addEventListener('click', function () { downloadFileRecord(record); });

          const moveBtn = createEl('button', 'btn btn-secondary btn-sm', 'نقل');
          moveBtn.type = 'button';
          moveBtn.setAttribute('aria-label', 'نقل ' + record.name);
          moveBtn.addEventListener('click', function () { openMoveFilesModal([record.id], subjectAtStart); });

          const delBtn = createEl('button', 'btn btn-danger btn-sm', 'حذف');
          delBtn.type = 'button';
          delBtn.addEventListener('click', async function () {
            const ok = await showConfirmModal('حذف الملف', 'متأكد إنك عايز تحذف الملف "' + record.name + '"؟', 'احذف');
            if (!ok) return;
            try {
              await deleteFileFromDB(record.id);
              selectedFileIds.delete(record.id);
              await renderSubjectFiles();
              showToast('تم حذف الملف');
            } catch (err) {
              showToast('حصلت مشكلة أثناء حذف الملف', 'error');
            }
          });

          actionsEl.appendChild(openBtn);
          actionsEl.appendChild(dlBtn);
          actionsEl.appendChild(moveBtn);
          actionsEl.appendChild(delBtn);

          if (isPdfRecord(record)) {
            const extBtn = createEl('button', 'btn btn-secondary btn-sm file-open-external-btn');
            extBtn.type = 'button';
            extBtn.setAttribute('aria-label', 'فتح برا الموقع: ' + record.name);
            extBtn.appendChild(createSvgIcon('externalLink', 16));
            extBtn.appendChild(document.createTextNode(' فتح برا الموقع'));
            extBtn.addEventListener('click', function () {
              openFileExternal(record);
            });
            actionsEl.appendChild(extBtn);
          }

          card.appendChild(previewBox);
          card.appendChild(infoEl);
          card.appendChild(actionsEl);
          grid.appendChild(card);
        });
        return grid;
      }

      function renderFilesCollectionSection(container, visibleRecords, subjectAtStart, headingLabel) {
        if (visibleRecords.length > 0 || headingLabel) {
          const toolbar = createEl('div', 'files-toolbar-row');
          if (headingLabel) {
            const headingEl = createEl('h3', 'files-section-heading', headingLabel);
            toolbar.appendChild(headingEl);
          } else {
            toolbar.appendChild(createEl('span'));
          }

          if (visibleRecords.length > 0) {
            const toggleSelBtn = createEl('button', 'btn btn-secondary btn-sm', isFileSelectMode ? 'إلغاء التحديد' : 'تحديد لنقل جماعي');
            toggleSelBtn.id = 'btn-toggle-file-select';
            toggleSelBtn.type = 'button';
            toggleSelBtn.addEventListener('click', function () {
              isFileSelectMode = !isFileSelectMode;
              if (!isFileSelectMode) selectedFileIds.clear();
              renderSubjectFiles();
            });
            toolbar.appendChild(toggleSelBtn);
          }
          container.appendChild(toolbar);
        }

        if (isFileSelectMode && visibleRecords.length > 0) {
          const visibleIdSet = new Set(visibleRecords.map(function (r) { return r.id; }));
          const selectedCount = Array.from(selectedFileIds).filter(function (id) { return visibleIdSet.has(id); }).length;
          const allSelected = selectedCount === visibleRecords.length;

          const batchBar = createEl('div', 'files-batch-bar');
          const countText = selectedCount > 0
            ? 'تم تحديد ' + selectedCount + ' من ' + visibleRecords.length
            : 'اختار الملفات اللي عايز تنقلها';
          batchBar.appendChild(createEl('span', 'files-batch-count', countText));

          const batchActions = createEl('div', 'files-batch-actions');
          const selectAllBtn = createEl('button', 'btn btn-secondary btn-sm', allSelected ? 'إلغاء الكل' : 'تحديد الكل');
          selectAllBtn.type = 'button';
          selectAllBtn.addEventListener('click', function () {
            if (allSelected) {
              visibleRecords.forEach(function (r) { selectedFileIds.delete(r.id); });
            } else {
              visibleRecords.forEach(function (r) { selectedFileIds.add(r.id); });
            }
            renderSubjectFiles();
          });

          const moveBatchBtn = createEl('button', 'btn btn-primary btn-sm', 'نقل المحدد (' + selectedCount + ')');
          moveBatchBtn.id = 'btn-move-selected-files';
          moveBatchBtn.type = 'button';
          moveBatchBtn.disabled = selectedCount === 0;
          moveBatchBtn.addEventListener('click', function () {
            const ids = visibleRecords.filter(function (r) { return selectedFileIds.has(r.id); }).map(function (r) { return r.id; });
            openMoveFilesModal(ids, subjectAtStart);
          });

          batchActions.appendChild(selectAllBtn);
          batchActions.appendChild(moveBatchBtn);
          batchBar.appendChild(batchActions);
          container.appendChild(batchBar);
        }

        if (visibleRecords.length > 0) {
          container.appendChild(buildFileCardsGrid(visibleRecords, subjectAtStart));
        }
      }

      function buildFilesTabContent(stage, folders, folderFilesMap, rootFiles, activeFolder, subjectAtStart) {
        if (activeFolder) {
          const folderRecords = folderFilesMap[activeFolder.id] || [];
          const folderHeading = 'ملفات "' + activeFolder.name + '" (' + folderRecords.length + ')';
          renderFilesCollectionSection(stage, folderRecords, subjectAtStart, folderHeading);
          if (folderRecords.length === 0) {
            const emptyFolder = createEl('div', 'empty-state');
            const iconWrap = createEl('div', 'empty-state-icon');
            iconWrap.setAttribute('aria-hidden', 'true');
            iconWrap.appendChild(createSvgIcon('folder', 26));
            emptyFolder.appendChild(iconWrap);
            emptyFolder.appendChild(createEl('p', 'empty-state-text', 'الفولدر ده لسه فاضي.'));
            emptyFolder.appendChild(createEl('p', 'empty-state-sub', 'تقدر ترفع صور أو ملفات مباشرة جواه، أو تنقل ملفات من برّه.'));
            stage.appendChild(emptyFolder);
          }
          return;
        }

        if (folders.length === 0) {
          if (rootFiles.length === 0) {
            const empty = createEl('div', 'empty-state');
            const iconWrap = createEl('div', 'empty-state-icon');
            iconWrap.setAttribute('aria-hidden', 'true');
            iconWrap.appendChild(createSvgIcon('folder', 26));
            empty.appendChild(iconWrap);
            empty.appendChild(createEl('p', 'empty-state-text', 'لسه مفيش صور أو ملفات مرفوعة للمادة دي.'));
            empty.appendChild(createEl('p', 'empty-state-sub', 'تقدر ترفع صور السبورة أو ملفات PDF ومذكرات المادة هنا.'));
            stage.appendChild(empty);
            return;
          }
          renderFilesCollectionSection(stage, rootFiles, subjectAtStart, '');
          return;
        }

        const foldersSec = createEl('div', 'folders-section');
        foldersSec.appendChild(createEl('h3', 'files-section-heading', 'الفولدرات (' + folders.length + ')'));
        const foldersGrid = createEl('div', 'folders-grid');

        folders.forEach(function (folder) {
          const count = (folderFilesMap[folder.id] || []).length;
          const card = createEl('div', 'folder-card');
          card.setAttribute('data-folder-id', folder.id);

          const openBtn = createEl('button', 'folder-open-btn');
          openBtn.type = 'button';
          openBtn.setAttribute('aria-label', 'فتح فولدر ' + folder.name + ' (' + formatFolderFilesCount(count) + ')');
          const iconBadge = createEl('span', 'folder-icon-badge');
          iconBadge.setAttribute('aria-hidden', 'true');
          iconBadge.appendChild(createSvgIcon('folder', 21));

          const metaWrap = createEl('div', 'folder-meta-wrap');
          metaWrap.appendChild(createEl('p', 'folder-card-name', folder.name));
          metaWrap.appendChild(createEl('p', 'folder-card-count', formatFolderFilesCount(count)));

          openBtn.appendChild(iconBadge);
          openBtn.appendChild(metaWrap);
          openBtn.addEventListener('click', function () { openFolderView(folder.id); });

          const actionsEl = createEl('div', 'folder-card-actions');
          const renameBtn = createEl('button', 'icon-action-btn', 'تعديل');
          renameBtn.type = 'button';
          renameBtn.setAttribute('aria-label', 'تعديل اسم فولدر ' + folder.name);
          renameBtn.addEventListener('click', function () {
            openFolderModal({ mode: 'rename', subjectId: subjectAtStart, folderId: folder.id });
          });

          const delFolderBtn = createEl('button', 'icon-action-btn delete-btn', 'حذف');
          delFolderBtn.type = 'button';
          delFolderBtn.setAttribute('aria-label', 'حذف فولدر ' + folder.name);
          delFolderBtn.addEventListener('click', function () {
            handleDeleteFolderClick(folder, subjectAtStart);
          });

          actionsEl.appendChild(renameBtn);
          actionsEl.appendChild(delFolderBtn);
          card.appendChild(openBtn);
          card.appendChild(actionsEl);
          foldersGrid.appendChild(card);
        });

        foldersSec.appendChild(foldersGrid);
        stage.appendChild(foldersSec);

        renderFilesCollectionSection(stage, rootFiles, subjectAtStart, 'ملفات بدون فولدر');
        if (rootFiles.length === 0) {
          const noRootBox = createEl('div', 'empty-state');
          noRootBox.appendChild(createEl('p', 'empty-state-text', 'مفيش ملفات في "ملفات بدون فولدر" دلوقتي.'));
          noRootBox.appendChild(createEl('p', 'empty-state-sub', 'اضغط على أي فولدر فوق لعرض أو إضافة ملفات جواه.'));
          stage.appendChild(noRootBox);
        }
      }

      async function renderSubjectFiles(options) {
        const resetScroll = Boolean(options && options.resetScroll);
        const myToken = ++filesRenderToken;
        const subjectAtStart = currentSubjectId;
        const savedY = window.scrollY;

        const records = await getFilesBySubject(subjectAtStart);
        if (myToken !== filesRenderToken) return;
        if (currentView !== 'subject' || currentTab !== 'files' || currentSubjectId !== subjectAtStart) {
          revokeUrlList(activeThumbnailUrls);
          return;
        }

        const folders = getSubjectFolders(subjectAtStart);
        const validFolderIds = new Set(folders.map(function (f) { return f.id; }));
        if (currentFolderId && !validFolderIds.has(currentFolderId)) {
          currentFolderId = null;
        }
        const activeFolder = currentFolderId
          ? folders.find(function (f) { return f.id === currentFolderId; }) || null
          : null;

        const folderFilesMap = {};
        folders.forEach(function (f) { folderFilesMap[f.id] = []; });
        const rootFiles = [];
        const allValidRecordIds = new Set();

        records.forEach(function (rec) {
          allValidRecordIds.add(rec.id);
          const effFolderId = resolveRecordFolderId(rec, validFolderIds);
          if (effFolderId) folderFilesMap[effFolderId].push(rec);
          else rootFiles.push(rec);
        });

        Array.from(selectedFileIds).forEach(function (id) {
          if (!allValidRecordIds.has(id)) selectedFileIds.delete(id);
        });

        fileCountsCache[subjectAtStart] = records.length;
        updateSubjectTabLabels(getSubjectTasks(subjectAtStart).length, records.length, getSubjectSchedule(subjectAtStart).length);

        const breadcrumbBar = $('folder-breadcrumb-bar');
        const breadcrumbTrail = $('folder-breadcrumb-trail');
        breadcrumbTrail.textContent = '';
        if (activeFolder) {
          breadcrumbBar.classList.remove('hidden');
          breadcrumbTrail.appendChild(createEl('span', 'folder-crumb-root', 'الملفات'));
          breadcrumbTrail.appendChild(createEl('span', 'folder-crumb-sep', '‹'));
          breadcrumbTrail.appendChild(createEl('span', 'folder-crumb-name', activeFolder.name));
        } else {
          breadcrumbBar.classList.add('hidden');
        }

        $('btn-new-folder').classList.toggle('hidden', Boolean(activeFolder));
        $('folders-soft-tip').classList.toggle('hidden', folders.length > 0 || Boolean(activeFolder));

        const oldUrls = activeThumbnailUrls.splice(0);
        const stage = document.createElement('div');
        buildFilesTabContent(stage, folders, folderFilesMap, rootFiles, activeFolder, subjectAtStart);

        if (myToken !== filesRenderToken || currentView !== 'subject' || currentTab !== 'files' || currentSubjectId !== subjectAtStart) {
          oldUrls.forEach(safeRevokeUrl);
          revokeUrlList(activeThumbnailUrls);
          return;
        }

        $('files-list').replaceChildren(...stage.childNodes);
        oldUrls.forEach(safeRevokeUrl);

        window.requestAnimationFrame(function () {
          if (myToken !== filesRenderToken) return;
          if (resetScroll) {
            const targetEl = activeFolder ? $('folder-breadcrumb-bar') : document.querySelector('#view-subject .tabs-bar');
            if (targetEl) {
              targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
          } else {
            window.scrollTo({ top: savedY, behavior: 'auto' });
          }
        });
      }

      async function handleFilesUpload(fileList) {
        const files = fileList ? Array.from(fileList) : [];
        if (files.length === 0) return;
        const targetSubjectId = currentSubjectId;
        const targetFolderIdSnapshot = currentFolderId;
        const validFolderIds = new Set(getSubjectFolders(targetSubjectId).map(function (f) { return f.id; }));
        const safeFolderId = (targetFolderIdSnapshot && validFolderIds.has(targetFolderIdSnapshot)) ? targetFolderIdSnapshot : null;

        const statusEl = $('upload-status');
        statusEl.textContent = 'جاري تجهيز وحفظ الملفات...';
        statusEl.classList.remove('hidden');

        let savedCount = 0;
        const rejectedLarge = [];
        const failedOther = [];

        for (let i = 0; i < files.length; i += 1) {
          const file = files[i];
          if (file.size > MAX_FILE_BYTES) {
            rejectedLarge.push(file.name);
            continue;
          }
          try {
            let processed = { blob: file, name: file.name, type: file.type || 'application/octet-stream', size: file.size };
            if (file.type && file.type.startsWith('image/')) processed = await processImageFile(file);
            const record = {
              id: generateId(),
              subjectId: targetSubjectId,
              name: processed.name,
              type: processed.type,
              size: processed.size,
              uploadedAt: Date.now(),
              blob: processed.blob
            };
            if (safeFolderId) record.folderId = safeFolderId;
            await saveFileToDB(record);
            savedCount += 1;
          } catch (err) {
            failedOther.push(file.name);
          }
        }

        statusEl.classList.add('hidden');
        statusEl.textContent = '';

        if (rejectedLarge.length > 0) showToast('الملفات دي أكبر من 10 ميجابايت وماتحفظتش: ' + rejectedLarge.join('، '), 'error');
        if (failedOther.length > 0) showToast('تعذر حفظ: ' + failedOther.join('، '), 'error');
        if (savedCount > 0) showToast('تم حفظ ' + savedCount + (savedCount === 1 ? ' ملف ✅' : ' ملفات ✅'), 'success');
        await renderSubjectFiles();
      }
