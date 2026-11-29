const fs=require('fs'), path=require('path'), assert=require('assert/strict');
const {chromium}=require(process.env.POND_PLAYWRIGHT_PATH || 'playwright');
const url=process.env.POND_PREVIEW_URL || 'http://localhost:8082';
assert.ok(['localhost','127.0.0.1'].includes(new URL(url).hostname), 'QA runs against localhost only');
const out=path.resolve('.expo/qa');
fs.mkdirSync(out,{recursive:true});
const stamp=new Date().toISOString();
const uid='11111111-1111-4111-8111-111111111111', friendId='22222222-2222-4222-8222-222222222222';
const profile={id:uid,display_name:'Alex Reed',bio:'Small walks, good books, and a slower kind of day.',avatar_url:null,created_at:stamp,updated_at:stamp};
const friend={...profile,id:friendId,display_name:'Jamie Park',bio:'Finding little moments worth keeping.'};
const user={id:uid,aud:'authenticated',role:'authenticated',email:'alex@example.test',created_at:stamp,app_metadata:{provider:'email'},user_metadata:{display_name:profile.display_name},factors:[]};
const posts=Array.from({length:12},(_,i)=>({
 id:'post-'+i,user_id:i%2?uid:friendId,content:i===0?'Took the long way home today. The light through the trees made the extra ten minutes feel like a gift.':i===1?'A small weekend ritual: tea, an open window, and a book I keep coming back to.':'A moment by the water. Nothing urgent, just something worth remembering.',
 image_url:[],created_at:new Date(Date.now()-i*3600000).toISOString(),updated_at:stamp,
 profile_id:i%2?uid:friendId,profile_display_name:i%2?profile.display_name:friend.display_name,profile_avatar_url:null,profile_bio:friend.bio,profile_created_at:stamp,profile_updated_at:stamp,
}));
async function installFixtures(context,signedIn){
 const state={failResource:null,failNext:false, offsets:[], mutations:[]};
 await context.addInitScript(({signedIn,profile,user})=>{
  if(!localStorage.getItem('pond.appearance.v1'))localStorage.setItem('pond.appearance.v1',JSON.stringify({lighting:'day',atmosphere:'full'}));
  localStorage.setItem('pwa-install-dismissed',String(Date.now()+86400000));
  if(signedIn)localStorage.setItem('sb-pond-preview-auth-token',JSON.stringify({
   access_token:'local-fixture-access-token',refresh_token:'local-fixture-refresh-token',token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,user,
  }));
 },{signedIn,profile,user});
 await context.route('https://pond-preview.supabase.co/**',async route=>{
  const request=route.request(), u=new URL(request.url()), name=u.pathname.split('/').pop();
  let data=[], status=200, headers={'content-type':'application/json','access-control-allow-origin':'*'};
  if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
  if(request.method()==='HEAD')return route.fulfill({status:200,headers:{...headers,'content-range':'0-0/0'}});
  if(state.failResource===name&&request.method()==='GET'){state.failResource=null;return route.fulfill({status:503,headers,body:JSON.stringify({message:'Simulated list failure'})});}
  if(['POST','PATCH','DELETE'].includes(request.method())&&!u.pathname.includes('/rpc/'))state.mutations.push(name);
  if(name==='get_feed_page'){
   const offset=request.postDataJSON().p_offset;state.offsets.push(offset);
   if(state.failNext){state.failNext=false;status=503;data={message:'Simulated temporary failure'};}
   else data=posts.slice(offset,offset+10);
  } else if(name==='get_post_reaction_summaries') data=[{post_id:'post-0',emoji:'🌿',count:2,user_has_reacted:false,recent_user_names:['Alex','Jamie']}];
  else if(name==='profiles')data=u.searchParams.has('id')?profile:[friend];
  else if(name==='profile_settings')data={show_own_posts_in_feed:true,show_email:false,notifications_enabled:true,notify_comments:true,notify_friend_requests:true};
  else if(name==='posts')data=posts.filter(p=>p.user_id===uid);
  else if(name==='user')data=user;
  else if(name==='sync_catchup')data=null;
  else if(name==='count_user_friends')data=1;
  else if(name==='friendships')data=[];
  else if(name==='invite_codes')data={id:'invite-fixture',user_id:uid,code:'PONDTEST',created_at:stamp,uses_count:0,max_uses:null,expires_at:null,is_active:true};
  else if(name==='admin_users')data=null;
  else if(name==='factors')data={all:[],totp:[],phone:[]};
  const wantsSingle=request.headers().accept?.includes('vnd.pgrst.object');
  if(wantsSingle && Array.isArray(data))data=data[0]||null;
  await route.fulfill({status,headers,body:JSON.stringify(data)});
 });
 await context.routeWebSocket('wss://pond-preview.supabase.co/**',()=>{});
 return state;
}
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.POND_CHROME ? {executablePath:process.env.POND_CHROME} : {})});
 const errors=[];
 const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce',serviceWorkers:'block'});
 await installFixtures(context,false);
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);await page.getByText('Take it slow',{exact:true}).waitFor();
 for(const width of [360,390,768,1280,1440]){
  await page.setViewportSize({width,height:width<600?844:1000});
  await page.screenshot({path:path.join(out,'landing-'+width+'.png')});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'page overflow at '+width);
 }
 for(const phase of ['dawn','dusk','night']){
  await page.evaluate(phase=>localStorage.setItem('pond.appearance.v1',JSON.stringify({lighting:phase,atmosphere:'full'})),phase);
  await page.reload();await page.getByText('Take it slow',{exact:true}).waitFor();
  await page.screenshot({path:path.join(out,'landing-'+phase+'.png')});
 }
 await page.evaluate(()=>localStorage.setItem('pond.appearance.v1',JSON.stringify({lighting:'day',atmosphere:'full'})));
 await page.reload();await page.getByText('Take it slow',{exact:true}).waitFor();
 await page.evaluate(()=>{ document.body.style.zoom='2'; });
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'enlarged layout overflow');
 await page.screenshot({path:path.join(out,'landing-enlarged.png')});
 await page.evaluate(()=>{ document.body.style.zoom='1'; });
 await page.getByRole('button',{name:'Mark caught up',exact:true}).click();
 await page.getByText(/You’re all caught up/).waitFor();
 const signup = page.getByRole('link',{name:'Create an account'});
 await signup.focus();
 await signup.press('Enter');
 await page.getByLabel('Confirm password').waitFor();
 assert.equal(new URL(page.url()).pathname,'/signup');
 await page.reload();
 await page.getByLabel('Confirm password').waitFor();
 await page.getByRole('button',{name:'Log in',exact:true}).click();
 await page.getByText('Welcome back',{exact:true}).waitFor();
 assert.equal(new URL(page.url()).pathname,'/login');
 await page.goBack();
 await page.getByRole('link',{name:'Log in',exact:true}).click();
 await page.getByText('Welcome back',{exact:true}).waitFor();
 await page.getByLabel('Email',{exact:true}).waitFor();
 await page.getByText('Log in with email',{exact:true}).click();
 await page.getByText('Enter both your email and password.',{exact:true}).waitFor();
 await page.screenshot({path:path.join(out,'login-day.png')});
 await page.setViewportSize({width:390,height:600});
 await page.getByLabel('Password',{exact:true}).focus();
 await page.screenshot({path:path.join(out,'login-short-mobile.png')});
 await context.close();
 const signed=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'no-preference',serviceWorkers:'block'});
 const fixture=await installFixtures(signed,true);
 const app=await signed.newPage();app.on('pageerror',e=>errors.push(e.message));
 await app.goto(url);await app.getByText('Share a moment',{exact:true}).waitFor();
 await app.getByText(posts[0].content,{exact:true}).waitFor();
 await app.screenshot({path:path.join(out,'feed-day.png')});
 const scene=app.getByTestId('pond-scene').first();
 const before=await scene.locator(':scope > div').last().evaluate(el=>getComputedStyle(el).transform);
 await app.mouse.move(1300,850);
 await app.waitForFunction(before=>{
  const layers=document.querySelector('[data-testid="pond-scene"]').children;
  return getComputedStyle(layers[layers.length-1]).transform!==before;
 },before);
 await app.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});
 await app.waitForFunction(()=>document.documentElement.dataset.pondMotion==='off');
 await app.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
 await app.waitForFunction(()=>document.documentElement.dataset.pondMotion==='on');
 fixture.failNext=true;
 await app.getByTestId('feed-timeline').evaluate(el=>{el.scrollTop=el.scrollHeight;});
 await app.getByText('Older posts could not be loaded. Your place is saved.',{exact:true}).waitFor();
 await app.getByText('Try again',{exact:true}).click();
 await app.getByRole('button',{name:'Mark caught up',exact:true}).waitFor();
 assert.deepEqual(fixture.offsets.slice(-2),[10,10],'failed pagination must retry the same page');
 fixture.failResource='notifications';
 await app.getByLabel('Notifications',{exact:true}).click();
 await app.getByText('Notifications could not be loaded. Please try again.',{exact:true}).waitFor();
 await app.screenshot({path:path.join(out,'notifications-retry.png')});
 assert.equal(await app.getByText('All caught up!',{exact:true}).isVisible(),false);
 await app.getByText('Try again',{exact:true}).click();
 await app.getByText('All caught up!',{exact:true}).waitFor();
 await app.getByRole('button',{name:'Failed to load notifications. Dismiss notification',exact:true}).click();
 await app.screenshot({path:path.join(out,'notifications-day.png')});
 await app.getByText('Back',{exact:true}).click();
 await app.getByLabel('My profile',{exact:true}).click();
 await app.getByRole('button', { name: 'View full profile' }).click();
 await app.getByText('Activity',{exact:true}).click();
 await app.getByText('Contribution History',{exact:true}).waitFor();
 await app.screenshot({path:path.join(out,'profile-activity.png')});
 await app.getByText('Network',{exact:true}).click();
 fixture.failResource='friendships';
 await app.getByText('My Friends',{exact:true}).click();
 await app.getByText('Friends could not be loaded. Please try again.',{exact:true}).waitFor();
 assert.equal(await app.getByText('No friends yet',{exact:true}).isVisible(),false);
 await app.getByText('Try again',{exact:true}).click();
 await app.getByText('No friends yet',{exact:true}).waitFor();
 await app.getByRole('button',{name:'Failed to load friends. Dismiss notification',exact:true}).click();
 await app.screenshot({path:path.join(out,'friends-empty.png')});
 await app.getByRole('button',{name:'← Friends',exact:true}).click();
 await app.getByText('Friend Requests',{exact:true}).click();
 await app.getByText('No pending requests',{exact:true}).waitFor();
 await app.screenshot({path:path.join(out,'requests-empty.png')});
 await app.getByRole('button',{name:'← Friend Requests',exact:true}).click();
 await app.getByText('Invite Codes',{exact:true}).click();
 await app.getByText('Your Invite Link',{exact:true}).waitFor();
 await app.screenshot({path:path.join(out,'invites-day.png')});
 await app.getByText('Back to Profile',{exact:true}).click();
 await app.getByLabel('Settings',{exact:true}).click();
 await app.getByText('Appearance',{exact:true}).waitFor();
 const mutationsBefore=fixture.mutations.length;
 for(const phase of ['Night','Dawn','Dusk','Day']){
  await app.getByRole('radio',{name:phase+' lighting',exact:true}).click();
  await app.waitForFunction(phase=>JSON.parse(localStorage.getItem('pond.appearance.v1')).lighting===phase,phase.toLowerCase());
  await app.screenshot({path:path.join(out,'appearance-'+phase.toLowerCase()+'.png')});
 }
 await app.getByRole('radio',{name:'Night lighting',exact:true}).click();
 await app.getByRole('radio',{name:'Still atmosphere',exact:true}).click();
 await app.waitForFunction(()=>document.documentElement.dataset.pondMotion==='off');
 assert.equal(fixture.mutations.length,mutationsBefore,'appearance must stay device-local');
 await app.reload();await app.getByText('Share a moment',{exact:true}).waitFor();
 assert.equal(await app.evaluate(()=>JSON.parse(localStorage.getItem('pond.appearance.v1')).lighting),'night');
 await app.screenshot({path:path.join(out,'feed-night.png')});
 await app.setViewportSize({width:390,height:844});
 await app.screenshot({path:path.join(out,'feed-mobile.png')});
 await app.getByLabel('My profile',{exact:true}).click();
 await app.getByRole('button', { name: 'View full profile' }).click();
 await app.getByLabel('Settings',{exact:true}).click();
 await app.getByRole('radio',{name:'Full atmosphere',exact:true}).click();
 await app.waitForFunction(()=>document.documentElement.dataset.pondMotion==='on');
 await app.emulateMedia({reducedMotion:'reduce'});
 await app.waitForFunction(()=>document.documentElement.dataset.pondMotion==='off');
 await app.screenshot({path:path.join(out,'appearance-mobile.png')});
 assert.deepEqual(errors,[],'browser runtime errors');
 console.log('PASS: responsive landing, login validation, fixture feed, pagination retry, all lighting controls, persistence, device-local writes, reduced motion. Screenshots: '+out);
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
