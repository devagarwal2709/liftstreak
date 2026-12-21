import { createContext, Fragment, useCallback, useContext, useMemo, useEffect, useState } from 'react'
import { customSessions, combineDays } from './customSessions.js'
import { guestCustom, guestCustomEntries } from './customWorkoutData.js'
import { offlineData, cacheWorkoutProfile, readWorkoutProfile } from './offlineWorkout.js'
import { SPLITS } from '../data.js'
import { librarySlug } from '../data/workoutExercises.js'
import { useAuth } from './AuthProvider.jsx'
import { changeDayDiet, applyMealSwap, dietInputs, generateDiet, weekStart } from './dietPlan.js'
import { guestBehaviour, guestWeekPlan, rememberSchedule } from './guestBehaviour.js'
import { guestBody } from './bodyData.js'
import { guestMeals, accountMeals } from './mealData.js'
import { api } from './api.js'
import { keepAdaptiveMaintenance, NUTRITION_FIELDS, nutritionTargets } from './nutrition.js'
import { fetchExercises } from './library.js'
import { PLAN_VERSION, generatePlan, hasTrainingProfile, legacyWorkout, planInputs, scheduledWorkout, workoutComplete } from './workoutPlan.js'
import { adjustWorkout } from './workoutAdjustments.js'
import { progressWindow, workoutProgress } from './workoutProgress.js'
import {
  browserEntry, dateKey, getBrowserHistory, getBrowserImport, getBrowserWorkoutSessions, getFavourites, getProfile, read, sessionKey, write,
} from './storage.js'

const AccountDataContext = createContext(null)
export const useAccountData = () => useContext(AccountDataContext)

const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')
const emptySet = () => ({ done: false, weight: null, reps: null, rpe: null })

function workoutEntries(prescription, readSet) {
  return Object.fromEntries((prescription?.exercises ?? []).map(ex => [
    ex.id, { sets: Array.from({ length: ex.sets }, (_, i) => readSet(ex.id, i)) },
  ]))
}

function serverWorkout(session, prescription, plan) {
  if (session) prescription = session.prescription ?? legacyWorkout
  const stored = new Map((session?.sets ?? []).map(set => [`${set.exerciseSlug}:${set.setNumber}`, set]))
  return {
    id: session?.id ?? newId(),
    saved: Boolean(session),
    prescription, plan,
    skipped: Boolean(session?.skippedAt),
    endedEarly: Boolean(session?.endedEarlyAt),
    startedAt: session?.startedAt,
    finishedAt: session?.endedEarlyAt ?? session?.finishedAt,
    notes: session?.notes,
    adjustmentVersion: session?.adjustmentVersion ?? 0,
    entries: workoutEntries(prescription, (id, i) => {
      const set = stored.get(`${id}:${i + 1}`)
      return set
        ? { id: set.id, done: set.done, weight: set.weightKg, reps: set.reps, rpe: set.rpe ?? null }
        : { ...emptySet(), id: newId() }
    }),
  }
}

function guestWorkout(saved, fallback, plan) {
  const prescription = saved ? saved.prescription ?? legacyWorkout : fallback
  return { prescription, plan, saved: Boolean(saved), skipped: saved?.skipped ?? false, endedEarly: saved?.endedEarly ?? false, adjustmentVersion: saved?.adjustmentVersion ?? 0,
    startedAt: saved?.startedAt, finishedAt: saved?.finishedAt, notes: saved?.notes,
    entries: workoutEntries(prescription, (id, i) => ({ ...emptySet(), ...browserEntry(saved, id)?.sets?.[i] })),
  }
}

function currentGuestWorkout(date, session) {
  const saved = read(sessionKey(date))
  const current = saved ? guestWorkout(saved) : session
  if (current.adjustmentVersion !== session.adjustmentVersion) {
    throw new Error('Your workout changed in another tab. Reload to get the saved version.')
  }
  return current
}

