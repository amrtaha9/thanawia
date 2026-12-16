'use strict';

      // Views & Modals
      function getFocusableElements(container) {
        if (!container) return [];
        return Array.from(container.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')).filter(function (el) {
          if (el.disabled || el.tabIndex < 0) return false;
          if (el.closest('.hidden')) return false;
          return el.getClientRects().length > 0;
        });
      }

      function trapFocusOnTab(e, container) {
        if (e.key !== 'Tab') return;
        const focusables = getFocusableElements(container);
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first || !container.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !container.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }

      function closeFolderModal(restoreFocus) {
        const state = folderModalState;
        folderModalState = null;
        $('folder-modal').classList.add('hidden');
        $('folder-modal-error').classList.add('hidden');
        $('folder-modal-error').textContent = '';
        if (restoreFocus && state && state.restoreEl && document.body.contains(state.restoreEl)) {
          state.restoreEl.focus();
        }
      }

      function closeFolderDeleteModal(actionChoice, restoreFocus) {
        $('folder-delete-modal').classList.add('hidden');
        $('folder-delete-actions').textContent = '';
        const restoreEl = lastFocusedBeforeFolderDelete;
        lastFocusedBeforeFolderDelete = null;
        if (folderDeleteResolver) {
          const resolve = folderDeleteResolver;
          folderDeleteResolver = null;
          resolve(actionChoice || 'cancel');
        }
        if (restoreFocus && restoreEl && document.body.contains(restoreEl)) {
          restoreEl.focus();
        }
      }

      function closeMoveModal(restoreFocus) {
        const state = moveModalState;
        moveModalState = null;
        $('move-modal').classList.add('hidden');
        $('move-modal-list').textContent = '';
        if (restoreFocus && state && state.restoreEl && document.body.contains(state.restoreEl)) {
          state.restoreEl.focus();
        }
      }

      function closePdfChoiceModal(restoreFocus) {
        const state = pdfChoiceState;
        pdfChoiceState = null;
        $('pdf-choice-modal').classList.add('hidden');
        $('pdf-choice-filename').textContent = '';
        $('pdf-choice-remember').checked = false;
        if (restoreFocus && state && state.restoreEl && document.body.contains(state.restoreEl)) {
          try { state.restoreEl.focus({ preventScroll: true }); } catch (err) {
            try { state.restoreEl.focus(); } catch (_) {}
          }
        }
      }

      function switchView(viewName) {
        closeActiveDatePicker({ restoreFocus: false });
        closeFolderModal(false);
        closeFolderDeleteModal('cancel', false);
        closeMoveModal(false);
        closePdfChoiceModal(false);
        if (pdfViewerState.isOpen) closePdfViewer({ fromPopstate: false });
        if (currentView === 'subject' && viewName !== 'subject') {
          revokeUrlList(activeThumbnailUrls);
          editingTaskId = null;
          editingScheduleId = null;
          isFileSelectMode = false;
          selectedFileIds.clear();
        }
        currentView = viewName;
        Object.keys(views).forEach(function (key) {
          views[key].classList.toggle('hidden', key !== viewName);
        });
        window.scrollTo({ top: 0, behavior: 'auto' });
      }

      function showConfirmModal(title, message, okLabel, options) {
        closeActiveDatePicker({ restoreFocus: false });
        closeFolderModal(false);
        closeFolderDeleteModal('cancel', false);
        closeMoveModal(false);
        closePdfChoiceModal(false);
        confirmRestoreEl = document.activeElement;
        const isPrimary = Boolean(options && options.primary);
        const cancelLabel = (options && options.cancelLabel) || 'إلغاء';
        const okBtn = $('confirm-modal-ok');
        const cancelBtn = $('confirm-modal-cancel');
        okBtn.classList.toggle('btn-danger-solid', !isPrimary);
        okBtn.classList.toggle('btn-primary', isPrimary);
        $('confirm-modal-title').textContent = title;
        $('confirm-modal-message').textContent = message;
        okBtn.textContent = okLabel || 'تأكيد';
        cancelBtn.textContent = cancelLabel;
        $('confirm-modal').classList.remove('hidden');
        (isPrimary ? okBtn : cancelBtn).focus();
        return new Promise(function (resolve) { confirmResolver = resolve; });
      }

      function closeConfirmModal(confirmed) {
        $('confirm-modal').classList.add('hidden');
        const okBtn = $('confirm-modal-ok');
        okBtn.classList.add('btn-danger-solid');
        okBtn.classList.remove('btn-primary');
        $('confirm-modal-cancel').textContent = 'إلغاء';
        const restoreEl = confirmRestoreEl;
        confirmRestoreEl = null;
        if (confirmResolver) {
          const resolve = confirmResolver;
          confirmResolver = null;
          resolve(Boolean(confirmed));
        }
        if (restoreEl && document.body.contains(restoreEl)) {
          try { restoreEl.focus({ preventScroll: true }); } catch (err) {
            try { restoreEl.focus(); } catch (_) {}
          }
        }
      }

      function openImagePreview(record) {
        closeActiveDatePicker({ restoreFocus: false });
        safeRevokeUrl(activePreviewUrl);
        activePreviewRecord = record;
        activePreviewUrl = URL.createObjectURL(record.blob);
        $('preview-modal-title').textContent = record.name;
        $('preview-modal-img').alt = record.name;
        $('preview-modal-img').src = activePreviewUrl;
        $('preview-modal').classList.remove('hidden');
        $('preview-modal-close').focus();
      }

      function closeImagePreview() {
        $('preview-modal').classList.add('hidden');
        $('preview-modal-img').removeAttribute('src');
        activePreviewRecord = null;
        safeRevokeUrl(activePreviewUrl);
        activePreviewUrl = null;
      }

      function downloadFileRecord(record) {
        const url = URL.createObjectURL(record.blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = record.name || 'file';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.setTimeout(function () { safeRevokeUrl(url); }, 1500);
      }

      function isPdfRecord(record) {
        if (!record) return false;
        const type = (record.type || '').toLowerCase().split(';')[0].trim();
        const name = (record.name || '').toLowerCase().trim();
        return type === 'application/pdf' || name.endsWith('.pdf');
      }

      function getPdfOpenMode() {
        try {
          const val = window.localStorage.getItem(PDF_OPEN_MODE_STORAGE_KEY);
          if (val === 'ask' || val === 'inline' || val === 'external') return val;
        } catch (err) {}
        return 'inline';
      }

      function syncPdfModeRadiosUI(mode) {
        const clean = (mode === 'ask' || mode === 'inline' || mode === 'external') ? mode : 'inline';
        pdfModeRadios.forEach(function (radio) {
          const checked = radio.value === clean;
          radio.checked = checked;
          const label = radio.closest('.pdf-mode-option');
          if (label) label.classList.toggle('is-selected', checked);
        });
      }

      function setPdfOpenMode(mode) {
        const clean = (mode === 'ask' || mode === 'inline' || mode === 'external') ? mode : 'inline';
        try {
          window.localStorage.setItem(PDF_OPEN_MODE_STORAGE_KEY, clean);
        } catch (err) {}
        syncPdfModeRadiosUI(clean);
        return clean;
      }

      function openFileExternal(record) {
        if (!record || !(record.blob instanceof Blob)) {
          showToast('تعذر فتح الملف', 'error');
          return false;
        }
        const url = URL.createObjectURL(record.blob);
        const newTab = window.open(url, '_blank');
        if (!newTab) {
          safeRevokeUrl(url);
          showToast('المتصفح منع فتح تبويب جديد — تقدر تضغط "تحميل" لفتح الملف.', 'warning');
          return false;
        }
        scheduleTabUrlRevoke(url);
        return true;
      }

      function openPdfChoiceModal(record, triggerEl) {
        closeActiveDatePicker({ restoreFocus: false });
        closeFolderModal(false);
        closeFolderDeleteModal('cancel', false);
        closeMoveModal(false);
        pdfChoiceState = {
          record: record,
          restoreEl: triggerEl || document.activeElement
        };
        $('pdf-choice-filename').textContent = record.name || 'ملف PDF';
        $('pdf-choice-remember').checked = false;
        $('pdf-choice-modal').classList.remove('hidden');
        $('pdf-choice-inline').focus();
      }

      function openFileRecord(record, triggerEl) {
        if (record && record.type && record.type.startsWith('image/')) {
          openImagePreview(record);
          return;
        }
        if (isPdfRecord(record)) {
          const mode = getPdfOpenMode();
          if (mode === 'external') {
            openFileExternal(record);
          } else if (mode === 'ask') {
            openPdfChoiceModal(record, triggerEl);
          } else {
            openPdfViewer(record, triggerEl);
          }
          return;
        }
        openFileExternal(record);
      }

      // Lazy PDF.js 6.5.438 Loader & Full-Screen Viewer
      async function loadPdfJsLibrary() {
        if (!pdfJsModulePromise) {
          pdfJsModulePromise = import('./pdf.min.js').then(function (mod) {
            if (mod && mod.GlobalWorkerOptions) {
              mod.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.js', window.location.href).href;
            }
            return mod;
          }).catch(function (err) {
            pdfJsModulePromise = null;
            throw err;
          });
        }
        return pdfJsModulePromise;
      }

      function updatePdfZoomControlsUI() {
        const hasDoc = Boolean(pdfViewerState.pdfDoc);
        const zoomOutBtn = $('pdf-viewer-zoom-out');
        const zoomInBtn = $('pdf-viewer-zoom-in');
        const fitBtn = $('pdf-viewer-fit-width');
        const zoomLabel = $('pdf-viewer-zoom-label');

        zoomLabel.textContent = Math.round(pdfViewerState.zoomMultiplier * 100) + '%';
        zoomOutBtn.disabled = !hasDoc || pdfViewerState.zoomMultiplier <= PDF_MIN_ZOOM + 0.001;
        zoomInBtn.disabled = !hasDoc || pdfViewerState.zoomMultiplier >= PDF_MAX_ZOOM - 0.001;
        fitBtn.disabled = !hasDoc;
        fitBtn.classList.toggle('is-active', hasDoc && pdfViewerState.isFitWidth);
      }

      function updatePdfPageCounterText(pageNum, totalPages) {
        const infoEl = $('pdf-viewer-page-info');
        if (!totalPages || totalPages < 1) {
          infoEl.textContent = '';
          infoEl.classList.add('hidden');
          return;
        }
        infoEl.textContent = 'صفحة ' + pageNum + ' من ' + totalPages;
        infoEl.classList.remove('hidden');
      }

      function showPdfLoadingState(message) {
        const stateEl = $('pdf-viewer-state');
        const scrollEl = $('pdf-viewer-scroll');
        scrollEl.classList.add('hidden');
        stateEl.textContent = '';

        const card = createEl('div', 'pdf-viewer-state-card');
        const spinner = createEl('div', 'pdf-spinner');
        spinner.setAttribute('aria-hidden', 'true');
        card.appendChild(spinner);
        card.appendChild(createEl('p', 'pdf-state-title', message || 'جاري فتح الملف...'));
        card.appendChild(createEl('p', 'pdf-state-msg', 'ثواني والصفحات هتظهر'));

        stateEl.appendChild(card);
        stateEl.classList.remove('hidden');
        updatePdfZoomControlsUI();
      }

      function showPdfErrorState(titleText, msgText) {
        const stateEl = $('pdf-viewer-state');
        const scrollEl = $('pdf-viewer-scroll');
        scrollEl.classList.add('hidden');
        stateEl.textContent = '';

        const card = createEl('div', 'pdf-viewer-state-card');
        const iconWrap = createEl('div', 'pdf-state-icon is-error');
        iconWrap.setAttribute('aria-hidden', 'true');
        iconWrap.appendChild(createSvgIcon('alert', 26));
        card.appendChild(iconWrap);
        card.appendChild(createEl('h3', 'pdf-state-title', titleText));
        card.appendChild(createEl('p', 'pdf-state-msg', msgText));

        const actions = createEl('div', 'pdf-state-actions');
        const extBtn = createEl('button', 'btn btn-primary', 'فتح برا الموقع');
        extBtn.type = 'button';
        extBtn.addEventListener('click', function () {
          if (pdfViewerState.record) openFileExternal(pdfViewerState.record);
        });

        const closeBtn = createEl('button', 'btn btn-secondary', 'إغلاق');
        closeBtn.type = 'button';
        closeBtn.addEventListener('click', function () {
          closePdfViewer({ fromPopstate: false });
        });

        actions.appendChild(extBtn);
        actions.appendChild(closeBtn);
        card.appendChild(actions);
        stateEl.appendChild(card);
        stateEl.classList.remove('hidden');
        updatePdfZoomControlsUI();
        window.setTimeout(function () {
          if (pdfViewerState.isOpen && document.body.contains(extBtn)) extBtn.focus();
        }, 0);
      }

      function showPdfPasswordPrompt(isWrongPassword, onSubmitPassword) {
        const stateEl = $('pdf-viewer-state');
        const scrollEl = $('pdf-viewer-scroll');
        scrollEl.classList.add('hidden');
        stateEl.textContent = '';

        const card = createEl('div', 'pdf-viewer-state-card');
        const iconWrap = createEl('div', 'pdf-state-icon');
        iconWrap.setAttribute('aria-hidden', 'true');
        iconWrap.appendChild(createSvgIcon('lock', 24));
        card.appendChild(iconWrap);
        card.appendChild(createEl('h3', 'pdf-state-title', 'الملف محمي بكلمة سر'));
        card.appendChild(createEl('p', 'pdf-state-msg', 'اكتب كلمة السر لفتح الملف جوه الموقع، أو افتحه برا الموقع.'));

        const form = createEl('form', 'pdf-password-form');
        form.noValidate = true;

        const input = createEl('input', 'input-field');
        input.type = 'password';
        input.autocomplete = 'off';
        input.placeholder = 'اكتب كلمة السر...';
        input.setAttribute('aria-label', 'كلمة سر ملف PDF');

        const errMsg = createEl('p', 'field-error' + (isWrongPassword ? '' : ' hidden'), isWrongPassword ? 'كلمة السر غير صحيحة، جرّب تاني.' : '');

        const actions = createEl('div', 'pdf-state-actions');
        const submitBtn = createEl('button', 'btn btn-primary', 'فتح الملف');
        submitBtn.type = 'submit';

        const extBtn = createEl('button', 'btn btn-secondary', 'فتح برا الموقع');
        extBtn.type = 'button';
        extBtn.addEventListener('click', function () {
          if (pdfViewerState.record) openFileExternal(pdfViewerState.record);
        });

        actions.appendChild(submitBtn);
        actions.appendChild(extBtn);

        form.addEventListener('submit', function (e) {
          e.preventDefault();
          const val = input.value;
          if (!val) {
            errMsg.textContent = 'اكتب كلمة السر الأول.';
            errMsg.classList.remove('hidden');
            input.focus();
            return;
          }
          onSubmitPassword(val);
        });

        form.appendChild(input);
        form.appendChild(errMsg);
        form.appendChild(actions);
        card.appendChild(form);
        stateEl.appendChild(card);
        stateEl.classList.remove('hidden');
        updatePdfZoomControlsUI();
        window.setTimeout(function () {
          if (pdfViewerState.isOpen && document.body.contains(input)) input.focus();
        }, 0);
      }

      function disposeSlotCanvas(slot) {
        if (slot.renderTask) {
          try { slot.renderTask.cancel(); } catch (_) {}
          slot.renderTask = null;
        }
        if (slot.canvas) {
          slot.canvas.width = 0;
          slot.canvas.height = 0;
          if (slot.canvas.parentNode) slot.canvas.parentNode.removeChild(slot.canvas);
          slot.canvas = null;
        }
        slot.renderedEpoch = -1;
        slot.slotEl.classList.remove('is-rendered');
        if (slot.pageProxy && typeof slot.pageProxy.cleanup === 'function') {
          try { slot.pageProxy.cleanup(); } catch (_) {}
          slot.pageProxy = null;
        }
      }

      function cancelAllPdfSlotRenders() {
        pdfViewerState.pages.forEach(function (slot) {
          if (slot.renderTask) {
            try { slot.renderTask.cancel(); } catch (_) {}
            slot.renderTask = null;
          }
          slot.isRendering = false;
        });
      }

      function cleanupPdfViewerResources() {
        if (pdfViewerState.observer) {
          try { pdfViewerState.observer.disconnect(); } catch (_) {}
          pdfViewerState.observer = null;
        }
        if (pdfViewerState.resizeObserver) {
          try { pdfViewerState.resizeObserver.disconnect(); } catch (_) {}
          pdfViewerState.resizeObserver = null;
        }
        if (pdfViewerState.resizeTimer) {
          window.clearTimeout(pdfViewerState.resizeTimer);
          pdfViewerState.resizeTimer = null;
        }
        if (pdfViewerState.scrollRafId) {
          window.cancelAnimationFrame(pdfViewerState.scrollRafId);
          pdfViewerState.scrollRafId = null;
        }

        pdfViewerState.pages.forEach(disposeSlotCanvas);
        pdfViewerState.pages = [];

        const pagesWrap = $('pdf-viewer-pages');
        if (pagesWrap) pagesWrap.textContent = '';

        const stateEl = $('pdf-viewer-state');
        if (stateEl) {
          stateEl.textContent = '';
          stateEl.classList.add('hidden');
        }
        $('pdf-viewer-scroll').classList.add('hidden');
        $('pdf-viewer-page-info').textContent = '';
        $('pdf-viewer-page-info').classList.add('hidden');

        pdfViewerState.pdfDoc = null;
        const taskToDestroy = pdfViewerState.loadingTask;
        pdfViewerState.loadingTask = null;
        if (taskToDestroy && typeof taskToDestroy.destroy === 'function') {
          try {
            Promise.resolve(taskToDestroy.destroy()).catch(function () {});
          } catch (_) {}
        }
        pdfViewerState.record = null;
        pdfViewerState.fitScale = 1;
        pdfViewerState.zoomMultiplier = 1;
        pdfViewerState.isFitWidth = true;
        pdfViewerState.currentPageNum = 1;
        pdfViewerState.lastObservedWidth = 0;
        pdfViewerState.restoreFocusEl = null;
        updatePdfZoomControlsUI();
      }

      function computeFitWidthScale(baseWidth) {
        const scrollEl = $('pdf-viewer-scroll');
        const viewportW = scrollEl ? scrollEl.clientWidth : window.innerWidth;
        const horizontalPadding = window.innerWidth >= 640 ? 40 : 28;
        const availW = Math.max(220, viewportW - horizontalPadding);
        const safeBaseW = Math.max(1, baseWidth || 595);
        return Math.min(4.0, Math.max(0.2, availW / safeBaseW));
      }

      function updatePdfCurrentPageIndicator() {
        const scrollEl = $('pdf-viewer-scroll');
        const pages = pdfViewerState.pages;
        if (!pdfViewerState.isOpen || !pdfViewerState.pdfDoc || pages.length === 0 || !scrollEl) return;

        const centerY = scrollEl.scrollTop + scrollEl.clientHeight / 2;
        let low = 0;
        let high = pages.length - 1;
        let bestIdx = 0;
        let bestDist = Infinity;

        while (low <= high) {
          const mid = (low + high) >> 1;
          const el = pages[mid].slotEl;
          const midY = el.offsetTop + el.offsetHeight / 2;
          const dist = Math.abs(midY - centerY);
          if (dist < bestDist) {
            bestDist = dist;
            bestIdx = mid;
          }
          if (midY < centerY) {
            low = mid + 1;
          } else if (midY > centerY) {
            high = mid - 1;
          } else {
            break;
          }
        }

        const pageNum = pages[bestIdx].pageNum;
        if (pageNum !== pdfViewerState.currentPageNum) {
          pdfViewerState.currentPageNum = pageNum;
          updatePdfPageCounterText(pageNum, pages.length);
        }
      }

      function updateNearSlotsFromBoundingRects() {
        const scrollEl = $('pdf-viewer-scroll');
        if (!scrollEl || !pdfViewerState.isOpen) return;
        const viewRect = scrollEl.getBoundingClientRect();
        const margin = 650;
        const minTop = viewRect.top - margin;
        const maxBottom = viewRect.bottom + margin;

        pdfViewerState.pages.forEach(function (slot) {
          const rect = slot.slotEl.getBoundingClientRect();
          const near = rect.bottom >= minTop && rect.top <= maxBottom;
          slot.isNear = near;
          if (!near) {
            disposeSlotCanvas(slot);
          }
        });
      }

      function scheduleNearPageRenders() {
        if (!pdfViewerState.isOpen || !pdfViewerState.pdfDoc) return;
        const epoch = pdfViewerState.renderEpoch;
        let activeCount = 0;
        const pending = [];

        pdfViewerState.pages.forEach(function (slot) {
          if (slot.isRendering) activeCount += 1;
          else if (slot.isNear && slot.renderedEpoch !== epoch) pending.push(slot);
        });

        if (activeCount >= PDF_MAX_CONCURRENT_RENDERS || pending.length === 0) return;

        const scrollEl = $('pdf-viewer-scroll');
        const viewCenterY = scrollEl ? (scrollEl.scrollTop + scrollEl.clientHeight / 2) : 0;
        pending.sort(function (a, b) {
          const distA = Math.abs((a.slotEl.offsetTop + a.slotEl.offsetHeight / 2) - viewCenterY);
          const distB = Math.abs((b.slotEl.offsetTop + b.slotEl.offsetHeight / 2) - viewCenterY);
          return distA - distB;
        });

        const slotsToStart = PDF_MAX_CONCURRENT_RENDERS - activeCount;
        for (let i = 0; i < slotsToStart && i < pending.length; i += 1) {
          renderSinglePageSlot(pending[i], epoch);
        }
      }

      async function renderSinglePageSlot(slot, epoch) {
        if (!pdfViewerState.isOpen || epoch !== pdfViewerState.renderEpoch || !pdfViewerState.pdfDoc) return;
        if (!slot.isNear) return;

        slot.isRendering = true;
        try {
          let page = slot.pageProxy;
          if (!page) {
            page = await pdfViewerState.pdfDoc.getPage(slot.pageNum);
            if (!pdfViewerState.isOpen || epoch !== pdfViewerState.renderEpoch || !slot.isNear) {
              return;
            }
            slot.pageProxy = page;
          }

          const activeScale = pdfViewerState.fitScale * pdfViewerState.zoomMultiplier;
          const baseVp = page.getViewport({ scale: 1 });
          if (
            !slot.knownDimensions ||
            Math.abs(baseVp.width - slot.baseWidth) > 0.5 ||
            Math.abs(baseVp.height - slot.baseHeight) > 0.5
          ) {
            slot.baseWidth = baseVp.width;
            slot.baseHeight = baseVp.height;
            slot.knownDimensions = true;
          }

          const viewport = page.getViewport({ scale: activeScale });
          const cssWidth = Math.max(1, Math.floor(viewport.width));
          const cssHeight = Math.max(1, Math.floor(viewport.height));
          slot.slotEl.style.width = cssWidth + 'px';
          slot.slotEl.style.height = cssHeight + 'px';

          let dpr = Math.min(window.devicePixelRatio || 1, 2);
          const totalPixels = cssWidth * dpr * cssHeight * dpr;
          if (totalPixels > PDF_MAX_CANVAS_PIXELS) {
            dpr = Math.max(1, Math.sqrt(PDF_MAX_CANVAS_PIXELS / (cssWidth * cssHeight)));
          }

          if (slot.renderTask) {
            try { slot.renderTask.cancel(); } catch (_) {}
            slot.renderTask = null;
          }
          if (slot.canvas) {
            slot.canvas.width = 0;
            slot.canvas.height = 0;
            if (slot.canvas.parentNode) slot.canvas.parentNode.removeChild(slot.canvas);
            slot.canvas = null;
          }

          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.floor(viewport.width * dpr));
          canvas.height = Math.max(1, Math.floor(viewport.height * dpr));
          canvas.style.width = cssWidth + 'px';
          canvas.style.height = cssHeight + 'px';

          slot.canvas = canvas;
          slot.slotEl.classList.remove('is-rendered');
          slot.slotEl.appendChild(canvas);

          const renderParams = dpr !== 1
            ? { canvas: canvas, viewport: viewport, transform: [dpr, 0, 0, dpr, 0, 0] }
            : { canvas: canvas, viewport: viewport };

          const renderTask = page.render(renderParams);
          slot.renderTask = renderTask;

          await renderTask.promise;

          if (slot.renderTask === renderTask) {
            slot.renderTask = null;
          }
          if (!pdfViewerState.isOpen || epoch !== pdfViewerState.renderEpoch || !slot.isNear) {
            disposeSlotCanvas(slot);
            return;
          }

          slot.renderedEpoch = epoch;
          slot.slotEl.classList.add('is-rendered');
        } catch (err) {
          if (err && err.name === 'RenderingCancelledException') {
            return;
          }
          disposeSlotCanvas(slot);
        } finally {
          slot.isRendering = false;
          if (pdfViewerState.isOpen && epoch === pdfViewerState.renderEpoch) {
            scheduleNearPageRenders();
          }
        }
      }

      function applyPdfZoom(nextMultiplier, isFitMode) {
        if (!pdfViewerState.isOpen || !pdfViewerState.pdfDoc || pdfViewerState.pages.length === 0) return;
        const scrollEl = $('pdf-viewer-scroll');
        const clamped = Math.round(Math.min(PDF_MAX_ZOOM, Math.max(PDF_MIN_ZOOM, nextMultiplier)) * 100) / 100;

        const prevScrollH = Math.max(1, scrollEl.scrollHeight);
        const prevScrollW = Math.max(1, scrollEl.scrollWidth);
        const centerRatioY = (scrollEl.scrollTop + scrollEl.clientHeight / 2) / prevScrollH;
        const centerRatioX = (scrollEl.scrollLeft + scrollEl.clientWidth / 2) / prevScrollW;

        pdfViewerState.zoomMultiplier = clamped;
        pdfViewerState.isFitWidth = Boolean(isFitMode);
        pdfViewerState.renderEpoch += 1;

        cancelAllPdfSlotRenders();
        if (isFitMode) {
          pdfViewerState.fitScale = computeFitWidthScale(pdfViewerState.pages[0].baseWidth);
        }

        const activeScale = pdfViewerState.fitScale * pdfViewerState.zoomMultiplier;
        pdfViewerState.pages.forEach(function (slot) {
          disposeSlotCanvas(slot);
          slot.slotEl.style.width = Math.max(1, Math.floor(slot.baseWidth * activeScale)) + 'px';
          slot.slotEl.style.height = Math.max(1, Math.floor(slot.baseHeight * activeScale)) + 'px';
        });

        updatePdfZoomControlsUI();

        scrollEl.scrollTop = Math.max(0, centerRatioY * scrollEl.scrollHeight - scrollEl.clientHeight / 2);
        scrollEl.scrollLeft = Math.max(0, centerRatioX * scrollEl.scrollWidth - scrollEl.clientWidth / 2);

        updateNearSlotsFromBoundingRects();
        updatePdfCurrentPageIndicator();
        scheduleNearPageRenders();
      }

      function setupPdfDocumentObservers() {
        const scrollEl = $('pdf-viewer-scroll');
        if (pdfViewerState.observer) {
          try { pdfViewerState.observer.disconnect(); } catch (_) {}
          pdfViewerState.observer = null;
        }

        if ('IntersectionObserver' in window) {
          const observer = new IntersectionObserver(function (entries) {
            if (!pdfViewerState.isOpen) return;
            entries.forEach(function (entry) {
              const pageNum = Number(entry.target.getAttribute('data-page-num'));
              const slot = pdfViewerState.pages[pageNum - 1];
              if (!slot) return;
              slot.isNear = entry.isIntersecting;
              if (!entry.isIntersecting) {
                disposeSlotCanvas(slot);
              }
            });
            scheduleNearPageRenders();
          }, {
            root: scrollEl,
            rootMargin: '650px 0px',
            threshold: 0
          });

          pdfViewerState.pages.forEach(function (slot) {
            observer.observe(slot.slotEl);
          });
          pdfViewerState.observer = observer;
        } else {
          pdfViewerState.pages.forEach(function (slot) { slot.isNear = true; });
        }

        pdfViewerState.lastObservedWidth = scrollEl.clientWidth;
        const handleWidthResize = function () {
          if (!pdfViewerState.isOpen || !pdfViewerState.pdfDoc || !pdfViewerState.isFitWidth) return;
          const curW = scrollEl.clientWidth;
          if (!curW || Math.abs(curW - pdfViewerState.lastObservedWidth) <= 2) return;
          pdfViewerState.lastObservedWidth = curW;
          applyPdfZoom(1, true);
        };

        if ('ResizeObserver' in window) {
          const ro = new ResizeObserver(function () {
            if (pdfViewerState.resizeTimer) window.clearTimeout(pdfViewerState.resizeTimer);
            pdfViewerState.resizeTimer = window.setTimeout(handleWidthResize, 120);
          });
          ro.observe(scrollEl);
          pdfViewerState.resizeObserver = ro;
        }
      }

      async function openPdfViewer(record, triggerEl) {
        closeActiveDatePicker({ restoreFocus: false });
        closeFolderModal(false);
        closeFolderDeleteModal('cancel', false);
        closeMoveModal(false);
        closePdfChoiceModal(false);

        const openToken = ++pdfViewerState.openToken;
        pdfViewerState.renderEpoch += 1;

        if (!pdfViewerState.isOpen) {
          pdfViewerState.restoreFocusEl = triggerEl || document.activeElement;
          pdfViewerState.savedScrollY = window.scrollY;
          document.body.classList.add('pdf-viewer-lock');
        } else {
          cleanupPdfViewerResources();
        }

        const sessionId = generateId();
        pdfViewerState.isOpen = true;
        pdfViewerState.sessionId = sessionId;
        pdfViewerState.record = record;

        $('pdf-viewer-title').textContent = record && record.name ? record.name : 'ملف PDF';
        $('pdf-viewer-modal').classList.remove('hidden');

        if (!pdfViewerState.hasHistoryEntry) {
          try {
            window.history.pushState({ pdfViewer: true, pdfViewerId: sessionId }, '');
            pdfViewerState.hasHistoryEntry = true;
          } catch (err) {
            pdfViewerState.hasHistoryEntry = false;
          }
        }

        $('pdf-viewer-close').focus();
        showPdfLoadingState('جاري تجهيز عارض PDF...');

        let pdfjsLib;
        try {
          pdfjsLib = await loadPdfJsLibrary();
        } catch (err) {
          if (!pdfViewerState.isOpen || openToken !== pdfViewerState.openToken) return;
          showPdfErrorState(
            'تعذر تحميل عارض PDF',
            'تأكد من اتصالك بالإنترنت لأول مرة عشان العارض يتحمّل، أو افتح الملف برا الموقع.'
          );
          return;
        }

        if (!pdfViewerState.isOpen || openToken !== pdfViewerState.openToken) return;
        showPdfLoadingState('جاري فتح الملف...');

        let freshRecord;
        let dataBytes;
        try {
          freshRecord = await getFileByIdFromDB(record && record.id, record);
          if (!pdfViewerState.isOpen || openToken !== pdfViewerState.openToken) return;
          if (!freshRecord || !(freshRecord.blob instanceof Blob)) {
            throw new Error('Missing PDF blob');
          }
          pdfViewerState.record = freshRecord;
          const buf = await freshRecord.blob.arrayBuffer();
          if (!pdfViewerState.isOpen || openToken !== pdfViewerState.openToken) return;
          if (!buf || buf.byteLength === 0) {
            throw new Error('Empty PDF buffer');
          }
          dataBytes = new Uint8Array(buf);
        } catch (err) {
          if (!pdfViewerState.isOpen || openToken !== pdfViewerState.openToken) return;
          showPdfErrorState(
            'تعذر قراءة ملف PDF',
            'حصلت مشكلة أثناء قراءة الملف. تقدر تجرب تفتحه برا الموقع.'
          );
          return;
        }

        let loadingTask;
        try {
          loadingTask = pdfjsLib.getDocument({
            data: dataBytes,
            verbosity: pdfjsLib.VerbosityLevel ? pdfjsLib.VerbosityLevel.ERRORS : 0
          });
          pdfViewerState.loadingTask = loadingTask;

          loadingTask.onPassword = function (updatePassword, reason) {
            if (!pdfViewerState.isOpen || openToken !== pdfViewerState.openToken) return;
            const isWrong = pdfjsLib.PasswordResponses
              ? reason === pdfjsLib.PasswordResponses.INCORRECT_PASSWORD
              : reason === 2;
            showPdfPasswordPrompt(isWrong, function (password) {
              if (!pdfViewerState.isOpen || openToken !== pdfViewerState.openToken) return;
              showPdfLoadingState('جاري فتح الملف...');
              updatePassword(password);
            });
          };

          const pdfDoc = await loadingTask.promise;
          if (!pdfViewerState.isOpen || openToken !== pdfViewerState.openToken) {
            try { Promise.resolve(loadingTask.destroy()).catch(function () {}); } catch (_) {}
            return;
          }

          if (!pdfDoc || !pdfDoc.numPages || pdfDoc.numPages < 1) {
            throw new Error('Invalid page count');
          }

          pdfViewerState.pdfDoc = pdfDoc;
          const firstPage = await pdfDoc.getPage(1);
          if (!pdfViewerState.isOpen || openToken !== pdfViewerState.openToken) return;

          const baseVp1 = firstPage.getViewport({ scale: 1 });
          const scrollEl = $('pdf-viewer-scroll');
          const stateEl = $('pdf-viewer-state');
          const pagesWrap = $('pdf-viewer-pages');

          stateEl.classList.add('hidden');
          stateEl.textContent = '';
          scrollEl.classList.remove('hidden');

          pdfViewerState.zoomMultiplier = 1;
          pdfViewerState.isFitWidth = true;
          pdfViewerState.fitScale = computeFitWidthScale(baseVp1.width);
          pdfViewerState.currentPageNum = 1;

          const activeScale = pdfViewerState.fitScale * pdfViewerState.zoomMultiplier;
          const defaultW = Math.max(1, Math.floor(baseVp1.width * activeScale));
          const defaultH = Math.max(1, Math.floor(baseVp1.height * activeScale));

          const slots = [];
          const frag = document.createDocumentFragment();
          for (let i = 1; i <= pdfDoc.numPages; i += 1) {
            const slotEl = createEl('div', 'pdf-page-slot');
            slotEl.setAttribute('data-page-num', String(i));
            slotEl.style.width = defaultW + 'px';
            slotEl.style.height = defaultH + 'px';
            slotEl.appendChild(createEl('span', 'pdf-page-placeholder-num', String(i)));

            frag.appendChild(slotEl);
            slots.push({
              pageNum: i,
              slotEl: slotEl,
              baseWidth: baseVp1.width,
              baseHeight: baseVp1.height,
              knownDimensions: i === 1,
              canvas: null,
              renderTask: null,
              renderedEpoch: -1,
              isNear: false,
              isRendering: false,
              pageProxy: i === 1 ? firstPage : null
            });
          }

          pagesWrap.textContent = '';
          pagesWrap.appendChild(frag);
          scrollEl.scrollTop = 0;
          scrollEl.scrollLeft = 0;

          pdfViewerState.pages = slots;
          updatePdfPageCounterText(1, pdfDoc.numPages);
          updatePdfZoomControlsUI();
          setupPdfDocumentObservers();
          updateNearSlotsFromBoundingRects();
          scheduleNearPageRenders();
        } catch (err) {
          if (!pdfViewerState.isOpen || openToken !== pdfViewerState.openToken) return;
          if (loadingTask) {
            try { Promise.resolve(loadingTask.destroy()).catch(function () {}); } catch (_) {}
          }
          if (pdfViewerState.loadingTask === loadingTask) {
            pdfViewerState.loadingTask = null;
          }
          pdfViewerState.pdfDoc = null;

          const isPasswordErr = Boolean(
            err && (err.name === 'PasswordException' || /password/i.test(String(err.message || '')))
          );
          if (isPasswordErr) {
            showPdfErrorState(
              'الملف محمي بكلمة سر',
              'ماتقدرش تفتح الملف من غير كلمة السر. تقدر تجربه برا الموقع.'
            );
          } else {
            showPdfErrorState(
              'تعذر فتح ملف PDF',
              'ممكن يكون الملف تالف أو مش بصيغة PDF سليمة. تقدر تجربه برا الموقع.'
            );
          }
        }
      }

      function closePdfViewer(opts) {
        const fromPopstate = Boolean(opts && opts.fromPopstate);
        if (!pdfViewerState.isOpen) return;

        const sessionId = pdfViewerState.sessionId;
        const shouldGoBack = !fromPopstate
          && pdfViewerState.hasHistoryEntry
          && window.history
          && window.history.state
          && window.history.state.pdfViewer === true
          && window.history.state.pdfViewerId === sessionId;
        const restoreFocusEl = pdfViewerState.restoreFocusEl;
        const savedScrollY = pdfViewerState.savedScrollY;

        pdfViewerState.isOpen = false;
        pdfViewerState.hasHistoryEntry = false;
        pdfViewerState.sessionId = null;
        pdfViewerState.openToken += 1;
        pdfViewerState.renderEpoch += 1;

        cleanupPdfViewerResources();
        $('pdf-viewer-modal').classList.add('hidden');
        document.body.classList.remove('pdf-viewer-lock');

        if (typeof savedScrollY === 'number' && Math.abs(window.scrollY - savedScrollY) > 1) {
          window.scrollTo({ top: savedScrollY, behavior: 'auto' });
        }

        if (shouldGoBack) {
          try {
            window.history.back();
          } catch (err) {}
        }

        if (restoreFocusEl && document.body.contains(restoreFocusEl)) {
          try { restoreFocusEl.focus({ preventScroll: true }); } catch (err) {
            try { restoreFocusEl.focus(); } catch (_) {}
          }
        }
      }
