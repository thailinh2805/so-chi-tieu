'use strict';
{
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
/* ---------- tiền ---------- */
const nf=new Intl.NumberFormat('vi-VN');
const vnd=n=>nf.format(Math.round(n))+'đ';
const short=n=>n>=1e6?nf.format(Math.round(n/1e5)/10)+'tr':n>=1000?nf.format(Math.round(n/1000))+'k':n?nf.format(n):'';
function parse(s){
  s=String(s||'').toLowerCase().replace(/[\sđ₫]/g,'');
  const m=s.match(/^([\d.,]+)(k|ngàn|nghìn|n|triệu|tr|m)?(\d*)$/);
  if(!m)return 0;
  const grouped=/^\d{1,3}([.,]\d{3})+$/.test(m[1]);
  let n=parseFloat(grouped?m[1].replace(/[.,]/g,''):m[1].replace(',','.'))||0;
  if(m[2]){const u=/^(k|n)/.test(m[2])?1e3:1e6;n*=u;if(m[3])n+=+m[3]*u/10**m[3].length}
  else if(n<1000&&!grouped)n*=1000;
  return Math.min(Math.round(n),1e11);
}

/* ---------- ngày ---------- */
const p2=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
const day=s=>{const[a,b,c]=s.split('-');return new Date(+a,b-1,+c)};
const plus=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);
const monday=d=>plus(d,-((d.getDay()+6)%7));
const dim=d=>new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
const WD=['CN','T2','T3','T4','T5','T6','T7'],WL=['Chủ nhật','Thứ hai','Thứ ba','Thứ tư','Thứ năm','Thứ sáu','Thứ bảy'];
const dm=d=>d.getDate()+'/'+(d.getMonth()+1);
const now=()=>{const d=new Date();return new Date(d.getFullYear(),d.getMonth(),d.getDate())};
function range(tab,d){
  if(tab==='d')return[d,d];
  if(tab==='w'){const a=monday(d);return[a,plus(a,6)]}
  return[new Date(d.getFullYear(),d.getMonth(),1),new Date(d.getFullYear(),d.getMonth()+1,0)];
}
const step=(tab,d,n)=>tab==='d'?plus(d,n):tab==='w'?plus(d,7*n):new Date(d.getFullYear(),d.getMonth()+n,1);
const same=(tab,a,b)=>+range(tab,a)[0]===+range(tab,b)[0];

/* ---------- trạng thái ---------- */
const PER={d:'ngày',w:'tuần',m:'tháng'};
const S={tab:'d',at:null,wiz:null};      // at=null nghĩa là hôm nay
let docs={},T=[],ready=false,cur=null,catCur=null,lastCat='an';
const at=()=>S.at?day(S.at):now();
const setup=()=>docs.setup;
const list=o=>Object.entries(o||{}).filter(e=>e[1]).map(([id,v])=>({id,...v})).sort((a,b)=>(a.o||0)-(b.o||0));
const cats=()=>list(setup()?.cats),incs=()=>list(setup()?.inc);
const nameOf=t=>{const m=t.t==='t'?setup()?.inc:setup()?.cats;return m?.[t.c]?.name||'Khoản đã bỏ'};
function rebuild(){
  T=[];
  for(const[k,v]of Object.entries(docs))if(k.startsWith('m-'))for(const[id,t]of Object.entries(v.items||{}))if(t&&!t.x&&t.d&&t.a>0)T.push({id,...t});
  T.sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:(b.s||0)-(a.s||0));
}

/* ---------- lưu trên máy ----------
   docs = {setup:{cats,inc,goal,home,start,su}, 'm-2026-12':{items:{id:{t,c,a,d,n,s,x,u}}}}
   u là lúc sửa gần nhất, x=1 là đã xóa. Khi gộp hai bản, mục nào sửa sau thì được giữ. */
const isO=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const merge=(a,b)=>{const r={...a};for(const k in b)r[k]=isO(b[k])&&isO(r[k])?merge(r[k],b[k]):b[k];return r};
const KEY='so-chi-tieu',SKEY='so-chi-tieu-dong-bo';
const sorted=x=>isO(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,sorted(x[k])])):x;
const same2=x=>JSON.stringify(sorted(x));
const newer=(x,y)=>{if(!x||!y)return x||y;const d=(y.u||0)-(x.u||0);return d?(d>0?y:x):same2(y)>same2(x)?y:x};
const joinMap=(a,b)=>{const r={...a};for(const k in b||{})r[k]=newer(r[k],b[k]);return r};
function join(a,b){
  const r={...a};
  for(const k in b){
    if(k!=='setup'){r[k]={items:joinMap(a[k]?.items,b[k].items)};continue}
    const x=a.setup,y=b.setup;if(!x){r.setup=y;continue}
    const s=newer({u:x.su,goal:x.goal,home:x.home},{u:y.su,goal:y.goal,home:y.home});
    r.setup={cats:joinMap(x.cats,y.cats),inc:joinMap(x.inc,y.inc),goal:s.goal,home:s.home,su:s.u||0,start:[x.start,y.start].filter(Boolean).sort()[0]||''};
  }
  return r;
}
/* dữ liệu từ file hoặc từ mạng: chỉ nhận đúng dạng mong đợi */
function clean(o){
  if(!isO(o)||o.setup&&!isO(o.setup))return null;
  const n=v=>Number.isFinite(+v)&&+v>0?Math.min(+v,1e15):0,s=(v,m)=>String(v??'').slice(0,m),okD=v=>/^\d{4}-\d\d-\d\d$/.test(v)?v:'';
  const map=(m,f)=>{const r={};if(isO(m))for(const k of Object.keys(m))if(/^[a-z0-9-]{1,40}$/i.test(k)&&isO(m[k]))r[k]=f(m[k]);return r};
  const r={};
  if(o.setup){const z=o.setup,base=c=>({name:s(c.name,60),lim:n(c.lim),o:n(c.o),off:!!c.off,u:n(c.u)});
    r.setup={cats:map(z.cats,c=>({...base(c),p:['d','w','m'].includes(c.p)?c.p:'m',fixed:!!c.fixed,due:n(c.due)<=31?Math.round(n(c.due)):0})),inc:map(z.inc,base),goal:n(z.goal),home:['tro','ktx','nha'].includes(z.home)?z.home:'nha',start:okD(z.start),su:n(z.su)}}
  for(const k of Object.keys(o))if(/^m-\d{4}-\d\d$/.test(k)&&isO(o[k]))
    r[k]={items:map(o[k].items,t=>t.x?{x:1,u:n(t.u)}:{t:t.t==='t'?'t':'c',c:s(t.c,40),a:n(t.a),d:okD(t.d),n:s(t.n,120),s:n(t.s),x:0,u:n(t.u)})};
  return r;
}
const load=()=>{try{return clean(JSON.parse(localStorage.getItem(KEY)||'{}'))||{}}catch{return{}}};
function keep(){
  docs=join(docs,load()); // một tab khác có thể vừa ghi
  try{localStorage.setItem(KEY,JSON.stringify(docs));return true}catch{toast('Trình duyệt này không cho lưu dữ liệu.');return false}
}
function absorb(d){
  const had=!!docs.setup;docs=join(docs,d);const ok=keep();
  if(!had&&docs.setup)S.wiz=null;
  rebuild();render();return ok;
}
let tick=0;
function put(id,patch){
  const u=tick=Math.max(Date.now(),tick+1),each=(m,f)=>Object.fromEntries(Object.entries(m).map(([k,v])=>[k,f(v)]));
  let p={...patch};
  if(id==='setup'){
    for(const k of['cats','inc'])if(p[k])p[k]=each(p[k],v=>({...v,u}));
    if('goal'in p||'home'in p)p.su=u;
  }else p={items:each(p.items,v=>v?{...v,x:0,u}:{x:1,u})};
  const old=docs[id]||{};
  docs={...docs,[id]:id==='setup'?merge(old,p):{items:{...old.items,...p.items}}};
  const ok=keep();rebuild();render();later();
  return Promise.resolve(ok);
}
const mk=d=>'m-'+d.slice(0,7);
const putTx=(id,t)=>{const{u,x,...v}=t;return put(mk(t.d),{items:{[id]:v}})};
const dropTx=t=>put(mk(t.d),{items:{[t.id]:null}});
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);

