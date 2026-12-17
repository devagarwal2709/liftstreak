# LiftStreak UI reconnaissance

Baseline commit `99b9653`. This inventory measures source occurrences, so a control rendered in a list counts once.

## Runtime and verification

React 18, Vite 7, React Router 7 with BrowserRouter, and npm with package-lock.json. Local Node v26.13.0 and npm 11.20.0. GitHub Actions uses Node 22. Auth and account data providers wrap the app. The production entry registers a service worker. Existing CI runs syntax checks, Vitest, the Vite build, bundle checks and disposable PostgreSQL integration checks. Vercel serves the frontend and API.

## Styling and typography

The app imports one global stylesheet, `src/styles.css`, from `src/main.jsx`. Rules for shared controls, pages, responsive layouts and motion share its cascade. Google Fonts CSS in index.html loads Barlow Condensed (400/600/700/800), Inter (400/500/600) and JetBrains Mono (400/500).

### CSS literal inventory

Counts cover CSS declaration values. Colours include hex and RGB/HSL functions; spacing covers margins, padding and gaps. Literal means a numeric or colour value appears directly in the declaration, including inside clamp().

| Measure | Count |
|---|---:|
| Colour literals, including token definitions | 145 |
| Font-size declarations with literal lengths | 143 |
| Margin, padding or gap declarations with literal lengths | 503 |
| Numeric z-index declarations | 14 |

### Custom properties

Definition and usage lines refer to src/styles.css. Scoped and responsive definitions are included. JS consumers are listed by file.

