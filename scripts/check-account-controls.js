import assert from 'node:assert/strict'
import {once} from 'node:events'
import {createApp} from '../server/app.js'
import {prisma} from '../server/db.js'
if (!['localhost','127.0.0.1'].includes(new URL(process.env.DATABASE_URL).hostname) ||
    process.env.GYMFORGE_TEST_DATABASE !== 'disposable') throw new Error('Use a disposable local test database')
const app=createApp().listen(0,'127.0.0.1')
await once(app,'listening')
let cookie=''
const call=async(method,path,body,headers={})=>fetch('http://127.0.0.1:'+app.address().port+'/api/v1'+path,{method,headers:{cookie,'Content-Type':'application/json',...headers},body:body?JSON.stringify(body):undefined})
try {
 const account={email:'restore@example.test',password:'ExamplePass1',consent:true}
 assert.equal((await call('POST','/auth/register',{...account,consent:false})).status,400)
 assert.equal((await call('POST','/auth/register',{...account,role:'admin'})).status,400)
 const reg=await call('POST','/auth/register',account)
 assert.equal(reg.status,201)
 cookie=reg.headers.getSetCookie().map(s=>s.split(';')[0]).join('; ')
 assert.equal((await call('GET','/me',null,{'X-Workout-Owner':'wrong'})).status,409)
 const guest={action:'import',profile:null,sessions:[],favourites:['Pushups']}
 const transfer=()=>call('POST','/me/local-import',guest)
 assert.equal((await (await transfer()).json()).imported,true)
 assert.equal((await (await transfer()).json()).imported,false)
 assert.deepEqual((await (await call('GET','/exercises/favourites')).json()).slugs,['Pushups'])
 const exp=await call('GET','/privacy/export')
 assert.equal(exp.status,200)
 const data=await exp.json();assert.equal(data.email,account.email);assert.ok(data.privacyConsentAt);assert.equal(data.passwordHash,undefined)
 assert.equal((await call('DELETE','/privacy',{password:'wrong'})).status,403)
 const second=await call('POST','/auth/register',{...account,email:'delete@example.test'})
 cookie=second.headers.getSetCookie().map(s=>s.split(';')[0]).join('; ')
 assert.equal((await call('DELETE','/privacy',{password:account.password})).status,200)
 assert.equal(await prisma.user.count({where:{email:'delete@example.test'}}),0)
 for(let i=0;i<21;i++){const r=await call('POST','/auth/login',{});if(i===20)assert.equal(r.status,429)}
 await prisma.user.update({where:{id:data.id},data:{privacyConsentAt:null}})
 cookie=reg.headers.getSetCookie().map(s=>s.split(';')[0]).join('; ')
 assert.equal((await call('PATCH','/me',{})).status,403)
 assert.equal((await call('POST','/privacy/consent',{consent:true})).status,200)
 console.log('Consent, export, account isolation, deletion and rate limit passed')
}finally{app.close();await prisma.$disconnect()}