/* ---------- đồng bộ qua kho GitHub riêng tư ---------- */
const FILE='so-chi-tieu.json';
let sy=null,busy=false,again=false,wait=0,syMsg='';
try{sy=JSON.parse(localStorage.getItem(SKEY))}catch{}
if(!sy?.repo||!sy?.token)sy=null;
const enc=s=>{const b=new TextEncoder().encode(s);let r='';for(let i=0;i<b.length;i+=8192)r+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(r)};
const dec=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0)));
const gh=(c,path,o={})=>fetch('https://api.github.com/repos/'+c.repo+path,{...o,cache:'no-store',headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+c.token,...o.headers}});
const why=e=>e===401?'Mã truy cập sai hoặc đã hết hạn.':e===403?'Mã truy cập chưa có quyền ghi, hoặc GitHub đang giới hạn. Thử lại sau.':e===404?'Không thấy kho, hoặc mã truy cập chưa được cấp quyền vào kho này.':e==='bad'?'File dữ liệu trên GitHub bị hỏng nên chưa đồng bộ, dữ liệu trên máy vẫn an toàn.':typeof e==='number'?`GitHub báo lỗi ${e}. Thử lại sau.`:'Chưa có mạng. App sẽ đồng bộ khi có mạng.';
const say=m=>{syMsg=m;showSync()};
const later=()=>{if(sy){clearTimeout(wait);wait=setTimeout(sync,2500)}};
async function sync(){
  const c=sy;if(!c)return false;if(busy){again=true;return false}
  clearTimeout(wait);wait=0;busy=true;say('Đang đồng bộ…');let ok=false;
  try{
    for(let i=0;;i++){
      const g=await gh(c,`/contents/${FILE}?t=${Date.now()}`);let there={},sha;
      if(g.ok){
        const j=await g.json();sha=j.sha;let t=j.content?dec(j.content):'';
        if(!t&&j.size){const r=await gh(c,`/contents/${FILE}?t=${Date.now()}`,{headers:{Accept:'application/vnd.github.raw+json'}});if(!r.ok)throw r.status;t=await r.text()}
        try{there=clean(JSON.parse(t))}catch{there=null}
        if(!there)throw'bad';
      }else if(g.status!==404)throw g.status;
      if(sy!==c)return false;
      absorb(there);
      const mine=clean(docs);if(same2(mine)===same2(there))break;
      const p=await gh(c,`/contents/${FILE}`,{method:'PUT',body:JSON.stringify({message:'Cập nhật sổ chi tiêu',content:enc(JSON.stringify(mine)),sha})});
      if(p.ok)break;
      if((p.status!==409&&p.status!==422)||i>3)throw p.status; // máy kia vừa ghi: đọc lại rồi gộp
    }
    ok=true;const d=new Date();say(`Đã đồng bộ lúc ${p2(d.getHours())}:${p2(d.getMinutes())}.`);
  }catch(e){say(why(e))}
  finally{busy=false;if(again){again=false;later()}}
  return ok;
}
function showSync(){
  $('syOn').hidden=!sy;$('syOff').hidden=!!sy;
  $('syState').textContent=sy?`Kho ${sy.repo}. ${syMsg}`:'';
}
async function connect(repo,token){
  const c={repo,token};let r;
  try{r=await gh(c,'')}catch{return why()}
  if(!r.ok)return why(r.status);
  const j=await r.json();
  if(!j.private)return'Kho này đang công khai, ai cũng xem được sổ của bạn. Hãy đổi kho sang Private rồi kết nối lại.';
  sy=c;if(!await sync()){const m=syMsg;sy=null;showSync();return m}
  try{localStorage.setItem(SKEY,JSON.stringify(c))}catch{}
  navigator.storage?.persist?.();return'';
}

/* ---------- icon cho từng khoản ---------- */
const ICO={
home:'M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-6h4v6',bolt:'M13 3L5 14h6l-1 7 8-11h-6z',
family:'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2.5 20c0-3.5 2.2-6 5.5-6s5.5 2.5 5.5 6M16.5 12a2.5 2.5 0 1 0 0-5M16 14.5c3.300 0 5.500 2 5.500 5.500',
work:'M4 8h16v11H4zM9 8V5h6v3M4 13h16',grad:'M12 5L2 10l10 5 10-5zM6 12.500V17c3 2.500 9 2.500 12 0v-4.500M22 10v5',
medal:'M12 14a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM9 13.500L7.500 21l4.500-2.500 4.500 2.500L15 13.500',laptop:'M5 6h14v10H5zM2.500 19.500h19',
gift:'M4 11h16v9H4zM3 7.500h18V11H3zM12 7.500V20M12 7.500C9 7.500 7 6.500 7 5s3.500-2 5 2.500C13.500 3 17 3.500 17 5s-2 2.500-5 2.500z',
bowl:'M3 11h18c0 5-3.500 8.500-9 8.500S3 16 3 11zM9 7.500c-1-1.500 1-2 0-4M14 7.500c-1-1.500 1-2 0-4',
cup:'M6 8h12l-1.500 13h-9zM5 8h14M12 8l1.500-5H17M7 14h10',basket:'M3 10h18l-2 10H5zM7 10l4-6M17 10l-4-6M10 14v2.500M14 14v2.500',
park:'M4 4h16v16H4zM10 17V7.500h3a2.750 2.750 0 0 1 0 5.500h-3',fuel:'M5 20V4h9v16M3.500 20h12M8 8h3M14 12h2.500v4.500a1.750 1.750 0 0 0 3.500 0V9l-3-3',
car:'M4 16v-4l2-5.500h12L20 12v4zM4 12h16M6 16v2.500M18 16v2.500M7.500 14h.01M16.500 14h.01',bus:'M5 4h14v13H5zM5 11h14M8 17v2.500M16 17v2.500M8.500 14h.01M15.500 14h.01',
wrench:'M20 7.500a5 5 0 0 1-6.500 5L7 19a2.100 2.100 0 0 1-3-3l6.500-6.500a5 5 0 0 1 6-6.500L13.500 6l.5 3.500 3.500.5z',
phone:'M7 3h10v18H7zM11 18h2',wifi:'M3 10c5-5 13-5 18 0M6 13.500c3.500-3.300 8.500-3.300 12 0M9 17c1.800-1.600 4.200-1.600 6 0M12 20h.01',
music:'M9 17V5l10-2v12M9 17a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM19 15a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z',
film:'M3 5h18v14H3zM10 9l5 3-5 3z',cloud:'M7 18a4 4 0 0 1-.5-8 5.500 5.500 0 0 1 10.500-1.500A4.750 4.750 0 0 1 17 18z',
spark:'M11 4l1.800 5.200L18 11l-5.200 1.800L11 18l-1.800-5.200L4 11l5.200-1.800zM18.500 15.500v5M16 18h5',
gym:'M7 7v10M17 7v10M4 9.500v5M20 9.500v5M7 12h10',soap:'M7 11h10v9.500H7zM10 11V7.500h4V11M12 7.500V4h4.500M10 15.500h4',
book:'M12 6.500C10 5 7 4.500 3 5v13.500c4-.5 7 0 9 1.500 2-1.500 5-2 9-1.500V5c-4-.5-7 0-9 1.500zM12 6.500V20',
shirt:'M8.500 4L3 7l2 4.500 2-1V20h10v-9.500l2 1L21 7l-5.500-3a3.500 3.500 0 0 1-7 0z',
cut:'M6 9a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM6 20a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM8 8l12 9M8 16l12-9',
game:'M7.500 7h9a5 5 0 0 1 5 5.500c-.3 3-1 5-2.700 5-1.800 0-2.300-2.500-4.300-2.500h-5c-2 0-2.500 2.500-4.300 2.500-1.700 0-2.400-2-2.700-5A5 5 0 0 1 7.500 7zM8 9.500v3M6.500 11h3M15.500 10h.01M17.500 12h.01',
cake:'M4 20v-7h16v7zM4 16.500c2 1.500 3.500 1.500 5.300 0 1.800 1.500 3.600 1.500 5.400 0 1.800 1.500 3.300 1.500 5.300 0M12 13V8.500M12 5.500V4',
pill:'M5 13.5l8.5-8.5a3.900 3.900 0 0 1 5.500 5.500L10.500 19A3.900 3.900 0 0 1 5 13.500zM9.250 9.250l5.500 5.500',
bag:'M5 8h14l1 12.500H4zM9 11V7a3 3 0 0 1 6 0v4',card:'M3 5.500h18v13H3zM3 10h18M6.500 15h4',
heart:'M12 20C6 15.500 3 12.500 3 8.800A4.600 4.600 0 0 1 12 7a4.600 4.600 0 0 1 9 1.800c0 3.700-3 6.700-9 11.200z',
save:'M5 9h14v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM7 9V6h10v3M12 12v6M9.500 15h5',plane:'M21 3L3 10.500l6.500 3L13 20zM21 3L9.500 13.500',
paw:'M12 12c-3 0-5.500 3-5.500 5.500S9 20 12 19.500s5.500.5 5.500-2S15 12 12 12zM5 11.500h.01M9 7h.01M15 7h.01M19 11.500h.01',tag:'M4 4h8l8.500 8.500-8 8L4 12zM8 8h.01'};
const ICID={phong:'home',dien:'bolt',giadinh:'family',lamthem:'work',giasu:'grad',hocbong:'medal',tudo:'laptop',qua:'gift',an:'bowl',nuoc:'cup',cho:'basket',guixe:'park',xang:'fuel',congnghe:'car',buyt:'bus',suaxe:'wrench',data:'phone',wifi:'wifi',nhac:'music',phim:'film',cloud:'cloud',apphoc:'spark',gym:'gym',canhan:'soap',sach:'book',quanao:'shirt',mypham:'cut',choi:'game',tiec:'cake',thuoc:'pill',khac:'bag'};
/* khoản tự thêm hoặc đã đổi tên thì đoán theo tên, tên viết không dấu */
const ICKEY=[['tin iu|tinh iu|tinh yeu|nguoi yeu|hen ho|dam cuoi|ny','heart'],['no|vay|tra gop|spaylater|paylater|the tin dung|ngan hang','card'],['quy|tiet kiem|de danh|heo dat','save'],
['buyt|bus','bus'],['gym','gym'],['hoc bong','medal'],['meo|con cho|cun|thu cung|thu y','paw'],['di cho|sieu thi|nau an','basket'],['du lich|ve que|may bay|ve xe|tau','plane'],['nha tro|tien tro|phong tro|phong|nha|ktx','home'],['dien thoai|sim|4g|5g','phone'],['dien|nuoc sinh hoat','bolt'],['wifi|internet|mang','wifi'],
['ca phe|cafe|coffee|tra sua|tra|nuoc|an vat','cup'],['an|com|bun|pho|sang|trua|toi','bowl'],['xang|dau','fuel'],['gui xe|giu xe','park'],['sua xe|thay nhot|rua xe','wrench'],['bus|buyt','bus'],['grab|taxi|xe','car'],
['nhac|spotify|karaoke','music'],['phim|netflix|youtube','film'],['icloud|drive|luu tru','cloud'],['app|ai|chatgpt|claude','spark'],['gym|the thao|bong|cau long|boi','gym'],['game|choi|giai tri','game'],
['sach|vo|photo|in an|tai lieu','book'],['hoc phi|hoc|khoa hoc|gia su|day','grad'],['quan ao|quan|ao|giay|dep|tui','shirt'],['my pham|cat toc|toc|nail|son|spa','cut'],['thuoc|kham|benh|bao hiem|nha khoa','pill'],
['sinh nhat|tiec|cuoi','cake'],['qua|li xi|thuong','gift'],['luong|lam them','work'],['bo|me|ba|gia dinh','family'],['ban hang|online|freelance','laptop'],['dau goi|dau tam|kem danh rang','soap']].map(([k,i])=>[new RegExp('(^| )('+k+')( |$)'),i]);
const iconOf=(id,name)=>{
  const s=fold(String(name||'')).replace(/[^a-z0-9]+/g,' ').trim();
  return ICKEY.find(([r])=>r.test(s))?.[1]||ICID[id]||'tag';
};
const ico=(id,name,cls='ico')=>`<span class="${cls}" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${ICO[iconOf(id,name)]}"/></svg></span>`;

