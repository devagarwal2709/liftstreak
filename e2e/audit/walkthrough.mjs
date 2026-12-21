import { once } from 'node:events'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, resolve, join, sep } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'


import { generatePlan, planInputs, dayIndex } from '../../src/lib/workoutPlan.js'
import { generateDiet, dietInputs, weekStart, changeDayDiet, applyMealSwap, mealAlternatives } from '../../src/lib/dietPlan.js'
import { shiftDate } from '../../src/lib/bodyProgress.js'
import { nutritionTargets } from '../../src/lib/nutrition.js'
import { trackingMode } from '../../src/lib/exerciseTracking.js'
import {openBrowser,fixedDate} from './browser.mjs'
const batch=process.argv[2]
const output=resolve('dist')
const now = new Date(fixedDate)
const today = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(now)
const prev = shiftDate(today,-1)
const second = shiftDate(today,-3)
const third = shiftDate(today,-6)
const profileCard = { goal:'build_muscle',nutritionGoal:'get_stronger', experience:'never', days:'4', equipment:'full_gym', unit:'kg',bodyweight:75,bodyweightKg:75,
  injuries:'',age:31,sex:'male',heightCm:176,nutritionSafety:'standard',nutritionMode:'estimate',activity:'moderate',dietType:'mixed',mealsPerDay:3,
  planStartDate:shiftDate(today,-20),sessionMinutes:45, trainingWeekdays:[0,2,4,5]}
const awaitTarget = nutritionTargets(profileCard)
const plan = {...generatePlan(planInputs(profileCard)),version:'1234'}
const sessionPlan = plan.days[dayIndex(today)].exercises.length ? plan.days[dayIndex(today)] : plan.days.find(day=>day.exercises.length)
const workouts = [third,shiftDate(today,-dayIndex(today)),prev,today].map((date,i)=>({id:'demo-session-'+i,date,completed:i<2,adjustmentVersion:0,prescription:sessionPlan,
  sets:sessionPlan.exercises.flatMap((ex,k)=>Array.from({length:i<2?ex.sets:(i===2||k<1?1:0)},(_,n)=>({id:'set-'+i+'-'+k+'-'+n,exerciseSlug:ex.id,setNumber:n+1,done:true,weightKg:30+i*2+n,reps:8+i,rpe:7}))) }))
const catalogue = JSON.parse(await readFile('src/data/exercises.json','utf8'))
let failRefresh=false,writes=0,sends=0,failSend=false; const decisions=[]; let diet = generateDiet(dietInputs(profileCard),weekStart(today))
const food = {name:'Rolled oats',source:'Sample catalogue',sourceId:'oats',values:{1008:380,1003:13,1005:64,1004:7,1087:50,1090:131}}
const diary = {entries:[{id:'oats-fixture',type:'Breakfast',food, grams:65},{id:'yogurt-fixture',type:'Lunch',food:{...food,name:'Plain yoghurt',sourceId:'yogurt',values:{1008:60,1003:4,1005:5,1004:3}},grams:170}],
  presets:[{id:'breakfast-preset',kind:'meal',name:'My usual oats',items:[{food,grams:65}]}]}
const moveTo = shiftDate(today, 6-dayIndex(today))
const review = {weekly:{start:shiftDate(today,-7),wins:3,misses:1},planned:7,completed:5,streak:3, enabled:true,minute:420,
  settings:{zone:'Asia/Kolkata',weekdays:[0,2,4,5],minute:420,minutesByDay:{2:465},pausedUntil:null},
  offer:{source:prev,name:'Upper A',note:'One rest-day move is available this week.',options:[{kind:'move',changes:[{date:moveTo,details:['Bench press × 2 sets','Dumbbell row × 2 sets'],workout:sessionPlan}]},{kind:'skip',changes:[]}]},
  upcoming:[{source:today,workout:sessionPlan,targets:[moveTo]}],active:[{source:second,kind:'move',name:'Lower body',changes:[{date:prev,details:['Barbell squat × 2 sets']}],started:false}],notification:null}