| Property | Values (definition lines) | CSS usage lines | JSX consumers |
|---|---|---|---|
| `--action-hover` | `#D5FF76` (L7) | 376 | — |
| `--amber` | `#C6F454` (L2) | 6, 20, 28, 29, 33, 42, 53, 56, 58, 70, 84, 90, 93, 99, 104, 105, 107, 111, 116, 122, 128, 130, 133, 136, 143, 147, 149, 150, 156, 164, 169, 177, 189, 204, 207, 239, 242, 260, 278, 281, 330, 352, 355, 372, 383, 384, 387, 395, 491, 498, 535, 542, 588, 594, 595, 601, 602, 627, 639, 715, 736, 743, 772, 777, 783, 793, 795, 810, 819, 873, 878, 901, 906, 924, 937, 956, 957, 958, 965, 966, 1045, 1053, 1056, 1073, 1083, 1084, 1145, 1155, 1192, 1203, 1234, 1252, 1254, 1275, 1284, 1320, 1350, 1415, 1447, 1449, 1456, 1459, 1521, 1525, 1526, 1531, 1546, 1579, 1580, 1625, 1626, 1632, 1665, 1672, 1699, 1700, 1713, 1716, 1738, 1741, 1777, 1779 | src/components/DatedChart.jsx |
| `--amber-dim` | `rgba(198,244,84,.10)` (L2) | 53, 56, 84, 93, 99, 111, 143, 149, 164, 169, 178, 207, 278, 372, 498, 585, 594, 597, 653, 785, 924, 937, 956, 957, 1044, 1053, 1073, 1145, 1203, 1215, 1252, 1415, 1447, 1526, 1593, 1632, 1664, 1700, 1716 | — |
| `--bg` | `#111314` (L2) | 14, 58, 237, 239, 497, 596, 605, 1384, 1638, 1708 | — |
| `--blue` | `#6AB4F5` (L2) | 122, 166, 185, 186, 1109 | — |
| `--blue-dim` | `rgba(106,180,245,.10)` (L2) | 166, 184 | — |
| `--border` | `#2C3033` (L2) | 30, 34, 41, 47, 52, 55, 64, 73, 82, 89, 91, 94, 95, 98, 103, 110, 127, 132, 134, 135, 141, 153, 154, 167, 168, 172, 173, 202, 206, 209, 212, 221, 224, 280, 298, 362, 394, 494, 497, 526, 532, 540, 552, 585, 587, 593, 596, 601, 603, 605, 626, 641, 650, 652, 662, 675, 712, 744, 790, 796, 910, 933, 941, 960, 1038, 1041, 1045, 1068, 1101, 1119, 1162, 1179, 1211, 1232, 1249, 1271, 1318, 1335, 1353, 1364, 1383, 1389, 1417, 1435, 1470, 1472, 1483, 1494, 1497, 1524, 1529, 1534, 1541, 1577, 1578, 1638, 1660, 1662, 1671, 1696, 1711, 1715, 1723, 1736, 1740, 1787, 1788 | — |
| `--control-border` | `#768277` (L5) | 59, 216, 405, 832, 1142, 1196, 1216, 1280, 1290, 1490 | — |
| `--control-height` | `44px` (L5) | 57, 222, 840, 1200, 1223, 1231, 1298, 1361, 1373, 1403, 1438, 1453, 1462, 1474, 1499, 1543, 1548, 1557, 1559 | — |
| `--control-radius` | `9px` (L5) | 57, 833, 1439, 1470 | — |
| `--danger` | `#FFA1A1` (L2) | 87, 180, 379, 1138, 1144, 1562 | — |
| `--danger-action` | `#A42C38` (L7) | 377 | — |
| `--danger-action-hover` | `#B93441` (L7) | 378 | — |
| `--danger-border` | `#A95A62` (L7) | 379, 1137, 1144 | — |
| `--danger-dim` | `rgba(224,90,90,.10)` (L2) | 180, 380, 1144 | — |
| `--ease-out` | `cubic-bezier(.22, 1, .36, 1)` (L233) | 356, 374, 389, 391, 411, 494, 785, 806, 808, 821, 947, 1443, 1535, 1579 | — |
| `--field-bg` | `#151918` (L830) | 844, 877, 912, 954, 1038, 1086, 1108, 1119, 1130, 1177, 1250, 1290, 1318, 1483, 1534 | — |
| `--field-border` | `var(--control-border)` (L832) | 842, 919, 940, 967, 1052, 1086, 1107, 1130, 1153, 1167, 1177 | — |
| `--field-hover` | `#1c221e` (L831) | 870 | — |
| `--field-radius` | `var(--control-radius)` (L833) | 843, 934, 1068, 1086, 1130, 1177, 1201, 1249, 1318 | — |
| `--focus` | `var(--amber)` (L6) | 240, 1562 | — |
| `--font-body` | `'Inter',sans-serif` (L8) | 14 | — |
| `--font-display` | `'Barlow Condensed',sans-serif` (L8) | 18 | — |
| `--font-label` | `'JetBrains Mono',monospace` (L8) | 44, 1142, 1320, 1456, 1480, 1521, 1528, 1531 | — |
| `--green` | `#4CAF7D` (L2) | 104, 122, 137, 144, 147, 151, 157, 165, 181, 543, 625, 1257, 1274 | — |
| `--green-dim` | `rgba(76,175,125,.10)` (L2) | 137, 144, 165, 223, 1522 | — |
| `--gutter` | `24px` (L11) | 39, 215 | — |
| `--max-w` | `720px` (L2) | 35, 39 | — |
| `--measure-dialog` | `480px` (L11) | 402 | — |
| `--measure-form` | `480px` (L11) | 215 | — |
| `--measure-settings` | `960px` (L11) | 1170, 1321 | — |
| `--motion-enter` | `190ms` (L10) | 391, 411, 494, 785, 806, 821, 947, 1443 | — |
| `--motion-progress` | `320ms` (L10) | 389, 1579 | — |
| `--motion-quick` | `140ms` (L10) | 275, 350, 356, 374, 808, 1285, 1535 | — |
| `--purple` | `#B4A8F5` (L2) | 122 | — |
| `--radius` | `12px` (L2) | 52, 64, 82, 89, 91, 94, 95, 98, 134, 172, 178, 184, 202, 209, 212, 223, 299, 348, 406, 458, 494, 532, 626, 650, 744, 790, 796, 911, 954, 960, 962, 963, 967, 970, 987, 988, 1038, 1101, 1196, 1211, 1290, 1353, 1378, 1383, 1435, 1472, 1483, 1491, 1529, 1534, 1541, 1638, 1660, 1782, 1787, 1788 | — |
| `--site-w` | `1200px` (L232) | 246, 291 | — |
| `--size-meta` | `.75rem` (L9) | 44 | — |
| `--size-section` | `1.5rem` (L9) | 414, 1173, 1221, 1406 | — |
| `--size-support` | `.875rem` (L9) | 221, 223, 227, 851 | — |
| `--size-title` | `clamp(2.25rem,5vw,2.75rem)` (L9) | 217, 1171, 1323 | — |
| `--space-1` | `4px` (L4) | 227, 850, 1248, 1253, 1271, 1296, 1311, 1332, 1337, 1366, 1417, 1434, 1479, 1483, 1486, 1488, 1520, 1527, 1599, 1605 | — |
| `--space-2` | `8px` (L4) | 57, 221, 607, 1191, 1194, 1195, 1198, 1201, 1222, 1226, 1231, 1241, 1245, 1249, 1267, 1271, 1280, 1287, 1289, 1294, 1306, 1309, 1316, 1335, 1338, 1356, 1359, 1364, 1373, 1376, 1389, 1417, 1420, 1438, 1453, 1455, 1459, 1465, 1466, 1470, 1472, 1473, 1476, 1478, 1487, 1488, 1490, 1493, 1494, 1498, 1501, 1518, 1530, 1533, 1536, 1538, 1539, 1540, 1541, 1542, 1545, 1551, 1596, 1599, 1603, 1610 | — |
| `--space-3` | `12px` (L4) | 57, 62, 223, 1139, 1172, 1218, 1231, 1241, 1265, 1268, 1276, 1289, 1313, 1318, 1324, 1325, 1329, 1352, 1364, 1401, 1407, 1416, 1421, 1450, 1454, 1460, 1477, 1483, 1485, 1490, 1495, 1508, 1517, 1520, 1529, 1545, 1616 | — |
| `--space-4` | `16px` (L4) | 218, 219, 223, 1206, 1207, 1226, 1268, 1277, 1297, 1352, 1376, 1432, 1438, 1453, 1504, 1516, 1614 | — |
| `--space-6` | `24px` (L4) | 52, 57, 216, 219, 221, 407, 1220, 1322, 1338, 1400, 1401, 1404, 1423, 1432, 1435, 1455, 1516 | — |
| `--space-8` | `32px` (L4) | 216 | — |
| `--success-text` | `#9DE4B9` (L7) | 223, 228, 1463, 1575, 1591, 1668 | — |
| `--surface` | `#1C1F21` (L2) | 52, 59, 73, 82, 89, 91, 95, 98, 105, 110, 134, 168, 172, 202, 206, 209, 362, 386, 390, 494, 532, 790, 792, 796, 961, 967, 1101, 1157, 1196, 1211, 1215, 1283, 1353, 1435, 1470, 1491, 1546, 1610, 1735, 1787, 1788 | — |
| `--surface-2` | `#242729` (L2) | 55, 66, 94, 108, 120, 135, 141, 167, 224, 277, 382, 593, 626, 638, 735, 876, 1624, 1698, 1718 | — |
| `--surface-hover` | `#2B332D` (L6) | 60 | — |
| `--surface-raised` | `#222824` (L6) | 216, 409 | — |
| `--text` | `#F0EFED` (L2) | 14, 24, 37, 59, 89, 95, 202, 277, 280, 337, 371, 408, 587, 599, 605, 652, 781, 845, 877, 1086, 1239, 1242, 1628, 1697, 1712, 1733, 1740 | — |
| `--text-2` | `#A4AAB0` (L2) | 25, 36, 54, 86, 149, 224, 273, 368, 416, 418, 499, 501, 536, 604, 654, 664, 691, 876, 921, 959, 968, 1001, 1051, 1081, 1094, 1120, 1142, 1163, 1166, 1180, 1198, 1237, 1241, 1253, 1256, 1272, 1287, 1319, 1360, 1380, 1418, 1439, 1468, 1500, 1528, 1542, 1663, 1692, 1717, 1746, 1747, 1776, 1780 | — |
| `--text-3` | `#9CA3A9` (L2) | 31, 43, 44, 55, 68, 69, 80, 83, 92, 94, 114, 118, 145, 148, 152, 167, 168, 173, 175, 203, 206, 227, 1624 | — |