/* ---------- vẽ ---------- */
function html(el,s){
  if(el._h===s)return;
  const f=el.contains(document.activeElement)&&document.activeElement.dataset.f;
  el.innerHTML=el._h=s;
  if(f)el.querySelector(`[data-f="${CSS.escape(f)}"]`)?.focus({preventScroll:true});
}
let toastT;
function toast(m,undo){
  const el=$('toast'),b=el.querySelector('button');el.querySelector('span').textContent=m;
  b.hidden=!undo;b.onclick=()=>{el.hidden=true;undo()};el.style.paddingRight=undo?'8px':'18px';
  el.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>el.hidden=true,undo?8000:3500);
}
/* mức chi của một khoản quy ra kỳ đang xem; null = khoản không tính ở kỳ này */
function limit(c,tab,d){
  if(c.off)return 0;const l=c.lim||0;
  if(c.p===tab)return l;
  if(tab==='w')return c.p==='d'?l*live(tab,d):null;
  if(tab==='m')return c.p==='d'?l*live(tab,d):l*live(tab,d)/7;
  return null;
}
/* bắt đầu dùng giữa kỳ thì chỉ tính những ngày từ lúc bắt đầu */
const begin=()=>{const s=setup().start||'',f=T.length?T[T.length-1].d:'';return s&&f?(s<f?s:f):s||f};
function live(tab,d){const[a,b]=range(tab,d),s=begin(),x=s&&day(s)>a&&day(s)<=b?day(s):a;return Math.round((b-x)/864e5)+1}
const inTab=(c,tab)=>tab==='m'||c.p===tab||(tab==='w'&&c.p==='d');
function calc(tab,d){
  const[a,b]=range(tab,d).map(ymd),by={};let other=0,inc=0,wk=false;const M=setup().cats||{},rest=new Set;
  for(const t of T){if(t.d<a||t.d>b)continue;
    if(t.t==='t'){inc+=t.a;continue}
    const c=M[t.c];if(!c||inTab(c,tab))by[t.c]=(by[t.c]||0)+t.a;else{other+=t.a;rest.add(c.name);if(c.p==='w')wk=true}}
  const rows=cats().filter(c=>inTab(c,tab)&&(!c.off||by[c.id])).map(c=>({...c,spent:by[c.id]||0,max:limit(c,tab,d)}));
  return{rows,other,wk,rest:[...rest],inc,spent:Object.values(by).reduce((x,y)=>x+y,0),max:rows.reduce((x,r)=>x+r.max,0)};
}
const dueDate=(c,d)=>new Date(d.getFullYear(),d.getMonth(),Math.min(c.due,dim(d)));
const paidIn=(id,d)=>{const k=ymd(d).slice(0,7);return T.reduce((x,t)=>x+(t.t!=='t'&&t.c===id&&t.d.startsWith(k)?t.a:0),0)};
const title=(tab,d)=>{
  if(tab==='d')return same('d',d,now())?'Hôm nay':same('d',d,plus(now(),-1))?'Hôm qua':WL[d.getDay()]+', '+dm(d);
  if(tab==='w'){const[a,b]=range('w',d);return same('w',d,now())?'Tuần này':dm(a)+' đến '+dm(b)}
  return same('m',d,now())?'Tháng này':'Tháng '+(d.getMonth()+1)+'/'+d.getFullYear();
};
const full=d=>p2(d.getDate())+'/'+p2(d.getMonth()+1)+'/'+d.getFullYear();
const longDay=d=>(same('d',d,now())?'Hôm nay':same('d',d,plus(now(),-1))?'Hôm qua':WL[d.getDay()])+', '+full(d);
const whenBar=(tab,d)=>`<button data-go="-1" data-f="go-1" aria-label="${PER[tab]} trước">‹</button><span>${tab==='d'?longDay(d):title(tab,d)}</span><button data-go="1" data-f="go1" aria-label="${PER[tab]} sau" ${same(tab,d,now())?'disabled':''}>›</button>`;
const txRow=(t,withDay)=>{const sub=[withDay?WD[day(t.d).getDay()]+' '+dm(day(t.d)):'',esc(t.n)].filter(Boolean).join(', ');return`<button class="tx${sub?' sub':''}" data-tx="${esc(t.id)}" data-f="tx${esc(t.id)}">${ico(t.c,nameOf(t),t.t==='t'?'ico in2':'ico')}<span class="nm">${esc(nameOf(t))}</span><span class="num">${t.t==='t'?'+':'−'}${vnd(t.a)}</span>${sub?`<span class="small dim sb">${sub}</span>`:''}</button>`};

