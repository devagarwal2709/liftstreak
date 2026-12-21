import { validDateKey } from './displayDate.js'

const profileKey = 'gf-offline-workout-profile'

export function cacheWorkoutProfile(owner, profile) {
  try {
    if (!profile) return sessionStorage.removeItem(profileKey)
    const { unit, days, experience, goal, equipment, planStartDate } = profile
    sessionStorage.setItem(profileKey, JSON.stringify({ owner, unit, days, experience, goal, equipment, planStartDate }))
  } catch { /* Browser storage is optional while connected. */ }
}

export function readWorkoutProfile(owner) {
  if (!owner) return null
  try {
    const cached = JSON.parse(sessionStorage.getItem(profileKey))
    if (cached && typeof cached.owner === 'string' && cached.owner !== owner) return null
    if (cached?.owner === owner && ['kg', 'lbs'].includes(cached.unit) &&
        ['3', '4', '5', '6'].includes(cached.days) &&
        ['never', 'under_6mo', 'over_6mo'].includes(cached.experience) &&
        ['build_muscle', 'get_stronger', 'lose_fat'].includes(cached.goal) &&
        ['home_gym', 'full_gym', 'bodyweight'].includes(cached.equipment) &&
        (cached.planStartDate == null || validDateKey(cached.planStartDate))) {
      const { unit, days, experience, goal, equipment, planStartDate } = cached
      return { unit, days, experience, goal, equipment, planStartDate }
    }
  } catch { /* Fall through to the normal connection error. */ }
  try { sessionStorage.removeItem(profileKey) } catch {}
  return null
}

