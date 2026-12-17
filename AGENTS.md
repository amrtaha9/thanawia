# AGENTS.md — AI Coding Guide for Mozakarty (مذاكرتي)

This file defines the architecture, invariants, conventions, and workflows for AI coding agents working on **Mozakarty (`مذاكرتي`)**, an offline-first PWA study tracker for Egyptian Thanaweya Amma students hosted on GitHub Pages at `https://amrtaha9.github.io/thanawia/`.

Read this entire file before modifying any code.

---

## 1. Project Snapshot & Hard Architecture Constraints

- **Stack:** Vanilla HTML + CSS + JavaScript only. **Zero frameworks, zero bundlers, zero build steps, zero backend/APIs.**
- **Script Loading:** 11 classic `'use strict'` scripts (`app-01-core.js` through `app-11-init.js`) loaded sequentially via `<script defer>` in `index.html`. They share global scope intentionally — do **not** convert them to ES modules or introduce `import`/`export` between them.
- **Flat Root Structure:** Every file lives directly in the repository root. **Never** move assets into `js/`, `css/`, or `icons/` subfolders — `index.html`, `manifest.webmanifest`, and `sw.js` rely on root-level relative paths.
- **UI Language & Direction:** Egyptian colloquial Arabic (`lang="ar"`, `dir="rtl"`), mobile-first (down to `360px`, `viewport-fit=cover`). All new user-facing copy, toasts, labels, and empty states must use natural Egyptian colloquial Arabic matching the existing tone.
- **Self-Hosted / Optional Dependencies Only:**
  - `pdf.min.js` & `pdf.worker.min.js`: PDF.js `6.5.438` (legacy build, ES modules intentionally named `.js` for static-host MIME compatibility), loaded on demand via dynamic `import()`.
  - Google Fonts (`Cairo`, weights 400–800): optional, non-blocking, with system font fallbacks.
  - Do **not** add external CDN libraries, analytics, tracking, or third-party scripts.

---

## 2. Critical Invariants (NEVER Break These)

