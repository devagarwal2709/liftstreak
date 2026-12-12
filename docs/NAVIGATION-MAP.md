# LiftStreak navigation map

Generated from the source on the date of this change set (`src/App.jsx`, `src/pages`, `src/components`). Re-generate after routes change.

## Routes

| Path | Screen |
|---|---|
| `/dev/audit-fixtures` | AuditFixtures |
| `/dev/ui` | Gallery |
| `/settings` | Settings |
| `/privacy` | Privacy |
| `/` | Home |
| `/home` | PublicHome |
| `/onboarding` | Onboarding |
| `/plan` | Plan |
| `/body-progress` | BodyProgress |
| `/history` | History |
| `/workout` | Workout |
| `/muscles` | MuscleExplorer |
| `/exercises` | Exercises |
| `/exercises/:slug` | Exercise |
| `/nutrition` | Nutrition |
| `/coach` | Coach |
| `/login` | Auth (login) |
| `/register` | Auth (register) |
| `/forgot-password` | Auth (forgot) |
| `/reset-password` | Auth (reset) |
| `*` | NotFound |

## Links and where they go

Destinations in `{braces}` are computed in code (for example a return path or a plan link).

### CoachLink

| Label | Goes to |
|---|---|
| {children} | `{'/coach?' + params}` |

### DietPlan

| Label | Goes to |
|---|---|
| Edit nutrition preferences | `/onboarding?setup=nutrition` |

### Layout

| Label | Goes to |
|---|---|
| LIFTSTREAK | `{mode === 'new' ? '/home' : '/'}` |
| setMenuOpen(false)}>{label} | `{to}` |
| {accountMenu.current.open = false}}>Settings | `/settings` |
| {accountMenu.current.open = false}}>Privacy and account | `/privacy` |
| Log in → | `{routeWithReturn('/login', pathname + search)}` |
| ← {backLabel} | `{back}` |
| LIFTSTREAK | `/home` |
| Settings | `/settings` |
| Privacy and account | `/privacy` |

### MealDiary

| Label | Goes to |
|---|---|
| Set daily targets | `/onboarding?setup=nutrition` |

### MuscleMap

| Label | Goes to |
|---|---|
| Open on the muscle map | `{'/muscles?muscle=' + filter}` |
| Browse {filter} exercises → | `{'/exercises?' + new URLSearchParams({ muscle: filter }` |

### TrainingCarousel

| Label | Goes to |
|---|---|
| {slide.verb} {slide.title} → | `{slide.to}` |

### TrainingNotice

| Label | Goes to |
|---|---|
| Training reminder · Open workout | `{path}` |
| Review workout | `/plan?review=missed` |

### TrainingReview

| Label | Goes to |
|---|---|
| Set a time for your next workout | `/settings?reminders=1` |
| See what worked last week | `/history` |
| Open your next session | `/workout` |
| Open workout | `{reminderPath}` |
| (runs in code after an action) | `'/workout'` |

### WorkoutTools

| Label | Goes to |
|---|---|
| View in History | `{'/history?' + params}` |

### Auth