function catRow(r,tab,d){
  const over=r.max>0&&r.spent>r.max,paid=r.fixed&&paidIn(r.id,d)>0;
  const right=r.fixed&&tab==='m'?(paid?'<span class="paid">Đã trả</span>':`<button class="btn line" data-pay="${esc(r.id)}" data-f="pay${esc(r.id)}">Ghi đã trả</button>`)
    :`<button class="plus" data-add="${esc(r.id)}" data-f="add${esc(r.id)}" aria-label="Ghi khoản ${esc(r.name)}">+</button>`;
  const txt=r.fixed?`${paid?vnd(r.spent):r.max?vnd(r.max):'Chưa đặt mức'}${r.due?`, hạn ngày ${r.due}`:''}`
    :`<span class="num">${vnd(r.spent)}</span>${r.max?` trên <span class="num">${vnd(r.max)}</span>${over?`, <span class="bad">vượt ${vnd(r.spent-r.max)}</span>`:''}`:', chưa đặt mức'}`;
  return`<div class="it ic">${ico(r.id,r.name)}<div><div class="nm">${esc(r.name)}</div><div class="small dim">${txt}</div>${r.fixed||!r.max?'':`<div class="bar ${over?'over':''}"><i style="width:${Math.min(100,r.spent/r.max*100)}%"></i></div>`}</div>${right}</div>`;
}
function renderHome(){
  const tab=S.tab,d=at(),k=calc(tab,d),left=k.max-k.spent,isNow=same(tab,d,now()),part=tab!=='d'&&live(tab,d)<(tab==='w'?7:dim(d));
  for(const b of $('seg').children)b.setAttribute('aria-pressed',b.dataset.tab===tab);
  html($('when'),whenBar(tab,d));
  const w=title(tab,d).replace(/^(Hôm|Tuần|Thứ|Chủ|Tháng)/,x=>x.toLowerCase());
  let extra='';
  if(tab==='m'){
    const bal=k.inc-k.spent,g=setup().goal||0;
    extra=`<div class="figs" style="grid-column:1/-1;margin:0"><div><span class="dim">Đã nhận</span><strong class="num">${vnd(k.inc)}</strong></div><div><span class="dim">Đã chi</span><strong class="num">${vnd(k.spent)}</strong></div><div><span class="dim">Thu trừ chi</span><strong class="num">${bal<0?'−':''}${vnd(Math.abs(bal))}</strong></div>${g?`<div><span class="dim">Muốn để dành</span><strong class="num">${vnd(g)}</strong></div>`:''}</div>`;
  }
  html($('hero'),`<div><p>${!k.max?`Đã tiêu ${w}`:left>=0?`${isNow?'Còn tiêu được':'Còn dư'} ${w}`:`Đã vượt mức ${w}`}</p>
    <p class="big num">${vnd(k.max?Math.abs(left):k.spent)}</p>
    ${k.max?`<div class="meter ${left<0?'over':''}"><i style="width:${Math.min(100,k.spent/k.max*100)}%"></i></div><div class="ends dim"><span>Đã tiêu ${vnd(k.spent)}</span><span>Mức ${PER[tab]} ${vnd(k.max)}${part?`, tính từ ${dm(day(begin()))}`:''}</span></div>`:'<p class="dim">Đặt mức chi trong Thiết lập để biết còn tiêu được bao nhiêu.</p>'}</div>${extra}`);

  /* nhóm khoản */
  const G=tab==='d'?[['Khoản hằng ngày',r=>1]]:tab==='w'?[['Khoản theo tuần',r=>r.p==='w'],['Khoản hằng ngày, cộng cả tuần',r=>r.p==='d']]
    :[['Gói cước và khoản cố định',r=>r.p==='m'&&r.fixed],['Mua sắm lặt vặt trong tháng',r=>r.p==='m'&&!r.fixed],['Khoản theo tuần, cộng cả tháng',r=>r.p==='w'],['Khoản hằng ngày, cộng cả tháng',r=>r.p==='d']];
  let due='';
  if(isNow){
    const t0=now(),soon=cats().filter(c=>!c.off&&c.fixed&&c.due&&!paidIn(c.id,t0)&&dueDate(c,t0)<=plus(t0,5));
    if(soon.length&&tab!=='m')due=`<div class="due"><h2>Sắp đến hạn trả</h2>${soon.map(c=>{const n=Math.round((dueDate(c,t0)-t0)/864e5);
      return`<div class="it ic">${ico(c.id,c.name)}<div><div class="nm">${esc(c.name)}</div><div class="small">${c.lim?vnd(c.lim)+', ':''}${n<0?`quá hạn ${-n} ngày`:n===0?'hạn hôm nay':`còn ${n} ngày`}</div></div><button class="btn line" data-pay="${esc(c.id)}" data-f="pay${esc(c.id)}">Ghi đã trả</button></div>`}).join('')}</div>`;
  }
  const other=k.other?`<p class="dim">Ngoài ra ${tab==='d'?'trong ngày':'trong tuần'} còn chi <strong class="num">${vnd(k.other)}</strong> cho ${esc(k.rest.join('; '))}. Phần này tính ở mục ${k.wk?'Tuần và Tháng':'Tháng'}.</p>`:'';
  html($('cats'),due+G.map(([n,f])=>{const rs=k.rows.filter(f);if(!rs.length)return'';
    return`<div class="grp"><div class="hd"><h2>${n}</h2><span class="num dim">${vnd(rs.reduce((x,r)=>x+r.spent,0))}</span></div>${rs.map(r=>catRow(r,tab,d)).join('')}</div>`}).join('')+other
    ||'<p class="empty">Chưa có khoản nào ở mục này. Thêm khoản trong Thiết lập.</p>');

  /* biểu đồ + vừa ghi */
  const graph=(t,name,what)=>{
    const pts=t==='d'?[...Array(7)].map((_,i)=>plus(monday(d),i)):[...Array(6)].map((_,i)=>step(t,d,i-5));
    const vs=pts.map(p=>calc(t,p)),max=calc(t,d).max,hi=Math.max(max,...vs.map(v=>v.spent),1)*1.05;
    const lab=p=>t==='d'?WD[p.getDay()]:t==='w'?dm(monday(p)):'Th '+(p.getMonth()+1);
    return`<div><h2>${name}</h2><p class="small dim">${what}</p><div class="chart">${pts.map((p,i)=>`<button data-at="${ymd(p)}" data-ct="${t}" data-f="c${t}${i}" aria-pressed="${same(t,p,d)}" ${p>now()&&!same(t,p,now())?'disabled':''} aria-label="${title(t,p)}: ${vnd(vs[i].spent)}"><span class="num">${short(vs[i].spent)}</span><span class="c"><i class="${vs[i].max&&vs[i].spent>vs[i].max?'over':''}" style="height:${vs[i].spent/hi*100}%"></i>${max?`<u style="bottom:${max/hi*100}%"></u>`:''}</span><span>${lab(p)}</span></button>`).join('')}</div>${max?`<p class="small dim" style="margin-top:8px">Đường đứt là mức ${PER[t]}: ${vnd(max)}.${t==='w'?' Mỗi cột ghi theo ngày thứ hai đầu tuần.':''}</p>`:''}</div>`;
  };
  html($('charts'),graph('d','Các ngày trong tuần','Các khoản hằng ngày')+graph('w','6 tuần gần đây','Khoản ngày và khoản tuần')+graph('m','6 tháng gần đây','Tất cả các khoản'));
  let tip='';
  if(tab==='m'&&isNow){
    const mon=T.filter(t=>t.t!=='t'&&t.d.startsWith(ymd(d).slice(0,7))),first=mon.length?day(mon[mon.length-1].d):null;
    const run=k.rows.filter(r=>r.p!=='m').reduce((x,r)=>x+r.spent,0),days=first?Math.round((now()-first)/864e5)+1:0;
    if(days>=3&&run){const wait=k.rows.filter(r=>r.fixed&&!r.spent).reduce((x,r)=>x+r.max,0),e=k.spent+wait+run/days*(dim(d)-now().getDate());
      tip=`<p style="margin-bottom:24px">Giữ nhịp này, cả tháng bạn tiêu khoảng <strong class="num">${vnd(Math.round(e/1000)*1000)}</strong>${k.max&&e>k.max?', <span class="bad">vượt mức đã đặt</span>':''}.</p>`}
  }
  const rec=T.filter(t=>{const[a,b]=range(tab,d).map(ymd);return t.d>=a&&t.d<=b});
  html($('side'),`${tip}
    <div class="grp"><div class="hd"><h2>Đã ghi ${w}</h2>${rec.length>6?`<a href="#so" style="color:inherit">Xem cả ${rec.length} khoản</a>`:''}</div>${rec.slice(0,6).map(t=>txRow(t,tab!=='d')).join('')||'<p class="empty">Chưa ghi khoản nào. Bấm dấu + cạnh một khoản để ghi.</p>'}</div>`);
}
const fold=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
let logMax=200;
function renderLog(){
  const ms=[...new Set([ymd(now()).slice(0,7),...T.map(t=>t.d.slice(0,7))])].sort().reverse(),sel=$('fMonth'),v=sel.value;
  html(sel,'<option value="">Tất cả các tháng</option>'+ms.map(m=>`<option value="${esc(m)}">Tháng ${+m.slice(5)}/${esc(m.slice(0,4))}</option>`).join(''));sel.value=ms.includes(v)?v:'';
  const q=fold($('q').value.trim()),kd=$('fKind').value;
  const r=T.filter(t=>(!sel.value||t.d.startsWith(sel.value))&&(!kd||(t.t==='t'?'t':'c')===kd)&&(!q||fold(nameOf(t)+' '+(t.n||'')).includes(q)));
  const sum=k=>r.reduce((x,t)=>x+((t.t==='t')===k?t.a:0),0);
  $('logSum').textContent=`${r.length} khoản. Thu ${vnd(sum(true))}, chi ${vnd(sum(false))}.`;
  let out='',last='';
  for(const t of r.slice(0,logMax)){
    if(t.d!==last){last=t.d;const s=r.reduce((x,y)=>x+(y.d===last&&y.t!=='t'?y.a:0),0),d=day(last);out+=`<div class="day"><span>${WL[d.getDay()]}, ${dm(d)}</span><span class="num">Chi ${vnd(s)}</span></div>`}
    out+=txRow(t);
  }
  if(r.length>logMax)out+='<p style="padding-top:16px"><button class="btn line" id="more">Xem thêm</button></p>';
  html($('log'),out||`<p class="empty">${T.length?'Không có khoản nào khớp.':'Sổ còn trống. Khoản bạn ghi sẽ hiện ở đây.'}</p>`);
}
function renderInc(){
  const d=at(),k=calc('m',d),key=ymd(d).slice(0,7),got={};
  for(const t of T)if(t.t==='t'&&t.d.startsWith(key))got[t.c]=(got[t.c]||0)+t.a;
  const L=incs().filter(i=>!i.off||got[i.id]),exp=L.reduce((x,i)=>x+(i.off?0:i.lim||0),0),bal=k.inc-k.spent,g=setup().goal||0;
  html($('incWhen'),whenBar('m',d));
  html($('incFigs'),[['Đã nhận',k.inc],['Dự kiến nhận',exp],['Đã chi',k.spent],['Thu trừ chi',bal]].map(([n,v])=>`<div><span class="dim">${n}</span><strong class="num">${v<0?'−':''}${vnd(Math.abs(v))}</strong></div>`).join(''));
  html($('incList'),`<div class="grp"><div class="hd"><h2>Nguồn thu mỗi tháng</h2></div>${L.map(i=>{const v=got[i.id]||0;return`<div class="it ic">${ico(i.id,i.name,'ico in2')}<button data-inc="${esc(i.id)}" data-f="inc${esc(i.id)}" aria-label="Sửa ${esc(i.name)}"><span class="nm">${esc(i.name)}</span><br><span class="small dim">Đã nhận ${vnd(v)}${i.lim?` trên ${vnd(i.lim)}`:''}</span>${i.lim?`<span class="bar" style="display:block"><i style="width:${Math.min(100,v/i.lim*100)}%"></i></span>`:''}</button><button class="btn line" data-got="${esc(i.id)}" data-f="got${esc(i.id)}">Ghi nhận</button></div>`}).join('')||'<p class="empty">Chưa có nguồn thu nào.</p>'}
    <p style="padding-top:14px"><button class="btn line" data-inc="">Thêm nguồn thu</button></p></div>
    ${g?`<div class="grp"><div class="hd"><h2>Để dành</h2><span class="num dim">Mục tiêu ${vnd(g)}</span></div><p style="padding-top:12px">${bal>=g?`Bạn đang dư ${vnd(bal)}, đủ mục tiêu tháng này.`:`Còn thiếu <strong class="num">${vnd(g-Math.max(0,bal))}</strong> để đạt mục tiêu.`}</p><div class="bar"><i style="width:${Math.max(0,Math.min(100,bal/g*100))}%"></i></div></div>`:''}`);
  const tx=T.filter(t=>t.t==='t'&&t.d.startsWith(key));
  html($('incTx'),`<div class="grp"><div class="hd"><h2>Các lần nhận tiền</h2></div>${tx.map(t=>txRow(t,1)).join('')||'<p class="empty">Tháng này chưa ghi lần nhận tiền nào.</p>'}</div>`);
}
function renderSet(){
  if(drag)return; // đang kéo thì chưa vẽ lại
  const C=cats().filter(c=>!c.off);
  html($('setCats'),[['d','Tính theo ngày'],['w','Tính theo tuần'],['m','Tính theo tháng']].map(([p,n])=>{const r=C.filter(c=>c.p===p);
    return`<div class="grp"><div class="hd"><h2>${n}</h2><span class="num dim">${vnd(r.reduce((x,c)=>x+(c.lim||0),0))} mỗi ${PER[p]}</span></div><div class="sort">${r.map(c=>`<div class="rw" data-row="${esc(c.id)}"><button class="grip" data-grip data-f="gr${esc(c.id)}" aria-label="Di chuyển ${esc(c.name)}, dùng phím mũi tên lên hoặc xuống"><svg viewBox="0 0 24 24"><path d="M5 9h14M5 15h14"/></svg></button><button class="tx${c.fixed?' sub':''}" data-cat="${esc(c.id)}" data-f="cat${esc(c.id)}">${ico(c.id,c.name)}<span class="nm">${esc(c.name)}</span><span class="num">${c.lim?vnd(c.lim):'Chưa đặt mức'}</span>${c.fixed?`<span class="small dim sb">Cố định${c.due?', trả ngày '+c.due:''}</span>`:''}</button></div>`).join('')}</div>${r.length?'':'<p class="empty">Chưa có khoản nào.</p>'}<p style="padding-top:12px"><button class="btn line" data-newcat="${p}">Thêm khoản ${PER[p]}</button></p></div>`}).join(''));
  if(document.activeElement!==$('goal'))$('goal').value=setup().goal?nf.format(setup().goal):'';
  showSync();
}
const VIEWS={'tong-quan':renderHome,so:renderLog,'thu-nhap':renderInc,'thiet-lap':renderSet};
const view=()=>{const h=location.hash.slice(1);return VIEWS[h]?h:'tong-quan'};
function render(){
  if(!ready)return;
  const has=!!setup();if(!has&&!S.wiz)startWiz();
  $('load').hidden=true;$('wiz').hidden=!S.wiz;$('app').hidden=!!S.wiz;
  askSchool();
  if(S.wiz)return;
  const v=view();
  for(const k in VIEWS)$('v-'+k).hidden=k!==v;
  for(const a of $('nav').querySelectorAll('a'))a.hash==='#'+v?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current');
  VIEWS[v]();
}