1. **Zero HTML-String Injection (XSS Rule):**
   - **NEVER** use `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `eval`, or `new Function`.
   - Build all UI using DOM APIs (`createEl`, `textContent`, text nodes, and inline SVG via `createSvgIcon` / `SVG_SHAPES`).
2. **Never Change Storage Identifiers:**
   - `localStorage` keys:
     - `thanwya_study_tracker_v1` (main app state)
     - `thanwya_theme_v1` (`"light"` | `"dark"`)
     - `thanwya_last_backup_v1` (timestamp in ms)
     - `thanwya_pdf_open_mode_v1` (`"ask"` | `"inline"` | `"external"`, default `"inline"`)
     - `thanwya_install_banner_dismissed_v1` (timestamp in ms, 14-day cooldown)
     - `thanwya_auto_review_v1` (`"true"` | `"false"`, default enabled; `"0"` treated as off)
   - `IndexedDB`: `DB_NAME = 'thanwya_study_files_db'`, `DB_VERSION = 1`, `STORE_NAME = 'files'`, `keyPath: 'id'`, index: `'subjectId'`.
   - Changing any of these wipes existing users' data.
3. **Backward Compatibility on Read & Import:**
   - All storage reads (`normalize*` in `app-04-storage.js`) and backup imports (`validateAndParseBackup` in `app-09-settings-backup.js`) must defensively normalize missing/older fields (e.g., missing `dueDate`, `examDate`, `folders`, `schedule`, `reviewsOffered`, legacy unwrapped backups, legacy `dataUrl` files) without crashing.
   - Backup import must **fully validate before mutating any state or IndexedDB data**.
4. **Local Dates Only (Never `toISOString()` for Logic):**
   - Store all dates as plain `YYYY-MM-DD` strings in the device's local time zone.
   - **Never** use `Date.prototype.toISOString()` for task/exam/schedule date logic.
   - **Never** use native `<input type="date">` — always use the custom RTL Arabic date picker (`app-03-dates.js`).
   - Weeks always run **Saturday → Friday** (`السبت` is day 1).
5. **Memory & Render Stability (Files Tab & Previews):**
   - Always revoke `URL.createObjectURL(...)` URLs after use/swap.
   - The Files tab must rebuild off-screen, swap in a single step, preserve scroll position, and guard async renders with a render token to avoid stale overwrites/flicker.
6. **Service Worker Hygiene:**
   - `sw.js` must **never** touch `localStorage` or `IndexedDB`.
   - Whenever you modify `sw.js`, icons, `logo.png`, `manifest.webmanifest`, or PDF.js files — or add/rename root files — **bump `CACHE_VERSION`** in `sw.js` (currently `v3` → `mozakarty-v3`) and keep `APP_SHELL` / `CORE` lists in sync.
   - Do **not** pre-cache `pdf.min.js`, `pdf.worker.min.js`, `README.md`, or `AGENTS.md`.
7. **PDF.js API Specifics:**
   - Use `loadingTask.destroy()` (not `doc.destroy()`), and render with `page.render({ canvas, viewport })`.
   - Keep concurrent renders capped (`PDF_MAX_CONCURRENT_RENDERS = 2`), canvas pixels capped (`PDF_MAX_CANVAS_PIXELS = 16_000_000`), and DPR capped at `2×`.

---

## 3. Repository & Script Map (Load Order Matters)

| File | Responsibility |
|---|---|
| `index.html` | `<head>` meta/icons, early inline anti-FOUC theme script (before `styles.css`), 4 views (`#view-welcome`, `#view-home`, `#view-subject`, `#view-settings`), modals/dialogs, `#toast-container`, storage banner, and ordered `<script defer>` tags |
| `styles.css` | All styles, dark/light tokens, per-subject CSS variables (`--subj-color`, `--subj-accent`, `--subj-soft`, `[data-subject="..."]`), safe-area padding, `:focus-visible`, `prefers-reduced-motion` |
| `app-01-core.js` | Constants/limits, subject catalogue, task types, `WEEKDAYS_SAT_FIRST`, `AUTO_REVIEW_OFFSETS`, `SVG_SHAPES`, `createSvgIcon`, global state vars, `$`/`views`, `createEl` |
| `app-02-ui-helpers.js` | Theme helpers (`getSavedThemePreference`, `applyTheme`, `initThemeSystem`), `initStaticIcons`, `updateSubjectTabLabels`, `generateId`, Object URL revocation, `showToast`, `showStorageWarning`, `formatBytes` |
| `app-03-dates.js` | Local date math/formatting (`toLocalDateStr`, `parseLocalDate`, `normalizeDateString`, `addLocalDays`, `getDaysDiffFromToday`, `formatFullArabicDate`) & custom RTL date picker (`createDatePicker`, `openDatePicker`, `renderDatePickerDialog`) |
| `app-04-storage.js` | Backup timestamps, `requestPersistentStorage`, `getActiveSubjectIds`, `ensureEmptyState`, read-only exam-plan/count helpers (`formatArabicCount`, `getExamPlan`, `getExamPlanTexts`), `localStorage` I/O & `normalize*`, IndexedDB CRUD (`openFilesDB`, `getFilesBySubject`, `saveFileToDB`, `deleteFileFromDB`, `updateFilesFolderInDB`, `replaceAllFilesInDB`), `processImageFile` |
| `app-05-dialogs-pdf.js` | Focus traps, `switchView`, `showConfirmModal`, `openImagePreview`, PDF open-mode (`isPdfRecord`, `getPdfOpenMode`, `openFileRecord`), on-demand PDF.js loader & viewer (`loadPdfJsLibrary`, `openPdfViewer`, `closePdfViewer`) |
| `app-06-tasks-logic.js` | `isAutoReviewEnabled`, `maybeOfferAutoReviews`, `toggleTaskDone`, `generateScheduledTasks` |
| `app-07-screens.js` | Home (`renderHome`, `drawHomeContent`, `renderNearestExamBanner`, `renderTodayTasks`, `renderHomeWeeklySchedule`) & Subject tasks/schedule (`openSubjectPage`, `renderSubjectExamBar`, `renderSubjectExamPlan`, `renderSubjectTasks`, `renderSubjectSchedule`, `buildScheduleEditItem`) |
| `app-08-files.js` | Files tab & 1-level folders UI (`getFileIcon`, `openFolderModal`, `showFolderDeleteDialog`, `openMoveFilesModal`, `buildFileCardsGrid`, `buildFilesTabContent`, `renderSubjectFiles`, `handleFilesUpload`) |
| `app-09-settings-backup.js` | `renderSettings`, Base64 helpers, `handleExportBackup`, `validateAndParseBackup`, `handleImportBackup` |
| `app-10-events-pwa.js` | Event bindings, `initDatePickers`, `initScheduleControls`, PWA install prompt/banner (`initInstallPrompt`, `updateInstallCardUI`, `updateHomeInstallBannerUI`, `dismissInstallBanner`), `registerServiceWorker`, `isEditingInProgress`, `handlePageReturn` |
| `app-11-init.js` | `init()` startup sequence and execution |
| `sw.js` | Service worker: network-first for HTML/CSS/`app-*.js`, stale-while-revalidate for Google Fonts, cache-first for same-origin static assets (including on-demand PDF.js) |
| `manifest.webmanifest` | PWA metadata (`start_url`, `scope`, `id` = `./`, `display: standalone`, icons) |

