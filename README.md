# Mozakarty (مذاكرتي) — Study Tracker for Egyptian Thanaweya Amma

A personal study-tracking web app for Egyptian high-school (Thanaweya Amma) students.
Pick your track, then keep a checklist of **lessons, reviews, exams and homework** for each of your 5 subjects, attach **photos and PDFs** to every subject, and see your progress at a glance.

- **Live site:** https://amrtaha9.github.io/thanawia/
- **No account, no server, no tracking.** Everything is stored inside your own browser.
- **Works offline** after the first visit, and can be **installed like an app** (PWA).
- **Arabic (Egyptian colloquial), right-to-left, mobile-first.**

> This document describes the code as it stands in the repository.
> It is documentation only: this file is not loaded by the app and has no effect on the site, the code, the service worker or the saved data.

---

## Table of contents

1. [At a glance](#1-at-a-glance)
2. [Repository contents](#2-repository-contents)
3. [User guide: every screen and feature](#3-user-guide-every-screen-and-feature)
4. [Subjects and colours](#4-subjects-and-colours)
5. [The date picker](#5-the-date-picker)
6. [Files, images and folders](#6-files-images-and-folders)
7. [The PDF viewer](#7-the-pdf-viewer)
8. [Backup, export and import](#8-backup-export-and-import)
9. [Where the data lives (storage reference)](#9-where-the-data-lives-storage-reference)
10. [Offline mode and installing as an app (PWA)](#10-offline-mode-and-installing-as-an-app-pwa)
11. [Appearance: dark / light mode, fonts, layout](#11-appearance-dark--light-mode-fonts-layout)
12. [Accessibility and keyboard support](#12-accessibility-and-keyboard-support)
13. [Privacy and security](#13-privacy-and-security)
14. [Limits and constants](#14-limits-and-constants)
15. [Message catalogue (what the app says)](#15-message-catalogue-what-the-app-says)
16. [Code structure for maintainers](#16-code-structure-for-maintainers)
17. [Deploying and updating (GitHub Pages)](#17-deploying-and-updating-github-pages)
18. [Common maintenance tasks](#18-common-maintenance-tasks)
19. [Troubleshooting](#19-troubleshooting)
20. [Known limitations](#20-known-limitations)
21. [Third-party software and licences](#21-third-party-software-and-licences)

---

## 1. At a glance

| Topic | Details |
|---|---|
| What it is | A single-page study tracker: tasks per subject, auto reviews, weekly schedule, progress, exam countdowns and daily study plans, file attachments |
| Audience | Egyptian Thanaweya Amma students (science track: "علمي علوم" or "علمي رياضة") |
| Language / direction | Arabic (Egyptian colloquial), `lang="ar"`, `dir="rtl"` |
| Tech | Plain HTML + CSS + JavaScript (`index.html`, `styles.css`, `app-01-core.js`…`app-11-init.js`). No framework, no build step, no backend |
| External runtime dependencies | PDF.js (self-hosted, loaded only when a PDF is opened) and the Cairo font from Google Fonts (optional, falls back to system fonts) |
| Data storage | `localStorage` (tasks, settings) and `IndexedDB` (files) in the user's browser |
| Offline | Yes, via a service worker, after the first online visit |
| Installable | Yes (PWA, `display: standalone`) |
| Subjects | Always 5: Arabic, English, Chemistry, Physics + **either** Biology **or** Mathematics |
| Hosting | GitHub Pages, served from a sub-path (`/thanawia/`) |

---

## 2. Repository contents

All files live in the repository root (flat, no sub-folders). Keep the file names exactly as they are: the app, the manifest and the service worker refer to each other by name.

| File | Size (approx.) | Purpose |
|---|---|---|
| `index.html` | ~33 KB | App HTML, early inline theme script, `<link>` to `styles.css` and `defer` script tags (583 lines) |
| `styles.css` | ~81 KB | All app styles and theme variables (2,867 lines) |
| `app-01-core.js` … `app-11-init.js` | ~228 KB total | 11 classic JS files loaded in order via `defer` |
| `sw.js` | ~5 KB | Service worker: offline support and caching |
| `manifest.webmanifest` | <1 KB | PWA manifest: app name, colours, icons, display mode |
| `pdf.min.js` | ~540 KB | PDF.js 6.5.438 core (legacy build, ES module). Loaded on demand |
| `pdf.worker.min.js` | ~1.3 MB | PDF.js worker. Loaded on demand |
| `pdfjs-LICENSE.txt` | 10 KB | Apache-2.0 licence for PDF.js |
| `logo.png` | ~64 KB | App logo (transparent corners) shown in the header, install banner and welcome screen |
| `favicon.ico`, `favicon-16.png`, `favicon-32.png` | small | Browser tab icons |
| `apple-touch-icon.png` | ~18 KB | iPhone/iPad home-screen icon (180×180, full-bleed) |
| `icon-192.png`, `icon-512.png` | 39 KB / 208 KB | Standard PWA icons |
| `icon-maskable-192.png`, `icon-maskable-512.png` | 26 KB / 103 KB | "Maskable" PWA icons for Android (safe-zone artwork, full-bleed background) |
| `README.md` | — | This document |

Notes:
- `pdf.min.js` and `pdf.worker.min.js` are **ES modules with a `.js` extension** on purpose, so every static host serves them with a JavaScript MIME type.
- The app does **not** reference `README.md`; the service worker does not cache it.

---

## 3. User guide: every screen and feature

The app has four screens: **Welcome**, **Home**, **Subject page**, **Settings**. Only one is visible at a time.

### 3.1 Welcome screen (first visit only)

Shown when no saved data exists in the browser.

- Logo, a badge reading "ثانوية عامة — مصر" and the title "أهلًا بيك في مذاكرتي".
- A short description: record lessons, reviews, exams and files in one place, no internet or account needed.
- **Name** field (required, max 50 characters). Error if empty: "لازم تكتب اسمك عشان نبدأ."
- **Track** choice (required), two large buttons:
  - "علمي علوم" (Biology) → the fifth subject becomes **Biology**.
  - "علمي رياضة" (Mathematics) → the fifth subject becomes **Mathematics**.
  - Error if none chosen: "اختر علمي علوم أو علمي رياضة عشان نجهز لك موادك."
- **"ابدأ" (Start)** button. It creates the empty data set, records "now" as the last-backup time (so the weekly reminder starts counting from today) and opens the Home screen.
- A dark/light toggle is available in the top corner.
- The Welcome screen never appears again once data has been saved.

### 3.2 Home screen

From top to bottom:

1. **Header**
   - Logo + app name "مذاكرتي".
   - **Theme toggle** (sun/moon icon).
   - **Settings** button.
   - Greeting "أهلًا يا *[name]*" with a waving-hand icon, and the line "ركّز على اللي ناقصك وعلّم ✓ على اللي تخلصه".

2. **Install banner** (appears below the header only when installing is relevant and not dismissed, see [section 10.3](#103-the-install-card))
   - Shows the app icon, title "ثبّت مذاكرتي على موبايلك" and a **"ثبّت التطبيق عندك"** button (on supported browsers like Android Chrome), or Safari add-to-home-screen instructions and backup warning on iPhone/iPad.
   - A small **×** button hides the banner for **14 days**.

3. **Backup reminder bar** (appears only when due, see [section 8.4](#84-weekly-backup-reminder))
   - Text "عدّى أسبوع من آخر نسخة احتياطية" and a **"تصدير نسخة"** button that jumps to the backup card in Settings (scrolls to it, highlights it and focuses the export button).

4. **Nearest exam banner ("أقرب امتحان")** (appears only when at least one active subject has an exam date today or in the future)
   - Shows the earliest upcoming exam across the 5 **active** subjects (inactive-track subjects are excluded). If multiple active subjects share the same earliest date, all of them appear in subject-card order.
   - Header shows **"أقرب امتحان"**, the full Arabic exam date, and the countdown pill (**"الامتحان النهارده"** or **"باقي *N* يوم"**).
   - Each clickable row (`button`) displays the subject icon, subject name, and a live daily study plan calculated from `lesson` tasks only (reviews, exams and homework are ignored; generated weekly-schedule `lesson` tasks are included):
     - Exam today (`daysLeft === 0`): *"الامتحان النهارده — بالتوفيق 🍀"* (no daily calculation).
     - No recorded lessons: *"سجّل دروس المادة عشان نحسب لك الخطة اليومية"*.
     - All recorded lessons done: *"خلصت كل الدروس المسجلة 🎯 — ركّز على المراجعة"*.
     - Otherwise (`Math.ceil(lessonsRemaining / daysLeft)` per day): *"محتاج تخلص … في اليوم عشان تلحق"* + *"المتبقي … خلال …"*.
   - Click (or press Enter/Space on) a row to open that subject page. Calculated on render only; nothing extra is saved.

5. **Overall progress card**
   - A **progress ring** with the overall percentage and the caption "الإنجاز". At 0% the ring shows a tiny start dot instead of staying completely grey.
   - Heading "التقدم العام في الـ 5 مواد".
   - Three counters: **إجمالي المهام** (total tasks), **المخلّص** (done), **المتبقي** (remaining).
   - A motivational line that changes with the percentage:

     | Overall progress | Message |
     |---|---|
     | No tasks at all, or 0% | يلا ابدأ بأول درس 💪 |
     | 1–29% | بداية حلوة! كمّل بخطوات ثابتة ✨ |
     | 30–59% | ماشي كويس جدًا — استمر 🚀 |
     | 60–79% | عدّيت النص! عاش يا بطل ⚡ |
     | 80–99% | قربت تخلص 🔥 |
     | 100% | عاش! خلّصت كل المهام المسجلة 🏆 |

   - Only the 5 **active** subjects are counted (see [section 3.7](#37-settings-screen)).

6. **"مهام النهارده" (Today's tasks)**
   - Lists every task, across all 5 subjects, that is **not done** and whose **due date is today or earlier**.
   - Sorted by due date (oldest first), then by creation time.
   - Each row has a checkbox (tick it to complete the task directly from Home, immediately updating the nearest-exam banner and showing "عاش! خلّصت المهمة ✅" — ticking a lesson also offers automatic reviews when enabled), the task title, a link to its subject, a type badge, and a due badge that says either "متأخرة · *date*" (overdue, shown in warning colour) or "النهارده · *date*".
   - A counter pill shows how many tasks are listed.
   - If nothing is due: "يومك رايق! مفيش مهام متأخرة أو معادها النهارده."

7. **"جدول الأسبوع الحالي" (Current weekly schedule)**
   - Displays the current **Saturday–Friday** week with the date range in the header and today's row marked **"النهارده"**.
   - Lists the recurring schedule entries for the 5 **active** subjects on their selected weekdays; clicking any chip opens that subject's **الجدول** tab.
   - If no recurring entries exist across active subjects: *"لسه مفيش مواعيد ثابتة — افتح أي مادة وضيف جدولك من تاب "الجدول"."*

8. **"المواد الدراسية (5 مواد)" (Subject cards)** — one card per subject, in a fixed order (Arabic, English, Chemistry, Physics, then Biology or Mathematics). Each card shows:
   - Subject icon in a coloured circle and the subject name.
   - Percentage done and a progress bar in the subject's colour.
   - If the subject has no tasks: a **"+ ضيف أول مهمة"** button that opens the subject and puts the cursor straight into the "add task" box.
   - Otherwise: "*X* من *Y* مهام خلصت".
   - Pills (shown only when relevant):
     - **Exam countdown** (calendar icon): "باقي *N* يوم", or "الامتحان النهارده" on the day. Hidden once the date has passed.
     - **Remaining exams**: number of tasks of type *exam* that are not done ("باقي امتحان 1", "باقي امتحانين", "باقي 3 امتحانات" … "باقي 11 امتحان").
     - **File count**: 📎 *N* (all files in that subject, including those inside folders).
   - Click (or press Enter/Space on) the card to open the subject.

### 3.3 Subject page

Opened from a subject card. Everything on this page takes on the subject's colour.

1. **Top bar**: "رجوع للرئيسية" (back) button and the theme toggle.
2. **Subject banner**: icon, subject name, a sub-line and the progress percentage with a progress bar.
   - Sub-line: "ابدأ سجل دروسك وامتحاناتك" when the subject is empty, otherwise "خلصت *X* من *Y* مهمة".
3. **Exam date bar** ("تاريخ الامتحان"): pick the date of this subject's exam with the [custom date picker](#5-the-date-picker). Beside it a status appears: "باقي *N* يوم" or "الامتحان النهارده". The same countdown shows on the Home card. A date in the past shows no status.
4. **Daily study plan bar**: appears below the exam date bar while the exam date is today or upcoming (using the same states and daily `lesson` pace shown in the Home nearest-exam banner). Hidden when no valid upcoming exam date is set, uses a fixed minimum height so plan text changes do not shift the tabs below, and updates live whenever the exam date changes or lessons are added, edited, deleted, completed or generated from the weekly schedule.
5. **Three tabs**: "المهام" (Tasks), "الملفات" (Files) and "الجدول" (Weekly Schedule). Each shows a count in brackets when it is not zero, e.g. "المهام (12)".

### 3.4 Tasks tab

**Adding a task**
- A text box (max 160 characters): "اكتب درس، مراجعة، امتحان أو واجب..." and the **"+ إضافة"** button.
- A **type** selector with four buttons: **درس** (lesson, default), **مراجعة** (review), **امتحان** (exam), **واجب** (homework).
- An optional **due date** ("تاريخ المهمة (اختياري)") using the custom date picker.
- Pressing Add shows "تمت إضافة المهمة ✅". An empty title is rejected.

**Filters**: "الكل", "دروس", "مراجعات", "امتحانات", "واجبات", each with a count, e.g. "امتحانات (3)". The selected filter resets to "الكل" each time you open a subject. If a filter has no tasks: "مفيش مهام من النوع ده دلوقتي." with a "عرض كل المهام" button.

**The list**
- Tasks appear in the order they were created (oldest first). There is no manual re-ordering.
- Each task shows: a large **checkbox**, the title, a coloured **type badge**, and (if set) a **due-date badge**:
  - Overdue and not done → "متأخرة · *date*" in warning colour, and the whole task is highlighted.
  - Due today and not done → "النهارده · *date*".
  - Otherwise just the date.
- Ticking the checkbox marks the task done: it is struck through and dimmed, and the checkmark plays a short "pop" animation. Tick it again to undo.
- **Auto reviews (المراجعات التلقائية)**: ticking a **lesson** (`درس`) task done for the first time (when enabled in Settings) asks *"تحب تضيف مراجعات بعد يوم وأسبوع وشهر؟"* using a primary confirmation button ("أيوه، ضيفهم" / "لأ، شكرًا"). Accepting creates up to 3 `review` tasks at **+1**, **+7** and **+30** days from today titled `"مراجعة 1: …"`, `"مراجعة 2: …"`, `"مراجعة 3: …"` (max 160 characters). Whether accepted or declined, `reviewsOffered` is saved on that lesson so unticking and re-ticking it never asks again. If the subject has an upcoming `examDate` (`>= today`), reviews falling on or after the exam date are excluded; if none qualify, no prompt is shown. Past exam dates do not block auto reviews.
- **تعديل (Edit)**: edit title, type and due date in place, then "حفظ" or "إلغاء". Pressing Esc in the title box cancels. Success toast: "تم تعديل المهمة ✅". An empty title is rejected ("اكتب عنوان المهمة الأول").
- **حذف (Delete)**: asks for confirmation ("متأكد إنك عايز تحذف "…"؟") before deleting; toast "تم حذف المهمة".

**Congratulations banner**: when the subject has at least one task and all are done, "عاش! خلّصت كل مهام المادة دي بنجاح!" appears with 🎉.

**Empty state** (no tasks): "مادتك جاهزة! لسه مفيش مهام متسجلة", a hint, and a "+ ضيف أول مهمة" button that focuses the input.

### 3.5 Files tab

Described in detail in [section 6](#6-files-images-and-folders) and [section 7](#7-the-pdf-viewer). In short: upload many photos/files at once, organise them into optional folders, open images in a preview and PDFs in a built-in viewer, download or move files, all stored on your device.

### 3.6 Schedule tab (الجدول الأسبوعي)

Manages recurring weekly entries for the subject (such as fixed classes or weekly reviews):

- **Add entry**: enter a title (max 160 characters), pick a task type (**درس** default, **مراجعة**, **امتحان**, **واجب**), select one or more weekdays ordered **Saturday → Friday** (`السبت` first), and click **"+ إضافة للجدول"**.
- **Automatic daily generation**: on app start, when returning to the page/tab (after reading the latest `localStorage` first without interrupting any active inline edit or open modal), and when adding/editing entries or switching tracks, normal tasks are generated automatically for matching scheduled days:
  - Uses deterministic IDs (`rec_<entryId>_YYYY-MM-DD`) and tracks `lastGeneratedDate` so tasks never duplicate and a deleted generated task never comes back.
  - Missed days are backfilled up to **7 days max** (including today), never before the entry's `startDate`.
- **Edit / Delete**: edit the title, task type or weekdays inline, or delete the schedule entry. Deleting a schedule entry keeps all tasks that were already generated in the Tasks tab.

### 3.7 Settings screen

Opened from the Home header. Sections, in order:

1. **Warning notice**: "البيانات محفوظة على الجهاز ده والمتصفح ده بس…" — data is stored only on this device and browser; clearing browser data or using private browsing loses it; make backups regularly.
2. **Change name** ("تغيير الاسم"): max 50 characters, cannot be empty. Toast "تم تحديث الاسم ✅".
3. **Change track** ("تغيير الشعبة"): switch between **Biology** and **Mathematics** at any time. Toast "تم تغيير الشعبة إلى …".
   - The other subject disappears from Home and from all totals.
   - **Nothing is deleted if the old subject contained data.** Its tasks, exam date, folders and weekly schedule are kept (hidden); its uploaded files also stay in the database. Switching back brings everything back (and generates any pending scheduled tasks for that track). If the old subject was completely empty it is simply discarded.
   - Hidden-subject data is still included in backups.
4. **PDF open mode** ("طريقة فتح ملفات PDF"): three radio options — see [section 7.1](#71-choosing-how-pdfs-open).
5. **Auto reviews** ("المراجعات التلقائية"): toggle switch (enabled by default, `شغالة` / `مقفولة`) controlling whether completing a lesson prompts to add +1/+7/+30 day reviews.
6. **Backup** ("النسخة الاحتياطية"): live stats ("البيانات الحالية: *N* مهمة، و *M* ملف (*size*)"), a size warning when files exceed ~12 MB, the "include images and files" checkbox, and the **Export** / **Import** buttons. See [section 8](#8-backup-export-and-import).
7. **Install card** ("ثبّت مذاكرتي على موبايلك"): appears only when installing is possible and the app is not already installed. See [section 10.3](#103-the-install-card).

The theme toggle is also available in this screen's title row.

---

## 4. Subjects and colours

| Subject | ID | Light-mode colour | Icon |
|---|---|---|---|
| اللغة العربية (Arabic) | `arabic` | Green (`#15803d`) | Open book |
| اللغة الإنجليزية (English) | `english` | Blue (`#1d4ed8`) | Globe |
| الكيمياء (Chemistry) | `chemistry` | Purple (`#7e22ce`) | Flask |
| الفيزياء (Physics) | `physics` | Orange (`#c2410c`) | Lightning bolt |
| الأحياء (Biology) — *track: علمي علوم* | `biology` | Teal (`#0f766e`) | DNA helix |
| الرياضيات (Mathematics) — *track: علمي رياضة* | `math` | Red (`#b91c1c`) | Triangle / geometry |

- The first four are always shown. Exactly one of the last two is shown, depending on the chosen track.
- Each subject has a lighter variant of its colour in dark mode.
- All icons are inline SVG (24×24, consistent stroke) with no external image files.

Task types and their labels:

| ID | Label |
|---|---|
| `lesson` | درس |
| `review` | مراجعة |
| `exam` | امتحان |
| `homework` | واجب |

---

## 5. The date picker

The native browser `<input type="date">` is **not** used. The app has its own Arabic date picker for the three places where a date is entered: the **new task** due date, the **edit task** due date and the subject's **exam date**.

- **Trigger button**: shows the chosen date in Arabic words with Latin digits, e.g. "الأحد 14 ديسمبر 2026", or "اختر التاريخ" when empty. A small **×** button clears it.
- **Calendar**: Arabic month and year heading, previous/next month buttons, weekday names with **Saturday as the first day of the week**. Today is marked; the selected day is highlighted. Days from neighbouring months are shown dimmed and are clickable.
- **Quick choices** above the grid: **النهارده** (today), **بكره** (tomorrow), **بعد أسبوع** (in one week), **بدون تاريخ** (no date).
- **Placement**: on screens narrower than 640 px it opens as a bottom sheet; on larger screens it opens as a pop-over next to the field (flipping above the field if there is no room below).
- **Closing**: tap the backdrop, press Esc, or pick a date.
- **Keyboard**: the calendar is right-to-left, so the **Left arrow moves to the next day** and the **Right arrow to the previous day**; Up/Down move a week back/forward; Home/End jump to the start (Saturday) / end (Friday) of the week; PageUp/PageDown change month; Enter/Space select; Tab stays inside the dialog; Esc closes it.
- **Stored format**: always the plain text `YYYY-MM-DD` in the **device's local time zone** (no time zone shifts, no timestamps).
- **Formatting fallback**: if the browser's Arabic date formatting is unavailable or would produce Arabic-Indic digits, built-in Arabic month and weekday names are used instead.
- "Days left" counts calendar days between today (local midnight) and the target date.

---

## 6. Files, images and folders

### 6.1 Uploading

- Open a subject → **الملفات** tab → upload button. The file picker allows **multiple files at once**.
- Any file type is accepted. **Maximum 10 MB per file.** Files over the limit are skipped and listed in a message: "الملفات دي أكبر من 10 ميجابايت وماتحفظتش: …". Other failures: "تعذر حفظ: …". Success: "تم حفظ *N* ملف/ملفات ✅". While saving, "جاري تجهيز وحفظ الملفات..." is shown.
- If a folder is currently open, new files go **into that folder**; otherwise they are saved in the subject's root ("ملفات بدون فولدر").
- Files belong to a subject; every subject has its own files and its own folders.

### 6.2 Image processing on upload

Images are optimised before saving to keep storage small:

- An image is re-encoded **only if** it is wider than **1600 px**, or larger than about **900 KB**, or is an SVG.
- Re-encoding means: scale down to a maximum width of 1600 px, flatten onto a **white background**, save as **JPEG at quality 0.8**, and rename the file with a `.jpg` extension.
- The re-encoded version is kept only if it is actually better (resized, smaller, or SVG); otherwise the original is stored untouched.
- Consequence: transparent PNGs that get re-encoded lose transparency (white background), and large animated GIFs lose their animation.
- Non-image files (PDF, Word, etc.) are stored byte-for-byte.

### 6.3 The file list

- Subject files tab shows, in order: **Folders** section, then **"ملفات بدون فولدر"** (files not in any folder).
- Files are sorted **newest first** (by upload time). Folders are listed in creation order.
- Each file card shows: a **thumbnail** for images, or a type icon for documents (📕 PDF, 🖼️ image, 📘 Word, 📙 PowerPoint, 📗 Excel, 🎧 audio, 🎬 video, 📦 archive, 📄 anything else), the file name, and "*size* • *upload date*".
- Card actions: **فتح** (open), **تحميل** (download), **نقل** (move), **حذف** (delete, with confirmation), and for PDFs an extra **فتح برا الموقع** (open outside the site).
- Clicking the thumbnail/icon opens the file (see below).
- Empty subject: "لسه مفيش صور أو ملفات مرفوعة للمادة دي." with a hint about uploading blackboard photos and PDFs.

### 6.4 Opening files

| File type | What happens |
|---|---|
| Image | Opens in an in-app **preview** window with **تحميل** (download), **فتح في تبويب جديد** (open in new tab) and **إغلاق** (close) |
| PDF | Depends on the **PDF open mode** setting: built-in viewer, open outside the site, or ask each time (see [section 7](#7-the-pdf-viewer)) |
| Anything else | Opened in a new browser tab (the browser may download it instead). If pop-ups are blocked: "المتصفح منع فتح تبويب جديد — تقدر تضغط "تحميل" لفتح الملف." |

### 6.5 Folders (optional)

Folders are completely optional. If you never create one, the Files tab behaves like a simple list (with a small tip, "تقدر تنظّم ملفاتك في فولدرات", shown while no folder exists).

- **Create**: "+ فولدر جديد". Choose any name (max **40 characters**), e.g. "باب الكهربية" or "الدرس الثالث".
  - Names must not be empty and must be **unique within the subject** (case-insensitive): "في فولدر بنفس الاسم بالفعل في المادة دي."
- **Open**: click a folder card (shows its name and file count: "فاضي", "ملف 1", "ملفين", "3 ملفات" … "11 ملف"). A breadcrumb shows "الملفات ‹ *folder name*" with a **"رجوع للملفات"** button.
- **Rename**: "تعديل" on the folder card.
- **Delete**: "حذف" opens a dialog that names the folder and asks what to do with its files:
  - **"احذف الفولدر وسيب الملفات"** (default, safe): files move back to "ملفات بدون فولدر" and are **not** deleted.
  - **"احذف الفولدر مع الملفات (*N*)"** (red): deletes the folder and all its files. "لا يمكن التراجع عن ده".
  - **"إلغاء"**.
  - An empty folder gets a simple "حذف / إلغاء" confirmation.
  - Nothing is chosen automatically: closing the dialog (Esc or backdrop) cancels.
- **Move files**: use "نقل" on a single file, or turn on **"تحديد لنقل جماعي"** (bulk select mode), tick several files (or "تحديد الكل"), then **"نقل المحدد (*N*)"**. The destination list shows every folder with its file count, "بدون فولدر" for the root, the current location marked "المكان الحالي", and **"+ فولدر جديد…"** to create a folder and move into it in one step.
- Folders are one level deep (no folders inside folders).

### 6.6 Smooth list refreshes

The file list is rebuilt off-screen and swapped in one step, and the page scroll position is saved and restored, so pressing buttons low on a long page no longer jumps back to the top. Thumbnail object-URLs are released after each swap.

---

## 7. The PDF viewer

PDFs can be read **inside the app** with a built-in viewer powered by PDF.js, or opened **outside** the app. The user decides.

### 7.1 Choosing how PDFs open

In **Settings → طريقة فتح ملفات PDF**:

| Option | Behaviour |
|---|---|
| **اسألني كل مرة** (Ask me every time) | A dialog offers "جوه الموقع" or "برا الموقع", plus a checkbox **"افتكر اختياري"** that saves the choice as the new setting |
| **جوه الموقع** (Inside the site) — *default* | PDFs open in the built-in full-screen viewer |
| **برا الموقع** (Outside the site) | PDFs open in a new browser tab / the device's own viewer |

Whatever the setting, every PDF card has an always-available **"فتح برا الموقع"** button, and the viewer toolbar has one too, so you are never locked in.

### 7.2 Viewer features

- Full-screen overlay with a top bar: **close (×)**, file name, **page counter** ("صفحة *X* من *Y*"), **zoom out / zoom in** buttons with a zoom label, **"ملاءمة العرض"** (fit width), **download**, and **open outside the site**.
- Pages are drawn one under another in a scrollable area. Opens at **fit-width**.
- Zoom range is **50%–300%** relative to fit-width, in **25%** steps. Page width changes (rotating the phone, resizing the window) re-fit the pages.
- **Lazy rendering:** only pages near the screen are drawn (at most 2 at a time); pages far away release their canvas to save memory. Rendering density is capped at 2× the device pixel ratio and a canvas never exceeds 16 million pixels.
- **Password-protected PDFs:** the viewer asks for the password ("الملف محمي بكلمة سر"), reports a wrong password ("كلمة السر غير صحيحة، جرّب تاني."), and offers to open the file outside the site instead.
- **Errors** show a clear message with an "open outside" button: library could not load ("تعذر تحميل عارض PDF" — usually because the very first open happened offline) or the file is damaged ("تعذر فتح ملف PDF").
- **Android Back button / browser Back:** closes the viewer instead of leaving the app. Closing with × or Esc also keeps the browser history consistent. Esc closes the viewer on desktop.
- Pages are plain images of the document: there is **no text selection or in-document search**.

### 7.3 How the library is loaded

- `pdf.min.js` is imported with a dynamic `import()` the first time a PDF is opened in the viewer; the worker file `pdf.worker.min.js` is set as `GlobalWorkerOptions.workerSrc`.
- Both files are served from the same site and are cached by the service worker after the first use, so the viewer then works offline.
- The optional PDF.js renderer worker is not used.

---

## 8. Backup, export and import

Because data lives only in the browser, **backups are the safety net**.

### 8.1 Export

Settings → **تصدير نسخة احتياطية**.
- Downloads a file named `thanwya-backup-YYYY-MM-DD.json`.
- The checkbox **"تضمين الصور والملفات في النسخة الاحتياطية (JSON)"** (on by default) decides whether files are included. Files are embedded as Base64, so the JSON is roughly one third larger than the files themselves.
- A size alert appears when stored files exceed about **12 MB**.
- After exporting, the "last backup" time is updated and the Home reminder is hidden.

### 8.2 Import

Settings → **استيراد نسخة احتياطية** → choose a `.json` file.
- The file is **fully validated before anything is changed** (see below). Invalid files are rejected with a message ("ملف النسخة الاحتياطية غير صالح: …") and nothing is touched.
- A confirmation dialog states whose data will be restored and how many files, and warns that **current data will be replaced**.
- If the backup contains files, **all current files are replaced** by the backed-up files. If the backup has no files, existing files are left untouched ("بدون تغيير الملفات الحالية").

### 8.3 Backup file format (version 2)

```json
{
  "app": "thanwya-tracker",
  "version": 2,
  "exportedAt": "2026-12-13T10:15:30.000Z",
  "data": {
    "user": { "name": "Amr", "elective": "math" },
    "subjects": {
      "arabic": {
        "tasks": [
          { "id": "id_lq2x_ab12cd34", "title": "قصيدة البردة", "type": "lesson",
            "done": false, "createdAt": 1797000000000, "dueDate": "2026-12-20",
            "reviewsOffered": true }
        ],
        "folders": [
          { "id": "id_lq2y_ef56gh78", "name": "النحو", "createdAt": 1797000100000 }
        ],
        "schedule": [
          { "id": "id_lq2z_mn12op34", "title": "حصة نحو", "type": "lesson",
            "weekdays": [6, 2], "startDate": "2026-12-12",
            "lastGeneratedDate": "2026-12-15", "createdAt": 1797000150000 }
        ],
        "examDate": "2027-01-15"
      },
      "english": { "tasks": [], "folders": [], "schedule": [] },
      "chemistry": { "tasks": [], "folders": [], "schedule": [] },
      "physics": { "tasks": [], "folders": [], "schedule": [] },
      "math": { "tasks": [], "folders": [], "schedule": [] }
    }
  },
  "files": [
    { "id": "id_lq2z_ij90kl12", "subjectId": "arabic", "name": "lesson1.jpg",
      "type": "image/jpeg", "size": 183204, "uploadedAt": 1797000200000,
      "folderId": "id_lq2y_ef56gh78", "base64": "…" }
  ]
}
```

- `dueDate`, `examDate`, `folderId` and `reviewsOffered` (when `true`) are written only when set.
- `files` is present only when "include files" was ticked.

### 8.4 Weekly backup reminder

- The Home screen shows the reminder bar when **more than 7 days** have passed since the last backup.
- "Last backup" is the time of the last export. If the user has never exported, it is the moment the profile was created (Welcome screen).
- If no last-backup time is stored at all (for example data created before the reminder existed), the reminder appears when the oldest task is more than 7 days old; otherwise the 7-day clock simply starts now.
- Once a last-backup time exists, the reminder appears whenever it is older than 7 days.

### 8.5 Import validation rules

A backup is accepted only if all of these hold (otherwise import stops with a specific message):

- It is valid JSON and a JSON object. Both the current wrapped format (`data` object) and the older unwrapped format are accepted.
- `user.name` is a non-empty string; `user.elective` is `biology` or `math`; `subjects` is an object.
- The four core subjects and the chosen track subject each exist and have a `tasks` array.
- Every task has a non-empty title, a valid `type` and a boolean `done`. Titles are trimmed to 160 characters; invalid dates are dropped; missing ids are generated; `reviewsOffered: true` is preserved when present.
- `folders`, when present, must be an array of objects with non-empty names; case-insensitive duplicate names are skipped.
- `schedule`, when present, must be an array of objects with non-empty titles, valid `type`, and valid `weekdays` (integers `0..6`); older backups without `schedule` default to `[]`.
- `files`, when present, must be an array; each entry needs a name, a valid `subjectId` and Base64 content (the legacy `dataUrl` field is also understood). A `folderId` that does not exist is ignored (the file goes to the root).
- The user name is trimmed to 50 characters.

---

## 9. Where the data lives (storage reference)

### 9.1 localStorage keys

| Key | Content |
|---|---|
| `thanwya_study_tracker_v1` | Main data: user (name, track), and for each subject its tasks, folders, schedule and exam date |
| `thanwya_theme_v1` | `"light"` or `"dark"` — only present after the user picks a theme manually |
| `thanwya_last_backup_v1` | Timestamp (ms) of the last export, or of profile creation |
| `thanwya_pdf_open_mode_v1` | `"ask"`, `"inline"` or `"external"` (default `inline`) |
| `thanwya_install_banner_dismissed_v1` | Timestamp (ms) of when the Home install banner was dismissed (hides it for 14 days) |
| `thanwya_auto_review_v1` | `"true"` or `"false"` (default enabled; `"0"` also treated as off) — controls auto review prompts |

**Main data shape**

```json
{
  "user": { "name": "Amr", "elective": "biology" },
  "subjects": {
    "arabic": {
      "tasks": [ { "id": "…", "title": "…", "type": "lesson|review|exam|homework",
                   "done": false, "dueDate": "YYYY-MM-DD or empty", "createdAt": 0,
                   "reviewsOffered": true } ],
      "examDate": "YYYY-MM-DD or empty",
      "folders": [ { "id": "…", "name": "…", "createdAt": 0 } ],
      "schedule": [ { "id": "…", "title": "…", "type": "lesson|review|exam|homework",
                      "weekdays": [6, 2], "startDate": "YYYY-MM-DD",
                      "lastGeneratedDate": "YYYY-MM-DD or empty", "createdAt": 0 } ]
    }
  }
}
```

On every load the data is validated and normalised (unknown task types become `lesson`, invalid dates are cleared, folder names trimmed to 40 characters, duplicate folder names removed, schedule weekdays validated `0..6` and sorted Saturday-first, etc.). Data saved by older versions of the app (before due dates, exam dates, folders, `reviewsOffered` or `schedule` existed) loads fine.

### 9.2 IndexedDB

- Database: **`thanwya_study_files_db`**, version **1**.
- Object store: **`files`**, key path `id`, one index `subjectId`.
- Record shape:

```text
{ id, subjectId, name, type, size, uploadedAt, blob, folderId? }
```

- `folderId` is optional (absent = file is in the subject's root). It was added without changing the database version, so older records remain valid.
- If IndexedDB is unavailable (e.g. some private modes) the app keeps files **in memory only** for the current session and warns the user.

### 9.3 Storage health checks

On start the app probes both storages. It shows a banner with a specific message if `localStorage`, `IndexedDB` or both are unavailable, and an error if saving fails ("تعذر الحفظ في المتصفح … اعمل نسخة احتياطية فوراً."). It also asks the browser for **persistent storage** (`navigator.storage.persist()`), which reduces the chance of automatic eviction.

---

## 10. Offline mode and installing as an app (PWA)

### 10.1 Manifest (`manifest.webmanifest`)

| Field | Value |
|---|---|
| `name` | مذاكرتي — متابعة الثانوية العامة |
| `short_name` | مذاكرتي |
| `lang` / `dir` | `ar` / `rtl` |
| `start_url`, `scope`, `id` | `./` (relative to the manifest: `/thanawia/`) |
| `display` | `standalone` |
| `orientation` | `portrait` |
| `background_color` | `#0f172a` |
| `theme_color` | `#3b82f6` |
| `icons` | 192 and 512 px (`any`) + 192 and 512 px (`maskable`), all in the repository root |

Note: because `id` is `./`, the browser resolves the app identity to the site origin root (`https://amrtaha9.github.io/`). This is harmless unless other installable web apps are hosted on the same GitHub Pages domain. If that ever happens, change `id` to `/thanawia/`.

### 10.2 Service worker (`sw.js`)

Cache name: `mozakarty-` + `CACHE_VERSION` (currently **`v3`**). Old `mozakarty-*` caches are deleted when a new version activates.

| Request | Strategy |
|---|---|
| Page navigations, `index.html`, `styles.css`, `app-*.js` | **Network first** (using `cache: 'no-cache'` revalidation), store fresh responses, and fall back to the cache when offline so HTML, CSS and JS stay in sync |
| Google Fonts (`fonts.googleapis.com`, `fonts.gstatic.com`) | Cached after the first load, refreshed in the background |
| Other files from the same site (icons, logo, `pdf.min.js`, `pdf.worker.min.js`, …) | **Cache first**, then network (and stored for next time) |
| Anything else / non-GET | Left alone |

- **Pre-cached at install:**
  - *App shell (`APP_SHELL` — all-or-nothing):* `styles.css` and `app-01-core.js`…`app-11-init.js` (with `cache: 'no-cache'`). If any file fails to download, installation fails so a partial update does not replace a working version.
  - *Static core (`CORE` — best-effort):* `./`, `index.html`, `manifest.webmanifest`, `logo.png`, `favicon.ico`, `favicon-32.png`, `favicon-16.png`, `apple-touch-icon.png`, and the four app icons. If one of them fails to download, installation still succeeds.
- **PDF.js files are not pre-cached**; they are cached the first time a PDF is opened in the viewer while online.
- `skipWaiting()` and `clients.claim()` make a new version take control immediately.
- The service worker **never touches** `localStorage` or `IndexedDB`.
- It is registered after page load, only on `https://` or `localhost`. It does not run when `index.html` is opened directly from disk (`file://`).

**What works offline** (after one online visit): the whole interface, all tasks, dates, weekly schedule generation, folders, images and documents, backups (export/import), and — once a PDF has been opened online at least once — the PDF viewer. **Needs internet:** first-ever visit, receiving app updates, and the Cairo font on the very first load.

### 10.3 The install card

Install prompts appear in two places using the same `beforeinstallprompt` / standalone / iOS detection logic: a **Home install banner** (right under the Home header) and the **install card in Settings**. Both appear only when helpful:
- **Android / desktop Chrome and Edge:** an install button (**"ثبّت التطبيق عندك"** on Home, **"تثبيت التطبيق"** in Settings) that triggers the browser's install prompt (captured from the `beforeinstallprompt` event). After installing: toast "تم تثبيت مذاكرتي على جهازك ✅" and both disappear.
- **iPhone / iPad (Safari):** instructions instead (without an install button) — "اضغط زرار المشاركة ثم إضافة إلى الشاشة الرئيسية".
- **Dismissing on Home:** the **×** button hides the Home banner for 14 days (`thanwya_install_banner_dismissed_v1`), leaving the Settings install card unaffected.
- Hidden when the app already runs as an installed app (`display-mode: standalone` / `navigator.standalone`) or when unsupported, and updated automatically on `beforeinstallprompt`, `appinstalled`, display-mode changes, and returning to Home.
- Both places always carry a warning for iPhone users: data from Safari does **not** move to the installed app automatically — **export a backup before installing and import it afterwards**.

### 10.4 Storage and installed apps

- **Android (Chrome):** the installed app shares the website's storage, so data is the same.
- **iOS:** an app added to the Home Screen can have its **own, separate** storage from Safari. Use export/import to move data.
- Each device and browser keeps its **own** data. To move data to another phone, export on the old one and import on the new one.
- All pages hosted under `amrtaha9.github.io` share one browser "origin", and therefore one storage space (keys here all start with `thanwya_`).

---

## 11. Appearance: dark / light mode, fonts, layout

- **Dark and light themes**, toggled with the sun/moon button (Welcome, Home, Subject and Settings screens).
  - On the first visit the theme follows the device setting (`prefers-color-scheme`) and keeps following it until the user chooses manually. After that the saved choice wins.
  - A tiny script in `<head>` applies the theme before the page is painted, so dark mode does not flash white.
  - The browser's address-bar colour (`theme-color`) switches with the theme.
- **Font:** Cairo (weights 400–800) from Google Fonts, loaded without blocking rendering. Fallback stack: Segoe UI, Tahoma, Arial, sans-serif.
- **Layout:** mobile-first and designed for screens as narrow as 360 px; the viewport uses `viewport-fit=cover` and safe-area padding so content stays clear of notches and system bars. Subject cards use a responsive grid.
- **Colour system:** every subject sets CSS variables (`--subj-color`, `--subj-accent`, `--subj-soft` …) so that the banner, progress bars, badges, tabs, folders and the date picker all pick up the subject's colour automatically, in both themes.
- **Motion:** short transitions and the checkmark "pop"; reduced when the user prefers reduced motion.

---

## 12. Accessibility and keyboard support

- Semantic structure: `section` per screen, headings, labelled forms, `role="tablist"/"tab"/"tabpanel"` for the subject tabs, `role="checkbox"` task toggles with descriptive labels (e.g. "إتمام *task title*"), `role="switch"` for the auto review toggle, `role="progressbar"` on the progress ring and bars, `role="dialog"` with `aria-modal` on every window, `aria-live` regions for toasts, install banner, daily exam plan, page counter and zoom label. More than 60 explicit `aria-label`s.
- Subject cards, nearest-exam rows (native buttons with descriptive `aria-label`s), file thumbnails and folder cards are focusable and respond to Enter/Space.
- Clear visible **focus outlines** (`:focus-visible`) on interactive elements.
- Dialogs keep Tab focus inside them and, where applicable, return focus to the control that opened them; **Esc** closes windows in this priority order: date picker → PDF choice → PDF viewer → folder delete → folder create/rename → move → confirmation → image preview.
- Touch-friendly sizes: main buttons and controls are at least 44 px high.
- `prefers-reduced-motion` is respected.

---

## 13. Privacy and security

- **Nothing leaves the device.** The app makes no API calls, has no analytics, no cookies, no login and no server. The only outside requests are the optional Google Fonts stylesheet/font files.
- **Safe rendering:** user text (names, titles, folder and file names) is always inserted with `textContent` / text nodes. The code contains **no** `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `eval` or `new Function`, which closes the usual XSS routes.
- **Backups are validated** before import and cannot overwrite data if invalid.
- Backup files contain your name, tasks and (optionally) your files **unencrypted**. Keep them private.
- Anyone with access to the device and browser profile can see the data (there is no lock or password).
- Private/incognito browsing, clearing site data, or uninstalling the browser deletes the data. Use backups.

---

## 14. Limits and constants

Defined at the top of `app-01-core.js`:

| Constant | Value | Meaning |
|---|---|---|
| `MAX_FILE_BYTES` | 10 MB | Largest single uploaded file |
| `IMAGE_MAX_WIDTH` | 1600 px | Images wider than this are scaled down |
| `IMAGE_JPEG_QUALITY` | 0.8 | JPEG quality for re-encoded images |
| (image re-encode threshold) | 900 KB | Images larger than this are re-encoded even if narrow |
| `MAX_FOLDER_NAME_LEN` | 40 | Folder name length |
| Task title length | 160 | Characters |
| User name length | 50 | Characters |
| `BACKUP_REMINDER_MS` | 7 days | Delay before the backup reminder appears |
| `INSTALL_BANNER_DISMISS_MS` | 14 days | Duration the dismissed Home install banner stays hidden |
| `AUTO_REVIEW_OFFSETS` | 1, 7, 30 days | Automatic review offsets after completing a lesson |
| Weekly schedule backfill | max 7 days | Maximum missed days backfilled (never before `startDate`) |
| `LARGE_BACKUP_WARN_BYTES` | 12 MB | Total file size that triggers the "large backup" notice |
| `PDF_MIN_ZOOM` / `PDF_MAX_ZOOM` / `PDF_ZOOM_STEP` | 0.5 / 3.0 / 0.25 | PDF viewer zoom range and step |
| `PDF_MAX_CONCURRENT_RENDERS` | 2 | Pages rendered at the same time |
| `PDF_MAX_CANVAS_PIXELS` | 16,000,000 | Maximum canvas size for one rendered page |
| `DB_NAME` / `DB_VERSION` / `STORE_NAME` | `thanwya_study_files_db` / 1 / `files` | IndexedDB identity — **do not change** or existing files will not be found |
| `STORAGE_KEY` | `thanwya_study_tracker_v1` | Main data key — **do not change** |

There is no limit on the number of tasks, folders or files other than the browser's storage quota.

---

## 15. Message catalogue (what the app says)

Selected user-facing messages (Arabic → meaning):

**Confirmations (toasts)**

| Arabic | Meaning |
|---|---|
| عاش! خلّصت المهمة ✅ | Nice! You finished the task (from "Today's tasks") |
| تمت إضافة المهمة ✅ / تم تعديل المهمة ✅ / تم حذف المهمة | Task added / edited / deleted |
| تمت إضافة مراجعة تلقائية ✅ / مراجعتين / 3 مراجعات تلقائية ✅ | Automatic review task(s) created |
| تم تشغيل المراجعات التلقائية ✅ / تم إيقاف المراجعات التلقائية | Auto reviews turned on / off |
| تمت إضافة الموعد للجدول الأسبوعي ✅ / تم تعديل الموعد الأسبوعي / تم حذف الموعد من الجدول | Weekly schedule entry added / edited / deleted |
| تم إنشاء الفولدر ✅ / تم تعديل اسم الفولدر ✅ | Folder created / renamed |
| تم حذف الفولدر وبقيت الملفات في "ملفات بدون فولدر" ✅ | Folder deleted, files kept in the root |
| تم حذف الفولدر وملفاته / تم حذف الفولدر | Folder (and files) deleted / empty folder deleted |
| تم نقل الملف ✅ / تم نقل *N* ملفات ✅ | File(s) moved |
| تم حذف الملف | File deleted |
| تم حفظ *N* ملف ✅ | Files saved |
| تم تحديث الاسم ✅ | Name updated |
| تم تغيير الشعبة إلى … ✅ | Track changed |
| تم تنزيل النسخة الاحتياطية بنجاح ✅ | Backup downloaded |
| تم استيراد النسخة الاحتياطية بنجاح ✅ | Backup imported |
| تم تثبيت مذاكرتي على جهازك ✅ | App installed |

**Errors and warnings**

| Arabic | Meaning |
|---|---|
| الملفات دي أكبر من 10 ميجابايت وماتحفظتش | Files over 10 MB were not saved |
| تعذر حفظ: … | These files could not be saved |
| حصلت مشكلة أثناء حذف الفولدر / نقل الملفات / حذف الملف | A delete or move operation failed |
| حصلت مشكلة أثناء تصدير النسخة الاحتياطية | Export failed |
| ملف النسخة الاحتياطية غير صالح: … | Import rejected, with the reason (for example "الملف مش JSON سليم.") |
| المتصفح منع فتح تبويب جديد | The browser blocked the new tab |
| تعذر فتح الملف | The file could not be opened |
| تنبيه: التخزين في المتصفح … مش شغال | Browser storage unavailable (private mode or restrictions) |
| تنبيه: localStorage مش متاح … / IndexedDB مش متاح … | Only one of the two storages is unavailable |
| تعذر الحفظ في المتصفح … اعمل نسخة احتياطية فوراً. | Saving failed (storage full or blocked) — back up immediately |

**Empty states**

| Arabic | Meaning |
|---|---|
| مادتك جاهزة! لسه مفيش مهام متسجلة | The subject has no tasks yet |
| مفيش مهام من النوع ده دلوقتي | No tasks of the selected type |
| يومك رايق! مفيش مهام متأخرة أو معادها النهارده. | Nothing due today |
| لسه مفيش مواعيد ثابتة — افتح أي مادة وضيف جدولك من تاب "الجدول". | No weekly schedule entries across active subjects |
| مفيش مواعيد ثابتة متسجلة للمادة دي | The subject has no recurring schedule entries yet |
| لسه مفيش صور أو ملفات مرفوعة للمادة دي. | No files in the subject |
| الفولدر ده لسه فاضي. | The folder is empty |

**Nearest exam banner & daily study plan**

| Arabic | Meaning |
|---|---|
| أقرب امتحان | Heading of the Home nearest-exam banner |
| محتاج تخلص … في اليوم عشان تلحق | Daily lesson pace needed before the exam |
| المتبقي … خلال … | Remaining lessons and calendar days left |
| الامتحان النهارده — بالتوفيق 🍀 | Exam day message (`daysLeft === 0`, no calculation) |
| خلصت كل الدروس المسجلة 🎯 — ركّز على المراجعة | All recorded lessons are marked done |
| سجّل دروس المادة عشان نحسب لك الخطة اليومية | Exam date is set, but no lesson tasks exist yet |

---

## 16. Code structure for maintainers

The app is organised across flat root files loaded as classic scripts (no bundler, no ES modules): `index.html` (`<head>` with meta tags, icons, inline early theme script before `<link rel="stylesheet" href="styles.css">`, `<body>` markup for screens and dialogs, then `<script src="app-*.js" defer>` tags in order), `styles.css`, and the 11 `'use strict'` JS files (`app-01-core.js` through `app-11-init.js`).

**Markup (`index.html`)**
- Screens: `#view-welcome`, `#view-home` (including `#home-install-banner`, `#nearest-exam-banner` and `#weekly-schedule-section`), `#view-subject` (including `#subject-exam-plan` and three tabs including `#panel-schedule`), `#view-settings` (including `#auto-review-card` and `#install-app-card`).
- Dialogs: folder create/rename, folder delete, move files, confirmation, image preview, PDF choice, full-screen PDF viewer (`#pdf-viewer-modal`), plus `#toast-container` and the storage banner.

**Script files** (classic scripts loaded in order via `defer`)
- `app-01-core.js`: constants, subject catalogue, task types, `WEEKDAYS_SAT_FIRST`, `AUTO_REVIEW_OFFSETS`, `SVG_SHAPES`, `createSvgIcon`, state variables, `$`/`views`, `createEl`.
- `app-02-ui-helpers.js`: theme helpers (`getSavedThemePreference`, `applyTheme`, `initThemeSystem`), `initStaticIcons`, `updateSubjectTabLabels`, `generateId`, URL revocation, `showToast`, `showStorageWarning`, `formatBytes`.
- `app-03-dates.js`: date formatting/math (`toLocalDateStr`, `parseLocalDate`, `normalizeDateString`, `addLocalDays`, `getDaysDiffFromToday`, `formatFullArabicDate`, …) and the custom date picker (`createDatePicker`, `openDatePicker`, `renderDatePickerDialog`).
- `app-04-storage.js`: backup timestamps & `requestPersistentStorage`, `getActiveSubjectIds`, `ensureEmptyState`, read-only exam-plan & count helpers (`formatArabicCount`, `getExamPlan`, `getExamPlanTexts`), `localStorage` & `normalize*`, IndexedDB helpers (`openFilesDB`, `getFilesBySubject`, `saveFileToDB`, `deleteFileFromDB`, `updateFilesFolderInDB`, `replaceAllFilesInDB`, …), and `processImageFile`.
- `app-05-dialogs-pdf.js`: focus-trap helpers, `switchView`, `showConfirmModal`, image preview (`openImagePreview`), PDF open mode (`isPdfRecord`, `getPdfOpenMode`, `openFileRecord`), PDF.js loader & viewer (`loadPdfJsLibrary`, `openPdfViewer`, `closePdfViewer`).
- `app-06-tasks-logic.js`: `isAutoReviewEnabled`, `maybeOfferAutoReviews`, `toggleTaskDone`, `generateScheduledTasks`.
- `app-07-screens.js`: Home (`renderHome`, `drawHomeContent`, `renderNearestExamBanner`, `renderTodayTasks`, `renderHomeWeeklySchedule`) and Subject tasks/schedule (`openSubjectPage`, `renderSubjectExamBar`, `renderSubjectExamPlan`, `renderSubjectTasks`, `renderSubjectSchedule`, `buildScheduleEditItem`).
- `app-08-files.js`: Files tab & folders UI (`getFileIcon`, `openFolderModal`, `showFolderDeleteDialog`, `openMoveFilesModal`, `buildFileCardsGrid`, `buildFilesTabContent`, `renderSubjectFiles`, `handleFilesUpload`).
- `app-09-settings-backup.js`: `renderSettings`, Base64 helpers, `handleExportBackup`, `validateAndParseBackup`, `handleImportBackup`.
- `app-10-events-pwa.js`: event listeners, `initDatePickers`, `initScheduleControls`, install banner/card (`initInstallPrompt`, `updateInstallCardUI`, `updateHomeInstallBannerUI`, `dismissInstallBanner`), `registerServiceWorker`, `isEditingInProgress`, `handlePageReturn`.
- `app-11-init.js`: `init()` startup and invocation.

**Design rules the code follows**
- Rendering is done with DOM APIs, never HTML strings.
- The Files tab builds its new content off-screen, swaps it in once, and ignores outdated async results (render token), preventing flicker, duplicates and scroll jumps.
- Object URLs created for thumbnails, previews and new tabs are always revoked.
- Storage reads are defensive: bad or old data is normalised instead of crashing.
- Dates are plain `YYYY-MM-DD` strings handled in local time, never via `toISOString()` for logic.

---

## 17. Deploying and updating (GitHub Pages)

The site is published from this repository with GitHub Pages at `https://amrtaha9.github.io/thanawia/`.

**To update the site**
1. In GitHub: **Add file → Upload files** (or edit a file directly), drop the changed files into the repository **root** (including `index.html`, `styles.css`, all `app-*.js`, and `sw.js` together whenever the app shell changes) and commit to the publishing branch.
2. Wait a minute or two for the Pages deployment to finish (see the **Actions** tab). GitHub's CDN may cache files for a few minutes.
3. Open the site. Because the app shell (`index.html`, `styles.css`, `app-*.js`) loads network-first, users receive the new version when they next open the app while online (sometimes after a second open).

**Rules to keep it working**
- Keep file names and the flat structure (no `icons/`, `css/`, or `js/` folder; the HTML, manifest and service worker expect root-level files).
- If you change `sw.js`, icons, `logo.png`, the manifest, or the PDF.js files, **increase `CACHE_VERSION`** in `sw.js` (for example `v3` → `v4`) so users' cached copies are replaced, and keep `APP_SHELL` / `CORE` in `sw.js` in sync if root files are added or renamed.
- Never change the storage identifiers listed in [section 14](#14-limits-and-constants).
- Do not rename the repository without reviewing the manifest and service worker paths and the install: a different URL means a different origin and **empty data** for users.
- Test locally with a tiny web server (the service worker does not run from `file://`):
  `python3 -m http.server 8000` then open `http://localhost:8000`.

---

## 18. Common maintenance tasks

**Change the app name**
Update the Welcome title/header text in `index.html`, the `<title>`, the `apple-mobile-web-app-title` meta tag, and `name`/`short_name` in `manifest.webmanifest`; then bump `CACHE_VERSION`. Installed apps pick up the new name after the browser refreshes the manifest (reinstalling is the surest way).

**Change the logo / icons**
Replace `logo.png`, the favicons, `apple-touch-icon.png` and the four `icon-*.png` files with the same names and sizes (maskable icons need extra padding so the artwork stays inside the central "safe zone"), then bump `CACHE_VERSION`.

**Change limits** (file size, image width, folder name length, backup reminder delay)
Edit the matching constant near the top of `app-01-core.js` (see [section 14](#14-limits-and-constants)). Keep the user-visible texts that mention the limit (for example "10 ميجابايت") in sync.

**Update PDF.js**
Download a new `pdfjs-dist` release (the `legacy/build` files `pdf.min.mjs` and `pdf.worker.min.mjs`), save them as `pdf.min.js` and `pdf.worker.min.js`, replace the licence file if it changed, bump `CACHE_VERSION`, and test opening, zooming and password-protected PDFs. Note: in current PDF.js versions use `loadingTask.destroy()` (the document object has no `destroy()`), and render with `page.render({ canvas, viewport })`.

**Add another subject**
Add it to the subject catalogue and ID lists (`app-01-core.js`), give it an icon in `SVG_SHAPES`, add light and dark colour variables (`[data-subject="…"]`) in `styles.css`, and decide whether it is always shown or tied to a track. Also extend backup validation (`app-09-settings-backup.js`) accordingly.

---

## 19. Troubleshooting

| Problem | Likely cause and fix |
|---|---|
| Data disappeared | Site data/cache was cleared, a different browser/profile/device is being used, a different URL is being used, or private mode. Restore from a backup (Settings → import) |
| Data differs between phone and computer | Storage is per device and browser. Export on one, import on the other |
| Installed app icon does nothing (Android) | Open `chrome://webapks` in Chrome. If **Owning Browser** is empty, the install is not linked to a browser. Use Google Chrome itself, set it as the default browser, update it, uninstall the app completely, then reinstall via ⋮ → **Install app** (not "Add to Home screen") |
| The "Install app" button is missing | Already installed, or the browser/device does not support installing, or the page is not served over HTTPS (or the Home banner was dismissed for 14 days via × — check Settings) |
| New version does not show | Wait a few minutes after publishing, open the app online, close and reopen it. If assets changed, make sure `CACHE_VERSION` was increased |
| PDF will not open in the viewer | If it was the very first PDF and the device was offline, the viewer library could not load: connect once and retry. Otherwise use **فتح برا الموقع** |
| PDF viewer shows blank pages for some files | Very unusual image encodings (e.g. JPEG 2000) may not render. Open the file outside the site |
| Image looks different after upload | Large/oversized images are re-encoded as JPEG (see [6.2](#62-image-processing-on-upload)) |
| "تعذر الحفظ في المتصفح" | Browser storage is full or blocked. Back up immediately and free space |
| Export is slow or huge | Files are embedded as Base64. Untick "include files" for a small data-only backup, or back up files separately |
| Dates look a day off in the backup file name | The backup file name uses the UTC date (see Known limitations). The data itself is unaffected |

---

## 20. Known limitations

- **No sync:** data is not shared between devices; use backups to move it.
- **No account or recovery:** if the data and every backup are lost, they cannot be recovered.
- **No manual task ordering**, no notifications/alarms, no search across tasks or files.
- **PDF viewer:** no text selection, search, bookmarks or annotations; the first use needs internet to cache the viewer library.
- **Image conversion:** re-encoded images become JPEG (transparency and animation are lost).
- **Backup file name** uses the UTC calendar date, so a backup made shortly after midnight in Egypt may carry the previous day's date.
- **Manifest `id`** resolves to the domain root; installable apps on the same GitHub Pages domain could share an app identity.
- The app is a front-end only project: it cannot protect data against anyone with access to the device.

---

## 21. Third-party software and licences

| Component | Version | Licence | Use |
|---|---|---|---|
| [PDF.js](https://mozilla.github.io/pdf.js/) (Mozilla) | 6.5.438 (legacy build) | Apache-2.0 (`pdfjs-LICENSE.txt`) | Rendering PDF pages inside the app |
| [Cairo](https://fonts.google.com/specimen/Cairo) font | via Google Fonts | SIL Open Font License | Arabic UI typeface (optional, falls back to system fonts) |

All other code, the inline SVG icons and the layout are part of this project.