/* ---------- hộp ghi khoản ---------- */
$('fNotes').innerHTML=[5000,10000,20000,50000,100000,200000,500000].map(v=>`<button type="button" class="btn line num" data-n="${v}" aria-label="Cộng thêm ${vnd(v)}">+${v/1000}k</button>`).join('')+'<button type="button" class="btn line" data-n="0">Xóa số</button>';
const kind=()=>$('tT').checked?'t':'c';
function fillCats(sel){
  const L=(kind()==='t'?incs():cats()).filter(c=>!c.off||c.id===sel).sort((a,b)=>'dwm'.indexOf(a.p||'d')-'dwm'.indexOf(b.p||'d'));
  $('fCats').innerHTML='<legend>'+(kind()==='t'?'Tiền từ đâu':'Chi cho khoản nào')+'</legend>'+(L.map(c=>`<label><input type="radio" name="c" value="${esc(c.id)}" id="c-${esc(c.id)}" ${c.id===sel?'checked':''}>${ico(c.id,c.name,'icm')}${esc(c.name)}</label>`).join('')||'<p class="dim">Chưa có mục nào, thêm trong Thiết lập hoặc Thu nhập.</p>');
}
const echo=(i,o)=>{const v=parse($(i).value);$(o).textContent=v?'= '+vnd(v):''};
function openTx(o={}){
  cur=o.id?o:null;const t=o.t||'c';
  $('dTxT').textContent=cur?'Sửa khoản đã ghi':'Ghi khoản mới';
  $(t==='t'?'tT':'tC').checked=true;fillCats(o.c||(t==='c'?lastCat:incs().find(i=>!i.off)?.id));
  $('fAmt').value=o.a?nf.format(o.a):o.raw||'';echo('fAmt','fEcho');$('fNote').value=o.n||'';
  setDay(o.d||(view()==='tong-quan'&&S.tab==='d'&&S.at)||ymd(now()));
  $('fDel').hidden=!cur;$('fErr').hidden=true;
  if(!$('dTx').open)$('dTx').showModal();
  $('fCats').querySelector(':checked')?.closest('label').scrollIntoView({block:'nearest'});
  $('dTx').scrollTop=0;if(!o.a)$('fAmt').focus();
}
let pick=null; // null = hôm nay, tính lúc bấm Lưu
function setDay(d){
  const a=ymd(now());if(d>a&&d!==cur?.d)d=a;
  pick=d===a?null:d;$('fDate').max=a;$('fDate').value=d;$('fDayL').textContent=longDay(day(d));$('fNext').disabled=d>=a;
}
const pickedDay=()=>pick||ymd(now());
$('fPrev').addEventListener('click',()=>setDay(ymd(plus(day(pickedDay()),-1))));
$('fNext').addEventListener('click',()=>setDay(ymd(plus(day(pickedDay()),1))));
$('fDate').addEventListener('change',e=>setDay(e.target.value||ymd(now())));
$('fKindTx').addEventListener('change',()=>fillCats(kind()==='c'?lastCat:incs().find(i=>!i.off)?.id));
$('fAmt').addEventListener('input',()=>echo('fAmt','fEcho'));
$('fNotes').addEventListener('click',e=>{const b=e.target.closest('[data-n]');if(!b)return;const n=+b.dataset.n;$('fAmt').value=n?nf.format(parse($('fAmt').value)+n):'';echo('fAmt','fEcho')});
$('fTx').addEventListener('submit',e=>{
  e.preventDefault();
  const a=parse($('fAmt').value),c=$('fCats').querySelector(':checked')?.value,d=pickedDay();
  const err=!a?'Nhập số tiền trước đã.':!c?'Chọn khoản cần ghi.':!/^\d{4}-\d\d-\d\d$/.test(d)?'Chọn ngày.':'';
  $('fErr').textContent=err;$('fErr').hidden=!err;if(err)return;
  const t={t:kind(),c,a,d,n:$('fNote').value.trim(),s:cur?.s||Date.now()},old=cur,id=cur?.id||uid();
  if(t.t==='c')lastCat=c;
  $('dTx').close();
  if(old&&mk(old.d)!==mk(d))putTx(id,t).then(ok=>ok&&dropTx(old));else putTx(id,t);
  toast(old?'Đã sửa.':`Đã ghi ${vnd(a)} cho ${nameOf(t)}.`,old?null:()=>dropTx({...t,id}));
});
$('fDel').addEventListener('click',()=>{const o=cur;$('dTx').close();dropTx(o);const{id,...t}=o;toast('Đã xóa khoản này.',()=>putTx(id,t))});