---

## 4. Data Contracts

### Main State (`localStorage['thanwya_study_tracker_v1']`)
```json
{
  "user": { "name": "string (max 50)", "elective": "biology | math" },
  "subjects": {
    "<subjectId>": {
      "tasks": [
        {
          "id": "string",
          "title": "string (max 160)",
          "type": "lesson | review | exam | homework",
          "done": false,
          "dueDate": "YYYY-MM-DD (optional)",
          "createdAt": 0,
          "reviewsOffered": true
        }
      ],
      "examDate": "YYYY-MM-DD (optional)",
      "folders": [
        { "id": "string", "name": "string (max 40)", "createdAt": 0 }
      ],
      "schedule": [
        {
          "id": "string",
          "title": "string (max 160)",
          "type": "lesson | review | exam | homework",
          "weekdays": [6, 2],
          "startDate": "YYYY-MM-DD",
          "lastGeneratedDate": "YYYY-MM-DD (optional)",
          "createdAt": 0
        }
      ]
    }
  }
}
```

### IndexedDB File Record (`thanwya_study_files_db` → `files`)
```js
{ id, subjectId, name, type, size, uploadedAt, blob, folderId? }
```
- Omitting `folderId` means the file lives in the subject root ("ملفات بدون فولدر").
- If IndexedDB fails/is unavailable, keep files in memory for the session and display the storage warning banner.

### Backup Format (Version 2)
`{ app: "thanwya-tracker", version: 2, exportedAt, data: <Main State>, files?: [ { id, subjectId, name, type, size, uploadedAt, folderId?, base64 } ] }`
- Omit `files` when exporting without attachments. On import, if `files` is absent, leave existing IndexedDB files untouched; if present, replace all existing files.

---

## 5. Key Domain & Behavioral Rules

- **Subjects & Track Switching:**
  - Always 5 active subjects: `arabic`, `english`, `chemistry`, `physics` + either `biology` (`علمي علوم`) or `math` (`علمي رياضة`).
  - Switching tracks hides the inactive elective from Home, totals, Today's tasks, Nearest Exam banner, and Weekly Schedule, **without deleting its data or files** if non-empty. Hidden subject data remains included in backups.
- **Exam Countdown & Daily Study Plan:**
  - Computed on render only (never persisted).
  - Counts **only `lesson` tasks** (including weekly-schedule generated lessons; ignores `review`, `exam`, `homework`).
  - Pace: `Math.ceil(lessonsRemaining / daysLeft)` when `daysLeft > 0`. Special states for `daysLeft === 0`, zero recorded lessons, and all lessons done.
  - Keep `#subject-exam-plan` at a stable min-height so live updates do not shift the tabs below.
