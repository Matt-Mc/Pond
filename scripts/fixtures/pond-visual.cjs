const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.POND_PLAYWRIGHT_PATH || 'playwright');

const url = process.env.POND_PREVIEW_URL || 'http://localhost:8082';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(url).hostname), 'QA runs against localhost only');
const launch = () => chromium.launch({
  headless: true,
  ...(process.env.POND_CHROME ? { executablePath: process.env.POND_CHROME } : {}),
});

// Ryan Moehring/USFWS, public domain. https://www.fws.gov/media/quivira-national-wildlife-refuge-sunset
const samplePhoto = fs.readFileSync(path.join(__dirname, 'quivira-sunset.jpg'));

const stamp = '2026-06-20T16:00:00.000Z';
const uid='11111111-1111-4111-8111-111111111111', friendId='22222222-2222-4222-8222-222222222222';
const profile={id:uid,display_name:'Alex Reed',bio:'Small walks, good books, and a slower kind of day.',avatar_url:null,created_at:stamp,updated_at:stamp};
const friend={...profile,id:friendId,display_name:'Jamie Park',bio:'Finding little moments worth keeping.'};
const user={id:uid,aud:'authenticated',role:'authenticated',email:'alex@example.test',created_at:stamp,app_metadata:{provider:'email'},user_metadata:{display_name:profile.display_name},factors:[]};
const posts=Array.from({length:12},(_,i)=>({
 id:'post-'+i,user_id:i%2?uid:friendId,content:i===0?'Took the long way home today. The light through the trees made the extra ten minutes feel like a gift.':i===1?'A small weekend ritual: tea, an open window, and a book I keep coming back to.':'A moment by the water. Nothing urgent, just something worth remembering.',
 image_url:[],created_at:new Date(Date.parse(stamp)-i*3600000).toISOString(),updated_at:stamp,
 profile_id:i%2?uid:friendId,profile_display_name:i%2?profile.display_name:friend.display_name,profile_avatar_url:null,profile_bio:friend.bio,profile_created_at:stamp,profile_updated_at:stamp,
}));
const photoPost = {
 ...posts[0],
 content: 'The last light at the marsh. I stayed until the birds settled and the water went quiet.',
 image_url: [friendId + '/quivira-sunset.jpg'],
};

async function installFixtures(context, signedIn, { appearance = JSON.stringify({ lighting: 'high-noon', atmosphere: 'full' }), photo = false } = {}) {
 const feedPosts = photo ? [photoPost, ...posts.slice(1)] : posts;
 const state={failResource:null,failNext:false, offsets:[], mutations:[]};
 await context.addInitScript(({signedIn,user,appearance})=>{
  if(appearance !== null && !localStorage.getItem('pond.appearance.v1')) localStorage.setItem('pond.appearance.v1', appearance);
  localStorage.setItem('pwa-install-dismissed',String(Date.now()+86400000));
  const expiresIn = 7 * 24 * 60 * 60;
  if(signedIn)localStorage.setItem('sb-pond-preview-auth-token',JSON.stringify({
   access_token:'local-fixture-access-token',refresh_token:'local-fixture-refresh-token',token_type:'bearer',expires_in:expiresIn,expires_at:Math.floor(Date.now()/1000)+expiresIn,user,
  }));
 },{signedIn,user,appearance});
 await context.route(/^https:\/\/[^/]+\.supabase\.co\//, route => route.abort('blockedbyclient'));
 await context.route('https://pond-preview.supabase.co/**',async route=>{
  const request=route.request(), u=new URL(request.url()), name=u.pathname.split('/').pop();
  let data=[], status=200, headers={'content-type':'application/json','access-control-allow-origin':'*'};
  if (request.method() === 'OPTIONS') return route.fulfill({
   status: 204, headers: { ...headers, 'access-control-allow-headers': '*' },
  });
  if (photo && request.method() === 'GET' && u.pathname === '/storage/v1/object/authenticated/post-images/' + photoPost.image_url[0]) {
   return route.fulfill({ status: 200, headers: { ...headers, 'content-type': 'image/jpeg' }, body: samplePhoto });
  }
  if(request.method()==='HEAD')return route.fulfill({status:200,headers:{...headers,'content-range':'0-0/0'}});
  if(state.failResource===name&&request.method()==='GET'){state.failResource=null;return route.fulfill({status:503,headers,body:JSON.stringify({message:'Simulated list failure'})});}
  if (!['GET','HEAD','OPTIONS'].includes(request.method()) &&
      !['get_feed_page','get_post_reaction_summaries','count_user_friends'].includes(name)) state.mutations.push(name);
  if(name==='get_feed_page'){
   const offset=request.postDataJSON().p_offset;state.offsets.push(offset);
   if(state.failNext){state.failNext=false;status=503;data={message:'Simulated temporary failure'};}
   else data=feedPosts.slice(offset,offset+10);
  } else if(name==='get_post_reaction_summaries') data=[{post_id:'post-0',emoji:'🌿',count:2,user_has_reacted:false,recent_user_names:['Alex','Jamie']}];
  else if(name==='profiles')data=u.searchParams.has('id')?profile:[friend];
  else if(name==='profile_settings')data={show_own_posts_in_feed:true,show_email:false,notifications_enabled:true,notify_comments:true,notify_friend_requests:true};
  else if(name==='posts')data=feedPosts.filter(p=>p.user_id===uid);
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

async function openAppearance(page) {
  await page.getByLabel('My profile', { exact: true }).click();
  await page.getByRole('button', { name: 'View full profile' }).click();
  await page.getByLabel('Settings', { exact: true }).click();
  await page.getByRole('radiogroup', { name: 'Lighting', exact: true }).waitFor();
}

async function installClock(context, start, tickMs = 30000) {
  await context.addInitScript(({ start, tickMs }) => {
    const RealDate = window.Date;
    const timer = window.setInterval.bind(window);
    const clockKey = '__pondFixtureClock';
    let anchor = Number(sessionStorage.getItem(clockKey) ?? start);
    let realStart = performance.now();
    let speed = 0;
    const now = () => Math.floor(anchor + (performance.now() - realStart) * speed);
    window.Date = new Proxy(RealDate, {
      apply: () => new RealDate(now()).toString(),
      construct: (target, args) => Reflect.construct(target, args.length ? args : [now()]),
      get: (target, name) => name === 'now' ? now : Reflect.get(target, name),
    });
    window.setInterval = (callback, delay, ...args) => timer(callback, delay === 30000 ? tickMs : delay, ...args);
    window.setPondFixtureClock = (time, multiplier = 0) => {
      anchor = time;
      realStart = performance.now();
      speed = multiplier;
      sessionStorage.setItem(clockKey, String(anchor));
      document.dispatchEvent(new Event('visibilitychange'));
    };
  }, { start, tickMs });
}

const setClock = (page, time, speed = 0) => page.evaluate(({ time, speed }) => {
  window.setPondFixtureClock(time, speed);
  return Date.now();
}, { time, speed });

module.exports = { installClock, installFixtures, launch, openAppearance, photoPost, posts, setClock, url };