/* ---------- hộp sửa khoản / nguồn thu ---------- */
function openCat(kindC,id,p){
  const v=id?(setup()[kindC]||{})[id]:{name:'',p:p||'m',lim:0};if(!v)return;
  catCur={k:kindC,id};const inc=kindC==='inc';
  $('dCatT').textContent=(id?'Sửa ':'Thêm ')+(inc?'nguồn thu':'khoản chi');
  $('cName').value=v.name;$({d:'pD',w:'pW',m:'pM'}[v.p||'m']).checked=true;
  $('cLim').value=v.lim?nf.format(v.lim):'';echo('cLim','cEcho');$('cFix').checked=!!v.fixed;$('cDue').value=v.due||'';
  $('cPer').hidden=inc;$('cDel').hidden=!id;$('cErr').hidden=true;catForm();
  $('dCat').showModal();if(!id)$('cName').focus();
}
function catForm(){
  const inc=catCur?.k==='inc',p=$('pD').checked?'d':$('pW').checked?'w':'m';
  $('cLimL').textContent=inc?'Dự kiến nhận mỗi tháng':'Mức chi mỗi '+PER[p];
  $('cFixBox').hidden=inc||p!=='m';$('cDueBox').hidden=!$('cFix').checked;return p;
}
$('fCat').addEventListener('change',catForm);
$('cLim').addEventListener('input',()=>echo('cLim','cEcho'));
$('fCat').addEventListener('submit',e=>{
  e.preventDefault();const name=$('cName').value.trim();
  if(!name){$('cErr').textContent='Đặt tên cho khoản này.';$('cErr').hidden=false;return}
  const{k,id}=catCur,p=catForm(),fix=p==='m'&&$('cFix').checked,du=Math.round(+$('cDue').value);
  const v={name,lim:parse($('cLim').value),off:false};
  if(k==='cats')Object.assign(v,{p,fixed:fix,due:fix&&du>=1&&du<=31?du:0});
  if(!id)v.o=Date.now();
  $('dCat').close();put('setup',{[k]:{[id||uid()]:v}});toast('Đã lưu.');
});
$('cDel').addEventListener('click',()=>{const{k,id}=catCur;$('dCat').close();put('setup',{[k]:{[id]:{off:true}}});toast('Đã bỏ. Các lần đã ghi vẫn còn trong sổ.',()=>put('setup',{[k]:{[id]:{off:false}}}))});

/* ---------- bộ câu hỏi ---------- */
const TPL=[ // nhóm, id, tên, kỳ, mức gợi ý, bật sẵn, cố định
['nha','phong','Tiền trọ, tiền phòng','m',1500000,1,1],['nha','dien','Điện, nước','m',200000,1,1],
['thu','giadinh','Gia đình gửi','m',0,1],['thu','lamthem','Lương làm thêm','m',0,0],['thu','giasu','Dạy kèm, gia sư','m',0,0],['thu','hocbong','Học bổng, trợ cấp','m',0,0],['thu','tudo','Việc tự do, bán hàng online','m',0,0],['thu','qua','Quà, lì xì, thưởng','m',0,0],
['an','an','Ăn uống','d',70000,1],['an','nuoc','Cà phê, trà sữa, ăn vặt','d',15000,0],['an','cho','Đi chợ nấu ăn','w',200000,0],
['di','guixe','Gửi xe','d',5000,1],['di','xang','Xăng xe','w',70000,1],['di','congnghe','Grab, xe công nghệ','w',50000,0],['di','buyt','Vé xe buýt tháng','m',100000,0,1],['di','suaxe','Sửa xe, thay nhớt','m',100000,0],
['goi','data','Gói cước điện thoại, 4G','m',90000,1,1],['goi','wifi','Wifi, internet','m',60000,0,1],['goi','nhac','Nghe nhạc (Spotify, YouTube)','m',50000,0,1],['goi','phim','Xem phim (Netflix…)','m',70000,0,1],['goi','cloud','Lưu trữ (iCloud, Google One)','m',20000,0,1],['goi','apphoc','App học tập, AI','m',100000,0,1],['goi','gym','Phòng gym, thể thao','m',250000,0,1],
['le','canhan','Đồ dùng cá nhân','m',150000,1],['le','sach','Sách vở, in ấn, photo','m',100000,1],['le','quanao','Quần áo, giày dép','m',200000,0],['le','mypham','Mỹ phẩm, cắt tóc','m',150000,0],['le','choi','Đi chơi, giải trí','m',200000,0],['le','tiec','Quà tặng, sinh nhật, tiệc','m',100000,0],['le','thuoc','Thuốc, khám bệnh','m',50000,0],['le','khac','Mua lặt vặt khác','m',100000,1]];
const Q=[
 {t:'Bạn đang ở đâu?',s:'Để biết có cần tính tiền phòng, điện nước hay không.',g:'nha'},
 {t:'Tiền của bạn đến từ đâu?',s:'Chọn các nguồn thu và số tiền thường nhận mỗi tháng. Chưa chắc thì để trống.',g:'thu',p:'m'},
 {t:'Bạn ăn uống thế nào?',s:'Mức đang điền chỉ là gợi ý, sửa lại cho đúng với bạn. Gõ 70 là 70.000đ.',g:'an',p:'d'},
 {t:'Bạn đi lại bằng gì?',s:'Gửi xe tính theo ngày, xăng tính theo tuần. Bỏ chọn khoản bạn không dùng.',g:'di',p:'w'},
 {t:'Bạn đang trả gói cước nào hằng tháng?',s:'Điền ngày phải trả, app sẽ nhắc trên màn hình chính trước 5 ngày.',g:'goi',p:'m',fix:1},
 {t:'Mỗi tháng bạn hay mua lặt vặt gì?',s:'Những khoản này cộng dồn theo tháng.',g:'le',p:'m'},
 {t:'Bạn muốn để dành bao nhiêu mỗi tháng?',s:'Không bắt buộc. Bỏ trống nếu chưa muốn đặt mục tiêu.'},
 {t:'Kế hoạch chi tiêu của bạn',s:'Xem lại rồi bấm Dùng kế hoạch này. Sau này sửa được trong Thiết lập.'}];