const measurements = [third,second,prev,today].map((date,i)=>({date,weightKg:[75.5,75.1,75.3,74.9][i],waistCm:80,bodyFatPct:21,intakeComplete:false}))
const setMovement = {slug:'Plank',name:'Plank',mode:'time',primary:['abdominals']}
const routine = {id:'routine-1',kind:'routine',date:third,payload:{name:'After-work full body',exercises:[{slug:sessionPlan.exercises[0].id,name:sessionPlan.exercises[0].name,mode:'weight'},setMovement]}}
const customRows = [{id:'demo-custom-entry',kind:'set',date:prev,payload:{exercise:setMovement,sessionName:'Quick home session',sessionId:'demo-custom-session',loggedAt:1,seconds:44}}]
const user = {id:'audit-account',email:'sample.user@example.test',privacyConsentAt:today}
const reply = {id:'reply1',role:'assistant',text:'Your last logged squat on '+prev+' was 10 reps at 34 kg. Use your saved rep range and choose a manageable load. \nSource: '+prev+' · set 1 · 10 reps · 34 kg.'}
const proposal = {id:'reply2',role:'assistant',text:'I can propose a shorter training session. Review the change before it is applied.',proposal:{kind:'sessionMinutes',from:45,to:30,status:'pending'}}
let account = 'guest', failure = '', delay = '', sessionState = 'partial'
let slow=false; let failPage=false,showMedia=false; let loginRequests=0,reminderWrites=0,exportRequests=0,deletions=0; const behaviourActions=[]
function response(path,query,method) {
  const p=path.replace('/api/v1','')
  const ok=data=>[200,data], no=(message,status=404)=>[status,{error:{code:'AUDIT',message}}]
  if(failure && p.startsWith(failure)) return no('This service is temporarily unavailable. Please try again.',503)
  if(p==='/me') return account==='guest' || account==='guest-records' ? no('Please log in',401) : ok({user:{...user,privacyConsentAt:account==='consent'?null:today},
    profile:account==='active'?{...profileCard,nutritionTarget:(awaitTarget)}:account==='restricted'?{...profileCard,nutritionSafety:'professional_support'}:null,canImport:account==='import'})
  if(p==='/auth/refresh') return no('Please log in',401)
  if(p==='/auth/login') { loginRequests++; return no('Email or password was incorrect.',401) }
  if(p==='/auth/forgot') return ok({ok:true})
  if(p==='/auth/reset') return no('This reset link is invalid or has expired.',400)
  if(p==='/exercises/meta') return ok({
    muscles:[...new Set(catalogue.flatMap(ex=>ex.primary))].sort(),
    equipment:[...new Set(catalogue.map(ex=>ex.equipment))].filter(Boolean).sort(),
    categories:[...new Set(catalogue.map(ex=>ex.category))].sort(),levels:['beginner','intermediate','expert'],total:catalogue.length
  })
  if(p==='/exercises/favourites' && !query.has('limit')) return ok({slugs:['Plank','Barbell_Squat']})
  if(p==='/exercises'||p==='/exercises/favourites') {
    const q=query.get('q')||'', slugs=query.get('slugs')?.split(',')
    const list=catalogue.filter(ex=>(p!='/exercises/favourites'||['Plank','Barbell_Squat'].includes(ex.slug))&&(!slugs||slugs.includes(ex.slug))&&
      (!q||ex.name.toLowerCase().includes(q.toLowerCase())||(q.toLowerCase()==='ohp'&&ex.slug==='Standing_Military_Press'))&&
      (!query.has('muscle')||ex.primary.includes(query.get('muscle')))&&(!query.has('level')||ex.level===query.get('level')))
    if(query.get('category')) list.splice(0,list.length,...list.filter(ex=>ex.category===query.get('category')))
    if(query.get('equipment')) list.splice(0,list.length,...list.filter(ex=>ex.equipment===query.get('equipment')))
    list.sort((a,b)=>(query.get('sort')==='name-desc'?-1:1)*a.name.localeCompare(b.name,'en',{sensitivity:'base'})||a.slug.localeCompare(b.slug))
    if(failPage && Number(query.get('offset'))>0) return no('Page temporarily unavailable',503)
    const offset=Number(query.get('offset')||0), limit=Number(query.get('limit')||30)
    return ok({items:list.slice(offset,offset+limit).map(ex=>({...ex,mode:trackingMode(ex),images:[]})),total:list.length})
  }
  if(p.startsWith('/exercises/')) {
    const ex=catalogue.find(ex=>ex.slug===decodeURIComponent(p.slice(11)))
    return ex ? ok({...ex,mode:trackingMode(ex),images:showMedia ? (ex.slug==='Plank'?['broken-0.png','broken-1.png']:['demo-0.png','demo-1.png']) : [],similar:catalogue.filter(item=>item.slug!==ex.slug&&item.primary[0]===ex.primary[0]).slice(0,4),alternatives:[]}) : no('Exercise not found')
  }
  if(p==='/plans/current'||p==='/plans/generate') return ok({plan:account==='active'?(sessionState==='rest'?{...plan,makeupSources:{[today]:'Moved'}}:plan):null,needsGeneration:false})
  if(p==='/sessions/progress') return ok({progress:Object.fromEntries(sessionPlan.exercises.map(ex=>[ex.id,{suggestion:{kind:'repeat',weightKg:35,reason:'Start with a manageable load and build within your rep range.'},lastSet:{reps:9,weight:35},previous:{30:8,35:9},bests:{weight:36,reps:11}}]))})
  if(p==='/sessions') {
    const from=query.get('from')||'', to=query.get('to')||today
    let rows=account==='active'?workouts.filter(s=>s.date>=from&&s.date<=to).map(s=>s.date!==today?s:
      sessionState==='complete'?{...s,completed:true,sets:sessionPlan.exercises.flatMap(ex=>Array.from({length:ex.sets},(_,i)=>({id:'done'+ex.id+i,exerciseSlug:ex.id,setNumber:i+1,done:true,reps:10,weightKg:39})))}:
      sessionState==='skipped'?{...s,skippedAt:today,skipped:true}:sessionState==='fresh'?{...s,sets:[]}:sessionState==='early'?{...s,endedEarlyAt:today}:s):[]
    if(sessionState==='rest') rows=rows.filter(s=>s.date!==today)
    rows=rows.map(row=>({...row,started:Boolean(row.startedAt || row.sets.some(set=>set.done))}))
    return ok({sessions:rows})
  }
  if(p==='/behaviour') return ok({...review,offer:account==='active' && behaviourActions.at(-1)!=='apply'?review.offer:null, active:behaviourActions.at(-1)==='apply'?[{...review.active[0],source:review.offer.source}]:review.active,...(method==='POST'?{notification:null}:{})})
  if(p==='/behaviour/weekly-goal') return ok({goal:3,dates:[prev,today],firstWorkout:third})
  if(p==='/behaviour/changes') return ok({changes:[],schedules:[{date:shiftDate(today,-15),weekdays:[0,1,2,4,5]}]})
  if(p==='/custom-workouts' && account!=='active') return ok({items:[],rows:[]})
  if(p==='/custom-workouts') return ok({items:query.get('kind')==='set'?customRows.filter(row=>row.date>=(query.get('from')||'')&&row.date<=(query.get('to')||today)):query.get('kind')==='routine'?[routine]:[],rows:query.get('kind')==='set'?customRows:query.get('kind')==='routine'?[routine]:[]})
  if(p==='/diet-plans/current'||p==='/diet-plans/generate') return ok({plan:diet})
  if(p==='/body-progress'||p==='/body-progress/measurements') return ok({rows:p==='/body-progress/measurements'?measurements:[{date:shiftDate(today,-45),weightKg:76},...measurements],estimate:{reason:'Log a few more entries to see an adaptive target.'}})
  if(p==='/foods/barcode/12345678') return ok({food:{...food,name:'Packet demo'}})
  if(p==='/meals') return failRefresh && writes && query.get('date')===today ? no('Diary temporarily unavailable',503) : ok(query.get('date')===today ? diary : {entries:[],presets:diary.presets})
  if(p==='/meals/recent') return ok({items:diary.entries.map(({food,grams})=>({food,grams}))})
  if(p==='/meals/items'||p==='/meals/presets') return ok({ok:true})
  if(p.startsWith('/foods')) return ok({foods:[{id:1,name:food.name,source:food.source,sourceId:food.sourceId,nutrients:[{code:'1008',amount:380}],portions:[{label:'Small bowl',grams:60}]}],live:'available'})
  if(p==='/coach/conversations') return ok({conversations:[{id:'chat-demo',title:'My squat progress'}],aiEnabled:true})
  if(p==='/coach/conversations/chat-demo') return ok({id:'chat-demo',messages:[{id:'ask1',role:'user',text:'What should I lift next?'},reply,proposal]})
  if(p==='/coach/messages') return [200,[{type:'started',conversationId:'chat-demo',message:{id:'question',role:'user',text:'Why is this exercise in my workout?'}},{type:'reply',message:reply,exercises:[]}].map(JSON.stringify).join('\n')+'\n','application/x-ndjson']
  return no('This demo response is unavailable')
}