function saveGuestWorkout(date, session) {
  const { prescription, entries, skipped, endedEarly, adjustmentVersion } = session
  const now = new Date().toISOString()
  const startedAt = session.startedAt ?? now
  const complete = !skipped && (endedEarly || workoutComplete(prescription, (id, set) => entries[id]?.sets[set - 1]?.done))
  const finishedAt = complete ? session.finishedAt ?? now : null
  localStorage.setItem(sessionKey(date), JSON.stringify({
    prescription, entries, skipped, endedEarly, adjustmentVersion, startedAt, finishedAt, notes: session.notes,
  }))
  return { ...session, startedAt, finishedAt }
}

async function ensureAccountWorkout(date, session, owner) {
  if (session.saved) return session
  const { session: started } = await api('POST', '/sessions', { id: session.id, date, planVersion: session.plan.version }, owner)
  if (started.adjustmentVersion !== session.adjustmentVersion ||
    JSON.stringify(started.prescription?.exercises.map(ex => [ex.id, ex.sets])) !==
    JSON.stringify(session.prescription.exercises.map(ex => [ex.id, ex.sets]))) {
    throw new Error('Another tab changed this workout. Reload to get the saved version.')
  }
  return { ...session, id: started.id }
}

function profileView(profile) {
  if (!profile) return null
  const { goal, experience, days, equipment, unit, bodyweightKg, injuries } = profile
  return {
    ...nutritionFields(profile), adaptiveMaintenance: profile.adaptiveMaintenance,
    goal, experience, days, equipment, unit, bodyweightKg, injuries,
    trainingWeekdays: profile.trainingWeekdays, exerciseSwaps: profile.exerciseSwaps,
    bodyweight: unit === 'lbs' ? Number((bodyweightKg * 2.205).toFixed(2)) : bodyweightKg,
    split: SPLITS[days]?.name,
    planStartDate: hasTrainingProfile(profile) ? profile.planStartDate ?? profile.createdAt?.slice(0, 10) : null,
    nutrition: profile.nutritionTarget ?? null,
  }
}

function nutritionFields(profile) {
  return Object.fromEntries(NUTRITION_FIELDS.map(key => [key, profile[key]]))
}

function profileInput(profile) {
  const { goal, experience, days, equipment, unit, bodyweight, bodyweightKg, injuries } = profile
  const kg = bodyweightKg ?? (bodyweight == null ? undefined : unit === 'lbs' ? bodyweight / 2.205 : bodyweight)
  return { ...nutritionFields(profile), goal, experience, days, equipment, unit, bodyweightKg: kg, injuries,
    trainingWeekdays: profile.trainingWeekdays, exerciseSwaps: profile.exerciseSwaps }
}

function listFavourites(favourites, query) {
  return favourites.length
    ? fetchExercises({ ...query, slugs: favourites.join(',') })
    : Promise.resolve({ items: [], total: 0 })
}

const clearedNutritionAnswers = {nutritionMode:'later',nutritionGoal:null,activity:null,dietType:null,cuisine:null,mealsPerDay:null,bodyFatPercent:null}

