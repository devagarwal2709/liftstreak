# LiftStreak • Design direction
Batch A • 18 December 2026 • Proposal for premium-ui • Baseline e77fc0e

## The next set
The public page demonstrates one real training decision. Inside the product, show what is due, what happened last time and one clearly labelled action. Let the saved set become the evidence of progress. Keep the athletic type and charcoal surfaces. Remove competing banners, tiny all-caps labels and repeated borders before introducing new decoration.

## Visual references and composition
1. Use the existing three rising bars as a crop of three steel plates on a rack. Cut the edges at the logo angle, engrave the weights and use a single lime rim. The home mockup shows the framing. These are decorative plates, never a calculated loading recommendation.
2. Use a paper training log as the reference for workouts. Align numbers on the right, keep units in the header, mark completed rows with a check and text, and leave a clear space for the next entry.
3. Use the current weekly plan as a calendar reference. Bring the same day initials, status marks and selected date into Today and History. Never fill gaps in weight records with invented measurements.

## Source of truth
AGENTS.md still describes GymForge and amber. The deployed LiftStreak token sheet and user direction establish lime. Keep src/styles/tokens.css and the current brand. Preserve the other guide constraints, including border-only cards, sticky navigation, dietary restrictions and accessible motion. No change to stored values, authentication, API routes or safety rules.

## System
- Canvas #111314, surface #1C1F21, selected surface #222824, hairline #2C3033. Use #768277 for boundaries that convey input state. No floating shadows. Separate sections with space before adding a card.
- Primary #C6F454 on charcoal or dark text on lime. One dominant action per task. Main text #F0EFED, supporting #A4AAB0. Success #4CAF7D with check and words. Danger #FFA1A1 with a reason. Retain coral on targeted anatomy, existing nutrient colours with labels and chart legends.
- Barlow Condensed 800 for short display headings only. Proposed hero 88/84 desktop, 52/52 phone. Page heading 44/46 and 32/36. Inter 16/24 body and inputs, 14/20 helper, 18/24 section titles. JetBrains Mono for time, counts and weights. Use tabular numerals and reserve timer width. Never shrink names to fit.
- Layout widths 1200 public and navigation, 720 training, 480 forms. Keep wide explorer and library workspaces. Twelve columns on desktop, four on phones. Gutters 16 to 32. Use 4, 8, 12, 16, 24, 32 and 48 spacing. Radius 8 controls, 12 cards, 16 feature scenes. Keep pills for compact filters.
- Navigation stays sticky. Preserve skip link, current page, keyboard focus and contextual Back. New visitors see Home, Plan, Exercises and Nutrition. Returning guests gain Today, Workout and History. Accounts gain Coach. Always keep a direct destination reachable.
- Every control needs idle, focus, active, pending, disabled and failure states as applicable. Minimum touch area 44 square, primary 52 high. Keep 2px lime focus with offset. Error text stays beside its field. Protect typed drafts on failures. Prefer “Log set”, “Save meal”, “Resume workout” over generic labels.

## Motion decisions
- Use the existing timing scale. Instant for input, keyboard navigation, list filtering and numerical entry. 120ms press release, 140ms fade, 200ms panel, 240ms route entry, 320ms single celebration, 600ms maximum decorative sweep. Enter with the existing ease-out, reversible changes with ease-in-out. Cancel an interrupted transition from its current value.
- Remove the combined page and child entrances on daily screens. Keep one transform/opacity owner. Never delay the operation for a visual effect. Do not announce each countdown tick. Respect system and app reduction, hidden tabs, interruption and low-power devices.
- For optional horizontal gestures follow the finger 1:1 after direction lock, leave vertical scrolling and browser-edge navigation alone, and recover on pointer cancellation. Always keep visible buttons. Never require dragging, hovering or swiping to save or delete.
- Homepage sequence only: text and actions visible immediately. From 0 to 240ms seat the first plate, overlap the next two within 600ms. On deliberate preview selection change the day strip. No pinned scroll, autoplay dependency, audio or replay on every Back. At reduced motion render the finished frame.
- Current CSS and React suffice. If a later prototype genuinely needs a timeline, load GSAP only for the public scene, scope to a ref with React cleanup, use labels and matchMedia, revert on unmount. Only consider ScrollTrigger for a one-shot viewport entry. Batch reads before writes. Do not leave will-change on every card.

## Component decisions
Keep Layout, BackLink, PageHeader, Field, Modal, MuscleFigure, MeasurementTrend, the workout queue and motion preference hooks. Refine the Home hero, weekly strip, library filters, timer, active set and inline save state. Replace the cycling promotional action, stacked utility cards and repeated section introductions with stable links, grouped rows and contextual help. No new design framework.

## Cost and delivery
Required software spend ₹0 with the current stack. No new package, paid font, animation subscription, hosting tier or database migration proposed. Optional photography, paid assets and GSAP integration require a separate scope and licence review. No paid tool is necessary for these mockups. Existing service usage limits still apply.
Measured compressed sizes: main 183,750 of 184,320 bytes (570 spare), explorer 3,191 of 6,144, progress 12,352 of 13,312. Reclaim unused styles and split optional features before adding runtime code. Do not raise budgets to pass a check.

## Batches and release gates
B • Foundations. Resolve legacy colour aliases and type hierarchy, align shared controls. Compare gallery, auth and setup at 320, 375, 768 and 1440. No smaller tap targets.
C • Public home. Build the plate composition and stable entry choices. Check six-day setup, log-only route, direct nutrition and reduced-motion first paint.
D • Today and progress. Prioritise resume, next session and recovery. Verify fresh, returning, rest, missed, offline and signed-in data. No private data flash.
E • Training. Move active set and previous result together. Keep edits, timer, accessible muscle list, aliases and offline queue. Verify reconnect saves exactly once.
F • Nutrition and account. Group diary, meal selection, history filters, setup and account panels. Check Indian portions, mixed diets, allergy exclusions, unknown nutrients, consent, reset and destructive confirmations.
G • Motion. Apply only the approved feedback cues. Test interruption, reduced motion, keyboard, touch, focus restoration and real-device scrolling. Record traces before any library decision.
H • Release. Run build, unit, routes, motion, type, contrast, bundle, smoke and stress checks. Require zero audit errors, no serious/critical axe findings and no regression from 14 smoke warnings. Compare screenshots and real-device flows. Review preview before production. No automatic deployment from this document.