function startWiz(){
  const s=setup(),rows={};
  TPL.forEach(([g,id,name,p,a,on,fixed],o)=>{
    const old=s?.[g==='thu'?'inc':'cats']?.[id];
    rows[id]={g,o:old?.o??o,name:old?.name||name,p:old?.p||p,fixed:old?!!old.fixed:!!fixed,on:s?!!old&&!old.off:!!on,amt:old?(old.lim?nf.format(old.lim):''):a?nf.format(a):'',due:old?.due||''};
  });
  if(s)for(const[src,g]of[['cats','le'],['inc','thu']])for(const c of list(s[src]))if(!rows[c.id]&&!c.off)
    rows[c.id]={g:src==='inc'?g:c.p==='d'?'an':c.p==='w'?'di':c.fixed?'goi':'le',o:c.o,name:c.name,p:c.p||'m',fixed:!!c.fixed,on:true,amt:c.lim?nf.format(c.lim):'',due:c.due||'',own:1};
  S.wiz={i:0,home:s?.home||'',rows,goal:s?.goal?nf.format(s.goal):''};drawWiz();
}
const wAll=()=>Object.entries(S.wiz.rows).map(([id,r])=>({id,...r})).filter(r=>r.on&&(r.g!=='nha'||S.wiz.home!=='nha')).map(r=>({...r,v:parse(r.amt)}));
function wRow(id,r){
  const unit=r.g==='thu'?'':'/'+PER[r.p];
  return`<div class="wr"><label class="chk"><input type="checkbox" id="w-on-${esc(id)}" data-w="on" data-id="${esc(id)}" data-f="on${esc(id)}" ${r.on?'checked':''}>${ico(id,r.name,'icm')}${r.own?`<input type="text" id="w-nm-${esc(id)}" data-w="name" data-id="${esc(id)}" data-f="nm${esc(id)}" value="${esc(r.name)}" maxlength="40" placeholder="Tên khoản" aria-label="Tên khoản">`:`<span>${esc(r.name)}</span>`}</label>
  ${r.on?`<span class="u"><input type="text" id="w-am-${esc(id)}" data-w="amt" data-id="${esc(id)}" data-f="am${esc(id)}" inputmode="decimal" autocomplete="off" value="${esc(r.amt)}" placeholder="0" aria-label="Số tiền cho ${esc(r.name||'khoản này')}">đ${unit}</span>`:'<span></span>'}
  ${r.on&&(r.fixed||r.own&&r.g!=='thu')?`<div class="ex">${r.own&&!r.fixed?`Tính theo<select id="w-p-${esc(id)}" data-w="p" data-id="${esc(id)}" data-f="p${esc(id)}">${Object.entries(PER).map(([k,n])=>`<option value="${k}" ${k===r.p?'selected':''}>${n}</option>`).join('')}</select>`:`Trả vào ngày<input type="number" min="1" max="31" inputmode="numeric" id="w-d-${esc(id)}" data-w="due" data-id="${esc(id)}" data-f="d${esc(id)}" value="${esc(r.due)}" aria-label="Ngày trả ${esc(r.name)}">hằng tháng`}</div>`:''}</div>`;
}
function drawWiz(){
  const W=S.wiz,q=Q[W.i],last=W.i===Q.length-1;
  $('wSteps').innerHTML=Q.map((_,i)=>`<i class="${i<=W.i?'on':''}"></i>`).join('');
  $('wTitle').textContent=q.t;$('wSub').textContent=q.s;
  $('wBack').textContent=W.i?'Quay lại':'Đóng';$('wBack').style.visibility=W.i||setup()?'':'hidden';
  $('wNext').textContent=last?'Dùng kế hoạch này':'Tiếp tục';$('wNext').disabled=W.i===0&&!W.home;$('wNext').style.opacity=$('wNext').disabled?.45:'';
  const rows=g=>Object.entries(W.rows).filter(e=>e[1].g===g).sort((a,b)=>a[1].o-b[1].o).map(([id,r])=>wRow(id,r)).join('');
  let b='';
  if(W.i===0){
    b=`<div class="opt">${[['tro','Thuê trọ, ở ghép'],['ktx','Ký túc xá'],['nha','Ở cùng gia đình, người thân']].map(([k,n])=>`<button data-home="${k}" data-f="h${k}" aria-pressed="${W.home===k}">${n}</button>`).join('')}</div>`;
    if(!setup())b+='<div class="had"><p>Đã có sổ từ trước?</p><div class="row"><button class="btn line" data-sy>Đồng bộ với máy khác</button><button class="btn line" data-imp>Nhập file sao lưu</button></div></div>';
    if(W.home&&W.home!=='nha')b+=rows('nha');
  }else if(q.g)b=rows(q.g)+`<p style="padding-top:14px"><button class="btn line" data-own="${q.g}">Thêm ${q.g==='thu'?'nguồn thu':'khoản'} khác</button></p>`;
  else if(!last)b=`<label class="lab amt" style="max-width:360px"><span>Số tiền <span class="dim" id="wEcho"></span></span><input type="text" id="wGoal" data-w="goal" data-f="goal" inputmode="decimal" autocomplete="off" value="${esc(W.goal)}" placeholder="Gõ 300 là 300.000đ"></label>`;
  else{
    const A=wAll(),c=A.filter(r=>r.g!=='thu'),sum=p=>c.filter(r=>r.p===p).reduce((x,r)=>x+r.v,0),D=sum('d'),K=sum('w'),M=sum('m');
    const inc=A.filter(r=>r.g==='thu').reduce((x,r)=>x+r.v,0),goal=parse(W.goal),all=D*30+K*30/7+M,left=inc-all-goal,names=p=>esc(c.filter(r=>r.p===p&&r.name).map(r=>r.name).join('; '));
    const can=Math.floor((inc-goal-K*30/7-M)/30/1000)*1000;
    b=[['d','Mỗi ngày',D],['w','Mỗi tuần',K],['m','Mỗi tháng',M]].map(([p,n,v])=>`<div class="sum"><span>${n}</span><strong class="num">${vnd(v)}</strong><span class="small dim" style="grid-column:1/-1">${names(p)||'Không có khoản nào'}</span></div>`).join('')
    +`<div class="sum"><span>Tổng chi một tháng 30 ngày</span><strong class="num">${vnd(all)}</strong></div>${goal?`<div class="sum"><span>Để dành</span><strong class="num">${vnd(goal)}</strong></div>`:''}<div class="sum"><span>Thu nhập một tháng</span><strong class="num">${vnd(inc)}</strong></div>
    <p style="padding-top:18px;font-size:18px">${!inc?'Bạn chưa điền thu nhập nên chưa so được thu với chi. Có thể thêm sau trong mục Thu nhập.':left>=0?`Thu đủ cho kế hoạch này, còn dư <strong class="num">${vnd(left)}</strong> mỗi tháng.`:`<span class="bad">Kế hoạch vượt thu nhập <strong class="num">${vnd(-left)}</strong> mỗi tháng.</span> ${can>0&&D?`Giữ các khoản khác thì mỗi ngày nên tiêu khoảng ${vnd(can)}, hiện là ${vnd(D)}.`:'Quay lại giảm bớt vài khoản sẽ dễ giữ hơn.'}`}</p>`;
  }
  const el=$('wBody');el._h=null;html(el,b);if($('wGoal'))echo('wGoal','wEcho');
}
$('wBody').addEventListener('input',e=>{const x=e.target,k=x.dataset.w;if(!k||k==='on'||k==='p')return;if(k==='goal'){S.wiz.goal=x.value;echo('wGoal','wEcho')}else S.wiz.rows[x.dataset.id][k]=x.value});
$('wBody').addEventListener('change',e=>{const x=e.target,k=x.dataset.w,r=S.wiz.rows[x.dataset.id];
  if(k==='on'){r.on=x.checked;drawWiz()}else if(k==='p'){r.p=x.value;drawWiz()}
  else if(k==='amt'){const v=parse(x.value);x.value=r.amt=v?nf.format(v):''}});
$('wBody').addEventListener('click',e=>{
  const h=e.target.closest('[data-home]'),o=e.target.closest('[data-own]');
  if(h){S.wiz.home=h.dataset.home;const r=S.wiz.rows.phong;if(r.amt===(h.dataset.home==='ktx'?'1.500.000':'400.000'))r.amt=h.dataset.home==='ktx'?'400.000':'1.500.000';drawWiz()}
  if(o){const g=o.dataset.own,id=uid(),q=Q[S.wiz.i];S.wiz.rows[id]={g,o:Date.now(),name:'',p:q.p,fixed:!!q.fix,on:true,amt:'',due:'',own:1};drawWiz();$('w-nm-'+id)?.focus()}
});
function go(n){S.wiz.i+=n;drawWiz();scrollTo(0,0);$('wTitle').focus({preventScroll:true})}
$('wBack').addEventListener('click',()=>{if(S.wiz.i)go(-1);else if(setup()){S.wiz=null;render()}});
$('wNext').addEventListener('click',()=>{
  const W=S.wiz;if(W.i<Q.length-1)return go(1);
  const c={},inc={},old=setup();
  for(const[id,r]of Object.entries(W.rows)){
    const name=r.name.trim(),on=r.on&&!!name&&(r.g!=='nha'||W.home!=='nha'),to=r.g==='thu'?inc:c,had=old?.[r.g==='thu'?'inc':'cats']?.[id];
    if(!on&&!had)continue;
    const du=Math.round(+r.due),v={name:name||had?.name||'Khoản khác',lim:parse(r.amt),o:r.o,off:!on};
    if(to===c)Object.assign(v,{p:r.p,fixed:r.p==='m'&&!!r.fixed,due:r.fixed&&du>=1&&du<=31?du:0});
    to[id]=v;
  }
  const keep=W;S.wiz=null;location.hash='tong-quan';scrollTo(0,0);
  put('setup',{cats:c,inc,goal:parse(W.goal),home:W.home,start:old?.start||ymd(now())}).then(ok=>{if(!ok&&!old){S.wiz=keep;drawWiz();render()}});
});

/* ---------- bấm chung ---------- */
$('add').addEventListener('click',()=>openTx(view()==='thu-nhap'?{t:'t'}:{}));
document.addEventListener('click',e=>{
  const b=e.target.closest('button,a');if(!b)return;const D=b.dataset;
  if('close'in D)b.closest('dialog').close();
  else if(D.tab){S.tab=D.tab;render()}
  else if(D.go){const tab=view()==='thu-nhap'?'m':S.tab,n=step(tab,at(),+D.go);S.at=n>=now()||same(tab,n,now())?null:ymd(n);render()}
  else if(D.at){if(D.ct)S.tab=D.ct;S.at=same('d',day(D.at),now())||same(S.tab,day(D.at),now())&&S.tab!=='d'?null:D.at;render()}
  else if(D.add)openTx({c:D.add});
  else if(D.pay){const c=setup().cats[D.pay],m=at();openTx({c:D.pay,a:c.lim||0,d:same('m',m,now())?ymd(now()):ymd(c.due?dueDate(c,m):range('m',m)[1])})}
  else if(D.got){const i=setup().inc[D.got];openTx({t:'t',c:D.got,a:i.lim||0,d:same('m',at(),now())?ymd(now()):ymd(range('m',at())[1])})}
  else if(D.tx){const t=T.find(t=>t.id===D.tx);if(t)openTx(t)}
  else if(D.cat)openCat('cats',D.cat);
  else if(D.newcat)openCat('cats',null,D.newcat);
  else if('inc'in D)openCat('inc',D.inc||null);
  else if(b.id==='more'){logMax+=200;renderLog()}
});
for(const d of[$('dTx'),$('dCat')])d.addEventListener('click',e=>{if(e.target===d)d.close()});
for(const i of['q','fMonth','fKind'])$(i).addEventListener('input',()=>{logMax=200;renderLog()});
$('goalSave').addEventListener('click',()=>{const v=parse($('goal').value);$('goal').value=v?nf.format(v):'';put('setup',{goal:v});toast(v?`Mục tiêu để dành: ${vnd(v)} mỗi tháng.`:'Đã bỏ mục tiêu để dành.')});
$('redo').addEventListener('click',()=>{startWiz();render();scrollTo(0,0)});
const safe=s=>/^[=+\-@\t]/.test(s)?"'"+s:s;
const table=()=>[['Ngày','Loại','Khoản','Số tiền','Ghi chú'],...T.map(t=>[t.d,t.t==='t'?'Thu':'Chi',safe(nameOf(t)),t.a,safe(t.n||'')])];
$('copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(table().map(r=>r.map(c=>String(c).replace(/[\t\n]/g,' ')).join('\t')).join('\n'));toast('Đã chép. Mở bảng tính rồi dán vào.')}catch{toast('Trình duyệt không cho chép.')}});
addEventListener('hashchange',()=>{render();scrollTo(0,0)});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)render()});