| Label | Goes to |
|---|---|
| {destination === '/' ? 'Go to Today' : 'Continue to your pag | `{destination}` |
| privacy notice | `/privacy` |
| Create an account | `{routeWithReturn('/register', destination)}` |
| Forgot password? | `/forgot-password` |
| I already have an account | `{routeWithReturn('/login', destination)}` |
| Back to log in | `/login` |
| Request a new link | `/forgot-password` |
| (runs in code after an action) | `destination, { replace: true }` |

### Coach

| Label | Goes to |
|---|---|
| {source.startsWith('Source: current schedule') ? 'Open plan' | `{source.startsWith('Source: current schedule') ? '/plan' : da}` |
| Log in to use Coach | `{routeWithReturn('/login', '/coach' + (context ? search : '')}` |
| View updated plan | `/plan` |
| {exercise.name} → | `{'/exercises/' + encodeURIComponent(exercise.slug)}` |
| {context.kind === 'change' ? 'Schedule change' : context.slu | `{'/history?' + new URLSearchParams({ date: context.date, ...(}` |

### CustomWorkout

| Label | Goes to |
|---|---|
| View History | `/history` |
| Start from a past workout → | `/history` |
| View guide | `{'/exercises/' + encodeURIComponent(exercise.slug)}` |
| (runs in code after an action) | `location.pathname + location.search, { replace: true }` |

### Exercise

| Label | Goes to |
|---|---|
| Browse the library → | `{library}` |
| Browse exercises for {view.primary[0].toLowerCase()} → | `{'/exercises?muscle=' + encodeURIComponent(view.primary[0].to}` |
| Open the library guide → | `{`/exercises/${encodeURIComponent(actualSlug)}` |
| {label} | `{customWorkout ? workout : '/workout?mode=custom'}` |
| {item.name} {item.equipment && {titleCase(item.equipment)}}  | `{`/exercises/${encodeURIComponent(item.slug)}` |

### Exercises

| Label | Goes to |
|---|---|
| Muscle Target Map → | `/muscles` |
| { if (node) cardLinks.current.set(e.slug, node); else cardLi | `{`/exercises/${encodeURIComponent(e.slug)}` |

### History

| Label | Goes to |
|---|---|
| View personal bests and next target → | `{'/workout?date=' + day.date + '&view=recap'}` |
| Repeat workout | `/workout?mode=custom` |
| Edit this workout | `{'/workout?date='+day.date}` |
| {text} | `{'/history?' + historyParams(params, { view: id }` |
| Open scheduled workout | `{'/workout?date='+entryDate}` |
| Open custom workout | `{'/workout?mode=custom&date='+entryDate}` |
| {openDay === today ? 'Open today’s workout' : 'Preview worko | `{openDay === today ? '/workout' : '/workout?day=' + dayIndex(}` |
| Log a body measurement | `/body-progress` |
| (runs in code after an action) | `'/body-progress?' + historyParams(new URLSearchParams(` |

### Home

| Label | Goes to |
|---|---|
| {action.label} → | `{action.to}` |
| View plan → | `/plan` |
| {label} → | `{to}` |
| Open the public homepage | `/home` |
| public homepage | `/home` |
| Build a workout plan →Get a weekly routine around your sched | `/onboarding` |
| Log a workout →Track the exercises, sets and weights you alr | `{customWorkout}` |
| Build a meal plan → | `/onboarding?setup=nutrition` |
| Log food → | `/nutrition?view=diary` |
| Explore muscles → | `/muscles` |
| Browse exercises → | `/exercises` |

### MuscleExplorer

| Label | Goes to |
|---|---|
| ◈ Muscle Explorer | `{'/muscles?muscle=' + muscle}` |
| ▤ All Exercises | `/exercises` |
| ♡ Favourites | `/exercises?favOnly=1` |
| View all → | `{'/exercises?muscle=' + query}` |
| {item.name}{titleCase(item.equipment // item.category)} | `{'/exercises/' + encodeURIComponent(item.slug)}` |

### Nutrition

| Label | Goes to |
|---|---|
| Edit nutrition settings | `/onboarding?setup=nutrition` |
| Food diary | `{viewLink('diary')}` |
| Meal plan | `{viewLink('plan')}` |
| Nutrition preferences | `/onboarding?setup=nutrition` |
| Set up nutrition | `/onboarding?setup=nutrition` |
| Body progress → | `/body-progress` |

### Onboarding

| Label | Goes to |
|---|---|
| Skip to food diary | `/nutrition?view=diary` |
| (runs in code after an action) | `nutrition ? '/nutrition?view=plan' : '/plan'` |

### Plan

| Label | Goes to |
|---|---|
| Set up your plan | `/onboarding` |
| Settings → | `/settings` |
| {workoutLabel} → | `{workoutLink}` |
| {n ? 'View meal plan' : 'Set up my meals'} | `{n ? '/nutrition?view=plan' : '/onboarding?setup=nutrition'}` |
| {DAYS[index]}{name}{exercises.map(ex => ex.name).join(' · ') | `{index === todayIdx ? '/workout' : '/workout?day=' + index}` |
| Full breakdown → | `/nutrition` |
| Open food diary | `/nutrition` |
| Set up nutrition | `/onboarding?setup=nutrition` |

### Privacy

| Label | Goes to |
|---|---|
| (runs in code after an action) | `returnDestination(params.get('returnTo'` |
| (runs in code after an action) | `'/privacy', { replace: true, state: { deletionNotice: notice` |

### Settings

| Label | Goes to |
|---|---|
| Training preferences | `/onboarding` |
| Nutrition preferences | `/onboarding?setup=nutrition` |
| Edit or reset a dated workout | `/history` |
| Edit or delete a dated body entry | `/body-progress` |
| Open privacy and account | `/privacy` |
| (runs in code after an action) | `'/onboarding?restart=training'` |

### Workout

| Label | Goes to |
|---|---|
| How to → | `{`/exercises/${encodeURIComponent(ex.guide ?? ex.id)}` |
| Custom workout | `/workout?mode=custom` |
| Set up your plan | `/onboarding` |
| Preview {DAYS[next.index]}’s workout → | `{'/workout?day=' + next.index}` |
| Go to today | `/workout` |
| View weekly plan | `/plan` |
| Back to plan | `/plan` |

## Who sees which tabs (Layout.jsx and `src/lib/guestActivity.js`)

| Visitor | Logo goes to | Tabs |
|---|---|---|
| New visitor (not logged in, nothing saved in this browser) | `/home` | Home, Plan, Exercises, Nutrition. The tab for the page you are on is added automatically (for example Workout after Log a workout). |
| Returning guest (not logged in, has a saved profile, workout, diary or body entry) | `/` (Today) | Today, Plan, Workout, History, Exercises, Nutrition. Coach appears only when you are on it, because it needs an account. |
| Logged in | `/` (Today) | Today, Plan, Workout, History, Exercises, Nutrition, Coach |