- **Auto Reviews (`المراجعات التلقائية`):**
  - Enabled by default. On first completion of a `lesson` task, prompt to create up to 3 `review` tasks at `+1`, `+7`, and `+30` days (`AUTO_REVIEW_OFFSETS`), titled `"مراجعة 1: …"`, `"مراجعة 2: …"`, `"مراجعة 3: …"` (clamped to 160 chars).
  - Always set `reviewsOffered = true` whether accepted or declined so toggling never re-prompts.
  - Exclude any review landing on or after an upcoming `examDate` (`>= today`); if none qualify, skip the prompt. Past exam dates do not block auto reviews.
- **Weekly Schedule (`الجدول الأسبوعي`):**
  - Generates regular tasks with deterministic IDs: `rec_<entryId>_YYYY-MM-DD`, updating `lastGeneratedDate` so deleted generated tasks never reappear.
  - Backfills missed days up to **7 days max** (including today), never before `startDate`.
  - Deleting a schedule entry preserves already-generated tasks.
  - On `handlePageReturn`, sync from `localStorage` and run generation **without** interrupting active inline edits (`isEditingInProgress`) or open modals.
- **Files, Images & Folders:**
  - Single-file max: `10 MB` (`MAX_FILE_BYTES`). Folders: 1 level deep only, unique names per subject (case-insensitive), max `40` chars.
  - Deleting a non-empty folder must default safely to keeping files in root; never auto-delete files on dialog dismiss/Esc.
  - Image upload re-encoding triggers only if `width > 1600px`, `size > ~900 KB`, or SVG → flattens onto white background as JPEG (`quality: 0.8`, `.jpg`) and keeps the re-encoded version only if smaller/resized/SVG.
- **Accessibility & Modal Keyboard Rules:**
  - Interactive controls ≥ `44px` touch target, clear `:focus-visible`, proper ARIA roles (`tablist`/`tab`/`tabpanel`, `checkbox`, `switch`, `progressbar`, `dialog` with `aria-modal`, `aria-live`).
  - Trap `Tab` inside modals and restore focus on close.
  - **Strict `Esc` close priority order:** date picker → PDF choice → PDF viewer → folder delete → folder create/rename → move → confirmation → image preview.
  - Date picker is RTL: **Left Arrow = next day**, **Right Arrow = previous day**.
  - PDF viewer integrates with browser history so Android/browser Back closes the viewer cleanly.

---

## 6. Key Constants (`app-01-core.js`)

| Constant / Limit | Value |
|---|---|
| `MAX_FILE_BYTES` | `10 MB` |
| `IMAGE_MAX_WIDTH` / `IMAGE_JPEG_QUALITY` / threshold | `1600 px` / `0.8` / `~900 KB` |
| `MAX_FOLDER_NAME_LEN` / task title / user name | `40` / `160` / `50` chars |
| `BACKUP_REMINDER_MS` / `INSTALL_BANNER_DISMISS_MS` | `7 days` / `14 days` |
| `AUTO_REVIEW_OFFSETS` | `[1, 7, 30]` days |
| `LARGE_BACKUP_WARN_BYTES` | `12 MB` |
| `PDF_MIN_ZOOM` / `PDF_MAX_ZOOM` / `PDF_ZOOM_STEP` | `0.5` / `3.0` / `0.25` |

If you change a limit constant, also update any Arabic UI string referencing that number (e.g., `"10 ميجابايت"`).

---

## 7. Local Development, Testing & Deployment Checklist

- **Run locally (required for Service Worker & ES module PDF.js — never test via `file://`):**
  ```bash
  python3 -m http.server 8000
  # Open http://localhost:8000
  ```
- **Before finalizing any change, verify:**
  1. No `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `eval`, or `new Function` was introduced.
  2. No `toISOString()` used for calendar date logic; dates stay local `YYYY-MM-DD`.
  3. Storage keys (`thanwya_*`) and IndexedDB name/version (`thanwya_study_files_db` v1) are untouched; older saved data and backups still load cleanly.
  4. Both **light and dark** themes and **360px mobile RTL** layout look clean.
  5. Keyboard navigation, focus return, and `Esc` modal priority still work.
  6. If `sw.js`, icons, manifest, PDF.js, or root script filenames changed: `APP_SHELL`/`CORE` in `sw.js` are updated and `CACHE_VERSION` is bumped.
  7. Any new feature or schema change is reflected in `README.md` and `AGENTS.md`.