/* ---------- sao lưu, đồng bộ, khởi động ---------- */
function save(name,type,data){
  const a=document.createElement('a'),u=URL.createObjectURL(new Blob([data],{type}));
  a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),10000);
}
$('csv').addEventListener('click',()=>save('so-chi-tieu-'+ymd(now())+'.csv','text/csv','\ufeff'+table().map(r=>r.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(',')).join('\r\n')));
$('bak').addEventListener('click',()=>save('sao-luu-so-chi-tieu-'+ymd(now())+'.json','application/json',JSON.stringify(clean(docs))));
$('imp').addEventListener('change',async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  let d=null;try{d=clean(JSON.parse(await f.text()))}catch{}
  if(!d||!Object.keys(d).length)return toast('File này không phải bản sao lưu của sổ chi tiêu.');
  if(!d.setup&&!docs.setup)return toast('File thiếu phần thiết lập nên chưa nhập được.');
  if(absorb(d)){later();toast('Đã nhập và gộp vào sổ.')}
});
document.addEventListener('click',e=>{
  if(e.target.closest('[data-imp]'))$('imp').click();
  if(e.target.closest('[data-sy]')){$('sErr').hidden=true;$('dSync').showModal()}
});
$('dSync').addEventListener('click',e=>{if(e.target===$('dSync'))$('dSync').close()});
$('fSync').addEventListener('submit',async e=>{
  e.preventDefault();
  const repo=$('sRepo').value.trim().replace(/^https?:\/\/github\.com\//i,'').replace(/(\.git)?\/*$/,''),token=$('sTok').value.trim(),b=$('sGo');
  let err=!/^[\w.-]+\/[\w.-]+$/.test(repo)?'Tên kho có dạng ten-github/ten-kho.':!token||/\s/.test(token)?'Dán mã truy cập vào ô bên trên.':'';
  if(!err){b.disabled=true;b.textContent='Đang kết nối…';err=await connect(repo,token);b.disabled=false;b.textContent='Kết nối'}
  $('sErr').textContent=err;$('sErr').hidden=!err;if(err)return;
  $('sTok').value='';$('dSync').close();toast('Đã kết nối. Sổ sẽ tự đồng bộ.');
});
$('syNow').addEventListener('click',sync);
$('syStop').addEventListener('click',()=>{sy=null;clearTimeout(wait);try{localStorage.removeItem(SKEY)}catch{}showSync();toast('Đã ngắt đồng bộ. Sổ trên máy này vẫn còn.')});
addEventListener('online',sync);
addEventListener('storage',e=>{if(e.key===KEY&&e.newValue){const had=!!setup();docs=join(docs,load());if(!had&&setup())S.wiz=null;rebuild();render()}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden||wait)sync()});
setInterval(()=>{if(!document.hidden)sync()},60000);

/* ---------- hỏi nhanh: hôm nay có đi học không ----------
   Mỗi ngày hỏi một lần. Bấm Có thì ghi tiền gửi xe; id theo ngày nên hai máy cùng bấm vẫn chỉ ra một khoản. */
const AKEY='so-chi-tieu-di-hoc',PARK=2000;
let asked='';try{asked=localStorage.getItem(AKEY)||''}catch{}
const setAsked=d=>{asked=d;try{localStorage.setItem(AKEY,d)}catch{}askSchool()};
const parkCat=()=>{const L=cats().filter(c=>!c.off);return L.find(c=>c.id==='guixe')||L.find(c=>iconOf(c.id,c.name)==='park')};
function askSchool(){
  const d=ymd(now()),c=!S.wiz&&setup()&&parkCat();
  $('ask').hidden=!c||asked===d||T.some(t=>t.t!=='t'&&t.c===c.id&&t.d===d);
  if(c)$('askSub').textContent=`Bấm Có, app tự ghi ${vnd(PARK)} vào ${c.name}.`;
}
$('askYes').addEventListener('click',()=>{
  const d=ymd(now()),c=parkCat();if(!c)return askSchool();
  const t={t:'c',c:c.id,a:PARK,d,n:'Đi học',s:Date.now()},id='dihoc-'+d;
  setAsked(d);putTx(id,t).then(ok=>ok&&toast(`Đã ghi ${vnd(PARK)} cho ${c.name}.`,()=>{asked='';dropTx({...t,id});setAsked('')}));
});
$('askNo').addEventListener('click',()=>{setAsked(ymd(now()));toast('Hôm nay không đi học, không ghi tiền gửi xe.',()=>setAsked(''))});
setInterval(()=>{if(ready&&!document.hidden)askSchool()},60000); // qua ngày mới thì hỏi lại

/* ---------- kéo để sắp xếp ---------- */
let drag=null;
function reorder(ids){ // ids: thứ tự mới của một nhóm
  const M=setup().cats,o=ids.map(id=>M[id].o||0).sort((a,b)=>a-b),old={},patch={};
  for(let i=1;i<o.length;i++)if(o[i]<=o[i-1])o[i]=o[i-1]+1;
  ids.forEach((id,i)=>{if(M[id].o!==o[i]){old[id]={o:M[id].o||0};patch[id]={o:o[i]}}});
  if(!Object.keys(patch).length)return;
  put('setup',{cats:patch});toast('Đã đổi thứ tự.',()=>put('setup',{cats:old}));
}
const rowIds=box=>[...box.children].map(r=>r.dataset.row);
$('setCats').addEventListener('pointerdown',e=>{
  const g=e.target.closest('[data-grip]');if(!g||e.button||drag)return;
  e.preventDefault();g.focus({preventScroll:true});g.setPointerCapture(e.pointerId);
  const row=g.closest('.rw'),box=row.parentElement,rows=[...box.children];
  drag={id:e.pointerId,g,row,box,rows,from:rows.indexOf(row),to:rows.indexOf(row),h:row.offsetHeight,y0:e.clientY+scrollY,y:e.clientY,
    mid:rows.map(r=>{const b=r.getBoundingClientRect();return b.top+scrollY+b.height/2})};
  row.classList.add('lift');box.classList.add('sorting');drag.raf=requestAnimationFrame(slide);
});
function place(){
  const d=drag,lo=d.mid[0]-d.mid[d.from],hi=d.mid[d.mid.length-1]-d.mid[d.from];
  const dy=Math.max(lo,Math.min(hi,d.y+scrollY-d.y0)),c=d.mid[d.from]+dy;
  d.to=d.mid.filter((m,i)=>i!==d.from&&(i<d.from?m<c:m<=c)).length;
  d.rows.forEach((r,i)=>{r.style.transform=i===d.from?`translateY(${dy}px)`:i>d.from&&i<=d.to?`translateY(${-d.h}px)`:i<d.from&&i>=d.to?`translateY(${d.h}px)`:''});
}
function slide(){ // tự cuộn khi kéo sát mép màn hình
  if(!drag)return;const top=90,bot=innerHeight-130,v=drag.y<top?drag.y-top:drag.y>bot?drag.y-bot:0;
  if(v)scrollBy(0,Math.max(-14,Math.min(14,v/4)));place();drag.raf=requestAnimationFrame(slide);
}
function drop(ok){
  const d=drag;if(!d)return;if(ok)place();
  cancelAnimationFrame(d.raf);drag=null;
  d.row.classList.remove('lift');d.box.classList.remove('sorting');for(const r of d.rows)r.style.transform='';
  const ids=rowIds(d.box);if(ok&&d.to!==d.from){ids.splice(d.to,0,ids.splice(d.from,1)[0]);reorder(ids)}else render();
}
$('setCats').addEventListener('pointermove',e=>{if(drag&&e.pointerId===drag.id)drag.y=e.clientY});
$('setCats').addEventListener('pointerup',e=>{if(drag&&e.pointerId===drag.id){drag.y=e.clientY;drop(true)}});
for(const n of['pointercancel','lostpointercapture'])$('setCats').addEventListener(n,()=>drop(false));
$('setCats').addEventListener('keydown',e=>{
  if(drag&&e.key==='Escape')return drop(false);
  const g=e.target.closest('[data-grip]'),n=e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0;if(!g||!n||drag)return;
  e.preventDefault();const row=g.closest('.rw'),ids=rowIds(row.parentElement),i=ids.indexOf(row.dataset.row);
  if(i+n<0||i+n>=ids.length)return;
  ids.splice(i+n,0,ids.splice(i,1)[0]);reorder(ids);
});

try{localStorage.removeItem('so-chi-tieu-pin')}catch{} // bản cũ có mã PIN, nay đã bỏ
docs=load();rebuild();ready=true;render();showSync();sync();
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});
}