## Control and icon inventory

Static JSX opening tags by file. Checkbox and radio counts use literal type attributes. Inline SVGs include functional illustrations and charts, which should stay separate from UI icon replacement.

| File | Buttons | Selects | Inputs | Checkboxes | Radios | Dialogs | Modal uses | SVGs |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| src/components/BarcodeFood.jsx | 1 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| src/components/DatedChart.jsx | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| src/components/DietPlan.jsx | 9 | 4 | 4 | 3 | 0 | 0 | 0 | 0 |
| src/components/ExerciseFrames.jsx | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| src/components/ExercisePreview.jsx | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 |
| src/components/ExerciseStages.jsx | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| src/components/Layout.jsx | 8 | 0 | 0 | 0 | 0 | 0 | 2 | 1 |
| src/components/MakeupChoices.jsx | 3 | 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| src/components/MealDiary.jsx | 19 | 2 | 7 | 0 | 0 | 0 | 1 | 0 |
| src/components/MeasurementTrend.jsx | 1 | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| src/components/Modal.jsx | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 |
| src/components/MuscleMap.jsx | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| src/components/ProfileFields.jsx | 1 | 1 | 5 | 1 | 0 | 0 | 0 | 0 |
| src/components/ProgressCalendar.jsx | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| src/components/ReminderEditor.jsx | 6 | 1 | 2 | 0 | 0 | 0 | 0 | 0 |
| src/components/ShareRecap.jsx | 4 | 0 | 2 | 2 | 0 | 0 | 1 | 0 |
| src/components/TrainingCarousel.jsx | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| src/components/TrainingNotice.jsx | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| src/components/TrainingReview.jsx | 6 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| src/components/TrainingScheduleEditor.jsx | 5 | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| src/components/Video.jsx | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| src/components/ViewStatus.jsx | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| src/components/WeeklyGoal.jsx | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| src/components/WorkoutTools.jsx | 7 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| src/pages/Auth.jsx | 2 | 0 | 3 | 1 | 0 | 0 | 0 | 0 |
| src/pages/BodyProgress.jsx | 6 | 0 | 3 | 1 | 0 | 0 | 1 | 0 |
| src/pages/Coach.jsx | 8 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| src/pages/CustomWorkout.jsx | 41 | 4 | 4 | 0 | 0 | 0 | 3 | 0 |
| src/pages/Exercise.jsx | 3 | 0 | 0 | 0 | 0 | 0 | 1 | 0 |
| src/pages/Exercises.jsx | 11 | 2 | 1 | 0 | 0 | 0 | 0 | 0 |
| src/pages/History.jsx | 8 | 3 | 2 | 0 | 0 | 0 | 0 | 0 |
| src/pages/Home.jsx | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| src/pages/MuscleExplorer.jsx | 15 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| src/pages/Onboarding.jsx | 4 | 3 | 5 | 0 | 0 | 0 | 0 | 0 |
| src/pages/Plan.jsx | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| src/pages/Privacy.jsx | 5 | 0 | 1 | 0 | 0 | 0 | 1 | 0 |
| src/pages/Settings.jsx | 6 | 1 | 1 | 1 | 0 | 0 | 1 | 0 |
| src/pages/Workout.jsx | 23 | 3 | 5 | 0 | 0 | 0 | 2 | 0 |
| **Total** | 221 | 30 | 48 | 9 | 0 | 1 | 13 | 7 |