const types = { '.svg':'image/svg+xml', '.json':'application/json', '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.webp':'image/webp', '.woff2':'font/woff2', '.jpg':'image/jpeg' }
const server = createServer(async (req, res) => {
  const requestUrl = new URL(req.url, 'http://localhost')
  const path = requestUrl.pathname
  if (path.startsWith('/api/')) {
    if (path.endsWith('/behaviour') && req.method==='POST') {
      const chunks=[];
      for await(const chunk of req) chunks.push(chunk);
      const details=JSON.parse(Buffer.concat(chunks).toString());
      behaviourActions.push(details.action);
      if(details.action==='enable') { reminderWrites++; review.settings={...review.settings,...details.settings}; }
    }
    if (req.method==='POST' && (path.endsWith('/diet-plans/day-diet') || path.endsWith('/diet-plans/swap') || path.endsWith('/meals/items'))) {
      let buf='';
      for await (const chunk of req) buf+=chunk;
      const input=JSON.parse(buf);
      if (path.endsWith('/diet-plans/day-diet')) diet=changeDayDiet(diet,input)
      if (path.endsWith('/diet-plans/swap')) diet=applyMealSwap(diet,input)
      if (path.endsWith('/meals/items')) {writes++; diary.entries.push(...input.entries.map(row=>({...row,type:input.type,date:input.date})))}
      res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({ok:true,plan:diet}))
      return
    }
    if (path.endsWith('/coach/messages')) {
      if (failSend) {res.writeHead(503,{'Content-Type':'application/json'}).end(JSON.stringify({error:{message:'Try again'}}));return}
      sends++;
    }
    if (path.includes('/coach/proposals/') && req.method==='POST') {
      let buf='';for await(const chunk of req) buf+=chunk;
      const {approve}=JSON.parse(buf); decisions.push(approve);
      res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({message:{...proposal,proposal:{...proposal.proposal,status:approve?'approved':'declined'}}}));
      return
    }
    if (path.endsWith('/privacy/export')) {
      exportRequests++;
      res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({sample:true}));return;
    }
    if (path.endsWith('/privacy') && req.method==='DELETE') deletions++;
    const [status, data, specialType] = response(path, requestUrl.searchParams, req.method)
    while(slow && path.endsWith('/me') && !res.destroyed) await pause(50)
    await pause(20)
    res.writeHead(status, { 'Content-Type': specialType ?? 'application/json' }).end(specialType ? data : JSON.stringify(data))
    return
  }
  try {
    const file = resolve(output, '.'+(req.headers['sec-fetch-mode'] === 'navigate' && !extname(path) ? '/index.html' : path))
    if(!file.startsWith(output+sep)){res.writeHead(404).end();return}
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' }).end(await readFile(file))
  } catch {
    res.end()
  }
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const url = 'http://127.0.0.1:' + server.address().port