const guestData = {
  async calendarHistory(from,to) {
    const schedules = read('gf_training_schedules', []).filter(row => row.date <= to)
    return { changes: read('gf_makeup', []).filter(d => d.source >= from && d.source <= to), schedules }
  },
  async resetNutrition() {
    const current=getProfile()
    if(!current) throw new Error('Set up your profile first.')
    return guestData.saveProfile({...current,...clearedNutritionAnswers})
  },
  ...guestCustom,
  ...guestMeals,
  ...guestBody,
  ...guestBehaviour,
  async resetMealPlan(date) {
    if(read('gf_diet_plan')?.week===weekStart(date)) localStorage.removeItem('gf_diet_plan')
  },
  async swapMeal(_profile, date, change) {
    const update = () => {
      const plan = read('gf_diet_plan')
      if (!plan || plan.week !== weekStart(date) || JSON.stringify(plan.inputs) !== JSON.stringify(dietInputs(getProfile()))) {
        throw new Error('Your plan changed. Reload the meal plan.')
      }
      const updated = change.diet ? changeDayDiet(plan,change) : applyMealSwap(plan, change)
      localStorage.setItem('gf_diet_plan', JSON.stringify(updated))
      return updated
    }
    return navigator.locks ? navigator.locks.request('gf_diet_plan', update) : update()
  },
  async dietPlan(profile, date, save) {
    const inputs = dietInputs(profile)
    const week = weekStart(date)
    const existing = read('gf_diet_plan')
    if (existing?.week === week && JSON.stringify(existing.inputs) === JSON.stringify(inputs)) return existing
    if (!save) return null
    const plan = generateDiet(inputs, week)
    localStorage.setItem('gf_diet_plan', JSON.stringify(plan))
    return plan
  },
  async getPlan(profile, favourites) {
    const plan = hasTrainingProfile(profile) ? generatePlan(planInputs(profile, favourites)) : null
    rememberSchedule(plan)
    return plan && guestWeekPlan({...plan,version:JSON.stringify([PLAN_VERSION,planInputs(profile,favourites)])},profile)
  },
  async loadWorkout(date, profile, favourites) {
    const saved = read(sessionKey(date))
    const plan = saved ? null : await guestData.getPlan(profile, favourites)
    return guestWorkout(saved, scheduledWorkout(plan, date), plan)
  },
  async resetWorkout(date,session,count) {
    const current=currentGuestWorkout(date,session)
    if(Object.values(current.entries).reduce((n,ex)=>n+ex.sets.filter(set=>set.done).length,0)!==count)
      throw new Error('The set count changed. Refresh before resetting.')
    const entries=workoutEntries(current.prescription,emptySet)
    return saveGuestWorkout(date,{...current,entries,skipped:false,endedEarly:false,adjustmentVersion:current.adjustmentVersion+1})
  },
  async saveSet(date, session, id, index, values) {
    const current = currentGuestWorkout(date, session)
    const entry = current.entries[id]
    if (current.skipped || current.endedEarly || !entry?.sets[index]) throw new Error('Resume this workout before changing sets.')
    const entries = {
      ...current.entries,
      [id]: { sets: entry.sets.map((set, i) => i === index ? { ...set, ...values } : set) },
    }
    return saveGuestWorkout(date, { ...current, entries })
  },
  async deleteSet(date, session, id, index) {
    return guestData.saveSet(date, session, id, index, emptySet())
  },
  async adjustWorkout(date, session, action, profile) {
    const current = currentGuestWorkout(date, session)
    const sets = Object.entries(current.entries).flatMap(([exerciseSlug, entry]) =>
      entry.sets.map((set, index) => ({ exerciseSlug, setNumber: index + 1, done: set.done })))
    const currentProfile = getProfile() ?? profile
    const adjusted = adjustWorkout(current, sets, action, currentProfile)
    if (adjusted.error) throw new Error(adjusted.error)
    if (adjusted.swapPreference) await guestData.saveProfile({ exerciseSwaps: { ...currentProfile.exerciseSwaps, ...adjusted.swapPreference } })
    return saveGuestWorkout(date, {
      ...current, ...adjusted, adjustmentVersion: current.adjustmentVersion + 1,
      entries: workoutEntries(adjusted.prescription, (id, index) => current.entries[id]?.sets[index] ?? emptySet()),
    })
  },
  async getWorkoutProgress(date, slugs, profile) {
    const sessions = getBrowserWorkoutSessions(date)
    const custom = customSessions(guestCustomEntries()).filter(session => session.date < date)
    const records = [...sessions, ...custom].flatMap(session => session.sets.filter(set => set.done && slugs.includes(set.exerciseSlug)))
    return workoutProgress(slugs, sessions.filter(session => session.date >= progressWindow(date)), records, date, profile?.planStartDate, custom)
  },
  async sessionRange(from, to) { return getBrowserWorkoutSessions().filter(s => s.date >= from && s.date <= to) },
  async history(from, to = from) {
    return combineDays(getBrowserHistory(), customSessions(guestCustomEntries()))
      .filter(session => !from || (session.date >= from && session.date <= to))
  },
  async saveProfile(profile) {
    const previous = getProfile()
    const updated = { injuries: '', ...previous, ...profile }
    if (updated.trainingWeekdays?.length && updated.trainingWeekdays.length !== Number(updated.days)) {
      if (profile.trainingWeekdays) throw new Error('Choose the same number of weekdays as workouts in your plan.')
      updated.trainingWeekdays = []
    }
    updated.adaptiveMaintenance = keepAdaptiveMaintenance(previous, updated)
    const saved = { ...updated, nutrition: nutritionTargets(updated) }
    write('gf_profile', saved)
    return saved
  },
  async saveFavourite(slug, saved) {
    const favourites = getFavourites()
    write('gf_favorites', saved ? [...new Set([...favourites, slug])] : favourites.filter(item => item !== slug))
  },
  searchFavourites: listFavourites,
}