Modal.jsx wraps native showModal(), supports Escape and initial focus. FormField.jsx pairs labels and inputs. ViewStatus.jsx handles loading, errors and empty states. Layout.jsx owns the header, skip link, focusable main, mobile menu, account menu and footer. Feedback also uses inline alerts and live status regions. There is no shared toast provider or Lucide dependency. Icons include Unicode arrows, stars and inline SVG; public assets include the favicon and anatomy artwork.

## Routes and screenshot baseline

Registered route patterns in src/App.jsx: `/settings`, `/privacy`, `/`, `/home`, `/onboarding`, `/plan`, `/body-progress`, `/history`, `/workout`, `/muscles`, `/exercises`, `/exercises/:slug`, `/nutrition`, `/coach`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `*`.

Page modules: Auth, BodyProgress, Coach, CustomWorkout, Exercise, Exercises, History, Home, MuscleExplorer, Nutrition, Onboarding, Plan, Privacy, Settings, Workout.

The December 5 walkthrough lives in the parent workspace. The capture runners are work/dec5-dec4.mjs, dec5-extra.mjs, dec5-extra2.mjs, dec5-startup.mjs, dec5-offline.mjs and dec5-flow.mjs. They serve dist with a local HTTP API fixture, control Chrome via DevTools, switch the mock account, seed browser storage and wait for visible route states. They cover anonymous visitors, returning guests with browser records, empty and active accounts, consent and import. They also simulate failure, delayed startup and offline recovery. work/walkthrough-dec5-screens contains the scenario manifests and PNGs. The walkthrough PDF contains 114 captures. These scripts and fixtures are outside the Git checkout: CI needs a portable scenario source before migration.

## Sequencing and compatibility

The implementation brief requests strict TypeScript enforcement for new component props. This repository intentionally uses JavaScript/JSX and has no typecheck script or TypeScript config. Decide how to enforce public component contracts before A2; do not silently convert the app or claim a typecheck passed.

The existing route captures and accessibility checks do not implement the specified five-viewport layout audit or its deliberately broken fixtures. Build B1 and record its baseline after A2 and before migrating pages in A3. Existing design notes specify a translucent header and 720px training pages. The new brief calls for an opaque header and explicit app, reading and narrow containers. Use the new brief during migration and review the affected pages at 375 and 1440px.