const {browser,page,send,evaluate,viewport,measure}=await openBrowser()
try {
  async function until(expression,label){await page.waitForFunction(expression,undefined,{timeout:12000})}
  const sel = q => 'document.querySelector('+JSON.stringify(q)+')'
  function visible(expression) { return `(${expression})?.getClientRects().length` }
  const find = (tag, text, root='main') => `Array.from(document.querySelectorAll(${JSON.stringify(root+' '+tag)})).find(e=>e.getClientRects().length&&!e.disabled&&e.textContent.trim().toLowerCase().includes(${JSON.stringify(text.toLowerCase())}))`
  async function route(path, ready='main h1') {
    await page.evaluate(target => {
      history.pushState(null, '', target)
      dispatchEvent(new PopStateEvent('popstate'))
    }, path)
    await until(visible(sel(ready)),path)
    await pause(260)
  }
  async function click(text,tag='button',root='main') {
    const match=find(tag,text,root)
    await until(match,text)
    await evaluate(`(${match}).click()`)
    await pause(120)
  }
  async function open(text,root='main') {
    const match=find('summary',text,root)
    await until(match,text)
    await evaluate(`{const el=${match};if(!el.parentElement.open)el.click()}`)
    await pause(140)
  }
  async function input(query,value) {
    const target=sel(query)
    await until(visible(target),query)
    await evaluate(`{
      const el=${target};
      const property=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value');
      el.focus();property.set.call(el,${JSON.stringify(value)});
      el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));
    }`)
  }
  async function setAccount(value) {
    account=value
    await page.reload({waitUntil:'domcontentloaded'})
    await page.locator('main').waitFor()
    await pause(700)
  }

  await send('Runtime.enable')
  await send('Page.enable')
  await send('Emulation.setFocusEmulationEnabled',{enabled:true})
  await send('Emulation.setTimezoneOverride',{timezoneId:'Asia/Kolkata'})
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})

  async function key(key) {
    for(const type of ['keyDown','keyUp']) await send('Input.dispatchKeyEvent',{type,key,code:key,
      windowsVirtualKeyCode:{Tab:9,Escape:27,Enter:13}[key],...(type==='keyDown'&&key==='Enter'?{text:'\r'}:{})})
  }

  let section
  async function sequence(label,run){try {await run()} catch(error){throw new Error(label,{cause:error})}}
  async function snap(id,title,details,target=null,path=null,ready='main h1'){
    if(path)await route(path,ready)
    if(target)await until(sel(target),id)
    if (process.env.AUDIT_MODE === 'guide') {
      const folder = process.env.AUDIT_REPORT
      await mkdir(folder,{recursive:true})
      const scroll = await page.evaluate(() => scrollY)
      if (target) await page.locator(target).first().evaluate(el => el.scrollIntoView({block:'center',behavior:'instant'}))
      await pause(100)
      const route = await page.evaluate(() => location.pathname + (location.pathname === '/reset-password' ? '' : location.search))
      await page.screenshot({path:folder+'/'+id+'.jpg',type:'jpeg',quality:84})
      await writeFile(folder+'/'+id+'.json',JSON.stringify({id,title,details,section,route,account}))
      await page.evaluate(y=>scrollTo({top:y,behavior:'instant'}),scroll)
      return
    }
    await measure(id,title,account)
  }
  if(batch==='dec4'){
  await viewport(1440,970)
  slow=true
  await page.goto(url+'/',{waitUntil:'domcontentloaded'})
  await until("document.querySelector('main [role=status]')?.textContent.includes('Loading Today')",'startup loading')
  if (await page.locator('.today-dashboard, .forge-hero, .home-missed-notice').count()) throw new Error('Home rendered before identity resolved')
  await snap('01-today-loading','Opening Today','The root route shows Loading Today… while LiftStreak checks login and available saved activity.|This screen advances automatically. A new guest sees the public homepage. A returning guest or signed-in user sees their Today view.')
  slow=false
  await snap('02-public-home','Public homepage','Click the LiftStreak logo from any page to open this screen at /home.|Build my plan opens training setup. Log a workout opens the custom workout builder.|Build a meal plan opens nutrition setup. Log food opens the diary. Browse exercises opens the exercise library.',null,'/home','.forge-hero')
  await click('6 days')
  await snap('03-sample-week','Explore the sample training week','The 3, 4, 5 and 6 days buttons change the sample week in place.|The sample is a preview. Use Build my plan to save a plan.','.home-preview')

  await snap('04-home-tools','Homepage shortcuts','Open nutrition setup, food diary, muscle explorer or exercise library.','.home-quick-links')
  await evaluate("localStorage.setItem('gf_profile',"+JSON.stringify(JSON.stringify(profileCard))+")")
  await page.reload({waitUntil:'domcontentloaded'})
  await snap('05-returning-guest','Today for a returning guest','Today opens your saved browser activity even while the header says Log in.|Start or Resume opens Workout. The logo opens the public homepage. The This week card links to Plan.',null,'/','.today-dashboard')
  await evaluate('localStorage.clear(); sessionStorage.clear()')
  await setAccount('active')
  await snap('06-account-today','Today for a signed-in user','Resume workout opens the saved session. View plan opens the weekly schedule.|Quick actions lead to custom logging, the food diary, meal plans, bodyweight, history and exercises. Account opens settings, privacy and logout.',null,'/','.today-dashboard')
  await page.locator('.today-feature a').filter({hasText:'Resume'}).waitFor()
  await sequence('Other Today states',async()=>{
    sessionState='complete';await setAccount('active')
    await snap('07-today-complete','Today after logging a workout','View workout log opens History for today’s saved session. Your weekly count reflects completed scheduled sessions or credited custom workouts.',null,'/','.today-dashboard')
    sessionState='rest';await setAccount('active')
    await snap('08-today-rest','Today on a rest day','View weekly plan shows what comes next. You can still log a custom workout using Quick actions.',null,'/','.today-dashboard')
    await page.locator('.today-feature h1').filter({hasText:/rest day/i}).waitFor()
    sessionState='partial'
  })

  section='Account and setup'
  await setAccount('guest')
  for(const [id,title,path,ready,info] of [
    ['09-login','Log in','/login','.auth-form','Enter your email and password, then click Log in. Success opens Today or the page that requested login.|Create account opens registration. Forgot password? opens recovery.'],
    ['10-create-account','Create an account','/register','.auth-form','Add an email, meet the password rules and review the consent choice before creating the account. The account can sync saved data across devices.'],
    ['11-forgot-password','Request a password reset','/forgot-password','.auth-form','Send reset link accepts your account email and shows a generic confirmation. Open the link received in your email to choose a new password.'],
    ['12-new-password','Choose a new password','/reset-password?token=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa','.auth-form','Save password applies a valid, unused reset link and sends you back to Log in. This is a demo token.']
  ]) await snap(id,title,info,null,path,ready)
  await sequence('Login and recovery feedback',async()=>{
    await route('/login','.auth-form'); await input('#account-email','sample.user@example.test');await input('#account-password','FixturePassword1');await click('Log in','button','.auth-form')
    await snap('13-login-error','Incorrect login','The form displays feedback and keeps the email ready to correct. Forgot password? opens recovery.','.auth-form [role=alert]')
    await route('/forgot-password','.auth-form');await input('#account-email','sample.user@example.test');await click('Send reset link')
    await snap('14-reset-sent','Password reset request accepted','Check the inbox for the address used. The generic confirmation avoids revealing which email addresses have accounts.','.auth-form [role=status]')
  })
  await sequence('Training setup',async()=>{
    await snap('15-setup-goal','Training setup step 1','Choose a goal, weekly training days and equipment, then Continue. An unanswered question receives focus when you try to continue.',null,'/onboarding','.setup-step')
    const choose='document.querySelectorAll(".radio-group").forEach(g=>g.querySelector("button").click())'
    await evaluate(choose);await click('Continue')
    await snap('16-setup-schedule','Training setup step 2','Choose experience and minutes per workout. Back returns to your goals. Continue opens the final step.','.setup-step')
    await evaluate(choose);await click('Continue');await input('[aria-label=Bodyweight]','75')
    await snap('17-setup-preview','Training setup step 3','Enter bodyweight, choose units and select any areas to avoid. Review the sample schedule, then Build my plan to save and open Plan.','.setup-preview')
  })
  await sequence('Nutrition setup',async()=>{
    await snap('18-nutrition-setup','Set up nutrition','Set body measurements, activity and food preferences for estimated nutrition targets when eligible.|Skip to food diary opens logging directly. Save nutrition setup opens Meal plan.',null,'/onboarding?setup=nutrition','#nutrition-food-heading')
    await input('fieldset select','ft')
    await snap('19-height-units','Height and measurement units','The Height unit control switches between centimetres and feet and inches. The bodyweight unit can also be changed.','fieldset:has(select)')
    await input('input[type=search]','milk')
    await snap('20-food-preferences','Diet and allergies','Diet preference includes Mixed, which unlocks a vegetarian or non-vegetarian choice per day in Meal plan. Search and select food allergies from this list.','#nutrition-food-heading')
  })
  await sequence('Privacy and import gates',async()=>{
    await evaluate("localStorage.setItem('gf_profile',"+JSON.stringify(JSON.stringify(profileCard))+")")
    await setAccount('import')
    await snap('21-browser-import','Copy guest activity to an account','If the account is eligible and empty, Import my data copies the browser records. Skip import remembers the choice. The browser copy stays saved.','dialog[open]')
    await setAccount('consent')
    await snap('22-account-consent','Account data and consent','A signed-in account that still needs to consent opens Privacy. Agreeing continues to Plan. Export and delete actions are available for account records.',null,'/privacy','main h1')
    await setAccount('empty')
    await snap('23-new-account','Today for a new account','An empty account gets a setup action. You can also log a custom workout, set up nutrition or browse exercises.',null,'/','.today-dashboard')
    await setAccount('active')
  })

  section='Exercise library'
  await sequence('Exercise discovery',async()=>{
    await snap('24-library','Exercise library','Search by name or alias. Choose a muscle chip, sort by name, or open More filters for equipment, level and exercise type. The star saves a favourite. Explore muscles opens the interactive map.',null,'/exercises','.library-card')
    await click('More filters')
    await snap('25-library-filters','Filter and sort exercises','Choose muscle, equipment, experience or exercise type. Show results closes the picker. Clear filters keeps the search. Tap an active filter chip to remove it, or Clear all to reset the search.','#library-filters')
    await click('Show results')
    await input('.library-search input','OHP');await until("document.querySelector('.library-card-link')?.textContent.toLowerCase().includes('press')",'alias')
    await snap('26-alias-search','Search by an alias','Searching for OHP can find overhead press movements. Click the exercise name for its guide, or click the star to save it without leaving the list.')
    await snap('27-favourites','Favourites view','The star names which exercise is saved. Open a guide and return to retain the filters and loaded results when those results are still valid.',null,'/exercises?favOnly=1','.library-card')
  })
  await snap('28-plank-guide','Exercise guide: plank','At a glance shows equipment and how the exercise is logged. Hold and breathe shows the timed posture. More workout options offers a routine or one-off session.',null,'/exercises/Plank','.stage-demo')
  await snap('29-squat-guide','Exercise guide: barbell squat','Read the numbered technique steps and scroll for coaching cues, mistakes and alternatives. Click a related exercise to open its own guide.',null,'/exercises/Barbell_Squat','.guide-steps')

  section='Plan and workout logging'
  await snap('30-weekly-plan','Training plan','Choose a date to see its exercises below the week. Start or Resume opens the scheduled logger. Settings opens training preferences. View session exercises expands the schedule details. Set up my meals or View meal plan opens nutrition.',null,'/plan','.training-week')
  await page.locator('#week-day-1').press('Enter')
  await page.locator('#week-day-1[aria-current]').waitFor()
  await page.locator('.selected-session h3').filter({hasText:/tue/i}).waitFor()
  await sequence('Missed workout and check-in',async()=>{
    await route('/plan?review=missed','.makeup-offer')
    await snap('31-check-in','Training check-in and missed workout','Review workout on Today opens these options in a dialog. Preview change shows the affected date or sets. Choose the option that fits before confirming.','.makeup-offer')
    await click('Preview change','button','.makeup-offer')
    await snap('32-missed-preview','Preview a missed-workout change','Confirm move or Confirm skip applies the option shown. Close preview backs out. Undo change restores the previous schedule when the action is still eligible.','.makeup-option-open')
    await open('Usual training days')
    await snap('33-usual-days','Set usual training days','Choose the correct number of weekdays and save. Move an upcoming workout shows available dates for a future session. Changes appear in the week view.','.training-schedule-editor[open]')
  })
  await sequence('Scheduled workout states',async()=>{
    await snap('34-workout','Scheduled workout','The session sidebar jumps to each lift. Active set jumps to the current lift. How to opens the exercise guide. Custom workout switches to the manual builder.',null,'/workout','.session-log')
    const queue = page.locator('.queued-lift')
    if (await queue.count()) {
      const id = await queue.first().locator('.exercise-card').getAttribute('id')
      await page.locator('.session-mobile-exercise select').selectOption(id.slice(5))
      await queue.first().locator('.exercise-card:focus').waitFor()
      await queue.first().locator(':scope > summary').click()
    }
    await snap('35-quick-set','Log a working set','Enter reps and optional weight, then Complete set. Detailed entry can add an effort rating. Edit changes a saved set. Use Edit to change or delete a saved set.','.quick-set')
    await click('Add effort rating','button','.quick-set'); await open('Effort rating','dialog[open]')
    await snap('36-detailed-set','Detailed set entry','Use Done to save the set. Skip weight saves reps without a load. Escape closes the dialog. Draft set fields are kept in the tab.','dialog[open]')
    await key('Escape')
    await click('Edit','button','.set-table')
    await snap('37-edit-set','Edit or delete a saved set','Save changes updates this set. Delete set opens a second confirmation. Other sets keep their values.','dialog[open]')
    await key('Escape')
    await open('Session options')
    await snap('39-session-options','Workout session options','Shorten workout previews fewer remaining sets. Finish early keeps logged sets. Skip workout records a skip. Reset this workout asks before clearing the dated sets.','.session-options')
    await click('Finish early')
    await snap('40-finish-early','Confirm an early finish','Save and finish opens a partial recap and keeps completed sets. Cancel returns to the current session.','dialog[open]')
    await key('Escape')
    const timerKey='gf-rest-timer-'+JSON.stringify([user.id,today,'planned'])
    await evaluate('sessionStorage.setItem('+JSON.stringify(timerKey)+', JSON.stringify({endsAt:Date.now()+90000,duration:90,next:"Next exercise · Set 2"}))')
    await setAccount('active')
    await snap('41-rest-timer','Rest timer','Pause or resume the countdown, add or remove time, or Skip rest. Rest complete stays visible until you dismiss it or start another rest.','.timer-bar')
    sessionState='complete';await setAccount('active')
    await snap('42-workout-recap','Completed workout recap','The recap summarizes logged sets and exercises. Time and weighted volume appear when supported by the records. View in History opens the dated log. Share recap opens a preview.','.workout-recap')
    sessionState='partial'
  })
  await sequence('Custom workout workflow',async()=>{
    await snap('43-custom-workout','Custom workout builder','Start empty focuses exercise search. Use a routine opens saved workouts and beginner templates. Start from a past workout opens History.',null,'/workout?mode=custom','#routine-builder-title')
    await click('Use a routine')
    await open('Beginner templates');await open('Preview exercises','.routine-templates')
    await snap('44-template-preview','Preview a beginner routine','Preview exercises shows which movements are included and the rough time range. Use template loads the editable exercise order.','.routine-templates')
    await click('Use template','button','.routine-templates')
    await snap('45-exercise-order','Build or edit the exercise order','Search to add movements, change the tracking mode, move an exercise up or down, or remove it. Save named routine keeps the list for next time. Start logging opens the logger.','.routine-row')
    const rows = page.locator('.routine-row')
    const movement = await rows.first().locator('select').getAttribute('aria-label')
    await rows.first().locator('button[aria-label$=" down"]').click()
    await rows.nth(1).locator('select').waitFor()
    if (await rows.nth(1).locator('select').getAttribute('aria-label') !== movement) throw new Error('Reorder failed')
    await rows.nth(1).locator('button[aria-label$=" up"]').click()
    await click('Start logging')
    await snap('46-custom-log','Log a custom workout','Complete set saves reps or weight. For timed moves, Start timer measures a hold and Log hold saves it. Finish workout opens a recap.','.custom-gym-lift')
    await snap('47-custom-hold','Track a timed hold','For timed exercises, enter the seconds or run the stopwatch. For a distance exercise, also enter distance. Each exercise has its own input format.','.custom-timed-lift')
  })

  section='Nutrition and meals'
  await sequence('Food diary paths',async()=>{
    await snap('48-diary','Food diary and today’s intake','Food diary opens logged meals and the date selector. The intake card shows known calories, targets and macro progress. Switch to Meal plan to see suggestions.',null,'/nutrition?view=diary','.daily-intake')
    await evaluate("document.querySelector('[aria-label=\"Add food to dinner\"]').click()")
    await input('.diary-quick-add input[type=search]','oats')
    await snap('49-food-results','Choose a food for dinner','Add food beside a meal sets the Log to field. Search for a food or choose a recent one. Clicking a result opens its portion editor.','.meal-results')
    await click('Rolled oats','button','.meal-results');await input('.meal-portion select','1');await input('.meal-portion input[type=number]','2')
    await snap('50-portion-review','Review the food portion','Choose Grams or an available serving, then enter a quantity. The nutrition preview labels unknown values. Add to dinner saves to the selected meal and date.','.meal-portion')
    await click('Add to dinner','button','.meal-portion')
    await snap('51-food-saved','Food saved to the selected meal','The saved item appears under Dinner and updates intake. Remove takes that item out. Meal details also offer saving or copying meals.','.diary-meals')
    await open('Barcode or custom food');await open('Look up a packet barcode')
    await snap('52-barcode','Look up a packet barcode','Type a supported barcode and click Find packet. On compatible browsers, a photo can be read locally. A match opens the portion editor.','.meal-extra')
    await open('Create a custom food')
    await snap('53-custom-food','Save your own food','Enter a name and known label values per 100 grams. Save custom food adds it to My saved foods for reuse. Unknown nutrient fields can stay blank.','.meal-extra form:last-child')
    await open('Vitamins and minerals')
    await snap('54-vitamins','Vitamins and minerals','Expand the micronutrient table below the diary. Missing values and partial totals are identified.','.daily-nutrients')
  })
  await sequence('Weekly meals',async()=>{
    await snap('55-meal-plan','Weekly meal plan','Select a weekday to view its planned meals. For Mixed diets, choose Vegetarian or Non-vegetarian for that day. Servings per meal scales listed ingredients.',null,'/nutrition?view=plan','.planned-day')
    await open('Meal 1','.planned-day')
    await snap('56-meal-ingredients','Read the planned meal','Expand a meal to review the estimated nutrition and ingredients. Swap meal opens replacement choices, including prep time, budget and pantry filters.','.meal-transition[open]')
    await click('Swap meal','button','.meal-transition[open]')
    await evaluate("const option=[...document.querySelectorAll('.diet-swap select')].at(-1);if(option.options.length>1){option.selectedIndex=1;option.dispatchEvent(new Event('change',{bubbles:true}))}")
    await snap('57-meal-swap','Compare a replacement meal','If a match is available, select it to compare the current meal, replacement and estimated changes. Save swap updates the plan. Cancel leaves the recipe as it was.','.diet-swap')
    await route('/nutrition?view=shopping','.diet-shopping')
    await snap('58-shopping-list','Weekly shopping checklist','Check off items as you shop. Edit quantity changes the checklist amount for this browser without changing the recipe. Servings per meal affects the planned quantities.','.diet-shopping')
  })

  section='History, progress and Coach'
  await snap('59-workout-history','Workout history','View a dated workout, repeat it as a custom workout, edit it or export the period as CSV. Earlier and Later page through the saved history.',null,'/history','nav[aria-label="Progress views"]')
  await sequence('History views',async()=>{
    await snap('60-history-calendar','Training calendar','Calendar shows Completed, Planned, Missed, Rest and other statuses. Click a date to see its status and any logged workouts or scheduled preview.',null,'/history?view=calendar','.progress-calendar')
    await evaluate("document.querySelector('[data-status=\"Completed\"]')?.click()")
    await snap('61-calendar-date','Selected calendar date','A date selection shows the saved workout log for that date when available. Show all dates clears the selection.','.calendar-selection')
    await snap('62-exercise-progress','Exercise performance','Choose an exercise and metric. Hover or use the arrow keys on the chart to read points. Exact results by date opens a table.',null,'/history?view=exercise','.dated-plot')
    await snap('63-body-history','Body measurements in History','Body measurements shows the recorded weight for this period. Log a body measurement opens the daily entry form.',null,'/history?view=body','.measurement-chart')
    await snap('64-body-entry','Body Progress and daily entry','Choose a measurement and time range. Edit beside a date loads that entry. Save entry updates it, and deletion asks for confirmation. Expand Adaptive calorie target to review the estimate.',null,'/body-progress','.measurement-chart')
  })
  await sequence('Coach controls',async()=>{
    await snap('65-coach-prompts','Coach starter questions','Choose a starter to fill the composer, then review it and click Send. New chat starts an empty conversation. Saved chats reopens previous messages.',null,'/coach','.coach-starters')
    await click('My squat progress','button','.coach-sidebar')
    await snap('66-coach-proposal','Review a Coach plan proposal','Review the current and suggested durations. Apply change applies the new time budget. Keep current plan dismisses it. Links in source notes can open related workouts or History.','.coach-proposal')
    await snap('67-coach-context','Coach opened from a workout','Exercise or schedule links can prefill a question and show its date and exercise. Remove context clears that attachment. Send submits the question.',null,'/coach?context=why&date='+today+'&exercise='+encodeURIComponent(sessionPlan.exercises[0].id),'.coach-context-preview')
  })

  section='Settings, privacy and recovery'
  await sequence('Account and settings',async()=>{
    await route('/settings','.settings-grid');await open('Account','nav')
    await snap('68-account-menu','Signed-in account menu','Account shows the current email, Settings, Privacy and account, and Log out. Log out asks for confirmation. The logo still opens the public homepage.','.account-panel')
    await click('Log out','button','nav')
    await snap('69-logout-confirmation','Confirm logout','Yes, log out ends the account session. Cancel keeps you signed in. Browser-only guest activity stays in the browser.','dialog[open]')
    await key('Escape');await key('Escape')
    await snap('70-settings','Settings overview','Edit training or nutrition preferences, change units, mute rest timer alerts, manage reminders or open dated edits. Reset actions ask for confirmation.',null,'/settings','.settings-grid')
    await open('In-app reminders')
    await snap('71-reminders','Change training reminders','Pick a default time, time zone and weekdays. Set different times by day adds per-day overrides. Save reminder commits your changes. These reminders appear in the app.','.reminder-editor')
    await open('Reset preferences')
    await click('Reset nutrition setup')
    await snap('72-nutrition-reset','Confirm reset of nutrition setup','The dialog describes what is cleared and which data stays saved. Cancel closes it unchanged. Clear nutrition setup applies the reset.','dialog[open]')
    await key('Escape')
    await snap('73-privacy','Privacy and account data','Download my data exports account records. Account deletion requires the current password and a separate confirmation. This walkthrough uses demo data and leaves the account untouched.',null,'/privacy','main h1')
  })
  failure='/exercises'
  await snap('74-library-error','Library error and retry','Try again reloads the exercise library. It can recover after a temporary connection or service error.',null,'/exercises','.view-status[data-kind=error]')
  failure=''
  await snap('75-library-empty','No matching exercises','Show all exercises clears the search and filters. You can also shorten the search or remove individual filter chips.',null,'/exercises?q=zz-unmatched-example','.view-status')
  await snap('76-missing-page','Page not found','Go to LiftStreak home returns to Today. The header links are still available to open other sections.',null,'/made-up-route','main h1')
  section='New exercise education'
  await sequence('Bench demonstration, anatomy and workout choice',async()=>{
    await route('/exercises/Barbell_Bench_Press_-_Medium_Grip','.stage-demo')
    await open('Step-by-step form cues');await click('Lower')
    await snap('77-bench-stage','Bench press demonstration','Choose Set up, Lower or Press. Play stages runs the sequence once. Pause stages stops it, and Slower playback gives each frame more time.|The ACE link opens a technique guide. Written instructions and a common mistake appear farther down.','.stage-demo')
    await click('Secondary','button','.muscle-map'); await click('Triceps','button','.muscle-choices')
    await snap('78-bench-anatomy','Select a muscle on the back view','Desktop shows both figures. On mobile, Front and Back switch sides. Coral marks primary targets and the dashed outline identifies secondary muscles. Choose a muscle to show its related exercises link.','.muscle-map')
    await click('More workout options')
    await snap('79-guide-to-workout','Choose where to use an exercise','Add to a routine opens the currently saved routines and the draft option. Start a one-off workout uses this exercise in a separate session. Cancel returns to this guide.','dialog[open]')
    await click('Cancel','button','dialog[open]')
  })
  await sequence('Deadlift movement and plank hold',async()=>{
    await route('/exercises/Barbell_Deadlift','.stage-demo')
    await open('Step-by-step form cues');await click('Lower and reset')
    await snap('80-deadlift-return','Deadlift: lower and reset','Grip and brace starts at the floor. Lift to standing shows the position at the top. Lower and reset shows the return and explains when to bend your knees.','.stage-demo')
    await route('/exercises/Plank','.stage-demo')
    await open('Step-by-step form cues');await click('Hold and breathe')
    await snap('81-plank-hold','Plank: hold and breathe','Set up begins on forearms and knees. Hold and breathe shows how to maintain the posture and when to end the hold. Workout logging records time.','.stage-demo')
  })
  section='Mobile walkthrough'
  await viewport(390,844)
  await setAccount('active')
  await snap('82-mobile-today','Mobile Today','Resume workout opens the scheduled session. Open Menu to switch sections, or tap the LiftStreak logo to visit the public homepage.',null,'/','.today-dashboard')
  await sequence('Mobile navigation',async()=>{
    await click('','button[aria-label=Menu]','.site-nav')
    await snap('83-mobile-menu','Mobile navigation menu','Home opens the public homepage. Today opens your dashboard. The menu closes after selection. Account opens settings or privacy controls.','.site-links.menu-open')
    await key('Escape')
  })
  await snap('84-mobile-workout','Mobile workout logger','Use Jump to exercise to move through the session. Complete set saves the selected reps and weight. Previously logged sets can be edited.','.quick-set','/workout','.quick-set')
  await snap('85-mobile-diary','Mobile food diary','Pick the diary date and destination meal. A food result opens a portion preview before it is added to the diary.','.diary-quick-add','/nutrition?view=diary','.diary-quick-add')
  await route('/exercises/Plank','.stage-demo'); await open('Step-by-step form cues');
  await snap('86-mobile-exercise','Mobile illustrated exercise guide','Choose a stage or play the demonstration. Scroll down for At a glance, Add to workout, the muscle map and written instructions.','.stage-demo')
  }
  if(batch==='atlas'){
  account='active'
  await page.goto(url+'/muscles',{waitUntil:'domcontentloaded'})
  section='Muscle explorer'
  await viewport(1440,970)
  await route('/muscles','.atlas-layout')
  await until("document.querySelector('.atlas-map-pair svg') && document.querySelector('.atlas-exercise')",'Muscle map ready')
  await snap('89-explorer','Explore the muscle map','Open Explore muscles from Home, Today actions or the Exercise Library. Tap a muscle on the map or select one from the list to see its role and matching exercises.')
  await click('Arms','button','.atlas-group-list')
  await until("location.search.includes('biceps') && document.querySelector('.atlas-exercise')",'filtered explorer')
  await snap('90-explorer-group','Choose a muscle group','The map highlights the selected group. Open one of the three exercise suggestions to read its guide, or choose View all for the full filtered library.')
  await evaluate("document.querySelector('.atlas-exercise').click()")
  await click('More workout options')
  await snap('91-explorer-add','Add an exercise from the explorer','The guide links back to the selected muscle. More workout options opens this choice. Choose Add to a routine to pick a saved routine or draft, or start a one-off workout.','dialog[open]')
  await click('Add to a routine','a','dialog')
  await snap('92-explorer-routine','Choose a routine destination','Choose a saved routine and confirm, or add this exercise to the current routine draft. The builder lets you reorder exercises before logging.','.guide-workout-choice')
  await viewport(390,844)
  await snap('93-mobile-explorer','Mobile muscle explorer','Switch between Front and Back, or scroll down to use the muscle selector and exercise links.',null,'/muscles?muscle=calves','.atlas-layout')
  for (const width of [320, 375, 768, 1440]) {
    await viewport(width, 850)
    for (const side of ['Front', 'Back']) {
      if (width < 650) await page.locator('.atlas-map-views button').filter({ hasText: side }).click()
      const controls = page.locator('.map-controls').filter({ hasText: side + ' muscles' })
      const summary = controls.locator('summary')
      await summary.press('Enter')
      const targets = controls.locator('button')
      const sizes = await targets.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()))
      if (!sizes.length || sizes.some(rect => rect.width < 44 || rect.height < 44)) {
        throw new Error(side + ' muscle target too small at ' + width)
      }
      const shoulder = targets.filter({ hasText: 'Shoulders' })
      await shoulder.press('Space')
      await page.waitForSelector('.map-controls button[aria-pressed=true]:focus-visible')
      if (await shoulder.getAttribute('aria-pressed') !== 'true') throw new Error('Shoulder selection failed')
      await summary.press('Enter')
    }
  }
  section='Navigation and recovery'
  await viewport(1440,970)
  await snap('94-missing-route','Unknown page','An unrecognised address opens this recovery page. Choose Go to Today.',null,'/page-not-found','main h1')
  }
  if(batch==='extra'){
  account='active'
  await viewport(1440,970);await page.goto(url+'/home',{waitUntil:'domcontentloaded'})
  section='More paths and decisions'
  async function detail(id,title,copy,path,trigger) {
    await sequence(title,async()=>{
      await route(path)
      await open(trigger)
      const selector=await evaluate(`(()=>{const el=${find('summary',trigger)};el.parentElement.dataset.review='focus';return '[data-review="focus"]'})()`)
      await snap(id,title,copy,selector)
      await evaluate("document.querySelector('[data-review]')?.removeAttribute('data-review')")
    })
  }
  await detail('95-plan-reason','Why this training plan?','Read how schedule and equipment shaped the plan. Open Training preferences from Settings to change your answers.','/plan','Why this plan')
  await detail('96-plan-exercises','Preview a planned day','Expand a session to see its movements. A workout preview shows the prescription for that day. Open a movement guide for form and muscle information.','/plan','View session exercises')
  await detail('97-plan-move','Move an upcoming workout','Choose the source workout and an available destination. Review the proposed change before applying it.','/plan','Move an upcoming workout')
  await detail('98-saved-meals','Log a saved meal','Choose a saved meal to add its portions to the selected date and meal. Check the diary totals after adding it.','/nutrition?view=diary','Saved meals')
  await detail('99-copy-meal','Copy a meal to another date','Choose a different date, then Copy meal. Saving a meal for reuse also makes it available in the Saved meals list.','/nutrition?view=diary','Copy breakfast to another day')
  await detail('100-nutrition-guides','Read the nutrition guides','Browse food examples and meal timing guidance. Open the short explanations for topics you want to understand.','/nutrition','Nutrition guides')
  await sequence('Account deletion',async()=>{
    await route('/privacy');await click('Delete my account')
    await snap('101-account-deletion','Review account deletion','The privacy page also offers a JSON export. Deletion requires a password and explicit confirmation. Cancel closes this dialog. This demonstration stops before deletion.','dialog[open]')
    await key('Escape')
  })
  await sequence('Session variants',async()=>{
    await route('/workout','.session-options')
    for(const [id,title,button,copy] of [
      ['102-skip-workout','Skip a scheduled workout','Skip workout','Review the effect for the selected session. Confirm the skip or cancel to continue logging.'],
      ['103-reset-workout','Reset a workout','Reset this workout','Review the date and affected entries. Confirm only to clear that workout; Cancel keeps its sets.']
    ]) {await open('Session options');await click(button);await snap(id,title,copy,'dialog[open]');await key('Escape')}
  })
  await snap('104-workout-preview','Scheduled workout preview','A day link from the plan opens the workout prescription in preview mode. Use the exercise guide links to explore individual movements.',null,'/workout?day=1','main h1')
  await snap('105-history-date','Revisit a dated workout','History links open the recorded date. Review saved sets, then choose Edit session or Finish logging.',null,'/workout?date='+prev,'main h1')
  await setAccount('guest');await snap('106-guest-coach','Coach as a guest','The guest screen explains account access. Follow Log in to continue with an account and saved coaching history.',null,'/coach','main h1')
  }
  if(batch==='extra2'){
  account='active'
  await viewport(1440,970);await page.goto(url+'/home',{waitUntil:'domcontentloaded'})
  section='More paths and decisions'
  async function detail(id,title,copy,path,trigger) {
    await sequence(title,async()=>{
      await route(path)
      await open(trigger)
      const selector=await evaluate(`(()=>{const el=${find('summary',trigger)};el.parentElement.dataset.review='focus';return '[data-review="focus"]'})()`)
      await snap(id,title,copy,selector)
      await evaluate("document.querySelector('[data-review]')?.removeAttribute('data-review')")
    })
  }
  await detail('107-adaptive','Review an adaptive nutrition target','Open this panel to see whether sufficient intake and bodyweight records are available. When eligible, review the estimate and choose whether to apply it.','/body-progress','Adaptive calorie target')
  await detail('108-weekly-review','Weekly training review','See the week’s completed and missed workouts and your streak. In-app reminders use the days, local times and time zone you choose.','/plan','Weekly review')
  await sequence('Personal exercise',async()=>{
    await route('/workout?mode=custom&find=Demo%20unlisted%20movement')
    await open('as a personal exercise')
    await snap('109-personal-exercise','Add a personal exercise','Search for a movement. When it is missing, open the personal-exercise option and choose the tracking method before saving. The routine can then record the chosen metrics.','details[open]')
  })
  await sequence('Workout substitution',async()=>{
    await route('/workout','.set-table')
    await open('Exercise details')
    await click('Equipment busy')
    await snap('110-workout-swap','Substitute a workout exercise','Review available replacements and the scope of the change. The dialog describes what happens to existing sets. Cancel returns to the logger.','dialog[open]')
    await key('Escape')
  })
  await sequence('Shopping quantity',async()=>{
    await route('/nutrition?view=plan','.meal-transition')
    await route('/nutrition?view=shopping','.diet-shopping')
    await evaluate("document.querySelector('button[aria-label^=\"Edit quantity\"]').click()")
    await snap('111-shopping-edit','Edit a shopping quantity','Change the quantity for this shopping list and save it. The original meal recipe stays available when you reopen its ingredients.','details.shopping-list[open],button[aria-label^="Edit quantity"]')
  })
  await setAccount('restricted')
  await snap('112-restricted-nutrition','Nutrition without a target estimate','Nutrition setup and the diary offer different tools depending on the profile. Follow the safety guidance shown for the current answers.',null,'/nutrition?view=plan','main h1')
  }
  if(batch==='startup'){
  await viewport(1440,970);await page.goto(url+'/home',{waitUntil:'domcontentloaded'})
  section='More paths and decisions'
  async function detail(id,title,copy,path,trigger) {
    await sequence(title,async()=>{
      await route(path)
      await open(trigger)
      const selector=await evaluate(`(()=>{const el=${find('summary',trigger)};el.parentElement.dataset.review='focus';return '[data-review="focus"]'})()`)
      await snap(id,title,copy,selector)
      await evaluate("document.querySelector('[data-review]')?.removeAttribute('data-review')")
    })
  }
  await until(sel('.forge-hero'),'public home')
  slow=true
  await evaluate('history.replaceState(null, "", "/")')
  await send('Page.reload')
  await pause(8450)
  await snap('113-today-slow','Today is taking longer','While LiftStreak checks your saved activity, Open the public homepage enters the public site. After eight seconds, Try again restarts the check. A successful response still opens Today automatically.', '[data-kind="error"]')
  slow=false
  }
  if(batch==='flow'){
  section='From exercise guide to saved workout';await viewport(1440,970)
  await page.goto(url+'/exercises?q=plank',{waitUntil:'domcontentloaded'})
  await pause(1200);await until(sel('.library-card-link'),'results')
  await evaluate("document.querySelector('.library-card-link').click()")
  await click('More workout options','button')
  await click('Start a one-off workout','a','dialog')
  await click('Start one-off workout','button')
  await snap('114-plank-log','Enter a plank hold','From the plank guide, choose More workout options, Start a one-off workout, then confirm. Enter seconds or use Start timer. Log hold saves the duration.','.custom-set-form')
  await input('.custom-set-form input[name=seconds]','37')
  await click('Log hold','button','.custom-set-form')
  await until("document.querySelector('.custom-set-records .done-set')?.textContent.includes('37')",'saved hold')
  await send('Page.reload')
  await until("document.querySelector('.custom-set-records .done-set')?.textContent.includes('37')",'reopened hold')
  await snap('115-plank-reopen','Reopen the saved set','This guest logged a 37-second plank and refreshed the page. The saved duration is in the set table. Edit opens the saved entry; the next row is ready for another hold.','.custom-set-records')

  section='Exercise demonstration'
  await snap('116-video-guide','Open the squat demonstration','Play movement demonstration loads the publisher player. Open on YouTube opens the same video separately. Expand Step-by-step form cues for the illustrated sequence.', '.publisher-demo','/exercises/Barbell_Squat','.publisher-demo')
  }
} finally { await browser.close();server.closeAllConnections();server.close() }