const serverData = {
  calendarHistory:(from,to)=>api('GET','/behaviour/changes?'+new URLSearchParams({from,to,includeSchedule:'1'})),
  async resetNutrition() {
    return profileView((await api('PATCH','/me',clearedNutritionAnswers)).profile)
  },
  resetMealPlan: date=>api('DELETE','/diet-plans/current?date='+date),
  async listCustom(kind, from, to, owner) {
    const query = new URLSearchParams({ kind, ...(from ? { from, to } : {}) })
    return (await api('GET', '/custom-workouts?' + query, undefined, owner)).rows
  },
  editCustom: (row,owner) => api('PATCH','/custom-workouts/'+row.id,row,owner),
  addRoutineExercise: (row, exercise, owner) => api('POST', '/custom-workouts/' + row.id + '/exercises', exercise, owner),
  resetCustom: (date,sessionId,count,owner) => api('POST','/custom-workouts/reset',{date,sessionId,count},owner),
  removeCustom: (row,owner) => api('DELETE','/custom-workouts/'+row.id,undefined,owner),
  saveCustom: (row, owner) => api('POST', '/custom-workouts', row, owner),
  ...accountMeals,
  coaching: (today, zone) => api('GET', '/behaviour?' + new URLSearchParams({ today, zone })),
  weeklyGoal: today => api('GET', '/behaviour/weekly-goal?' + new URLSearchParams({ today })),
  saveWeeklyGoal: days => api('PUT', '/behaviour/weekly-goal', { days }),
  coachAction: (today, zone, _plan, action, date, details) => api('POST', '/behaviour', { today, zone, action, date, ...details }),
  progress: today => api('GET', '/body-progress?today=' + today),
  async measurements(from, to) {
    return (await api('GET', '/body-progress/measurements?' + new URLSearchParams({ from, to }))).rows
  },
  saveMetric: row => api('PUT', '/body-progress', row),
  changeTarget: (today, reset) => api('POST', '/body-progress/target', { today, reset }),
  async swapMeal(_profile, date, change) {
    return (await api('POST', change.diet ? '/diet-plans/day-diet' : '/diet-plans/swap', { ...change, date })).plan
  },
  async dietPlan(_profile, date, save) {
    const result = save ? await api('POST', '/diet-plans/generate', { date }) : await api('GET', '/diet-plans/current?date=' + date)
    return result.plan
  },
  async getPlan(_profile, _favourites, owner) {
    const result = await api('GET', '/plans/current', undefined, owner)
    return result.needsGeneration ? (await api('POST', '/plans/generate', { date: dateKey() }, owner)).plan : result.plan
  },
  async loadWorkout(date, _profile, _favourites, owner) {
    const { sessions } = await api('GET', `/sessions?from=${date}&to=${date}`, undefined, owner)
    if (sessions[0]) return serverWorkout(sessions[0])
    const plan = await serverData.getPlan(undefined, undefined, owner)
    return serverWorkout(null, scheduledWorkout(plan, date), plan)
  },
  async saveSet(date, session, id, index, { done, weight, reps, rpe }, owner) {
    const current = await ensureAccountWorkout(date, session, owner)
    const result = await api('POST', `/sessions/${encodeURIComponent(current.id)}/sets`, {
      id: session.entries[id].sets[index].id,
      exerciseSlug: id, setNumber: index + 1, done, weightKg: weight, reps, rpe,
      adjustmentVersion: current.adjustmentVersion,
    }, owner)
    return serverWorkout(result.session)
  },
  async resetWorkout(date,session,count,owner) {
    const result=await api('POST','/sessions/'+session.id+'/reset',{adjustmentVersion:session.adjustmentVersion,count},owner)
    return serverWorkout(result.session)
  },
  async deleteSet(_date, session, slug, index) {
    const path = `/sessions/${encodeURIComponent(session.id)}/sets/${encodeURIComponent(slug)}/${index + 1}`
    const result = await api('DELETE', path + '?version=' + session.adjustmentVersion)
    return serverWorkout(result.session)
  },
  async adjustWorkout(date, session, action) {
    const current = await ensureAccountWorkout(date, session)
    const result = await api('POST', `/sessions/${encodeURIComponent(current.id)}/adjust`, {
      action, adjustmentVersion: current.adjustmentVersion,
    })
    return serverWorkout(result.session)
  },
  async getWorkoutProgress(date, slugs) {
    const params = new URLSearchParams({ before: date, slugs: slugs.join(',') })
    return (await api('GET', '/sessions/progress?' + params)).progress
  },
  async sessionRange(from, to) { return (await api('GET', `/sessions?from=${from}&to=${to}`)).sessions },
  async history(from, to = from) {
    const params = new URLSearchParams({ summary: '1', ...(from ? { from, to } : {}) })
    const { sessions } = await api('GET', '/sessions?' + params)
    return sessions
  },
  async saveProfile(profile) {
    const result = await api('PATCH', '/me', profileInput(profile))
    return profileView(result.profile)
  },
  async saveFavourite(slug, saved) {
    await api(saved ? 'POST' : 'DELETE', `/exercises/${encodeURIComponent(slug)}/favourite`)
  },
  searchFavourites(_favourites, query) {
    const params = new URLSearchParams(Object.entries(query).filter(([, value]) => value !== '' && value != null))
    return api('GET', `/exercises/favourites?${params}`)
  },
}