// Each transaction is durable before the UI reports an offline save.
let database
function open() {
  return database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('gymforge-workout', 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore('queue', { keyPath: 'key', autoIncrement: true })
      request.result.createObjectStore('workouts')
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => { database = null; reject(request.error) }
  })
}
async function transaction(stores, mode, action) {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode)
    const result = action(tx)
    tx.oncomplete = () => resolve(result?.result)
    tx.onabort = () => reject(tx.error || new Error('Offline storage unavailable'))
  })
}
const cacheKey = (owner, date) => [owner, date]
export function offlineData(server, owner, notice) {
  const read = date => transaction(['workouts'], 'readonly', tx => tx.objectStore('workouts').get(cacheKey(owner,date)))
  const pending = async () => (await transaction(['queue'], 'readonly', tx => tx.objectStore('queue').getAll())).filter(row => row.owner === owner)
  const save = (date, session) => transaction(['workouts'], 'readwrite', tx => tx.objectStore('workouts').put(session,cacheKey(owner,date)))
  const locked = action => navigator.locks.request('gymforge-workout-' + owner, action)
  async function showPending(error) {
    const rows = await pending()
    const sets = rows.filter(row => !row.custom || row.custom.kind === 'set').length
    const other = rows.length - sets
    const reason = error instanceof TypeError ? 'Will retry when connected.' : error.message
    notice('Sync pending · ' + sets + (sets === 1 ? ' set' : ' sets') +
      (other ? ' and ' + other + ' other changes' : '') + ' saved on this device. ' + reason)
  }
  async function drain(newSet = false) {
    const rows = await pending()
    for (const row of rows) {
      if (row.custom) {
        await server.saveCustom(row.custom, owner)
        await transaction(['queue'], 'readwrite', tx => tx.objectStore('queue').delete(row.key))
        continue
      }
      const { date, session, slug, index, patch } = row
      const updated = await server.saveSet(date, session, slug, index, patch, owner)
      await transaction(['queue','workouts'], 'readwrite', tx => {
        tx.objectStore('queue').delete(row.key)
        tx.objectStore('workouts').put(updated,cacheKey(owner,date))
      })
    }
    if (rows.length > (newSet ? 1 : 0)) notice('Offline sets synced.')
  }
  const customKey = row => [owner,'custom',row.kind,row.date,row.id]
  return { ...server,
    async pendingCustomSets(date, sessionId) {
      return (await pending()).filter(({ custom }) =>
        custom?.kind === 'set' && custom.date === date && custom.payload.sessionId === sessionId).length
    },
    async listCustom(kind, from = '', to = '9999-12-31') {
      return locked(async () => {
        try {
          const rows = await server.listCustom(kind,from,to,owner)
          const queued = (await pending()).map(item=>item.custom).filter(row=>row?.kind===kind && row.date>=from && row.date<=to)
          await transaction(['workouts'],'readwrite',tx => {
            tx.objectStore('workouts').delete(IDBKeyRange.bound([owner,'custom',kind,from],[owner,'custom',kind,to,[]]))
            for (const row of [...rows,...queued]) tx.objectStore('workouts').put(row,customKey(row))
          })
        } catch (err) { if (!(err instanceof TypeError)) throw err }
        const range = IDBKeyRange.bound([owner,'custom',kind,from],[owner,'custom',kind,to,[]])
        return transaction(['workouts'],'readonly',tx => tx.objectStore('workouts').getAll(range))
      })
    },
    async editCustom(row) { return locked(async()=>{
      await drain()
      const saved=await server.editCustom(row,owner)
      await transaction(['workouts'],'readwrite',tx=>tx.objectStore('workouts').put(saved,customKey(saved)))
      return saved
    }) },
    async addRoutineExercise(row, exercise) {
      return locked(async () => {
        await drain()
        const saved = await server.addRoutineExercise(row, exercise, owner)
        await transaction(['workouts'], 'readwrite', tx => tx.objectStore('workouts').put(saved, customKey(saved)))
        return saved
      })
    },
    async resetCustom(date,sessionId,count) { return locked(async()=>{
      await drain()
      const {removed}=await server.resetCustom(date,sessionId,count,owner)
      await transaction(['workouts'],'readwrite',tx=>{
        for(const row of removed) tx.objectStore('workouts').delete(customKey(row))
      })
    }) },
    async removeCustom(row) { return locked(async()=>{
      await drain()
      await server.removeCustom(row,owner)
      await transaction(['workouts'],'readwrite',tx=>tx.objectStore('workouts').delete(customKey(row)))
    }) },
    async saveCustom(row) {
      return locked(async () => {
        try { await server.saveCustom(row,owner) }
        catch (err) {
          if (!(err instanceof TypeError)) throw err
          const alreadyQueued = (await pending()).some(item => item.custom?.id === row.id)
          await transaction(['queue','workouts'],'readwrite',tx => {
            if (!alreadyQueued) tx.objectStore('queue').add({ owner, custom:row })
            tx.objectStore('workouts').put(row,customKey(row))
          })
          await showPending(err)
          return { ...row, syncPending: true }
        }
        await transaction(['workouts'],'readwrite',tx => tx.objectStore('workouts').put(row,customKey(row)))
        return row
      })
    },
    async discardPending() {
      await locked(async () => {
        const rows = await pending()
        await transaction(['queue','workouts'], 'readwrite', tx => {
          for (const row of rows) {
            tx.objectStore('queue').delete(row.key)
            tx.objectStore('workouts').delete(row.custom ? customKey(row.custom) : cacheKey(owner,row.date))
          }
        })
      })
    },
    sync: () => locked(async () => {
      try {
        await drain()
      } catch (err) {
        await showPending(err)
      }
    }),
    async loadWorkout(date) {
      return locked(async () => {
        const rows = (await pending()).filter(row => !row.custom && row.date === date)
        if (rows.length) return { ...rows.at(-1).view, syncPending: true }
        try {
          const session = await server.loadWorkout(date, undefined, undefined, owner)
          await save(date, session)
          return session
        } catch (err) {
          if (!(err instanceof TypeError)) throw err
          const cached = await read(date)
          if (!cached) throw new Error('Open today’s workout online once before training offline.')
          return cached
        }
      })
    },
    async saveSet(date, session, slug, index, patch) {
      return locked(async () => {
        const view = structuredClone(session)
        Object.assign(view.entries[slug].sets[index], patch)
        await transaction(['queue','workouts'], 'readwrite', tx => {
          tx.objectStore('queue').add({ owner, date, session, slug, index, patch, view })
          tx.objectStore('workouts').put(view,cacheKey(owner,date))
        })
        try {
          await drain(true)
          return await read(date)
        } catch (err) {
          await showPending(err)
          return { ...view, syncPending: true }
        }
      })
    },
    async resetWorkout(date,session,count) { return locked(async()=>{
      await drain()
      const current=await server.loadWorkout(date, undefined, undefined, owner)
      if(current.adjustmentVersion!==session.adjustmentVersion)throw new Error('Refresh before resetting this workout.')
      const cleared=await server.resetWorkout(date,current,count,owner)
      await save(date,cleared)
      return cleared
    }) },
    async deleteSet(date, ...args) { return locked(async () => {
      await drain()
      const updated = await server.deleteSet(date, ...args)
      await save(date, updated)
      return updated
    }) },
    async adjustWorkout(date, ...args) { return locked(async () => {
      await drain()
      const updated = await server.adjustWorkout(date, ...args)
      await save(date, updated)
      return updated
    }) },
  }
}
export async function clearOffline(owner) {
  if (!owner || !window.indexedDB) return
  await transaction(['queue','workouts'], 'readwrite', tx => {
    for (const name of ['queue','workouts']) {
      const request = tx.objectStore(name).openCursor()
      request.onsuccess = () => {
        const cursor = request.result
        if (!cursor) return
        if ((name === 'queue' ? cursor.value.owner : cursor.key[0]) === owner) cursor.delete()
        cursor.continue()
      }
    }
  })
}
