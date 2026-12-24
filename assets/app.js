'use strict';
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='family-portal-commercial-v1';
let DB=JSON.parse(localStorage.getItem(KEY)||'{}');
DB=Object.assign({families:[],users:[],items:[],invites:[],payments:[],admin:null,
 pricing:FPCore.defaultPricing(),coupons:[],paymentAccounts:[],invoices:[],financeEntries:[],adBanner:FPCore.defaultAdBanner()},DB);
DB.pricing=Object.assign(FPCore.defaultPricing(),DB.pricing||{});
DB.pricing.plans=Object.assign(FPCore.defaultPricing().plans,(DB.pricing&&DB.pricing.plans)||{});
DB.adBanner=FPCore.normalizeAdBanner(DB.adBanner);
DB.paymentAccounts=DB.paymentAccounts.map(a=>({...a,kind:FPCore.paymentAccountKind(a),initials:a.initials||FPCore.accountInitials(a.provider)}));
FPCore.ensureDefaultAccount(DB.paymentAccounts);
FPCore.expirePaymentRequests(DB.payments);
let session=null;try{session=JSON.parse(sessionStorage.getItem('fpc-session')||'null')}catch(e){sessionStorage.removeItem('fpc-session')}
let tab='today';let adminTab='members';let memberQuery='';let memberState='all';let invoiceFamily='all';let invoiceStatus='all';let invoiceQuery='';let editingAccountId='';let checkout={plan:'family',coupon:'',applied:null};
let lastWhatsApp=null;let taskAssigneeId='';let selectedReadyTaskId='';
const save=()=>localStorage.setItem(KEY,JSON.stringify(DB));
async function hash(t){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
function confirmBox(text){return new Promise(r=>{$('#modalText').textContent=text;$('#modal').hidden=false;
 $('#modalYes').onclick=()=>{$('#modal').hidden=true;r(true)};$('#modalNo').onclick=()=>{$('#modal').hidden=true;r(false)}})}
const me=()=>session&&session.kind==='user'?DB.users.find(u=>u.id===session.id):null;
const myFamily=()=>{const u=me();return u?DB.families.find(f=>f.id===u.familyId):null};
const moneyFmt=v=>v===null||v===undefined?'--':Number(v).toLocaleString('ar-SA',{minimumFractionDigits:2,maximumFractionDigits:2})+' ر.س';
const fmt=t=>t?new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura',{dateStyle:'medium'}).format(t)+' / '+new Intl.DateTimeFormat('ar-SA-u-ca-gregory',{dateStyle:'medium'}).format(t):'--';
const roleName=FPCore.FAMILY_ROLES;
const displayMember=m=>FPCore.displayName(m,DB.users);
const familyMembers=fid=>DB.users.filter(x=>x.familyId===fid);
const memberLimit=(f,st)=>FPCore.PLANS[(st&&st.plan)||'family'].members;
function pwField(id,label,ac='new-password'){return`<label>${label}</label><div class="pw"><input id="${id}" type="password" autocomplete="${ac}"><button type="button" class="eye-btn" aria-label="إظهار كلمة المرور" title="إظهار كلمة المرور" onclick="const i=document.getElementById('${id}');i.type=i.type==='password'?'text':'password';this.setAttribute('aria-label',i.type==='password'?'إظهار كلمة المرور':'إخفاء كلمة المرور');this.title=i.type==='password'?'إظهار كلمة المرور':'إخفاء كلمة المرور'">👁️</button></div>`}


let restoreScope=null;
function downloadJson(filename,obj){
 const blob=new Blob([JSON.stringify(obj,null,2)],{type:'application/json'});
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
const backupDate=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh'}).format(new Date());
function backupCard(scope){
 const platform=scope==='platform';
 return`<div class="card"><h2>${platform?'النسخة الاحتياطية وإعادة ضبط المنصة':'النسخة الاحتياطية وإعادة ضبط بيانات عائلتك'}</h2>
 <p>${platform?'نسخة المنصة تشمل كل العائلات والحسابات والباقات وأكواد الخصم والإدارة المالية وحسابات الدفع والبنر الإعلاني وحساب مدير المنصة.':'نسخة عائلتك تشمل عائلتك وأفرادها ومهامها ومقاضيها ومواعيدها ودعواتها وطلبات اشتراكها فقط، ولا تشمل عائلات غيرك ولا إعدادات المنصة.'}
 ملف النسخة يحتوي تجزئات كلمات المرور، فاحتفظ به في مكان خاص ولا ترفعه أو ترسله لأحد.</p>
 <div class="row-actions">
 <button onclick="downloadBackup('${scope}')">أخذ نسخة احتياطية</button>
 <button class="alt" onclick="chooseRestore('${scope}')">استعادة النسخة</button>
 <button class="warn" onclick="resetData('${scope}')">إعادة ضبط البيانات</button></div>
 <p><small>${platform?'الاستعادة تستبدل بيانات المنصة كلها بالنسخة المختارة ثم تسجل خروجك لتدخل بحساب المدير في النسخة. إعادة الضبط تمسح بيانات المنصة والعائلات كلها ويبقى حساب مدير المنصة وحده.':'الاستعادة تستبدل بيانات عائلتك الحالية بالنسخة المختارة لعائلتك نفسها. إعادة الضبط تمسح مهام عائلتك ومقاضيها ومواعيدها ودعواتها فقط، ويبقى حسابك وأفراد عائلتك واشتراكك وطلبات دفعك.'} خذ نسخة احتياطية أولًا قبل الاستعادة أو إعادة الضبط.</small></p>
 <input id="restoreFile-${scope}" type="file" accept="application/json,.json" hidden onchange="handleRestoreFile(this,'${scope}')"></div>`;
}
function downloadBackup(scope){
 if(scope==='platform'){
  if(!(session&&session.kind==='admin'))return alert('أخذ نسخة المنصة بيد مدير المنصة فقط.');
  downloadJson(`family-portals-platform-backup-${backupDate()}.json`,FPCore.platformBackup(DB));
  alert('نُزّلت نسخة احتياطية كاملة للمنصة. احتفظ بها في مكان خاص ولا ترسلها لأحد.');
 }else{
  const u=me();if(!u||u.role!=='owner')return alert('أخذ نسخة العائلة بيد رب الأسرة فقط.');
  downloadJson(`family-portals-family-backup-${backupDate()}.json`,FPCore.familyBackup(DB,u.familyId));
  alert('نُزّلت نسخة احتياطية لعائلتك فقط. احتفظ بها في مكان خاص ولا ترسلها لأحد.');
 }
}
function chooseRestore(scope){
 if(scope==='platform'&&!(session&&session.kind==='admin'))return alert('استعادة نسخة المنصة بيد مدير المنصة فقط.');
 if(scope==='family'&&(!me()||me().role!=='owner'))return alert('استعادة نسخة العائلة بيد رب الأسرة فقط.');
 restoreScope=scope;document.getElementById('restoreFile-'+scope).click();
}
async function handleRestoreFile(input,scope){
 const file=input.files&&input.files[0];input.value='';
 if(!file)return;
 try{
  const text=await file.text();
  if(scope==='platform'){
   const b=FPCore.parsePlatformBackup(text),d=b.data;
   if(!await confirmBox(`تحذير استعادة نسخة المنصة: سيُستبدل كل ما في المنصة الآن بنسخة «${file.name}» المؤرخة ${b.exportedAt||'--'}، وفيها ${d.families.length} عائلة و${d.users.length} حساب و${d.invoices.length} فاتورة. ستسجل خروجك بعدها لتدخل بحساب مدير المنصة في النسخة. هل تؤكد الاستعادة؟`))return;
   DB=d;save();session=null;sessionStorage.removeItem('fpc-session');adminTab='members';render();
   alert('استُعيدت نسخة المنصة كاملة. ادخل الآن بحساب مدير المنصة الذي كان في النسخة.');
  }else{
   const u=me();if(!u||u.role!=='owner')throw new Error('استعادة نسخة العائلة بيد رب الأسرة فقط');
   const b=FPCore.parseFamilyBackup(text);
   if(b.data.family.id!==u.familyId)throw new Error('هذه النسخة لعائلة أخرى ولا تُستعاد في حسابك');
   if(!await confirmBox(`تحذير استعادة نسخة عائلتك: ستُستبدل بيانات عائلتك الحالية بنسخة «${file.name}» المؤرخة ${b.exportedAt||'--'}، وفيها ${b.data.users.length} فرد و${b.data.items.length} عنصر. بيانات العائلات الأخرى وإعدادات المنصة لن تتغير. هل تؤكد الاستعادة؟`))return;
   DB=FPCore.restoreFamilyBackup(DB,b,u.familyId);save();
   if(!me()){session=null;sessionStorage.removeItem('fpc-session')}
   render();alert('استُعيدت نسخة عائلتك بنجاح.');
  }
 }catch(e){alert('تعذرت الاستعادة: '+e.message)}
}
async function resetData(scope){
 try{
  if(scope==='platform'){
   if(!(session&&session.kind==='admin'))return alert('إعادة ضبط المنصة بيد مدير المنصة فقط.');
   if(!await confirmBox(`تحذير إعادة ضبط المنصة: ستُمسح كل العائلات (${DB.families.length}) والحسابات والباقات وأكواد الخصم والإدارة المالية وحسابات الدفع والبنر الإعلاني، ويبقى حساب مدير المنصة وحده. لا تراجع بعدها إلا بنسخة احتياطية. هل تؤكد إعادة الضبط؟`))return;
   DB=FPCore.resetPlatformData(DB);save();adminTab='members';render();
   alert('أُعيد ضبط بيانات المنصة، وبقي حساب مدير المنصة للدخول.');
  }else{
   const u=me();if(!u||u.role!=='owner')return alert('إعادة ضبط بيانات العائلة بيد رب الأسرة فقط.');
   const count=DB.items.filter(x=>x.familyId===u.familyId).length;
   if(!await confirmBox(`تحذير إعادة ضبط بيانات عائلتك: ستُمسح مهام عائلتك ومقاضيها ومواعيدها (${count} عنصر) ودعواتها، ويبقى حسابك وأفراد عائلتك واشتراكك وطلبات دفعك. بيانات العائلات الأخرى لن تتغير. لا تراجع بعدها إلا بنسخة احتياطية. هل تؤكد إعادة الضبط؟`))return;
   DB=FPCore.resetFamilyData(DB,u.familyId).db;save();tab='family';render();
   alert('أُعيد ضبط بيانات عائلتك، وبقي حسابك وأفرادها واشتراكك.');
  }
 }catch(e){alert('تعذرت إعادة الضبط: '+e.message)}
}
function adBannerHtml(){
 const b=FPCore.visibleAdBanner(DB.adBanner);if(!b)return'';
 const cta=b.ctaLabel&&b.ctaUrl?`<a class="btn big" href="${esc(b.ctaUrl)}" ${b.ctaUrl.startsWith('https://')?'target="_blank" rel="noopener"':''}>${esc(b.ctaLabel)}</a>`:'';
 return`<section class="ad-banner" aria-label="بنر إعلاني">
 ${b.image?`<img class="ad-banner-img" src="${b.image}" alt="">`:''}
 <div class="ad-banner-copy"><span class="eyebrow">إعلان</span>
 ${b.title?`<h2>${esc(b.title)}</h2>`:''}${b.text?`<p>${esc(b.text)}</p>`:''}${cta}</div></section>`;
}

function render(){
 let u=me();
 // جلسة قديمة أو تالفة لا تُبقي زر الخروج ظاهرًا على صفحة الدخول:
 // لا دخول إلا بمستخدم موجود فعلًا أو مدير منصة مضبوط فعلًا.
 const validSession=!!u||!!(session&&session.kind==='admin'&&DB.admin);
 if(session&&!validSession){session=null;u=null;sessionStorage.removeItem('fpc-session')}
 const admin=!!(session&&session.kind==='admin'&&DB.admin);
 const logoutBtn=$('#logout');
 logoutBtn.hidden=!validSession;
 logoutBtn.style.display=validSession?'':'none';
 $('#who').textContent=u?`${displayMember(u)} — ${roleName[u.role]||u.role}`:admin?'مدير المنصة — إدارة المشتركين والاشتراكات فقط':'';
 if(admin)return renderAdmin();
 if(!u)return renderAuth();
 const f=myFamily(),st=FPCore.subscriptionState(f);
 if(!st.canLogin){
  $('#app').innerHTML=`<div class="card"><h2>${st.state==='archived'?'حساب عائلتك مؤرشف':'حساب عائلتك محظور'}</h2>
  <p>${st.state==='archived'
   ?'أرشف مدير المنصة حساب عائلتك، فلا يمكن دخول أفرادها الآن. بيانات عائلتك محفوظة ولم تُحذف.'
   :'حظر مدير المنصة حساب عائلتك، فلا يمكن دخول أفرادها الآن. بيانات عائلتك محفوظة ولم تُحذف.'}</p>
  ${st.blockReason?`<p>سبب الحظر: <b>${esc(st.blockReason)}</b></p>`:''}
  <p>تواصل مع إدارة البوابة لمراجعة الحساب، ثم سجّل خروجك من الزر أعلى الصفحة.</p></div>`;
  return;
 }
 if(u.mustChangePassword)return renderChangeTempPassword(u);
 const items=FPCore.scoped(DB.items,u);
 const list=(kind)=>items.filter(i=>i.kind===kind);
 const row=i=>`<li>${esc(i.title)} ${i.when?`<span class="badge">${esc(i.when)}</span>`:''} <span class="badge">${esc(i.status||'')}</span>
   ${st.canEdit?`<button class="ghost" onclick="archiveItem('${i.id}')">أرشفة</button>`:''}</li>`;
 const section=(kind,title)=>`<div class="card"><h2>${title}</h2>
   ${list(kind).length?`<ul>${list(kind).map(row).join('')}</ul>`:'<p class="empty">لا عناصر بعد — --</p>'}
   ${st.canEdit?`<input id="new-${kind}" placeholder="عنوان جديد"><input id="when-${kind}" placeholder="الموعد أو ملاحظة (اختياري)">
   <button onclick="addItem('${kind}')">إضافة</button>`:'<p class="err">التعديل موقوف في حالتك الحالية؛ الاطلاع والتصدير متاحان، وجدّد أو رقِّ من تبويب الباقات.</p>'}</div>`;
 let body='';
 if(tab==='today')body=`<div class="card"><h2>لوحة اليوم — ${esc(f.name)}</h2>
   <p>الحالة: <b>${FPCore.SUBSCRIBER_STATES[st.state]||st.state}</b>
   ${st.plan?`— باقة ${FPCore.PLANS[st.plan].name}`:''} — تنتهي ${fmt(st.endsAt)}</p>
   <p>مهام: ${list('task').length} · مقاضي: ${list('shopping').length} · مواعيد: ${list('appointment').length}</p></div>
   ${renderTasks(u,f,st,true)}`;
 if(tab==='tasks')body=renderTasks(u,f,st,false);
 if(tab==='shopping')body=section('shopping','مقاضي وطلبات');
 if(tab==='appointments')body=section('appointment','مواعيد وتذكيرات')+'<p><small>عنوان ووقت فقط؛ لا أرقام هوية ولا وثائق حساسة ولا بيانات صحية مفصلة.</small></p>';
 if(tab==='family')body=renderFamily(u,f,st);
 if(tab==='plans')body=renderPlans(u,f,st);
 $('#app').innerHTML=`<nav>${[['today','اليوم'],['tasks','المهام'],['shopping','المقاضي'],['appointments','المواعيد'],['family','العائلة'],['plans','الباقات']]
   .map(([k,t])=>`<button class="${tab===k?'on':''}" onclick="tab='${k}';render()">${t}</button>`).join('')}</nav>${body}`;
 if(document.getElementById('fmRole'))updateMemberNameHint();
 if(document.getElementById('corrMember'))fillCorrectionForm();
 if(document.getElementById('contactMember'))fillContactForm();
}
function planCards(showAction){
 const taxNote=FPCore.validTaxNumber(DB.pricing.taxNumber)?'شامل الضريبة':'دون ضريبة';
 return `<div class="plans">${Object.entries(FPCore.PLANS).map(([k,p])=>{
 const price=FPCore.annualPrice(DB.pricing,k);
 return `<article class="plan ${k==='family'?'featured':''}">
 ${k==='family'?'<span class="ribbon">الأقرب لمعظم العائلات</span>':''}<h3>${p.name}</h3>
 <p class="members">حتى ${p.members} أفراد</p><ul>${p.features.map(x=>`<li>✓ ${x}</li>`).join('')}</ul>
 <p class="price">رسم سنوي فقط<br>${price===null?'<b>يُحدد السعر من إدارة البوابة</b>':`<b>${moneyFmt(price)}</b> / سنة<br><small>${taxNote}</small>`}</p>
 ${showAction?`<a class="btn" href="#register" onclick="document.getElementById('register').scrollIntoView({behavior:'smooth'});return false">ابدأ التجربة المجانية</a>`:''}
 </article>`}).join('')}</div>`;
}
function renderAuth(){
 $('#app').innerHTML=`
 <section class="main-banner" aria-label="بنر بوابة العائلات الرئيسي">
  <div class="banner-art" aria-hidden="true"><span class="banner-house">🏠</span><span class="banner-orbit o1">⭐</span><span class="banner-orbit o2">💌</span><span class="banner-orbit o3">🎨</span></div>
  <div class="banner-copy"><span class="eyebrow">بوابة العائلات • تجربة مغلقة</span>
   <h2>بوابة العائلات</h2><p class="banner-tag">بيتك منظم… وعائلتك أقرب</p>
   <p>مهام ومقاضي ومواعيد وطلبات أبناء ونقاط ومكافآت، بخصوصية وعزل لكل عائلة وسمات رسمية وأولاد وبنات.</p>
   <div class="hero-actions"><a class="btn big" href="#register">تسجيل رب أسرة</a><a class="btn big alt" href="#login">تسجيل الدخول</a></div>
  </div>
 </section>
 ${adBannerHtml()}
 <section class="hero">
  <div class="hero-copy"><span class="eyebrow">تجربة مغلقة • 14 يومًا بلا بطاقة</span>
   <h2>كل شؤون بيتك في مكان واحد…<br>دون رسائل ضائعة أو طلبات منسية</h2>
   <p>بوابة عائلية عربية تساعد رب الأسرة والأم والأبناء على تنظيم المهام والمقاضي والمواعيد وطلبات الأبناء ونقاطهم ومكافآتهم، بخصوصية وعزل كامل لكل عائلة.</p>
   <div class="hero-actions"><a class="btn big" href="#register">سجّل عائلتك مجانًا</a><a class="btn big alt" href="#login">عندي حساب — دخول</a></div>
   <ul class="trust"><li>✓ لا بطاقة للتجربة</li><li>✓ لا إعلانات ولا تتبع</li><li>✓ لا تتبع موقع ولا مراقبة أبناء</li><li>✓ عربي RTL بخط كبير</li></ul>
  </div>
  <div class="hero-card" aria-label="معاينة توضيحية للوحة اليوم">
   <div class="mock-head"><b>لوحة اليوم</b><span>اليوم</span></div>
   <div class="mock-row"><span>🛒 مقاضي البيت</span><b>3 طلبات</b></div>
   <div class="mock-row"><span>✅ مهام الأبناء</span><b>نقاط تُعتمد من الوالدين</b></div>
   <div class="mock-row"><span>📅 موعد قادم</span><b>تنبيه قبل الموعد</b></div>
   <div class="mock-row"><span>💌 طلب ابن</span><b>بانتظار اعتماد الأب أو الأم</b></div>
   <p><small>معاينة توضيحية لشكل اللوحة، وليست بيانات عائلة حقيقية.</small></p>
  </div>
 </section>

 <section class="section"><h2>لماذا بوابة العائلات؟</h2>
  <div class="features">
   ${[['🏠','بيت منظم','مهام ومشاوير ومقاضي ومواعيد في لوحة يوم واحدة، بدل تشتتها بين المحادثات والذاكرة.'],
      ['👨‍👩‍👧‍👦','كل فرد يعرف دوره','تكليف واضح من الأب أو الأم، وتأكيد إنجاز من الابن، واعتماد قبل احتساب النقاط.'],
      ['⭐','نقاط ومكافآت عادلة','مهام مصنفة بحسب العمر، ونقاط شهرية ومكافأة للمنجز يحددها الوالدان.'],
      ['💰','طلبات بميزانية واضحة','طلبات ذات تكلفة باعتماد والد قبل الشراء، وطلبات بلا تكلفة، وأثر كل طلب على الميزانية ظاهر.'],
      ['🔒','خصوصية وعزل','كل عائلة مساحة مستقلة، ومدير المنصة يرى الاشتراكات فقط ولا يرى محتوى العائلة.'],
      ['🎨','سمات للجميع','سمة رسمية هادئة، وسمة أولاد نشيطة، وسمة بنات ناعمة؛ جرّبها من أعلى الصفحة.']]
     .map(([i,t,d])=>`<article class="feature"><span class="icon">${i}</span><h3>${t}</h3><p>${d}</p></article>`).join('')}
  </div></section>

 <section class="section split"><div class="card"><h2>كيف تبدأ؟</h2><ol class="steps">
  <li><b>سجّل كرب أسرة</b> باسمك ورقم جوالك وبريدك وتاريخ ميلادك؛ رقم الجوال لا يتكرر لأنه من بيانات الدخول.</li>
  <li><b>أضف أفراد عائلتك</b> بنفسك، وضع كلمة مرور مؤقتة لكل فرد وأرسلها له واتساب.</li>
  <li><b>كلّف واعتمد وتابع</b> المهام والطلبات والمقاضي من لوحة اليوم، ونبّه المكلف برسالة واتساب جاهزة.</li>
  <li><b>جرّب 14 يومًا بلا بطاقة</b>، ثم اختر باقتك برسم سنوي إن ناسبتك.</li></ol></div>
 <div class="card"><h2>نصائح وإرشادات</h2><ul class="tips">
  <li>ابدأ بثلاث مهام فقط في أول أسبوع حتى لا تتحول البوابة إلى عبء.</li>
  <li>اجعل نقاط المهمة على قدر عمر الابن وجهده، واعتمد الإنجاز في اليوم نفسه.</li>
  <li>راجع طلبات الأبناء ذات التكلفة مع ميزانية البيت قبل الاعتماد.</li>
  <li>لا تدخل أرقام هوية أو وثائق حساسة أو بيانات صحية مفصلة؛ البوابة لتنظيم البيت فقط.</li>
  <li>غيّر كلمات المرور المؤقتة عند أول دخول، ولا تشارك كلمة مرورك مع أحد.</li></ul></div></section>

 <section class="section"><h2>الباقات — رسم سنوي</h2>${planCards(true)}
 <p class="notice">الاشتراك برسم سنوي فقط، والأسعار الظاهرة من لوحة تحكم إدارة البوابة. الدفع تحويل أو محفظة تختار حسابها، والتفعيل باعتماد مدير المنصة بعد الاستلام فقط. <b>لا بيع ولا قبض قبل الحسم النظامي.</b></p></section>

 <section class="section card"><h2>من أين أدخل؟ — أنت مالك المنصة ورب أسرة معًا</h2>
  <p>لك <b>حسابان منفصلان على هذا الجهاز</b> في التجربة المغلقة، وتدخل كل واحد من مكانه أدناه بنفس الصفحة:</p>
  <ol>
   <li><b>كمالك للمنصة:</b> انزل إلى بطاقة «مدير المنصة — دخول حسين كمالك للبوابة». أول مرة على هذا الجهاز اضغط «إعداد مدير المنصة أول مرة» ببريدك وكلمة مرور تختارها، وبعدها يصبح الزر «دخول المدير».</li>
   <li><b>كرب أسرة:</b> أول مرة على هذا الجهاز سجّل من بطاقة «تسجيل رب أسرة» (اسم العائلة واسمك وجوالك وبريدك وتاريخ ميلادك وكلمة مرور)، وبعدها ادخل من بطاقة «تسجيل الدخول» بجوالك أو بريدك.</li>
   <li>يجوز أن يكون البريد وكلمة المرور نفسهما للحسابين، لكن إعداد أحدهما لا ينشئ الآخر. ونموذج «تسجيل الدخول» يقبل أيضًا بريد المدير وكلمة مروره فيدخلك كمالك.</li>
   <li>الحسابات محلية في متصفح هذا الجهاز حتى ربط Firebase؛ ما أنشأته على جهاز آخر لا يظهر هنا، فأنشئ الحسابين أول مرة على الجهاز الذي ستستعمله.</li>
  </ol>
  <div class="hero-actions"><a class="btn big" href="#admin">دخول مالك المنصة</a><a class="btn big alt" href="#login">دخول رب الأسرة</a><a class="btn big" href="#register">تسجيل رب أسرة جديد</a></div></section>
 <section class="grid auth-grid">
 <form class="card auth" id="register" onsubmit="event.preventDefault();registerFamily()"><h2>تسجيل رب أسرة</h2><p>تجربة مجانية 14 يومًا بلا بطاقة وبلا تحويل تلقائي لمدفوع.</p>
  <label>اسم العائلة</label><input id="famName" autocomplete="off">
  <label>اسم رب الأسرة الكامل</label><input id="ownerName" autocomplete="off">
  <label>رقم الجوال (بيانات دخول، لا يتكرر)</label><input id="regMobile" inputmode="tel" placeholder="05xxxxxxxx" autocomplete="off">
  <label>البريد الإلكتروني</label><input id="regEmail" type="email" autocomplete="off">
  <label>تاريخ ميلاد رب الأسرة</label><input id="regBirth" type="date">
  ${pwField('regPass','كلمة المرور (8 أحرف فأكثر)')}
  <button type="submit">ابدأ التجربة المجانية</button><p id="regMsg"></p></form>

 <div class="card auth" id="login"><form onsubmit="event.preventDefault();login()"><h2>تسجيل الدخول</h2><p>ادخل برقم جوالك أو بريدك الإلكتروني وكلمة المرور التي سجلت بها <b>على هذا الجهاز</b>. الحسابات في التجربة المغلقة محلية في متصفح الجهاز حتى ربط Firebase، فالحساب المسجل على جهاز آخر لا يظهر هنا بعد؛ إن لم تسجل على هذا الجهاز فابدأ من «تسجيل رب أسرة».</p>
  <label>رقم الجوال أو البريد</label><input id="loginId" autocomplete="off">
  ${pwField('loginPass','كلمة المرور','current-password')}
  <button class="alt" type="submit">دخول</button><p id="loginMsg"></p></form>
  <hr><form onsubmit="event.preventDefault();joinInvite()"><h3>انضم بدعوة شريك إدارة أو عضو</h3><p><small>الزوجة والأبناء لا يحتاجون دعوة؛ رب الأسرة يدخل بياناتهم بنفسه من تبويب العائلة ويضع كلمة مؤقتة يرسلها واتساب.</small></p><label>رمز الدعوة</label><input id="invCode">
  <label>اسمك</label><input id="invName"><label>رقم جوالك</label><input id="invMobile" inputmode="tel" placeholder="05xxxxxxxx">
  <label>بريدك</label><input id="invEmail" type="email">
  ${pwField('invPass','كلمة المرور')}
  <button class="ghost" type="submit">انضمام</button><p id="invMsg"></p></form></div>

 <form class="card admin-box" id="admin" onsubmit="event.preventDefault();${DB.admin?'adminLogin':'adminSetup'}()"><h2>مدير المنصة — دخول حسين كمالك للبوابة</h2>
  <p>${DB.admin?'حساب المدير مضبوط على هذا الجهاز: ادخل ببريده وكلمة مروره.':'أول مرة على هذا الجهاز: أنشئ حساب مدير المنصة ببريدك وكلمة مرور تختارها، ثم يصبح هذا النموذج دخولًا للمدير.'} يدير المشتركين والاشتراكات وفواتيرهم وحساباته البنكية ومحافظه، ولا يرى محتوى أي عائلة. يمكنك استعمال بريدك نفسه لمدير المنصة ولتسجيلك كرب أسرة، فهما حسابان منفصلان في التجربة المغلقة، وحساب المدير محلي في متصفح هذا الجهاز حتى ربط Firebase.</p>
  <label>بريد المدير</label><input id="admEmail" type="email">${pwField('admPass','كلمة المرور','current-password')}
  <button class="warn" type="submit">${DB.admin?'دخول المدير':'إعداد مدير المنصة أول مرة'}</button>
  <p id="admMsg"></p></form>
 </section>

 <section class="section"><h2>أسئلة سريعة</h2><div class="faq">
  <details><summary>هل التجربة مجانية فعلًا؟</summary><p>نعم، 14 يومًا بلا بطاقة وبلا تحويل تلقائي إلى مدفوع. عند الانتهاء تبقى بياناتك للاطلاع والتصدير الأساسي ويتوقف التعديل حتى الترقية.</p></details>
  <details><summary>هل يرى مدير المنصة بيانات عائلتي؟</summary><p>لا؛ يرى الاشتراكات وطلبات الدفع وعدد الأفراد فقط، ولا يرى المهام أو الطلبات أو الرسائل أو بيانات الأبناء.</p></details>
  <details><summary>هل فيها تتبع موقع أو مراقبة للأبناء؟</summary><p>لا تتبع موقع ولا مراقبة ولا إعلانات. رب الأسرة يدخل بيانات زوجته وأبنائه بنفسه ويضع كلمة مؤقتة لكل فرد يرسلها واتساب، ويغيّرها الفرد عند أول دخول.</p></details>
  <details><summary>كيف أدفع بعد التجربة؟</summary><p>برسم سنوي بحسب الباقة، تحويلًا أو محفظة برقم الجوال، والتفعيل باعتماد مدير المنصة بعد الاستلام فقط. ولا بيع ولا قبض قبل الحسم النظامي.</p></details>
 </div></section>
`;
}

async function registerFamily(){
 const fam=FPCore.clean($('#famName').value),name=FPCore.clean($('#ownerName').value),
 mobile=FPCore.normalizeSaudiMobile($('#regMobile').value),email=FPCore.clean($('#regEmail').value).toLowerCase(),
 birthDate=$('#regBirth').value,pass=$('#regPass').value,msg=$('#regMsg');
 const err=FPCore.validateHeadRegistration({familyName:fam,name,mobile:$('#regMobile').value,email,birthDate,password:pass},DB.users);
 if(err)return msg.innerHTML=`<span class="err">${err}</span>`;
 const now=Date.now(),family={id:FPCore.id(),name:fam,createdAt:now,trialEndsAt:FPCore.trialEnd(now),subscription:null};
 const user={id:FPCore.id(),familyId:family.id,name,mobile,email,birthDate,role:'owner',passHash:await hash(pass)};
 DB.families.push(family);DB.users.push(user);save();
 session={kind:'user',id:user.id};sessionStorage.setItem('fpc-session',JSON.stringify(session));tab='today';render();
}
async function login(){
 const ident=FPCore.clean($('#loginId').value),mobile=FPCore.normalizeSaudiMobile(ident),passHash=await hash($('#loginPass').value);
 // دخول موحّد: بريد مدير المنصة وكلمة مروره يدخلان كمالك من النموذج نفسه
 if(DB.admin&&DB.admin.email===ident.toLowerCase()&&DB.admin.passHash===passHash){
  session={kind:'admin'};sessionStorage.setItem('fpc-session',JSON.stringify(session));adminTab='members';render();return;
 }
 const u=DB.users.find(x=>FPCore.clean(x.email).toLowerCase()===ident.toLowerCase()||(mobile&&FPCore.normalizeSaudiMobile(x.mobile)===mobile));
 if(!u||u.passHash!==passHash){
  const none=!DB.users.length&&!DB.admin;
  $('#loginMsg').innerHTML='<span class="err">'+(none?'لا يوجد أي حساب على هذا الجهاز بعد، لا كمالك ولا كرب أسرة. أنشئهما أول مرة من بطاقتي «مدير المنصة» و«تسجيل رب أسرة» في هذه الصفحة.':!u?'لا حساب رب أسرة بهذا الجوال أو البريد على هذا الجهاز. إن لم تسجل هنا من قبل فابدأ من «تسجيل رب أسرة»، وإن كنت تدخل كمالك فاستعمل بريد المدير الذي ضبطته هنا.':'كلمة المرور غير صحيحة لهذا الحساب على هذا الجهاز. تحقق منها وحاول مرة أخرى.')+'</span>';
  $('#loginMsg').scrollIntoView({behavior:'smooth',block:'center'});return;
 }
 const famState=FPCore.subscriptionState(DB.families.find(f=>f.id===u.familyId));
 if(!famState.canLogin){
  $('#loginMsg').innerHTML='<span class="err">'+(famState.state==='archived'
   ?'حساب عائلتك مؤرشف من مدير المنصة، فلا يمكن الدخول الآن. بيانات عائلتك محفوظة؛ تواصل مع إدارة البوابة.'
   :'حساب عائلتك محظور من مدير المنصة، فلا يمكن الدخول الآن. بيانات عائلتك محفوظة'+(famState.blockReason?'؛ سبب الحظر: '+esc(famState.blockReason):'')+'؛ تواصل مع إدارة البوابة.')+'</span>';
  $('#loginMsg').scrollIntoView({behavior:'smooth',block:'center'});return;
 }
 session={kind:'user',id:u.id};sessionStorage.setItem('fpc-session',JSON.stringify(session));tab='today';render();
}
async function joinInvite(){
 const inv=DB.invites.find(i=>i.code===FPCore.clean($('#invCode').value)&&!i.used&&i.expiresAt>Date.now());
 const msg=$('#invMsg');
 if(!inv)return msg.innerHTML='<span class="err">رمز الدعوة غير صالح أو منتهٍ.</span>';
 const name=FPCore.clean($('#invName').value),mobile=FPCore.normalizeSaudiMobile($('#invMobile').value),email=FPCore.clean($('#invEmail').value).toLowerCase(),pass=$('#invPass').value;
 if(!name||!mobile||!email.includes('@')||pass.length<8)return msg.innerHTML='<span class="err">أكمل الاسم ورقم جوال سعودي صحيح والبريد وكلمة مرور من 8 أحرف.</span>';
 if(DB.users.some(u=>FPCore.normalizeSaudiMobile(u.mobile)===mobile))return msg.innerHTML='<span class="err">رقم الجوال مسجل ولا يمكن تكراره.</span>';
 if(DB.users.some(u=>u.email===email))return msg.innerHTML='<span class="err">هذا البريد مسجل.</span>';
 const fam=DB.families.find(f=>f.id===inv.familyId),fst=FPCore.subscriptionState(fam);
 if(!fst.canLogin)return msg.innerHTML='<span class="err">حساب هذه العائلة '+(fst.state==='archived'?'مؤرشف':'محظور')+' من مدير المنصة؛ لا انضمام حتى يفك مدير المنصة الإيقاف.</span>';
 if(!FPCore.planAllows(fst.plan||'family',DB.users.filter(u=>u.familyId===inv.familyId).length+1))
  return msg.innerHTML='<span class="err">بلغت العائلة حد أفراد باقتها؛ يلزم ترقية الباقة قبل انضمام فرد جديد.</span>';
 const user={id:FPCore.id(),familyId:inv.familyId,name,mobile,email,role:inv.role,passHash:await hash(pass)};
 inv.used=true;DB.users.push(user);save();
 session={kind:'user',id:user.id};sessionStorage.setItem('fpc-session',JSON.stringify(session));render();
}
async function adminSetup(){
 if(DB.admin)return $('#admMsg').innerHTML='<span class="err">حساب المدير مضبوط أصلًا على هذا الجهاز؛ ادخل ببريده وكلمة مروره.</span>';
 const email=FPCore.clean($('#admEmail').value).toLowerCase(),pass=$('#admPass').value;
 if(!email.includes('@')||pass.length<8)return $('#admMsg').innerHTML='<span class="err">بريد صحيح وكلمة مرور من 8 أحرف.</span>';
 DB.admin={email,passHash:await hash(pass)};save();session={kind:'admin'};sessionStorage.setItem('fpc-session',JSON.stringify(session));render();
}
async function adminLogin(){
 const email=FPCore.clean($('#admEmail').value).toLowerCase(),passHash=await hash($('#admPass').value);
 if(DB.admin&&DB.admin.email===email&&DB.admin.passHash===passHash){
  session={kind:'admin'};sessionStorage.setItem('fpc-session',JSON.stringify(session));adminTab='members';render();return;
 }
 const owner=DB.users.find(x=>FPCore.clean(x.email).toLowerCase()===email&&x.passHash===passHash);
 $('#admMsg').innerHTML='<span class="err">'+(!DB.admin?'حساب مدير المنصة غير مضبوط على هذا الجهاز بعد؛ اضغط «إعداد مدير المنصة أول مرة».':owner?'هذه بيانات حسابك كرب أسرة، لا حساب المالك. ادخل بها من بطاقة «تسجيل الدخول»، أو استعمل بريد المدير وكلمة مروره هنا.':'بريد المدير أو كلمة مروره غير صحيحة على هذا الجهاز. تحقق من البريد الذي ضبطت به المدير هنا.')+'</span>';
 $('#admMsg').scrollIntoView({behavior:'smooth',block:'center'});
}
function renderAdmin(){
 FPCore.expirePaymentRequests(DB.payments);
 const nav=[['members','إدارة المشتركين'],['invoices','فواتير المشتركين'],['accounts','حساباتي البنكية ومحافظي'],['pricing','لوحة تحكم الباقات'],['coupons','أكواد الخصم'],['finance','الإدارة المالية'],['banner','البنر الإعلاني'],['backup','النسخة الاحتياطية']]
  .map(([k,t])=>`<button class="${adminTab===k?'on':''}" onclick="adminTab='${k}';render()">${t}</button>`).join('');
 let body='';
 if(adminTab==='members')body=renderMembers();
 if(adminTab==='invoices')body=renderInvoicesPage();
 if(adminTab==='accounts')body=renderAccountsPage();
 if(adminTab==='pricing'){
  body=`<div class="card"><h2>لوحة تحكم الباقات — الاشتراك السنوي فقط</h2>
  <p>أدخل <b>السعر السنوي فقط</b> لكل باقة؛ تظهر الأسعار في الصفحة الرئيسية فور الحفظ، والإدارة المالية تقرأها للفوترة دون تحرير. اترك السعر فارغًا إن لم يُحسم بعد فيظهر «--» دون سعر وهمي.</p>
  ${Object.entries(FPCore.PLANS).map(([k,pl])=>`<label>باقة ${pl.name} — السعر السنوي (ر.س)</label>
   <input id="price-${k}" type="number" min="0" step="0.01" value="${FPCore.annualPrice(DB.pricing,k)??''}" placeholder="فارغ = غير مضبوط">`).join('')}
  <label>الرقم الضريبي (اختياري — 15 رقمًا يبدأ وينتهي بـ3)</label>
  <input id="taxNumber" value="${esc(DB.pricing.taxNumber||'')}" placeholder="فارغ = لا ضريبة إطلاقًا">
  <p><small>${FPCore.validTaxNumber(DB.pricing.taxNumber)?'رقم ضريبي صحيح: ضريبة 15٪ إجبارية والسعر شاملها وتُستخرج منه في الفاتورة.':'لا ضريبة مطبقة حاليًا؛ رقم صحيح يعني ضريبة شاملة السعر، وفارغ يعني لا ضريبة إطلاقًا.'}</small></p>
  <label>مهلة سداد طلب الاشتراك (ساعات)</label>
  <input id="payDeadline" type="number" min="1" value="${DB.pricing.paymentDeadlineHours||24}">
  <button onclick="savePricing()">حفظ الأسعار والسياسات</button><p id="pricingMsg"></p></div>`;
 }
 if(adminTab==='coupons'){
  body=`<div class="card"><h2>أكواد خصم الاشتراك السنوي</h2>
  <p>الكود إما لباقة محددة فلا يعمل في غيرها، أو لجميع الباقات فيعمل في أي باقة. مدته بالأيام ولا تقل عن 5. الافتراضي للمشترك «بلا خصم»، والكود المخفي يعمل بالكتابة اليدوية فقط ولا يظهر في القائمة.</p>
  <label>الكود</label><input id="cpCode" placeholder="مثال: FAMILY10">
  <label>يطبق الكود على</label><select id="cpPlan"><option value="all">جميع الباقات</option>${Object.entries(FPCore.PLANS).map(([k,pl])=>`<option value="${k}">باقة ${pl.name} فقط</option>`).join('')}</select>
  <label>نسبة الخصم ٪</label><input id="cpPercent" type="number" min="1" max="90">
  <label>مدة الكود (أيام، 5 فأكثر)</label><input id="cpDays" type="number" min="5" value="30">
  <label><input type="checkbox" id="cpHidden" style="width:auto"> كود مخفي (بالكتابة اليدوية فقط)</label>
  <button onclick="addCoupon()">إنشاء الكود</button><p id="cpMsg"></p>
  <h3>الأكواد</h3>${DB.coupons.length?`<ul>${DB.coupons.map(c=>`<li><b>${esc(c.code)}</b> — ${FPCore.COUPON_PLANS[c.plan]?FPCore.COUPON_PLANS[c.plan].name:'--'} · خصم ${c.percent}٪ · ${c.hidden?'مخفي':'ظاهر'} · ينتهي ${fmt(c.expiresAt)} · استُخدم ${c.usedCount||0} ${c.archived?'<span class="badge">مؤرشف</span>':''}
   <button class="ghost" onclick="toggleCoupon('${c.id}')">${c.archived?'استعادة':'أرشفة'}</button></li>`).join('')}</ul>`:'<p class="empty">لا أكواد بعد — --</p>'}</div>`;
 }

 if(adminTab==='banner'){
  const b=FPCore.normalizeAdBanner(DB.adBanner);
  body=`<div class="card"><h2>البنر الإعلاني — الصفحة الرئيسية فقط</h2>
  <p>يظهر البنر الإعلاني في <b>الصفحة الرئيسية فقط</b> قبل التسجيل والدخول، ولا يظهر داخل حسابات العائلات ولا في لوحة مدير المنصة. عطّله فيختفي فورًا.</p>
  <label><input type="checkbox" id="adEnabled" ${b.enabled?'checked':''} style="width:auto"> تفعيل البنر الإعلاني في الصفحة الرئيسية</label>
  <label>عنوان الإعلان</label><input id="adTitle" value="${esc(b.title)}" placeholder="مثال: عرض الاشتراك السنوي">
  <label>نص الإعلان</label><textarea id="adText" rows="3" placeholder="اكتب نص الإعلان باختصار">${esc(b.text)}</textarea>
  <label>نص زر الإعلان (اختياري)</label><input id="adCtaLabel" value="${esc(b.ctaLabel)}" placeholder="مثال: سجّل عائلتك">
  <label>رابط زر الإعلان (اختياري — https:// أو #register)</label><input id="adCtaUrl" value="${esc(b.ctaUrl)}" placeholder="#register">
  <label>صورة البنر (اختيارية — صورة صغيرة)</label><input id="adImage" type="file" accept="image/*">
  ${b.image?'<p><img class="ad-banner-img" src="'+b.image+'" alt=""></p><label><input type="checkbox" id="adRemoveImage" style="width:auto"> إزالة صورة البنر الحالية</label>':''}
  <button onclick="saveAdBanner()">حفظ البنر الإعلاني</button><p id="adMsg"></p>
  <p><small>المعاينة الحية تكون في الصفحة الرئيسية بعد الحفظ وتسجيل الخروج أو فتحها كزائر.</small></p></div>`;
 }
 if(adminTab==='backup')body=backupCard('platform');
 if(adminTab==='finance')body=renderFinance();
 $('#app').innerHTML=`<nav>${nav}</nav>${body}`;
}
function stateBadge(r){
 const cls={active:'ok',trial:'',expired:'warn',suspended:'warn',blocked:'danger',archived:'muted'}[r.state]||'';
 return`<span class="badge ${cls}">${esc(r.stateLabel||FPCore.SUBSCRIBER_STATES[r.state]||r.state)}</span>`;
}
function renderMembers(){
 const all=FPCore.subscriberSummaries(DB);
 const rows=FPCore.filterSubscribers(all,memberQuery,memberState);
 const count=st=>all.filter(r=>r.state===st).length;
 const stat=(t,v)=>`<div class="card fin-card"><h3>${t}</h3><p class="fin-num">${v}</p></div>`;
 let body=`<div class="card"><h2>إدارة المشتركين</h2>
 <p>صفحة خاصة بمدير المنصة لإدارة اشتراكات العائلات: تفعيل وتمديد وإيقاف وحظر وفك حظر وأرشفة واستعادة، واعتماد طلبات الدفع. يظهر هنا اشتراك المشترك وتواصل رب أسرته وفواتيره فقط، ولا يظهر أي محتوى عائلي: لا مهام ولا مقاضي ولا مواعيد ولا بيانات أبناء.</p>
 <div class="grid">${stat('كل المشتركين',all.length)}${stat('اشتراك فعّال',count('active'))}${stat('تجربة مجانية',count('trial'))}
 ${stat('منتهية أو موقوفة',count('expired')+count('suspended'))}${stat('محظورة',count('blocked'))}${stat('مؤرشفة',count('archived'))}
 ${stat('طلبات دفع معلقة',all.reduce((s,r)=>s+r.pendingCount,0))}</div>
 <form class="filter-grid" onsubmit="event.preventDefault();memberQuery=document.getElementById('memberQuery').value;memberState=document.getElementById('memberState').value;render()">
  <div><label>بحث بالعائلة أو رب الأسرة أو الجوال أو البريد</label><input id="memberQuery" value="${esc(memberQuery)}" placeholder="اكتب للبحث"></div>
  <div><label>الحالة</label><select id="memberState"><option value="all" ${memberState==='all'?'selected':''}>كل الحالات</option>
  ${Object.entries(FPCore.SUBSCRIBER_STATES).filter(([k])=>k!=='none').map(([k,t])=>`<option value="${k}" ${memberState===k?'selected':''}>${t}</option>`).join('')}</select></div>
  <div class="filter-actions"><button type="submit">بحث وتصفية</button>
  <button type="button" class="ghost" onclick="memberQuery='';memberState='all';render()">عرض الكل</button></div></form></div>
 <div class="card"><h2>طلبات دفع بانتظار الاعتماد</h2>${pendingPaymentsHtml()}
 <p class="err">لا اعتماد ولا قبض قبل الحسم النظامي؛ هذه الشاشة لاختبار الدورة في التجربة المغلقة فقط.</p></div>`;
 if(!rows.length)body+='<div class="card"><p class="empty">لا مشتركين مطابقين — --</p></div>';
 body+=rows.map(r=>{
  const f=DB.families.find(x=>x.id===r.familyId);
  const wa=r.headMobile?FPCore.whatsappLink({mobile:r.headMobile},
   'السلام عليكم '+r.headName+'، معك إدارة بوابة العائلات بخصوص اشتراك عائلتك.'):null;
  const planOptions=Object.entries(FPCore.PLANS).map(([k,pl])=>
   `<option value="${k}" ${r.plan===k||(!r.plan&&k==='family')?'selected':''}>باقة ${pl.name}</option>`).join('');
  return`<article class="card subscriber-card">
  <div class="subscriber-head"><div><h3>${esc(r.familyName)}</h3>
  <p>رب الأسرة: <b>${esc(r.headName||'--')}</b> · الجوال: ${esc(r.headMobile||'--')} · البريد: ${esc(r.headEmail||'--')}</p></div>
  <div>${stateBadge(r)}${r.plan?` <span class="badge">باقة ${FPCore.PLANS[r.plan].name}</span>`:''}</div></div>
  <div class="detail-grid">
   <span>الأفراد<b>${r.memberCount}</b></span><span>ينتهي الاشتراك أو التجربة<b>${fmt(r.endsAt)}</b></span>
   <span>نهاية التجربة<b>${fmt(r.trialEndsAt)}</b></span><span>تاريخ التسجيل<b>${fmt(r.createdAt)}</b></span>
   <span>التجديد التلقائي<b>${f.subscription?(r.autoRenew?'مفعّل':'ملغي'):'--'}</b></span>
   <span>طلبات معلقة<b>${r.pendingCount} · ${moneyFmt(r.pendingAmount)}</b></span>
   <span>فواتير مدفوعة<b>${r.paidInvoiceCount} · ${moneyFmt(r.paidTotal)}</b></span>
   <span>كل الفواتير<b>${r.invoiceCount}</b></span>
  </div>
  ${r.blocked?`<p class="err">محظور${r.blockReason?' — السبب: '+esc(r.blockReason):''}. لا يدخل أفراد العائلة حتى فك الحظر، وبياناتهم محفوظة.</p>`:''}
  ${r.archived?'<p class="err">مؤرشف — لا يدخل أفراد العائلة حتى الاستعادة، وبياناتهم محفوظة ولم تُحذف.</p>':''}
  ${r.pendingCount?`<h4>طلبات دفع هذا المشترك</h4>${pendingPaymentsHtml(r.familyId)}`:''}
  <div class="control-grid">
   <div><label>باقة التفعيل أو التمديد السنوي</label><select id="subPlan-${r.familyId}">${planOptions}</select></div>
   <div><label>سبب الحظر (اختياري، يظهر للعائلة عند الدخول)</label>
   <input id="blockReason-${r.familyId}" value="${esc(r.blockReason||'')}" placeholder="مثال: بانتظار مراجعة الاشتراك"></div>
  </div>
  <div class="row-actions">
   <button onclick="subscriberAction('${r.familyId}','activate')" ${r.blocked||r.archived?'disabled':''}>تفعيل / تمديد سنة</button>
   ${r.state==='suspended'
     ?`<button class="alt" onclick="subscriberAction('${r.familyId}','resume')" ${r.blocked||r.archived?'disabled':''}>إعادة تفعيل الاشتراك</button>`
     :f.subscription&&f.subscription.endsAt>Date.now()
       ?`<button class="warn" onclick="subscriberAction('${r.familyId}','suspend')">إيقاف الاشتراك</button>`:''}
   <button class="ghost" onclick="subscriberAction('${r.familyId}','extendTrial')" ${r.blocked||r.archived?'disabled':''}>تمديد التجربة 14 يومًا</button>
   ${f.subscription?`<button class="ghost" onclick="subscriberAction('${r.familyId}','autoRenew')">${r.autoRenew?'إلغاء التجديد التلقائي':'تفعيل التجديد التلقائي'}</button>`:''}
   <button class="alt" onclick="invoiceFamily='${r.familyId}';invoiceStatus='all';invoiceQuery='';adminTab='invoices';render()">فواتير هذا المشترك</button>
   ${wa?`<a class="btn ghost" href="${esc(wa)}" target="_blank" rel="noopener">واتساب رب الأسرة</a>`:''}
   ${r.headEmail?`<a class="btn ghost" href="mailto:${esc(r.headEmail)}">بريد رب الأسرة</a>`:''}
   ${r.blocked
     ?`<button class="alt" onclick="subscriberAction('${r.familyId}','unblock')">فك الحظر</button>`
     :r.archived?'':`<button class="warn" onclick="subscriberAction('${r.familyId}','block')">حظر المشترك</button>`}
   ${r.archived
     ?`<button class="alt" onclick="subscriberAction('${r.familyId}','restore')">استعادة المشترك</button>`
     :`<button class="ghost" onclick="subscriberAction('${r.familyId}','archive')">أرشفة المشترك</button>`}
  </div>
  <p><small>الحظر والأرشفة يوقفان دخول أفراد العائلة وتعديلهم مع بقاء بياناتهم، ولا حذف في هذه الصفحة. التفعيل اليدوي سنة كاملة من نهاية التجربة أو الاشتراك الحالي أيهما أبعد.</small></p>
  </article>`;
 }).join('');
 return body;
}
async function subscriberAction(familyId,action){
 if(!(session&&session.kind==='admin'))return alert('إدارة المشتركين بيد مدير المنصة فقط.');
 const f=DB.families.find(x=>x.id===familyId);
 if(!f)return alert('المشترك غير موجود.');
 const planEl=document.getElementById('subPlan-'+familyId);
 const plan=planEl?planEl.value:'family';
 const reasonEl=document.getElementById('blockReason-'+familyId);
 const reason=reasonEl?FPCore.clean(reasonEl.value):'';
 const texts={
  activate:`تفعيل أو تمديد اشتراك عائلة «${f.name}» باقة ${FPCore.PLANS[plan].name} سنة كاملة؟`,
  suspend:`إيقاف اشتراك عائلة «${f.name}»؟ سيتوقف التعديل وتبقى البيانات والاطلاع حتى إعادة التفعيل.`,
  resume:`إعادة تفعيل اشتراك عائلة «${f.name}» حتى نهاية مدته الحالية؟`,
  extendTrial:`تمديد تجربة عائلة «${f.name}» 14 يومًا؟`,
  autoRenew:`${f.subscription&&f.subscription.autoRenew!==false?'إلغاء':'تفعيل'} التجديد التلقائي لعائلة «${f.name}»؟`,
  block:`حظر عائلة «${f.name}»؟ لن يدخل أفرادها البوابة حتى فك الحظر، وبياناتهم محفوظة.${reason?' السبب الظاهر لهم: '+reason:''}`,
  unblock:`فك حظر عائلة «${f.name}» وإعادة دخول أفرادها بحسب حال اشتراكها؟`,
  archive:`أرشفة عائلة «${f.name}»؟ لن يدخل أفرادها حتى الاستعادة، وبياناتهم محفوظة ولم تُحذف.`,
  restore:`استعادة عائلة «${f.name}» من الأرشفة وإعادة دخول أفرادها بحسب حال اشتراكها؟`};
 if(!await confirmBox(texts[action]||'تنفيذ الإجراء؟'))return;
 try{
  if(action==='activate')FPCore.activateSubscription(f,plan);
  else if(action==='suspend')FPCore.suspendSubscription(f);
  else if(action==='resume')FPCore.resumeSubscription(f);
  else if(action==='extendTrial')FPCore.extendTrial(f,14);
  else if(action==='autoRenew')FPCore.setAutoRenew(f,!(f.subscription&&f.subscription.autoRenew!==false));
  else if(action==='block')FPCore.blockFamily(f,reason);
  else if(action==='unblock')FPCore.unblockFamily(f);
  else if(action==='archive')FPCore.archiveFamily(f);
  else if(action==='restore')FPCore.restoreFamily(f);
  else throw new Error('إجراء مشترك غير صالح');
  save();render();
  alert('تم تنفيذ الإجراء على عائلة «'+f.name+'». حالتها الآن: '+
   (FPCore.SUBSCRIBER_STATES[FPCore.subscriptionState(f).state]||'')+'.');
 }catch(e){alert('تعذر تنفيذ الإجراء: '+e.message)}
}
function invoiceRowHtml(i){
 const f=DB.families.find(x=>x.id===i.familyId);
 const head=DB.users.find(u=>u.familyId===i.familyId&&u.role==='owner');
 const acc=DB.paymentAccounts.find(a=>a.id===i.paymentAccountId);
 return`<li><b>${esc(i.number)}</b> — ${esc(f?f.name:'--')}${head?' · رب الأسرة '+esc(head.name):''}
 · باقة ${FPCore.PLANS[i.plan]?FPCore.PLANS[i.plan].name:'--'} سنوي · ${moneyFmt(i.total)}
 ${i.discount?`· السعر ${moneyFmt(i.basePrice)} وخصم ${moneyFmt(i.discount)}${i.couponCode?' بكود '+esc(i.couponCode):''}`:''}
 ${i.taxAmount?`· منها ضريبة ${moneyFmt(i.taxAmount)} والصافي ${moneyFmt(i.netAmount)}`:'· دون ضريبة'}
 ${acc?`· إلى ${FPCore.PAYMENT_ACCOUNT_KINDS[FPCore.paymentAccountKind(acc)]} ${esc(acc.provider)}`:''}
 · <b>${i.status==='paid'?'مدفوعة':'ملغاة'}</b> · ${fmt(i.issuedAt)}
 <button class="ghost" onclick="downloadInvoice('${i.id}')">تنزيل الفاتورة</button></li>`;
}
function renderInvoicesPage(){
 const rows=FPCore.filterInvoices(DB.invoices,DB.families,
  {familyId:invoiceFamily,status:invoiceStatus,query:invoiceQuery});
 const sum=FPCore.invoiceSummary(rows);
 const stat=(t,v)=>`<div class="card fin-card"><h3>${t}</h3><p class="fin-num">${v}</p></div>`;
 return`<div class="card"><h2>فواتير المشتركين</h2>
 <p>كل فواتير اشتراكات العائلات السنوية في صفحة واحدة: مدفوعة وملغاة، بالباقة والخصم والضريبة المستخرجة وحساب الدفع. إلغاء طلب يوسم فاتورته ملغاة دون حذف.</p>
 <div class="grid">${stat('فواتير ظاهرة',sum.count)}${stat('مدفوعة',sum.paidCount+' · '+moneyFmt(sum.paidTotal))}
 ${stat('ملغاة',sum.cancelledCount+' · '+moneyFmt(sum.cancelledTotal))}${stat('ضريبة مستخرجة',moneyFmt(sum.taxTotal))}</div>
 <form class="filter-grid" onsubmit="event.preventDefault();invoiceFamily=document.getElementById('invFamily').value;invoiceStatus=document.getElementById('invStatus').value;invoiceQuery=document.getElementById('invQuery').value;render()">
  <div><label>المشترك</label><select id="invFamily"><option value="all" ${invoiceFamily==='all'?'selected':''}>كل المشتركين</option>
  ${DB.families.map(f=>`<option value="${f.id}" ${invoiceFamily===f.id?'selected':''}>${esc(f.name)}</option>`).join('')}</select></div>
  <div><label>حالة الفاتورة</label><select id="invStatus">
   <option value="all" ${invoiceStatus==='all'?'selected':''}>كل الحالات</option>
   <option value="paid" ${invoiceStatus==='paid'?'selected':''}>مدفوعة</option>
   <option value="cancelled" ${invoiceStatus==='cancelled'?'selected':''}>ملغاة</option></select></div>
  <div><label>بحث برقم الفاتورة أو العائلة أو الكود</label><input id="invQuery" value="${esc(invoiceQuery)}"></div>
  <div class="filter-actions"><button type="submit">بحث وتصفية</button>
  <button type="button" class="ghost" onclick="invoiceFamily='all';invoiceStatus='all';invoiceQuery='';render()">عرض الكل</button></div></form>
 ${rows.length?`<ul>${rows.map(invoiceRowHtml).join('')}</ul>`:'<p class="empty">لا فواتير مطابقة — --</p>'}</div>
 <div class="card"><h2>طلبات دفع بانتظار الاعتماد</h2>${pendingPaymentsHtml()}
 <p class="err">لا اعتماد ولا قبض قبل الحسم النظامي؛ الفاتورة تصدر عند اعتماد الاستلام في التجربة المغلقة.</p></div>`;
}
function downloadInvoice(id){
 if(!(session&&session.kind==='admin'))return alert('فواتير المشتركين بيد مدير المنصة فقط.');
 const i=DB.invoices.find(x=>x.id===id);if(!i)return alert('الفاتورة غير موجودة.');
 const f=DB.families.find(x=>x.id===i.familyId);
 const head=DB.users.find(u=>u.familyId===i.familyId&&u.role==='owner');
 const acc=DB.paymentAccounts.find(a=>a.id===i.paymentAccountId);
 downloadJson('فاتورة-'+i.number+'.json',{
  invoiceNumber:i.number,family:f?f.name:'--',head:head?head.name:'--',
  plan:FPCore.PLANS[i.plan]?FPCore.PLANS[i.plan].name:i.plan,period:'اشتراك سنوي',
  basePrice:i.basePrice,discount:i.discount||0,couponCode:i.couponCode||null,total:i.total,
  netAmount:i.netAmount,taxAmount:i.taxAmount||0,status:i.status==='paid'?'مدفوعة':'ملغاة',
  paymentAccount:acc?{kind:FPCore.PAYMENT_ACCOUNT_KINDS[FPCore.paymentAccountKind(acc)],
   provider:acc.provider,holder:acc.holder,identifier:acc.identifier}:null,
  issuedAt:new Date(i.issuedAt).toISOString()});
 alert('نُزّلت الفاتورة '+i.number+'.');
}
function accountRowHtml(a){
 return`<li><span class="acc-logo">${a.logo?`<img src="${a.logo}" alt="">`:esc(a.initials||FPCore.accountInitials(a.provider))}</span>
 <span class="badge">${FPCore.PAYMENT_ACCOUNT_KINDS[FPCore.paymentAccountKind(a)]}</span>
 <b>${esc(a.provider)}</b> — ${esc(a.holder)} · ${esc(a.identifier)}
 ${a.isDefault?'<span class="badge ok">الافتراضي — يظهر أولًا ومختارًا</span>':''}
 ${a.enabled?'':'<span class="badge warn">معطّل — لا يظهر للمستفيد</span>'}
 ${a.archived?'<span class="badge">مؤرشف</span>':''}
 <div class="row-actions">
 <button class="ghost" onclick="editAccount('${a.id}')">تعديل</button>
 ${a.isDefault||!a.enabled||a.archived?'':`<button class="ghost" onclick="makeDefaultAcc('${a.id}')">جعله الافتراضي</button>`}
 <button class="ghost" onclick="toggleAcc('${a.id}','enabled')">${a.enabled?'تعطيل':'تفعيل'}</button>
 <button class="ghost" onclick="toggleAcc('${a.id}','archived')">${a.archived?'استعادة':'أرشفة'}</button></div></li>`;
}
function renderAccountsPage(){
 FPCore.ensureDefaultAccount(DB.paymentAccounts);
 const editing=DB.paymentAccounts.find(a=>a.id===editingAccountId)||null;
 const ordered=[...DB.paymentAccounts].sort((a,b)=>
  (FPCore.payableAccounts(DB.paymentAccounts).findIndex(x=>x.id===a.id)===-1?99:FPCore.payableAccounts(DB.paymentAccounts).findIndex(x=>x.id===a.id))-
  (FPCore.payableAccounts(DB.paymentAccounts).findIndex(x=>x.id===b.id)===-1?99:FPCore.payableAccounts(DB.paymentAccounts).findIndex(x=>x.id===b.id))||
  a.createdAt-b.createdAt);
 const banks=DB.paymentAccounts.filter(a=>FPCore.paymentAccountKind(a)==='bank');
 const wallets=DB.paymentAccounts.filter(a=>FPCore.paymentAccountKind(a)==='wallet');
 const enabled=DB.paymentAccounts.filter(a=>a.enabled&&!a.archived);
 const def=enabled.find(a=>a.isDefault);
 const stat=(t,v)=>`<div class="card fin-card"><h3>${t}</h3><p class="fin-num">${v}</p></div>`;
 return`<div class="card"><h2>حساباتي البنكية ومحافظي الرقمية</h2>
 <p>إعداد حسابات استلام اشتراكات المشتركين: حسابات بنكية ومحافظ رقمية. <b>جميع الحسابات المفعّلة تظهر في فورم الاشتراك والمستفيد يختار ما يناسبه، والافتراضي أولًا ومختارًا.</b> المعطّل والمؤرشف لا يظهران للمستفيد.</p>
 <div class="grid">${stat('حسابات بنكية',banks.length)}${stat('محافظ رقمية',wallets.length)}
 ${stat('مفعّلة للمستفيد',enabled.length)}${stat('الافتراضي',def?esc(def.provider):'--')}</div>
 ${ordered.length?`<ul class="account-list">${ordered.map(accountRowHtml).join('')}</ul>`
  :'<p class="empty">لا حسابات بعد — -- أضف حسابك البنكي أو محفظتك الأولى أدناه.</p>'}</div>
 <div class="card" id="accountForm"><h2>${editing?'تعديل حساب دفع':'إضافة حساب بنكي أو محفظة رقمية'}</h2>
 <label>نوع الحساب</label><select id="accKind">
  <option value="wallet" ${editing&&FPCore.paymentAccountKind(editing)==='wallet'?'selected':''}>محفظة رقمية</option>
  <option value="bank" ${editing&&FPCore.paymentAccountKind(editing)==='bank'?'selected':''}>حساب بنكي</option></select>
 <label>اسم البنك أو المحفظة</label><input id="accProvider" list="accProviders" value="${editing?esc(editing.provider):''}" placeholder="مثال: برق / STCPay / اسم البنك">
 <datalist id="accProviders"><option value="برق"></option><option value="STCPay"></option><option value="مصرف الراجحي"></option><option value="البنك الأهلي السعودي"></option><option value="بنك الإنماء"></option></datalist>
 <label>اسم صاحب الحساب</label><input id="accHolder" value="${editing?esc(editing.holder):''}">
 <label>رقم جوال المحفظة أو الآيبان أو رقم الحساب</label><input id="accIdent" value="${editing?esc(editing.identifier):''}" placeholder="للمحفظة: 05xxxxxxxx — للبنك: SA ثم 22 رقمًا">
 <label>شعار البنك أو المحفظة (اختياري — صورة صغيرة، وإن لم ترفع تظهر علامة أحرف)</label><input id="accLogo" type="file" accept="image/*">
 ${editing&&editing.logo?'<label><input type="checkbox" id="accRemoveLogo" style="width:auto"> إزالة الشعار الحالي</label>':''}
 <label><input type="checkbox" id="accEnabled" ${!editing||editing.enabled?'checked':''} style="width:auto"> مفعّل ويظهر للمستفيد في فورم الاشتراك</label>
 <label><input type="checkbox" id="accDefault" ${editing&&editing.isDefault?'checked':''} style="width:auto"> هذا هو الحساب الافتراضي الأول والمختار</label>
 <div class="row-actions"><button onclick="addAccount()">${editing?'حفظ تعديل الحساب':'إضافة الحساب'}</button>
 ${editing?'<button class="ghost" onclick="editingAccountId=\'\';render()">إلغاء التعديل</button>':''}</div>
 <p id="accMsg"></p>
 <p><small>لا تُدخل كلمة مرور بنك أو محفظة هنا أبدًا؛ هذه الصفحة لبيانات الاستلام الظاهرة للمستفيد فقط.</small></p></div>`;
}
function editAccount(id){
 if(!(session&&session.kind==='admin'))return;
 editingAccountId=id;adminTab='accounts';render();
 const el=document.getElementById('accountForm');
 if(el)el.scrollIntoView({behavior:'smooth',block:'start'});
}
function pendingPaymentsHtml(familyId){
 const pend=DB.payments.filter(p=>p.status==='pending'&&(!familyId||p.familyId===familyId));
 if(!pend.length)return'<p class="empty">لا طلبات معلقة — --</p>';
 return`<ul>${pend.map(p=>{
  const f=DB.families.find(x=>x.id===p.familyId),acc=DB.paymentAccounts.find(a=>a.id===p.paymentAccountId);
  return`<li>${esc(f?f.name:'--')} — ${FPCore.PLANS[p.plan].name} · سنوي · ${moneyFmt(p.amount)}${p.couponCode?` · كود ${esc(p.couponCode)}`:''}${acc?` · إلى ${FPCore.PAYMENT_ACCOUNT_KINDS[FPCore.paymentAccountKind(acc)]} ${esc(acc.provider)}`:''} · مهلة السداد حتى ${fmt(p.dueAt)}
  <button onclick="decidePayment('${p.id}',true)">اعتماد بعد الاستلام</button>
  <button class="warn" onclick="decidePayment('${p.id}',false)">رفض</button>
  <button class="ghost" onclick="cancelPay('${p.id}')">إلغاء الطلب</button></li>`}).join('')}</ul>`;
}
async function savePricing(){
 const tax=FPCore.clean($('#taxNumber').value);
 if(tax&&!FPCore.validTaxNumber(tax))return $('#pricingMsg').innerHTML='<span class="err">الرقم الضريبي غير صحيح: 15 رقمًا يبدأ وينتهي بـ3، أو اتركه فارغًا فلا ضريبة.</span>';
 if(!await confirmBox('حفظ أسعار الباقات السنوية والسياسات؟ ستظهر في الصفحة الرئيسية فورًا.'))return;
 try{
  for(const k of Object.keys(FPCore.PLANS))FPCore.setAnnualPrice(DB.pricing,k,$('#price-'+k).value);
 }catch(e){return $('#pricingMsg').innerHTML=`<span class="err">${esc(e.message)}</span>`}
 DB.pricing.taxNumber=tax;
 const h=Number($('#payDeadline').value);DB.pricing.paymentDeadlineHours=isFinite(h)&&h>0?h:24;
 save();render();
}
async function addCoupon(){
 const code=FPCore.clean($('#cpCode').value).toUpperCase();
 if(DB.coupons.some(c=>c.code===code&&!c.archived))return $('#cpMsg').innerHTML='<span class="err">هذا الكود موجود أصلًا.</span>';
 if(!await confirmBox(`إنشاء كود خصم «${code}» للاشتراك السنوي؟`))return;
 try{
  DB.coupons.push(FPCore.createCoupon({code,plan:$('#cpPlan').value,percent:$('#cpPercent').value,
   durationDays:$('#cpDays').value,hidden:$('#cpHidden').checked}));
 }catch(e){return $('#cpMsg').innerHTML=`<span class="err">${esc(e.message)}</span>`}
 save();render();
}
async function toggleCoupon(id){
 const c=DB.coupons.find(x=>x.id===id);
 if(!await confirmBox(`${c.archived?'استعادة':'أرشفة'} كود «${c.code}»؟`))return;
 c.archived=!c.archived;save();render();
}

async function saveAdBanner(){
 if(!(session&&session.kind==='admin'))return;
 const current=FPCore.normalizeAdBanner(DB.adBanner);
 const next={enabled:$('#adEnabled').checked,title:$('#adTitle').value,text:$('#adText').value,
  ctaLabel:$('#adCtaLabel').value,ctaUrl:$('#adCtaUrl').value,
  image:($('#adRemoveImage')&&$('#adRemoveImage').checked)?null:current.image};
 const err=FPCore.validateAdBanner(next);
 if(err)return $('#adMsg').innerHTML=`<span class="err">${esc(err)}</span>`;
 if(!await confirmBox(next.enabled?'حفظ البنر الإعلاني وتفعيله في الصفحة الرئيسية فقط؟':'حفظ البنر الإعلاني معطلًا فلا يظهر في الصفحة الرئيسية؟'))return;
 const file=$('#adImage').files&&$('#adImage').files[0];
 const finish=image=>{DB.adBanner=FPCore.normalizeAdBanner({...next,image});save();render();
  alert(DB.adBanner.enabled?'حُفظ البنر الإعلاني ويظهر في الصفحة الرئيسية فقط.':'حُفظ البنر الإعلاني معطلًا ولا يظهر.');};
 if(file){const r=new FileReader();r.onload=()=>finish(r.result);r.onerror=()=>{$('#adMsg').innerHTML='<span class="err">تعذر قراءة صورة البنر؛ جرّب صورة أصغر.</span>'};r.readAsDataURL(file)}
 else finish(next.image);
}
function renderFinance(){
 const sum=FPCore.financeSummary({invoices:DB.invoices,entries:DB.financeEntries,payments:DB.payments});
 const card=(t,v)=>`<div class="card fin-card"><h3>${t}</h3><p class="fin-num">${v}</p></div>`;
 return`<div class="card"><h2>الإدارة المالية</h2>
 <p>الأسعار تُضبط من لوحة تحكم الباقات فقط، وهنا تُقرأ للفوترة دون تحرير. التفعيل باعتماد بعد الاستلام، وإلغاء الطلب يوسم فاتورته «ملغاة» دون حذف.</p>
 <div class="grid">${card('إيرادات الفواتير',moneyFmt(sum.invoiceRevenue))}${card('إيرادات أخرى',moneyFmt(sum.manualRevenue))}
 ${card('المصروفات',moneyFmt(sum.expenses))}${card('الصافي',moneyFmt(sum.net))}
 ${card('ضريبة مستخرجة من الأسعار',moneyFmt(sum.taxCollected))}${card('طلبات معلقة',sum.pendingCount+' · '+moneyFmt(sum.pendingAmount))}</div></div>

 <div class="card"><h2>طلبات الدفع بانتظار الاعتماد</h2>${pendingPaymentsHtml()}</div>

 <div class="card"><h2>صفحات مالية خاصة</h2>
 <p>فواتير المشتركين في صفحتها الخاصة، وإعداد حساباتك البنكية ومحافظك الرقمية في صفحته الخاصة، حتى لا تتكرر الأدوات.</p>
 <div class="row-actions"><button onclick="adminTab='invoices';render()">فواتير المشتركين</button>
 <button class="alt" onclick="adminTab='accounts';render()">حساباتي البنكية ومحافظي</button>
 <button class="ghost" onclick="adminTab='members';render()">إدارة المشتركين</button></div></div>

 <div class="card"><h2>إيرادات ومصروفات أخرى</h2>
 <label>النوع</label><select id="feKind"><option value="revenue">إيراد</option><option value="expense">مصروف</option></select>
 <label>العنوان</label><input id="feTitle"><label>المبلغ (ر.س)</label><input id="feAmount" type="number" min="0" step="0.01">
 <label>ملاحظة (اختيارية)</label><input id="feNote">
 <button onclick="addFinanceEntry()">تسجيل الحركة</button><p id="feMsg"></p>
 ${DB.financeEntries.length?`<ul>${[...DB.financeEntries].reverse().map(e=>`<li>${e.kind==='revenue'?'إيراد':'مصروف'} — ${esc(e.title)} · ${moneyFmt(e.amount)} ${e.note?'· '+esc(e.note):''} · ${fmt(e.createdAt)} ${e.archived?'<span class="badge">مؤرشفة</span>':''}
  <button class="ghost" onclick="toggleEntry('${e.id}')">${e.archived?'استعادة':'أرشفة'}</button></li>`).join('')}</ul>`:'<p class="empty">لا حركات بعد — --</p>'}</div>`;
}
async function addAccount(){
 if(!(session&&session.kind==='admin'))return alert('إعداد حسابات الدفع بيد مدير المنصة فقط.');
 const editing=DB.paymentAccounts.find(a=>a.id===editingAccountId)||null;
 const x={kind:$('#accKind').value,provider:$('#accProvider').value,holder:$('#accHolder').value,
  identifier:$('#accIdent').value,enabled:$('#accEnabled').checked,
  isDefault:$('#accDefault').checked||(!editing&&!DB.paymentAccounts.some(a=>a.enabled&&!a.archived))};
 const err=FPCore.validatePaymentAccount(x);
 if(err)return $('#accMsg').innerHTML=`<span class="err">${err}</span>`;
 if(x.isDefault&&!x.enabled)return $('#accMsg').innerHTML='<span class="err">الحساب الافتراضي يجب أن يكون مفعّلًا ليظهر أولًا للمستفيد.</span>';
 const kindName=FPCore.PAYMENT_ACCOUNT_KINDS[x.kind];
 if(!await confirmBox(editing
  ?`حفظ تعديل ${kindName} «${FPCore.clean(x.provider)}»؟ سيظهر للمستفيدين بالبيانات الجديدة إن كان مفعّلًا.`
  :`إضافة ${kindName} «${FPCore.clean(x.provider)}» ليظهر للمستفيدين في فورم الاشتراك؟`))return;
 const file=$('#accLogo').files&&$('#accLogo').files[0];
 const removeLogo=$('#accRemoveLogo')&&$('#accRemoveLogo').checked;
 const finish=logo=>{
  try{
   if(editing){
    const patch={...x};
    if(file||removeLogo)patch.logo=logo;
    FPCore.updatePaymentAccount(DB.paymentAccounts,editing.id,patch);
   }else{
    const acc=FPCore.createPaymentAccount({...x,logo});
    DB.paymentAccounts.push(acc);
    if(acc.isDefault)FPCore.setDefaultAccount(DB.paymentAccounts,acc.id);
    else FPCore.ensureDefaultAccount(DB.paymentAccounts);
   }
  }catch(e){return $('#accMsg').innerHTML=`<span class="err">${esc(e.message)}</span>`}
  editingAccountId='';save();render();
  alert(editing?'حُفظ تعديل حساب الدفع.':'أُضيف حساب الدفع، ويظهر للمستفيدين إن كان مفعّلًا والافتراضي أولًا.');
 };
 if(file){const r=new FileReader();r.onload=()=>finish(r.result);
  r.onerror=()=>{$('#accMsg').innerHTML='<span class="err">تعذر قراءة شعار الحساب؛ جرّب صورة أصغر أو أضفه دون شعار.</span>'};
  r.readAsDataURL(file)}
 else finish(removeLogo?null:(editing?editing.logo:null));
}
async function makeDefaultAcc(id){
 const a=DB.paymentAccounts.find(x=>x.id===id);
 if(!await confirmBox(`جعل ${FPCore.PAYMENT_ACCOUNT_KINDS[FPCore.paymentAccountKind(a)]} «${a.provider}» الحساب الافتراضي الأول والمختار للمستفيد؟`))return;
 try{FPCore.setDefaultAccount(DB.paymentAccounts,id)}catch(e){return alert(e.message)}
 save();render();
}
async function toggleAcc(id,field){
 const a=DB.paymentAccounts.find(x=>x.id===id);
 const action=a[field]?(field==='enabled'?'تعطيل':'استعادة'):(field==='enabled'?'تفعيل':'أرشفة');
 if(!await confirmBox(`${action} ${FPCore.PAYMENT_ACCOUNT_KINDS[FPCore.paymentAccountKind(a)]} «${a.provider}»؟ ${field==='enabled'&&a[field]?'لن يظهر للمستفيدين في فورم الاشتراك.':''}`))return;
 a[field]=!a[field];
 FPCore.ensureDefaultAccount(DB.paymentAccounts);
 save();render();
}
async function addFinanceEntry(){
 const x={kind:$('#feKind').value,title:$('#feTitle').value,amount:$('#feAmount').value,note:$('#feNote').value};
 const err=FPCore.validateFinanceEntry(x);
 if(err)return $('#feMsg').innerHTML=`<span class="err">${err}</span>`;
 if(!await confirmBox(`تسجيل ${x.kind==='revenue'?'إيراد':'مصروف'} «${FPCore.clean(x.title)}» بمبلغ ${moneyFmt(x.amount)}؟`))return;
 DB.financeEntries.push(FPCore.createFinanceEntry(x));save();render();
}
async function toggleEntry(id){
 const e=DB.financeEntries.find(x=>x.id===id);
 if(!await confirmBox(`${e.archived?'استعادة':'أرشفة'} حركة «${e.title}»؟`))return;
 e.archived=!e.archived;save();render();
}
async function decidePayment(id,ok){
 const p=DB.payments.find(x=>x.id===id),f=DB.families.find(x=>x.id===p.familyId);
 if(!await confirmBox(`${ok?'اعتماد':'رفض'} طلب دفع عائلة «${f.name}» بمبلغ ${moneyFmt(p.amount)}؟`))return;
 try{
  if(ok){FPCore.approvePayment(f,p,Date.now(),DB.invoices);
   const c=DB.coupons.find(x=>x.id===p.couponId);if(c)c.usedCount=(c.usedCount||0)+1;}
  else FPCore.rejectPayment(p,'رفضه مدير المنصة');
 }catch(e){return alert('تعذر تنفيذ طلب الدفع: '+e.message)}
 save();render();
}
async function cancelPay(id){
 const p=DB.payments.find(x=>x.id===id),f=DB.families.find(x=>x.id===p.familyId);
 if(!await confirmBox(`إلغاء طلب دفع عائلة «${f.name}»؟ ستُوسم فاتورته ملغاة دون حذف.`))return;
 FPCore.cancelPayment(p,DB.invoices);save();render();
}
function whatsappReadyHtml(){
 if(!lastWhatsApp)return'';
 return`<div class="card notice"><h3>رسالة واتساب جاهزة — ${esc(lastWhatsApp.title)}</h3>
 <p><small>انسخها وأرسلها بنفسك واتساب، أو افتح واتساب برقم الفرد. كلمة المرور المؤقتة لا تُحفظ نصيًا في البوابة وتختفي من هنا عند تحديث الصفحة.</small></p>
 <textarea id="waReadyText" rows="7" readonly>${esc(lastWhatsApp.text)}</textarea>
 <div class="row-actions"><button type="button" onclick="copyWhatsAppReady()">نسخ رسالة واتساب</button>
 ${lastWhatsApp.link?`<a class="btn alt" href="${esc(lastWhatsApp.link)}" target="_blank" rel="noopener">فتح واتساب</a>`:''}</div>
 <p id="waCopyMsg"></p></div>`;
}
async function copyWhatsAppReady(){
 const text=lastWhatsApp?lastWhatsApp.text:'';
 try{await navigator.clipboard.writeText(text);$('#waCopyMsg').innerHTML='<span class="ok">نُسخت رسالة واتساب؛ الصقها لصاحبها.</span>'}
 catch(e){const ta=$('#waReadyText');ta.select();document.execCommand('copy');
  $('#waCopyMsg').innerHTML='<span class="ok">حُددت الرسالة؛ انسخها والصقها لصاحبها.</span>'}
}
function renderChangeTempPassword(u){
 $('#app').innerHTML=`<div class="card"><h2>غيّر كلمة المرور المؤقتة</h2>
 <p>السلام عليكم ${esc(displayMember(u))}. دخلت بكلمة مؤقتة وضعها رب الأسرة، فيلزم تغييرها الآن إلى كلمة مرور خاصة بك لا يعرفها غيرك.</p>
 ${pwField('newOwnPass','كلمة المرور الجديدة (8 أحرف فأكثر)')}
 ${pwField('newOwnPass2','أعد كلمة المرور الجديدة')}
 <button onclick="changeTempPassword()">حفظ كلمة المرور الجديدة</button><p id="changePassMsg"></p></div>`;
}
async function changeTempPassword(){
 const u=me(),a=$('#newOwnPass').value,b=$('#newOwnPass2').value;
 if(a.length<8)return $('#changePassMsg').innerHTML='<span class="err">كلمة المرور الجديدة 8 أحرف فأكثر.</span>';
 if(a!==b)return $('#changePassMsg').innerHTML='<span class="err">كلمتا المرور غير متطابقتين.</span>';
 if(!await confirmBox('حفظ كلمة مرورك الجديدة؟ ستتوقف الكلمة المؤقتة فورًا.'))return;
 u.passHash=await hash(a);u.mustChangePassword=false;save();tab='today';render();
 alert('حُفظت كلمة مرورك الجديدة. مرحبًا بك في بوابة عائلتك.');
}
function memberAgeLine(viewer,m){
 const band=FPCore.isChildRole(m.role)?FPCore.ageBand(m.birthDate):null;
 const birth=FPCore.canSeeBirthDate(viewer,m)&&m.birthDate
  ?`تاريخ الميلاد: ${esc(m.birthDate)} · العمر: ${esc(FPCore.formatAge(m.birthDate))}`:'تاريخ الميلاد: --';
 return`${birth}${band?` · فئة المهام: ${esc(band.label)}`:FPCore.isChildRole(m.role)?' · فئة المهام: -- أدخل تاريخ ميلاده':''}`;
}
function renderFamily(u,f,st){
 const members=familyMembers(f.id),head=FPCore.headHasFullAuthority(u,f.id);
 const editableMembers=members.filter(m=>['wife','son','daughter'].includes(m.role));
 const memberOptions=editableMembers.map(m=>`<option value="${m.id}">${esc(displayMember(m))} — ${roleName[m.role]}</option>`).join('');
 const limit=memberLimit(f,st);
 let body=`<div class="card"><h2>أفراد ${esc(f.name)}</h2>
 ${head?'<p class="notice"><b>أنت رب الأسرة ولك كامل الصلاحية على عائلتك:</b> إدخال بيانات الزوجة والأبناء وتصحيحها، تكليف المهام الجاهزة والخاصة واعتمادها، النسخة الاحتياطية والاستعادة وإعادة الضبط، وطلب الاشتراك. لا صلاحية لك على عائلة أخرى.</p>':''}
 <p>الأفراد: ${members.length} من ${limit} بحسب الباقة الحالية.</p>
 <ul>${members.map(m=>`<li><b>${esc(displayMember(m))}</b> — ${roleName[m.role]||esc(m.role)}<br>
 <small>${memberAgeLine(u,m)}${FPCore.isParent(u)||m.id===u.id?` · الجوال: ${esc(m.mobile||'--')} · البريد: ${esc(m.email||'--')}`:''}${m.mustChangePassword?' · بانتظار تغيير كلمة المرور المؤقتة':''}</small></li>`).join('')}</ul></div>
 ${whatsappReadyHtml()}`;
 if(head&&st.canEdit){
  body+=`<div class="card"><h2>إدخال بيانات الزوجة والأبناء</h2>
  <p>أنت كرب أسرة تدخل بيانات كل فرد بنفسك وتضع كلمة مرور مؤقتة ترسلها له واتساب؛ عند أول دخول يُلزم بتغييرها. لا دعوة ولا تسجيل ذاتي للزوجة والأبناء حتى لا تتكرر الأحداث.</p>
  <ol><li>للزوجة: اختر «الزوجة» وأدخل <b>اسمها الكامل</b> كما هو؛ لن يُلحق باسمك لأن نسبها يختلف.</li>
  <li>للابن أو الابنة: أدخل <b>الاسم الأول فقط</b>، وسيكمل النظام الاسم الكامل ملحقًا باسمك كرب أسرة.</li>
  <li>رقم الجوال والبريد لا يتكرران لأنهما من بيانات الدخول، وتاريخ ميلاد الأبناء لازم لتصنيف مهامهم الجاهزة بحسب العمر.</li></ol>
  <label>الدور</label><select id="fmRole" onchange="updateMemberNameHint()">
   <option value="wife">الزوجة — شريكة إدارة البيت</option><option value="son">الابن</option><option value="daughter">الابنة</option></select>
  <label><span id="fmNameLabel">اسم الزوجة الكامل</span></label>
  <input id="fmName" autocomplete="off" oninput="updateMemberNameHint()"><p id="fmNamePreview"><small></small></p>
  <label>رقم الجوال (بيانات دخول، لا يتكرر)</label><input id="fmMobile" inputmode="tel" placeholder="05xxxxxxxx" autocomplete="off">
  <label>البريد الإلكتروني (لا يتكرر)</label><input id="fmEmail" type="email" autocomplete="off">
  <label>تاريخ الميلاد</label><input id="fmBirth" type="date" max="${FPCore.todayRiyadh()}">
  ${pwField('fmTempPass','كلمة المرور المؤقتة (8 أحرف فأكثر)')}
  <button onclick="createFamilyMember()">إنشاء حساب الفرد</button><p id="fmMsg"></p></div>`;
  if(editableMembers.length){
   body+=`<div class="card"><h2>تصحيح بيانات فرد — رب الأسرة</h2>
   <p>صحح اسم زوجتك الكامل أو الاسم الأول لأبنائك وتاريخ ميلادهم؛ يعاد حساب العمر وفئة المهام الجاهزة فورًا.</p>
   <label>الفرد</label><select id="corrMember" onchange="fillCorrectionForm()">${memberOptions}</select>
   <label><span id="corrNameLabel">الاسم</span></label><input id="corrName" autocomplete="off" oninput="updateCorrectionHint()">
   <p id="corrPreview"><small></small></p>
   <label>تاريخ الميلاد</label><input id="corrBirth" type="date" max="${FPCore.todayRiyadh()}">
   <button onclick="correctFamilyMember()">حفظ تصحيح الاسم وتاريخ الميلاد</button><p id="corrMsg"></p>
   <hr><h3>تحديث جوال وبريد فرد</h3>
   <label>الفرد</label><select id="contactMember" onchange="fillContactForm()">${memberOptions}</select>
   <label>رقم الجوال</label><input id="contactMobile" inputmode="tel" placeholder="05xxxxxxxx">
   <label>البريد الإلكتروني</label><input id="contactEmail" type="email">
   <button class="alt" onclick="updateFamilyMemberContact()">حفظ تحديث الجوال والبريد</button><p id="contactMsg"></p>
   <hr><h3>إعادة تعيين كلمة مرور فرد</h3>
   <p>تتوقف كلمته الحالية فورًا وتلزمه المؤقتة الجديدة عند الدخول، ثم يغيّرها بنفسه.</p>
   <label>الفرد</label><select id="resetMember">${memberOptions}</select>
   ${pwField('resetTempPass','كلمة المرور المؤقتة الجديدة (8 أحرف فأكثر)')}
   <button class="warn" onclick="resetFamilyMemberPassword()">إعادة تعيين وإعداد رسالة واتساب</button><p id="resetMsg"></p></div>`;
  }
  body+=`<div class="card"><h2>دعوة شريك إدارة أو عضو فقط</h2>
  <p>الزوجة والأبناء يدخل رب الأسرة بياناتهم أعلاه؛ الدعوة هنا لشريك إدارة أو عضو آخر فقط.</p>
  <label>الدور</label><select id="invRole"><option value="partner">شريك إدارة</option><option value="member">عضو</option></select>
  <button onclick="createInvite()">إنشاء رمز دعوة لمرة واحدة</button><p id="invOut"></p></div>`;
 }else if(!st.canEdit){
  body+='<div class="card"><p class="err">التعديل موقوف في حالتك الحالية؛ الاطلاع متاح، وإدخال الأفراد وتعديل بياناتهم موقوف حتى التجديد أو الترقية.</p></div>';
 }
 if(head)body+=backupCard('family');
 return body;
}
function memberNameHint(role,entered){
 const name=FPCore.normalizeName(entered),u=me();
 if(role==='wife')return name?'سيظهر اسمها كما أدخلته: '+name:'أدخل اسمها الكامل كما هو؛ لن يُلحق باسمك لأن نسبها يختلف.';
 const full=FPCore.memberNameForRole(role,name||(role==='son'?'اسم الابن':'اسم الابنة'),DB.users,u.familyId);
 return'أدخل الاسم الأول فقط، وسيظهر الاسم الكامل: '+full;
}
function updateMemberNameHint(){
 const role=$('#fmRole').value;
 $('#fmNameLabel').textContent=role==='wife'?'اسم الزوجة الكامل':role==='son'?'الاسم الأول للابن فقط':'الاسم الأول للابنة فقط';
 $('#fmNamePreview').innerHTML='<small>'+esc(memberNameHint(role,$('#fmName').value))+'</small>';
}
async function createFamilyMember(){
 const u=me(),f=myFamily(),st=FPCore.subscriptionState(f);
 const x={role:$('#fmRole').value,name:$('#fmName').value,mobile:$('#fmMobile').value,
  email:$('#fmEmail').value,birthDate:$('#fmBirth').value,tempPassword:$('#fmTempPass').value};
 const err=FPCore.validateFamilyMemberInput(u,DB.users,x,{memberLimit:memberLimit(f,st)});
 if(err)return $('#fmMsg').innerHTML=`<span class="err">${esc(err)}</span>`;
 const fullName=FPCore.memberNameForRole(x.role,x.name,DB.users,u.familyId);
 if(!await confirmBox(`إنشاء حساب ${roleName[x.role]} «${fullName}» بجوال ${FPCore.normalizeSaudiMobile(x.mobile)} وبريد ${FPCore.clean(x.email).toLowerCase()}؟ ستلزمه كلمة المرور المؤقتة عند أول دخول ثم يغيّرها.`))return;
 try{
  const member=FPCore.buildFamilyMember(u,DB.users,x,await hash(x.tempPassword));
  DB.users.push(member);save();
  const text=FPCore.memberWhatsappMessage(member,x.tempPassword,location.origin+location.pathname,DB.users);
  lastWhatsApp={title:'حساب '+displayMember(member),text,link:FPCore.whatsappLink(member,text)};
  tab='family';render();
  alert('أُنشئ حساب '+displayMember(member)+'. انسخ رسالة واتساب الجاهزة وأرسلها له بنفسك.');
 }catch(e){$('#fmMsg').innerHTML=`<span class="err">${esc(e.message)}</span>`}
}
function selectedEditableMember(selectId){
 return DB.users.find(x=>x.id===(document.getElementById(selectId)||{}).value);
}
function fillCorrectionForm(){
 const m=selectedEditableMember('corrMember');if(!m)return;
 $('#corrNameLabel').textContent=m.role==='wife'?'اسم الزوجة الكامل':m.role==='son'?'الاسم الأول للابن فقط':'الاسم الأول للابنة فقط';
 $('#corrName').value=FPCore.isChildRole(m.role)?FPCore.childFirstName(m):FPCore.normalizeName(m.name);
 $('#corrBirth').value=m.birthDate||'';updateCorrectionHint();
}
function updateCorrectionHint(){
 const m=selectedEditableMember('corrMember');if(!m)return;
 $('#corrPreview').innerHTML='<small>'+esc(memberNameHint(m.role,$('#corrName').value))+'</small>';
}
async function correctFamilyMember(){
 const u=me(),m=selectedEditableMember('corrMember');
 if(!m)return $('#corrMsg').innerHTML='<span class="err">أضف زوجتك أو أحد أبنائك أولًا.</span>';
 const entered=$('#corrName').value,birth=$('#corrBirth').value,oldName=displayMember(m);
 const newName=FPCore.memberNameForRole(m.role,entered,DB.users,u.familyId);
 if(!await confirmBox(`تصحيح اسم وتاريخ ميلاد «${oldName}» إلى «${newName}» وتاريخ ${birth||'--'}؟ يعاد حساب العمر وفئة المهام فورًا، ولا يتغير الجوال أو البريد أو كلمة المرور.`))return;
 try{FPCore.applyMemberCorrection(u,DB.users,m.id,entered,birth);save();render();
  alert('صُحح اسم وتاريخ ميلاد '+displayMember(m)+'.');
 }catch(e){$('#corrMsg').innerHTML=`<span class="err">${esc(e.message)}</span>`}
}
function fillContactForm(){
 const m=selectedEditableMember('contactMember');if(!m)return;
 $('#contactMobile').value=m.mobile||'';$('#contactEmail').value=m.email||'';
}
async function updateFamilyMemberContact(){
 const u=me(),m=selectedEditableMember('contactMember');
 if(!m)return $('#contactMsg').innerHTML='<span class="err">أضف فردًا أولًا.</span>';
 if(!await confirmBox(`تحديث جوال وبريد «${displayMember(m)}»؟ سيكون دخوله بهما بعد الحفظ.`))return;
 try{FPCore.applyMemberContactUpdate(u,DB.users,m.id,$('#contactMobile').value,$('#contactEmail').value);
  save();render();alert('حُدّث جوال وبريد '+displayMember(m)+'.');
 }catch(e){$('#contactMsg').innerHTML=`<span class="err">${esc(e.message)}</span>`}
}
async function resetFamilyMemberPassword(){
 const m=selectedEditableMember('resetMember'),temp=$('#resetTempPass').value;
 if(!m)return $('#resetMsg').innerHTML='<span class="err">أضف فردًا أولًا.</span>';
 if(temp.length<8)return $('#resetMsg').innerHTML='<span class="err">كلمة المرور المؤقتة 8 أحرف فأكثر.</span>';
 if(!await confirmBox(`إعادة تعيين كلمة مرور «${displayMember(m)}»؟ ستتوقف كلمته الحالية فورًا وتلزمه المؤقتة الجديدة عند الدخول ثم يغيّرها.`))return;
 m.passHash=await hash(temp);m.mustChangePassword=true;save();
 const text=FPCore.memberWhatsappMessage(m,temp,location.origin+location.pathname,DB.users);
 lastWhatsApp={title:'كلمة مؤقتة لـ'+displayMember(m),text,link:FPCore.whatsappLink(m,text)};
 render();alert('أُعيد تعيين كلمة مرور '+displayMember(m)+'. انسخ رسالة واتساب وأرسلها له.');
}
function createInvite(){
 const u=me(),role=$('#invRole').value;
 const err=FPCore.validateInvite(role,false);
 if(err)return $('#invOut').innerHTML=`<span class="err">${esc(err)}</span>`;
 const code=Math.random().toString(36).slice(2,8).toUpperCase();
 DB.invites.push({code,familyId:u.familyId,role,guardianConsent:false,used:false,expiresAt:Date.now()+7*FPCore.DAY});
 save();$('#invOut').innerHTML=`<span class="ok">رمز الدعوة: <b>${code}</b> — لمرة واحدة وينتهي بعد 7 أيام.</span>`;
}
function renderTasks(u,f,st,compact){
 const members=familyMembers(f.id);
 const tasks=DB.items.filter(i=>i.kind==='task'&&FPCore.canViewTask(u,i));
 const archived=DB.items.filter(i=>i.kind==='task'&&i.familyId===f.id&&i.archived&&(FPCore.isParent(u)||i.assigneeId===u.id));
 const children=members.filter(m=>FPCore.isChildRole(m.role));
 const month=FPCore.todayRiyadh().slice(0,7);
 const row=t=>{
  const assignee=members.find(m=>m.id===t.assigneeId),creator=members.find(m=>m.id===t.createdBy);
  const band=assignee&&FPCore.isChildRole(assignee.role)?FPCore.ageBand(assignee.birthDate):null;
  const status=FPCore.taskStatus(t);
  return`<li><b>${esc(t.title)}</b> <span class="badge">${FPCore.TASK_STATUSES[status]}</span>
  ${t.readyTemplateId?'<span class="badge">مهمة جاهزة من النظام</span>':''}<br>
  <small>المسؤول: ${assignee?esc(displayMember(assignee)):'--'}${band?' · فئة العمر: '+esc(band.label):''}
  · الموعد: ${esc(t.dueDate||t.when||'--')}${t.points!==null&&t.points!==undefined?' · النقاط عند الاعتماد: '+esc(t.points):''}
  ${creator?' · كلّفها: '+esc(displayMember(creator)):''}${t.note?' · ملاحظة: '+esc(t.note):''}</small>
  ${st.canEdit&&FPCore.canClaimTask(u,t)?`<button onclick="taskAction('${t.id}','claim')">أكّد إنجازها</button>`:''}
  ${st.canEdit&&FPCore.canApproveTask(u,t)?`<button onclick="taskAction('${t.id}','approve')">اعتماد الإنجاز والنقاط</button>
   <button class="warn" onclick="taskAction('${t.id}','return')">إعادتها للإكمال</button>`:''}
  ${st.canEdit&&(FPCore.headHasFullAuthority(u,f.id)||FPCore.isParent(u)||t.createdBy===u.id)?`<button class="ghost" onclick="taskAction('${t.id}','archive')">أرشفة</button>`:''}
  </li>`;
 };
 let body=`<div class="card"><h2>${compact?'مهام اليوم':'مهام الأبناء والمشاوير'}</h2>
 ${FPCore.headHasFullAuthority(u,f.id)?'<p class="notice">أنت رب الأسرة ولك كامل الصلاحية: اختر مهمة جاهزة بحسب عمر الفرد أو أضف مهمة خاصة، واعتمد إنجازها ونقاطها.</p>':''}
 ${tasks.length?`<ul>${tasks.map(row).join('')}</ul>`:'<p class="empty">لا مهام بعد — --</p>'}
 ${st.canEdit?'':'<p class="err">التعديل موقوف في حالتك الحالية؛ الاطلاع متاح، وتكليف المهام وتعديلها موقوف حتى التجديد أو الترقية.</p>'}</div>
 ${whatsappReadyHtml()}`;
 if(compact||!st.canEdit)return body;
 if(FPCore.isParent(u)){
  if(!members.some(m=>m.id===taskAssigneeId))taskAssigneeId=(children[0]||members.find(m=>m.id!==u.id)||u).id;
  const assignee=members.find(m=>m.id===taskAssigneeId)||u;
  const ready=FPCore.readyTasksFor(assignee);
  const band=FPCore.isChildRole(assignee.role)?FPCore.ageBand(assignee.birthDate):null;
  if(selectedReadyTaskId&&!ready.some(x=>x.id===selectedReadyTaskId))selectedReadyTaskId='';
  const selected=ready.find(x=>x.id===selectedReadyTaskId);
  body+=`<div class="card"><h2>تكليف مهمة لفرد</h2>
  <p>اختر الفرد أولًا؛ إن كان ابنًا أو ابنة ظهرت <b>المهام الجاهزة من النظام مصنفة بحسب عمره</b>، ويمكنك بدلًا منها كتابة مهمة خاصة له.</p>
  <label>المسؤول عن المهمة</label>
  <select id="taskAssignee" onchange="taskAssigneeId=this.value;selectedReadyTaskId='';render()">
  ${members.map(m=>`<option value="${m.id}" ${m.id===assignee.id?'selected':''}>${esc(displayMember(m))} — ${roleName[m.role]||esc(m.role)}${FPCore.isChildRole(m.role)?' · '+(FPCore.ageBand(m.birthDate)?esc(FPCore.ageBand(m.birthDate).label):'تاريخ الميلاد --'):''}</option>`).join('')}</select>
  ${FPCore.isChildRole(assignee.role)?(band?`<h3>مهام جاهزة لعمر ${esc(displayMember(assignee))} — ${esc(band.label)}</h3>
   ${ready.map(x=>`<label class="acc-choice"><input type="radio" name="readyTask" value="${x.id}" ${selectedReadyTaskId===x.id?'checked':''}
    onchange="selectedReadyTaskId=this.value;document.getElementById('taskPoints').value='${x.points}';document.getElementById('taskCustom').value=''" style="width:auto">
    <span><b>${esc(x.title)}</b> · ${x.points} نقطة مقترحة</span></label>`).join('')}`
   :'<p class="err">لا مهام جاهزة بعد لهذا الابن أو الابنة لأن تاريخ ميلاده غير مدخل؛ يدخله رب الأسرة من تبويب العائلة لتصنيف عمره.</p>'):''}
  <label>أو مهمة خاصة تضيفها لهذا الفرد</label>
  <input id="taskCustom" placeholder="مثال: مراجعة درس الرياضيات" oninput="if(this.value){selectedReadyTaskId='';document.querySelectorAll('input[name=readyTask]').forEach(x=>x.checked=false)}">
  <label>الموعد</label><input id="taskDue" type="date" value="${FPCore.todayRiyadh()}">
  <label>النقاط عند اعتماد الإنجاز${FPCore.isChildRole(assignee.role)?'':' (للأبناء فقط)'}</label>
  <input id="taskPoints" type="number" min="0" step="1" value="${selected?selected.points:(band?band.suggestedPoints:'')}" ${FPCore.isChildRole(assignee.role)?'':'disabled'}>
  <label>ملاحظة (اختيارية)</label><textarea id="taskNote" rows="2"></textarea>
  <button onclick="assignTaskToMember()">تكليف ${esc(displayMember(assignee))} بالمهمة</button><p id="taskMsg"></p></div>`;
 }else{
  body+='<div class="card"><p>مهامك المسندة إليك أعلاه؛ بعد تنفيذها اضغط «أكّد إنجازها»، ولا تحتسب نقاطها إلا باعتماد رب الأسرة أو الأم.</p></div>';
 }
 if(children.length){
  body+=`<div class="card"><h2>نقاط الأبناء هذا الشهر</h2><ul>
  ${children.map(m=>`<li><b>${esc(displayMember(m))}</b> — ${FPCore.taskPointsInMonth(DB.items,m.id,month)} نقطة معتمدة
   ${FPCore.ageBand(m.birthDate)?' · '+esc(FPCore.ageBand(m.birthDate).label):''}</li>`).join('')}</ul>
  <p><small>النقاط لا تحتسب بتأكيد الابن وحده؛ تحتسب بعد اعتماد رب الأسرة أو الأم.</small></p></div>`;
 }
 if(archived.length){
  body+=`<div class="card"><h2>مهام مؤرشفة</h2><ul>${archived.map(t=>`<li>${esc(t.title)}
  ${st.canEdit&&FPCore.isParent(u)?`<button class="ghost" onclick="taskAction('${t.id}','restore')">استعادة</button>`:''}</li>`).join('')}</ul></div>`;
 }
 return body;
}
async function assignTaskToMember(){
 const u=me(),assignee=DB.users.find(x=>x.id===$('#taskAssignee').value);
 const custom=FPCore.clean($('#taskCustom').value);
 const x={templateId:custom?'':selectedReadyTaskId,title:custom,dueDate:$('#taskDue').value,
  points:$('#taskPoints').value,note:$('#taskNote').value};
 let task;
 try{task=FPCore.buildAssignedTask(u,assignee,x,DB.users)}
 catch(e){return $('#taskMsg').innerHTML=`<span class="err">${esc(e.message)}</span>`}
 if(!await confirmBox(`تكليف ${displayMember(assignee)} بمهمة «${task.title}» وموعدها ${task.dueDate||'--'}${task.points!==null?' ونقاطها عند الاعتماد '+task.points:''}؟`))return;
 DB.items.push(task);save();
 const text=FPCore.taskWhatsappMessage(task,assignee,u,location.origin+location.pathname,DB.users);
 lastWhatsApp={title:'مهمة '+displayMember(assignee),text,link:FPCore.whatsappLink(assignee,text)};
 selectedReadyTaskId='';tab='tasks';render();
 alert('كُلّف '+displayMember(assignee)+' بالمهمة. انسخ رسالة واتساب الجاهزة وأرسلها له بنفسك إن أردت تنبيهه.');
}
async function taskAction(id,action){
 const u=me(),task=DB.items.find(x=>x.id===id);
 if(!task)return;
 const labels={claim:'تأكيد إنجاز',approve:'اعتماد إنجاز ونقاط',return:'إعادة للإكمال',archive:'أرشفة',restore:'استعادة'};
 if(!await confirmBox(`${labels[action]} مهمة «${task.title}»؟`))return;
 try{FPCore.transitionTask(u,task,action);save();render()}
 catch(e){alert(e.message)}
}
function renderPlans(u,f,st){
 const price=FPCore.annualPrice(DB.pricing,checkout.plan);
 const visible=FPCore.visibleCoupons(DB.coupons,checkout.plan);
 const accounts=FPCore.payableAccounts(DB.paymentAccounts);
 const applied=checkout.applied&&checkout.applied.plan===checkout.plan?checkout.applied:null;
 const total=applied?applied.total:price;
 const tb=total===null?null:FPCore.taxBreakdown(total,DB.pricing.taxNumber);
 return`<div class="card"><h2>الباقات — اشتراك سنوي فقط</h2><p>حالتك: ${FPCore.SUBSCRIBER_STATES[st.state]||st.state} — تنتهي ${fmt(st.endsAt)}</p>
 ${planCards(false)}
 ${f.subscription&&f.subscription.autoRenew?'<button class="warn" onclick="cancelRenew()">إلغاء التجديد (تستمر الخدمة حتى نهاية المدة)</button>':''}
 ${u.role==='owner'?`<h3>طلب الاشتراك السنوي</h3>
 <label>اختر الباقة</label><select id="ckPlan" onchange="checkout.plan=this.value;checkout.applied=null;checkout.coupon='';render()">
  ${Object.entries(FPCore.PLANS).map(([k,pl])=>`<option value="${k}" ${checkout.plan===k?'selected':''}>${pl.name} — ${FPCore.annualPrice(DB.pricing,k)===null?'السعر غير مضبوط':moneyFmt(FPCore.annualPrice(DB.pricing,k))+' / سنة'}</option>`).join('')}</select>
 ${price===null?'<p class="err">سعر هذه الباقة غير مضبوط من إدارة البوابة بعد — -- لا طلب قبل ضبطه.</p>':`
 <label>كود الخصم</label><select id="ckCoupon">
  <option value="">بلا خصم</option>
  ${visible.map(c=>`<option value="${esc(c.code)}" ${checkout.coupon===c.code?'selected':''}>${esc(c.code)} — خصم ${c.percent}٪ (${c.plan==='all'?'جميع الباقات':'باقة '+FPCore.PLANS[c.plan].name+' فقط'})</option>`).join('')}
 </select>
 <label>أو اكتب كودًا يدويًا</label><input id="ckCouponManual" placeholder="الكود المخفي يعمل بالكتابة فقط">
 <button class="ghost" onclick="applyCkCoupon()">تطبيق الكود</button>
 <div class="notice"><p>السعر السنوي: ${applied&&applied.discount?`<s>${moneyFmt(applied.basePrice)}</s> <b>${moneyFmt(applied.total)}</b> (خصم ${moneyFmt(applied.discount)} بكود ${esc(applied.code)})`:`<b>${moneyFmt(price)}</b>`}</p>
 ${tb&&tb.tax?`<p>شامل الضريبة: منها ضريبة ${moneyFmt(tb.tax)}، والصافي قبلها ${moneyFmt(tb.net)}.</p>`:'<p>دون ضريبة.</p>'}</div>
 <h4>اختر حساب الدفع</h4>
 ${accounts.length?accounts.map((a,i)=>`<label class="acc-choice"><input type="radio" name="payAcc" value="${a.id}" ${i===0?'checked':''} style="width:auto">
  <span class="acc-logo">${a.logo?`<img src="${a.logo}" alt="">`:esc(a.initials||FPCore.accountInitials(a.provider))}</span>
  <span class="badge">${FPCore.PAYMENT_ACCOUNT_KINDS[FPCore.paymentAccountKind(a)]}</span> <b>${esc(a.provider)}</b> — ${esc(a.holder)} · ${esc(a.identifier)} ${a.isDefault?'<span class="badge ok">الافتراضي — مختار</span>':''}</label>`).join('')
 :'<p class="err">لا حسابات دفع مفعّلة بعد — -- لا طلب قبل ضبطها من صفحة حساباتي البنكية ومحافظي.</p>'}
 <button class="alt" ${accounts.length?'':'disabled'} onclick="requestPlan()">إرسال طلب الاشتراك السنوي</button>`}
 <p id="planMsg"></p>`:''}
 <p><small>الدفع تحويل أو محفظة إلى الحساب الذي تختاره، والتفعيل باعتماد مدير المنصة بعد الاستلام فقط. لا قبض قبل الحسم النظامي.</small></p>
 </div>`;
}
function applyCkCoupon(){
 const manual=FPCore.clean($('#ckCouponManual').value),chosen=$('#ckCoupon').value;
 const code=manual||chosen,price=FPCore.annualPrice(DB.pricing,checkout.plan);
 try{
  const applied=FPCore.applyCoupon(DB.coupons,code,checkout.plan,price);
  checkout.applied={...applied,plan:checkout.plan};checkout.coupon=applied.code||'';
  render();
 }catch(e){$('#planMsg').innerHTML=`<span class="err">${esc(e.message)}</span>`}
}
async function requestPlan(){
 const u=me(),plan=checkout.plan;
 if(DB.payments.some(p=>p.familyId===u.familyId&&p.status==='pending'))
  return $('#planMsg').innerHTML='<span class="err">لديك طلب دفع معلق؛ انتظر اعتماده أو رفضه.</span>';
 const acc=document.querySelector('input[name="payAcc"]:checked');
 if(!acc)return $('#planMsg').innerHTML='<span class="err">اختر حساب الدفع.</span>';
 const code=checkout.applied&&checkout.applied.plan===plan?checkout.applied.code:null;
 let req;
 try{
  req=FPCore.paymentRequest(u.familyId,plan,12,Date.now(),
   {pricing:DB.pricing,coupons:DB.coupons,couponCode:code,paymentAccountId:acc.value});
 }catch(e){return $('#planMsg').innerHTML=`<span class="err">${esc(e.message)}</span>`}
 if(req.amount===null)return $('#planMsg').innerHTML='<span class="err">سعر الباقة غير مضبوط بعد — --</span>';
 if(!await confirmBox(`إرسال طلب باقة ${FPCore.PLANS[plan].name} برسم سنوي ${moneyFmt(req.amount)}؟ لن يُفعَّل قبل اعتماد الاستلام، ولا قبض قبل الحسم النظامي.`))return;
 DB.payments.push(req);save();checkout.applied=null;render();
}
async function cancelRenew(){
 if(!await confirmBox('إلغاء التجديد؟ تستمر الخدمة حتى نهاية المدة المدفوعة.'))return;
 FPCore.cancelRenewal(myFamily());save();render();
}
function addItem(kind){
 if(kind==='task'){tab='tasks';render();return}
 const u=me(),title=FPCore.clean($('#new-'+kind).value);
 if(!title)return;
 if(kind==='shopping'&&DB.items.some(i=>i.familyId===u.familyId&&i.kind===kind&&!i.archived&&i.title===title))
  return alert('هذا الطلب موجود أصلًا في القائمة.');
 DB.items.push({id:FPCore.id(),familyId:u.familyId,kind,title,when:FPCore.clean($('#when-'+kind).value),status:'جديد',by:u.name,archived:false});
 save();render();
}
async function archiveItem(id){
 const i=DB.items.find(x=>x.id===id);
 if(i&&i.kind==='task')return taskAction(id,'archive');
 if(!await confirmBox(`أرشفة «${i.title}»؟ يمكن استعادتها لاحقًا.`))return;
 i.archived=true;save();render();
}
$('#logout').onclick=async()=>{if(!await confirmBox('تسجيل الخروج؟'))return;
 session=null;sessionStorage.removeItem('fpc-session');render()};

// السمة والساعة والبودكاست وتنبيه التحديثات
(function(){
 const saved=localStorage.getItem('fpc-theme');
 if(saved&&FPCore.THEMES[saved])document.documentElement.dataset.theme=saved;
 const sel=$('#themeSelect');sel.value=document.documentElement.dataset.theme;
 sel.onchange=()=>{document.documentElement.dataset.theme=sel.value;localStorage.setItem('fpc-theme',sel.value)};
 const tick=()=>{$('#clock').textContent=FPCore.clockLine();$('#dateline').textContent=FPCore.headerDateLine()};
 tick();setInterval(tick,1000);
 let audio=null;
 $('#podcastBtn').onclick=async()=>{
  const label=$('#podcastLabel');
  if(audio&&!audio.paused){audio.pause();label.textContent='تك الخليج — أحدث حلقة';return}
  label.textContent='جارٍ جلب أحدث حلقة…';
  try{
   const ctl=window.AbortController?new AbortController():null;
   const timer=ctl?setTimeout(()=>ctl.abort(),8000):null;
   const r=await fetch('https://halshuhib.github.io/netguard-pro/podcast/latest.json',{cache:'no-store',signal:ctl?ctl.signal:undefined});
   if(timer)clearTimeout(timer);
   if(!r.ok)throw new Error('تعذر جلب أحدث حلقة');
   const j=await r.json(),url=j.audioUrl||j.audio||j.mp3||j.url;
   if(!url||!/^https:\/\//i.test(url))throw new Error('لا رابط صوت صالح لأحدث حلقة');
   if(!audio)audio=new Audio(url);else if(audio.src!==url)audio.src=url;
   await audio.play();label.textContent='إيقاف: '+(j.title||'أحدث حلقة تك الخليج');
  }catch(e){label.textContent='تك الخليج — أحدث حلقة';alert('تعذر تشغيل البودكاست: '+e.message)}
 };
 const homeBtn=$('#homeBtn');
 if(homeBtn)homeBtn.onclick=()=>{
  if(session&&session.kind==='admin')adminTab='members';else if(me())tab='today';
  if(location.hash)history.replaceState(null,'',location.pathname+location.search);
  render();window.scrollTo({top:0,behavior:'smooth'});
 };
 async function checkUpdate(manual){
  const banner=$('#updateBanner');
  const dismissKey='fpc-update-dismissed';
  const hideLater=()=>setTimeout(()=>{banner.hidden=true},4500);
  try{
   const r=await fetch('version.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)throw new Error('x');
   const j=await r.json();
   const dismissed=manual?null:localStorage.getItem(dismissKey);
   const st=FPCore.updateStatus(FPCore.VERSION,j.version,dismissed);
   if(st.state==='available'){
    banner.hidden=false;
    banner.innerHTML=`🔔 <b>${st.message}</b> — حدّث الصفحة للحصول عليه.${j.notes?' '+esc(j.notes):''} <button id="updateNow" type="button">تحديث الآن</button> <button id="updateClose" class="ghost" type="button" aria-label="إغلاق تنبيه التحديث">✕</button>`;
    $('#updateClose').onclick=()=>{banner.hidden=true};
    $('#updateNow').onclick=()=>{
     banner.hidden=true;
     try{localStorage.setItem(dismissKey,String(j.version))}catch(e){}
     const u=new URL(location.href);
     u.searchParams.set('v',String(j.version));u.searchParams.set('t',String(Date.now()));u.hash='';
     location.replace(u.toString());
    };
   }else if(manual){
    banner.hidden=false;
    banner.innerHTML=`✅ ${esc(st.state==='dismissed'?'أنت على أحدث إصدار':st.message)} (v${FPCore.VERSION}) <button id="updateClose" class="ghost" type="button" aria-label="إغلاق تنبيه التحديث">✕</button>`;
    $('#updateClose').onclick=()=>{banner.hidden=true};
    hideLater();
   }else banner.hidden=true;
  }catch(e){
   if(manual){banner.hidden=false;banner.textContent='تعذر التحقق من التحديثات الآن؛ إصدارك v'+FPCore.VERSION;hideLater()}
   else banner.hidden=true;
  }
 }
 $('#checkUpdate').onclick=()=>checkUpdate(true);
 checkUpdate(false);
})();
render();