export function AccountDataProvider({ children }) {
  const { loading, user } = useAuth()
  // Reset the data and page state when the account changes, including when switching to guest.
  const scope = loading ? 'loading' : user?.id ?? 'guest'
  return <AccountData key={scope} loading={loading} user={user}>{children}</AccountData>
}

function guestProfile() {
  const profile = getProfile()
  return profile && { ...profile, nutrition: nutritionTargets(profile) }
}

function AccountData({ children, loading, user }) {
  const { initialAccount } = useAuth()

  const [snapshot, setSnapshot] = useState(() => loading || user ? null : {
    profile: guestProfile(), favourites: getFavourites(), pendingImport: null,
  })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const data = useMemo(() => user && navigator.locks && window.indexedDB
    ? offlineData(serverData, user.id, setNotice) : user ? serverData : guestData, [user])
  useEffect(() => {
    const sync = () => data.sync?.().catch(() => setNotice('Couldn’t check offline storage. Reopen this tab to retry.'))
    if (!data.sync) return
    sync()
    const timer = setInterval(() => { if (navigator.onLine && !document.hidden) sync() }, 15000)
    window.addEventListener('focus', sync)
    window.addEventListener('online', sync)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus',sync)
      window.removeEventListener('online',sync)
    }
  }, [data])
  const [importBusy, setImportBusy] = useState(false)
  const [importError, setImportError] = useState('')
  const [revision, setRevision] = useState(0)

  const reload = useCallback(async (cachedAccount = null) => {
    setError('')
    try {
      const account = user && cachedAccount?.user?.id === user.id ? cachedAccount : api('GET', '/me', undefined, user?.id)
      const [me, favourites] = await Promise.all([account, api('GET', '/exercises/favourites', undefined, user?.id)])
      let pendingImport = null
      if (me.canImport) {
        try { pendingImport = getBrowserImport() } catch { setNotice('Browser data could not be read for import.') }
      }
      if (me.user.id !== user.id) throw new Error('Account changed. Refresh to continue.')
      cacheWorkoutProfile(user.id, me.profile)
      setSnapshot({
        profile: profileView(me.profile),
        favourites: favourites.slugs,
        pendingImport,
      })
    } catch (err) {
      const cached = err instanceof TypeError ? readWorkoutProfile(user?.id) : null
      if (cached) {
        setSnapshot({ profile: cached, favourites: [], pendingImport: null })
        setNotice('Offline. Your saved workout is available on this device.')
      } else setError(err.message)
    }
  }, [user])

  useEffect(() => {
    if (user) {
      const account = initialAccount.current
      initialAccount.current = null
      reload(account)
    }
  }, [user, reload, initialAccount])

  async function saveProfile(profile) {
    const saved = await data.saveProfile(profile)
    setSnapshot(current => ({ ...current, profile: saved, pendingImport: null }))
  }

  async function refreshProfile() {
    if (user) await reload()
    else setSnapshot(current => ({ ...current, profile: guestProfile() }))
  }

  async function resetNutrition() {
    const profile = await data.resetNutrition()
    setSnapshot(current=>({...current,profile}))
  }

  async function changeTarget(today, reset) {
    await data.changeTarget(today, reset)
    if (user) await reload()
    else setSnapshot(current => ({ ...current, profile: guestProfile() }))
  }

  async function saveFavourite(id, saved) {
    const slug = librarySlug(id)
    await data.saveFavourite(slug, saved)
    setSnapshot(current => ({
      ...current,
      favourites: saved ? [...new Set([...current.favourites, slug])] : current.favourites.filter(item => item !== slug),
      pendingImport: null,
    }))
  }

  async function decideImport(action) {
    setImportBusy(true)
    setImportError('')
    const local = snapshot.pendingImport
    try {
      const result = await api('POST', '/me/local-import', action === 'skip' ? { action } : {
        action, ...local, profile: local.profile && profileInput(local.profile),
      })
      if (action === 'import') setSnapshot(null)
      else setSnapshot(current => ({ ...current, pendingImport: null }))
      if (action === 'import' && !result.imported) {
        setNotice('This account already has saved data or an import decision. Your browser copy is still here.')
      } else if (result.skippedFavourites) {
        setNotice(`${result.skippedFavourites} saved exercises are missing from the library. Your browser copy is still here.`)
      } else if (action === 'import') {
        setNotice('Browser data copied to your account. Open History to review your workouts.')
      }
      await reload()
      if (action === 'import') setRevision(value => value + 1)
    } catch (err) {
      setImportError(err.message)
    } finally {
      setImportBusy(false)
    }
  }

  return (
    <AccountDataContext.Provider value={{
      data, ready: snapshot !== null, profile: snapshot?.profile, favourites: snapshot?.favourites,
      error, reload, refreshProfile, changeTarget, resetNutrition, saveProfile, saveFavourite, notice, pendingImport: snapshot?.pendingImport,
      decideImport, importBusy, importError,
    }}>
      <Fragment key={revision}>{children}</Fragment>
    </AccountDataContext.Provider>
  )
}
