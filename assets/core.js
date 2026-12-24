'use strict';
const FPCore=(()=>{
 const PLANS={basic:{name:'أساسية',members:5,features:['لوحة اليوم','مهام ومشاوير','مقاضي','مواعيد']},
 family:{name:'عائلية',members:10,features:['كل الأساسية','نقاط ومكافآت','مصروفات البيت','مناسبات وهدايا']},
 extended:{name:'موسّعة',members:25,features:['كل العائلية','عائلة ممتدة','تقارير وتصدير أوسع']}};
 const VERSION='0.3.6';
 const THEMES={official:{name:'رسمية',desc:'هادئة وواضحة لرب الأسرة'},boys:{name:'أولاد',desc:'ألوان نشيطة وروح مغامرة'},girls:{name:'بنات',desc:'ألوان ناعمة ومبهجة'}};
 const ROLES=['owner','partner','member','child'];
 const DAY=86400000;
 const id=()=>'id-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);
 const clean=s=>String(s||'').trim();
 function trialEnd(start){return start+14*DAY}
 function subscriptionState(family,now=Date.now()){
   if(!family)return{state:'none',canEdit:false};
   if(family.subscription&&family.subscription.status==='active'&&family.subscription.endsAt>now)
     return{state:'active',canEdit:true,plan:family.subscription.plan,endsAt:family.subscription.endsAt,autoRenew:family.subscription.autoRenew!==false};
   if(family.trialEndsAt>now)return{state:'trial',canEdit:true,plan:'family',endsAt:family.trialEndsAt};
   return{state:'expired',canEdit:false,plan:null,endsAt:family.trialEndsAt};
 }
 function canAccessFamily(user,familyId){return !!user&&user.familyId===familyId&&ROLES.includes(user.role)}
 function canManage(user){return !!user&&(user.role==='owner'||user.role==='partner')}
 function validateInvite(role,guardianConsent){
   if(!ROLES.includes(role)||role==='owner')return'دور الدعوة غير صالح';
   if(role==='child'&&!guardianConsent)return'حساب الابن أو الابنة يحتاج موافقة الولي الموثقة';
   return null;
 }
 function planAllows(plan,memberCount){const p=PLANS[plan];return !!p&&memberCount<=p.members}
 const money=v=>Math.round((Number(v)+Number.EPSILON)*100)/100;
 const validAmount=v=>v!==null&&v!==''&&isFinite(Number(v))&&Number(v)>=0;
 function defaultPricing(){return{plans:{basic:{annualPrice:null},family:{annualPrice:null},extended:{annualPrice:null}},taxNumber:'',paymentDeadlineHours:24}}
 function annualPrice(pricing,plan){const v=pricing&&pricing.plans&&pricing.plans[plan]&&pricing.plans[plan].annualPrice;return validAmount(v)&&Number(v)>0?money(v):null}
 function setAnnualPrice(pricing,plan,price){
   if(!PLANS[plan])throw new Error('باقة غير صالحة');
   if(price!==null&&price!==''&&(!validAmount(price)||Number(price)<=0))throw new Error('السعر السنوي مبلغ موجب أو فارغ');
   pricing=pricing||defaultPricing();pricing.plans=pricing.plans||{};
   pricing.plans[plan]={annualPrice:price===null||price===''?null:money(price)};return pricing;
 }
 function validTaxNumber(v){return /^3\d{13}3$/.test(clean(v))}
 // الضريبة فقط برقم ضريبي صحيح، والسعر شاملها فتُستخرج منه؛ فارغ أو غير صحيح يعني لا ضريبة إطلاقًا
 function taxBreakdown(totalInclTax,taxNumber){
   const total=validAmount(totalInclTax)?money(totalInclTax):null;
   if(total===null)return{total:null,net:null,tax:null,rate:0};
   if(!validTaxNumber(taxNumber))return{total,net:total,tax:0,rate:0};
   const net=money(total/1.15);return{total,net,tax:money(total-net),rate:0.15};
 }
 function createCoupon(x={},now=Date.now()){
   const code=clean(x.code).toUpperCase(),percent=Number(x.percent),days=Number(x.durationDays);
   if(!code)throw new Error('أدخل كود الخصم');
   if(!PLANS[x.plan])throw new Error('اختر باقة الكود؛ كود باقة لا يعمل في غيرها');
   if(!isFinite(percent)||percent<=0||percent>90)throw new Error('نسبة الخصم بين 1 و90');
   if(!Number.isInteger(days)||days<5)throw new Error('مدة الكود بالأيام ولا تقل عن 5 أيام');
   return{id:id(),code,plan:x.plan,percent,durationDays:days,hidden:!!x.hidden,archived:false,createdAt:now,expiresAt:now+days*DAY,usedCount:0};
 }
 function couponState(c,plan,now=Date.now()){
   if(!c)return'none';if(c.archived)return'archived';if(c.plan!==plan)return'wrong-plan';
   if(c.expiresAt<=now)return'expired';return'active';
 }
 // الظاهرة في القائمة المنسدلة؛ المخفية تعمل بالكتابة اليدوية فقط
 function visibleCoupons(coupons=[],plan,now=Date.now()){
   return coupons.filter(c=>!c.hidden&&couponState(c,plan,now)==='active');
 }
 function applyCoupon(coupons=[],code,plan,basePrice,now=Date.now()){
   const base=validAmount(basePrice)?money(basePrice):null;
   const none={code:null,percent:0,basePrice:base,discount:0,total:base};
   if(!clean(code)||clean(code)==='none')return none; // بلا خصم افتراضيًا
   if(base===null)throw new Error('سعر الباقة غير مضبوط بعد');
   const c=coupons.find(x=>clean(x.code).toUpperCase()===clean(code).toUpperCase());
   if(!c)throw new Error('كود الخصم غير موجود');
   const st=couponState(c,plan,now);
   if(st==='wrong-plan')throw new Error('هذا الكود لباقة أخرى ولا يعمل في هذه الباقة');
   if(st==='expired')throw new Error('انتهت مدة كود الخصم');
   if(st!=='active')throw new Error('كود الخصم غير مفعّل');
   const discount=money(base*c.percent/100);
   return{code:c.code,couponId:c.id,percent:c.percent,basePrice:base,discount,total:money(base-discount)};
 }
 function accountInitials(name){return clean(name).split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase()||'؟'}
 function validatePaymentAccount(x={}){
   if(!clean(x.provider))return'اسم الشركة أو البنك أو المحفظة';
   if(!clean(x.holder))return'اسم صاحب الحساب';
   if(!clean(x.identifier))return'رقم الجوال أو الآيبان أو رقم الحساب';
   return null;
 }
 function createPaymentAccount(x={},now=Date.now()){
   const err=validatePaymentAccount(x);if(err)throw new Error(err);
   return{id:id(),provider:clean(x.provider),holder:clean(x.holder),identifier:clean(x.identifier),
     enabled:x.enabled!==false,isDefault:!!x.isDefault,logo:x.logo||null,initials:accountInitials(x.provider),
     archived:false,createdAt:now};
 }
 // جميع الحسابات المفعّلة تظهر للمستفيد، والافتراضي أولًا ومختارًا
 function payableAccounts(accounts=[]){
   return accounts.filter(a=>a.enabled&&!a.archived)
     .sort((a,b)=>(b.isDefault?1:0)-(a.isDefault?1:0)||a.createdAt-b.createdAt);
 }
 function setDefaultAccount(accounts,accountId){
   let found=false;accounts.forEach(a=>{a.isDefault=a.id===accountId;if(a.isDefault)found=true});
   if(!found)throw new Error('حساب الدفع غير موجود');return accounts;
 }
 function paymentRequest(familyId,plan,months,now=Date.now(),opts={}){
   if(!PLANS[plan])throw new Error('باقة غير صالحة');
   if(months!==12)throw new Error('الاشتراك برسم سنوي فقط');
   const pricing=opts.pricing||null,base=annualPrice(pricing,plan);
   const hours=Number(opts.deadlineHours||(pricing&&pricing.paymentDeadlineHours)||24);
   const req={id:id(),familyId,plan,months,status:'pending',method:'transfer',createdAt:now,
     dueAt:now+(isFinite(hours)&&hours>0?hours:24)*3600000,amount:null,basePrice:base,
     couponCode:null,discount:0,paymentAccountId:opts.paymentAccountId||null,
     taxNumber:pricing?clean(pricing.taxNumber):'',note:'لا قبض قبل الحسم النظامي'};
   if(base!==null){
     const applied=applyCoupon(opts.coupons||[],opts.couponCode,plan,base,now);
     req.couponCode=applied.code;req.couponId=applied.couponId||null;req.discount=applied.discount;
     req.amount=applied.total;
     const tb=taxBreakdown(applied.total,req.taxNumber);
     req.netAmount=tb.net;req.taxAmount=tb.tax;req.taxRate=tb.rate;
   }
   return req;
 }
 function invoiceForRequest(request,number,now=Date.now()){
   if(request.amount===null||request.amount===undefined)return null;
   return{id:id(),number:number||('INV-'+now.toString(36).toUpperCase()),requestId:request.id,
     familyId:request.familyId,plan:request.plan,months:12,status:'paid',
     basePrice:request.basePrice,couponCode:request.couponCode||null,discount:request.discount||0,
     total:request.amount,netAmount:request.netAmount,taxAmount:request.taxAmount,taxRate:request.taxRate||0,
     paymentAccountId:request.paymentAccountId||null,issuedAt:now,archived:false};
 }
 function approvePayment(family,request,now=Date.now(),invoices){
   if(request.status!=='pending')throw new Error('الطلب ليس بانتظار الاعتماد');
   const base=Math.max(now,family.subscription&&family.subscription.endsAt||0,family.trialEndsAt||0);
   request.status='approved';request.approvedAt=now;
   family.subscription={plan:request.plan,status:'active',startsAt:now,endsAt:base+request.months*30*DAY,autoRenew:true};
   if(Array.isArray(invoices)&&request.amount!==null&&request.amount!==undefined){
     const inv=invoiceForRequest(request,'INV-'+String(invoices.length+1).padStart(5,'0'),now);
     invoices.push(inv);request.invoiceId=inv.id;
   }
   return family.subscription;
 }
 // إلغاء الطلب يوسم فاتورته ملغاة دون حذف أو إعادة تفعيل
 function cancelPayment(request,invoices=[]){
   if(request.status==='cancelled')throw new Error('الطلب ملغي أصلًا');
   request.status='cancelled';request.cancelledAt=Date.now();
   invoices.filter(i=>i.requestId===request.id).forEach(i=>{i.status='cancelled'});
   return request;
 }
 function expirePaymentRequests(requests=[],now=Date.now()){
   let n=0;requests.forEach(r=>{if(r.status==='pending'&&r.dueAt&&r.dueAt<=now){r.status='expired';n++}});return n;
 }
 function validateFinanceEntry(x={}){
   if(!['revenue','expense'].includes(x.kind))return'نوع الحركة إيراد أو مصروف';
   if(!clean(x.title))return'عنوان الحركة';
   if(!validAmount(x.amount)||Number(x.amount)<=0)return'مبلغ موجب';
   return null;
 }
 function createFinanceEntry(x={},now=Date.now()){
   const err=validateFinanceEntry(x);if(err)throw new Error(err);
   return{id:id(),kind:x.kind,title:clean(x.title),amount:money(x.amount),note:clean(x.note),
     archived:false,createdAt:now};
 }
 function financeSummary({invoices=[],entries=[],payments=[]}={},now=Date.now()){
   const paid=invoices.filter(i=>i.status==='paid'&&!i.archived);
   const invoiceRevenue=money(paid.reduce((s,i)=>s+Number(i.total||0),0));
   const taxCollected=money(paid.reduce((s,i)=>s+Number(i.taxAmount||0),0));
   const manualRevenue=money(entries.filter(e=>e.kind==='revenue'&&!e.archived).reduce((s,e)=>s+Number(e.amount||0),0));
   const expenses=money(entries.filter(e=>e.kind==='expense'&&!e.archived).reduce((s,e)=>s+Number(e.amount||0),0));
   const revenue=money(invoiceRevenue+manualRevenue);
   const pending=payments.filter(p=>p.status==='pending');
   return{invoiceRevenue,manualRevenue,revenue,expenses,net:money(revenue-expenses),taxCollected,
     invoiceCount:paid.length,cancelledInvoices:invoices.filter(i=>i.status==='cancelled').length,
     pendingCount:pending.length,pendingAmount:money(pending.reduce((s,p)=>s+Number(p.amount||0),0))};
 }
 function rejectPayment(request,note){if(request.status!=='pending')throw new Error('الطلب ليس بانتظار الاعتماد');
   request.status='rejected';request.note=clean(note)||'رفض دون ملاحظة';return request}
 function cancelRenewal(family){if(!family.subscription)throw new Error('لا اشتراك مدفوع');
   family.subscription.autoRenew=false;return family.subscription}
 // مدير المنصة يرى بيانات الاشتراك فقط، ولا يمرر أي محتوى عائلي
 function subscriptionSummary(family,memberCount,now=Date.now()){
   const s=subscriptionState(family,now);
   return{familyId:family.id,familyName:family.name,state:s.state,plan:s.plan,endsAt:s.endsAt,memberCount,createdAt:family.createdAt};
 }

 function normalizeSaudiMobile(v){let d=String(v||'').replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/\D/g,'');if(d.startsWith('966'))d='0'+d.slice(3);if(d.startsWith('5')&&d.length===9)d='0'+d;return /^05\d{8}$/.test(d)?d:null}
 function validateHeadRegistration(x,users=[]){
   const mobile=normalizeSaudiMobile(x&&x.mobile),email=clean(x&&x.email).toLowerCase();
   if(!clean(x&&x.familyName)||!clean(x&&x.name))return'أكمل اسم العائلة واسم رب الأسرة';
   if(!mobile)return'رقم جوال سعودي صحيح يبدأ بـ05';
   if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return'بريد إلكتروني صحيح';
   if(!x.birthDate||isNaN(Date.parse(x.birthDate)))return'تاريخ ميلاد رب الأسرة';
   if(String(x.password||'').length<8)return'كلمة المرور 8 أحرف فأكثر';
   if(users.some(u=>normalizeSaudiMobile(u.mobile)===mobile))return'رقم الجوال مسجل ولا يمكن تكراره لأنه من بيانات الدخول';
   if(users.some(u=>clean(u.email).toLowerCase()===email))return'البريد مسجل ولا يمكن تكراره';
   return null;
 }
 function headerDateLine(t=Date.now()){
   const d=new Date(t);if(isNaN(d))return'--';
   const tz='Asia/Riyadh';
   const day=new Intl.DateTimeFormat('ar-SA-u-ca-gregory',{weekday:'long',timeZone:tz}).format(d);
   const hijri=new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura',{day:'numeric',month:'long',year:'numeric',timeZone:tz}).format(d);
   const greg=new Intl.DateTimeFormat('ar-SA-u-ca-gregory',{day:'numeric',month:'long',year:'numeric',timeZone:tz}).format(d);
   return `${day}، ${hijri.replace(/\s*هـ$/,'')} هـ • ${greg} م`;
 }
 function clockLine(t=Date.now()){const d=new Date(t);if(isNaN(d))return'--';return new Intl.DateTimeFormat('ar-SA-u-ca-gregory',{hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:true,timeZone:'Asia/Riyadh'}).format(d)}
 function compareVersions(a,b){const x=String(a||'').split('.').map(Number),y=String(b||'').split('.').map(Number);for(let i=0;i<3;i++){if((x[i]||0)!==(y[i]||0))return (x[i]||0)>(y[i]||0)?1:-1}return 0}
 function updateStatus(current,latest,dismissed){if(!latest)return{state:'unknown',message:'تعذر التحقق من التحديثات'};if(compareVersions(latest,current)<=0)return{state:'current',message:'أنت على أحدث إصدار'};if(dismissed&&String(dismissed)===String(latest))return{state:'dismissed',message:'طُبّق التحديث'};return{state:'available',message:`يوجد تحديث جديد v${latest}`}}

 // --- النسخة الاحتياطية والاستعادة وإعادة الضبط والبنر الإعلاني (v0.3.5) ---
 // v0.3.6: دخول موحّد واضح للمالك ورب الأسرة وأرقام عربية في الجوال
 const cloneJson=x=>JSON.parse(JSON.stringify(x));
 function defaultAdBanner(){return{enabled:false,title:'',text:'',ctaLabel:'',ctaUrl:'',image:null}}
 function validateAdBanner(x={}){
   if(x.enabled&&!clean(x.title)&&!clean(x.text))return'اكتب عنوان البنر الإعلاني أو نصه قبل تفعيله';
   const url=clean(x.ctaUrl);
   if(url&&!/^(https:\/\/|#[A-Za-z][\w-]*$)/.test(url))return'رابط زر البنر يبدأ بـ https:// أو يكون قسمًا في الصفحة مثل #register';
   if(clean(x.ctaLabel)&&!url)return'أدخل رابط زر البنر أو اترك نص الزر فارغًا';
   if(url&&!clean(x.ctaLabel))return'اكتب نص زر البنر أو اترك الرابط فارغًا';
   return null;
 }
 function normalizeAdBanner(x={}){
   const b={...defaultAdBanner(),...(x&&typeof x==='object'?x:{})};
   b.enabled=!!b.enabled;b.title=clean(b.title);b.text=clean(b.text);
   b.ctaLabel=clean(b.ctaLabel);b.ctaUrl=clean(b.ctaUrl);
   if(b.image&&!/^data:image\//.test(String(b.image)))b.image=null;
   return b;
 }
 // البنر الإعلاني للصفحة الرئيسية فقط؛ لا يُعرض داخل حسابات العائلات
 function visibleAdBanner(x){const b=normalizeAdBanner(x);return b.enabled&&(b.title||b.text)&&!validateAdBanner(b)?b:null}
 function defaultDB(admin=null){
   return{families:[],users:[],items:[],invites:[],payments:[],admin:admin?cloneJson(admin):null,
    pricing:defaultPricing(),coupons:[],paymentAccounts:[],invoices:[],financeEntries:[],adBanner:defaultAdBanner()};
 }
 function normalizeDB(data){
   if(!data||typeof data!=='object'||Array.isArray(data))throw new Error('ملف النسخة الاحتياطية غير صالح');
   const db={...defaultDB(),...cloneJson(data)};
   for(const k of['families','users','items','invites','payments','coupons','paymentAccounts','invoices','financeEntries'])
     if(!Array.isArray(db[k]))throw new Error('ملف النسخة الاحتياطية ناقص أو تالف: '+k);
   db.pricing={...defaultPricing(),...(db.pricing||{})};
   db.pricing.plans={...defaultPricing().plans,...((db.pricing&&db.pricing.plans)||{})};
   db.adBanner=normalizeAdBanner(db.adBanner);
   if(db.admin!==null&&(!db.admin||typeof db.admin!=='object'||!clean(db.admin.email)||!clean(db.admin.passHash)))
     throw new Error('حساب مدير المنصة في النسخة الاحتياطية غير صالح');
   const familyIds=new Set(db.families.map(f=>f&&f.id));
   if(db.families.some(f=>!f||!f.id)||familyIds.size!==db.families.length)throw new Error('عائلات النسخة الاحتياطية غير صالحة');
   const mobiles=new Set(),emails=new Set();
   for(const u of db.users){
     if(!u||!u.id||!familyIds.has(u.familyId))throw new Error('حساب في النسخة الاحتياطية بلا عائلة صالحة');
     const m=normalizeSaudiMobile(u.mobile),e=clean(u.email).toLowerCase();
     if(m){if(mobiles.has(m))throw new Error('رقم جوال مكرر في النسخة الاحتياطية');mobiles.add(m)}
     if(e){if(emails.has(e))throw new Error('بريد مكرر في النسخة الاحتياطية');emails.add(e)}
   }
   return db;
 }
 function platformBackup(db,now=Date.now()){
   return{kind:'family-portals-platform-backup',scope:'platform',version:VERSION,
    exportedAt:new Date(now).toISOString(),data:normalizeDB(db)};
 }
 function parseBackup(input,kind){
   let obj=input;
   if(typeof input==='string'){try{obj=JSON.parse(input)}catch(e){throw new Error('الملف ليس نسخة احتياطية صالحة؛ اختر ملف النسخة الذي نزّلته من البوابة')}}
   if(!obj||obj.kind!==kind)throw new Error(kind==='family-portals-platform-backup'
     ?'هذه ليست نسخة احتياطية للمنصة كاملة؛ اختر ملف نسخة المنصة'
     :'هذه ليست نسخة احتياطية لعائلة؛ اختر ملف نسخة عائلتك');
   return obj;
 }
 function parsePlatformBackup(input){
   const b=parseBackup(input,'family-portals-platform-backup');
   return{...b,data:normalizeDB(b.data)};
 }
 // نسخة رب الأسرة: عائلته وأفرادها وبياناتها وطلبات اشتراكها فقط، بلا أسعار المنصة أو عائلات غيره
 function familyBackup(db,familyId,now=Date.now()){
   const cleanDb=normalizeDB(db),family=cleanDb.families.find(f=>f.id===familyId);
   if(!family)throw new Error('العائلة غير موجودة');
   const pick=k=>cleanDb[k].filter(x=>x.familyId===familyId);
   return{kind:'family-portals-family-backup',scope:'family',version:VERSION,
    exportedAt:new Date(now).toISOString(),
    data:{family:cloneJson(family),users:pick('users'),items:pick('items'),invites:pick('invites'),payments:pick('payments')}};
 }
 function parseFamilyBackup(input){
   const b=parseBackup(input,'family-portals-family-backup'),d=b.data;
   if(!d||!d.family||!d.family.id)throw new Error('نسخة العائلة ناقصة أو تالفة');
   for(const k of['users','items','invites','payments']){
     if(!Array.isArray(d[k]))throw new Error('نسخة العائلة ناقصة أو تالفة: '+k);
     if(d[k].some(x=>!x||x.familyId!==d.family.id))throw new Error('نسخة العائلة تحتوي بيانات عائلة أخرى');
   }
   if(!d.users.some(u=>u.role==='owner'))throw new Error('نسخة العائلة بلا حساب رب أسرة');
   return b;
 }
 function restoreFamilyBackup(db,input,familyId){
   const b=parseFamilyBackup(input);
   if(b.data.family.id!==familyId)throw new Error('هذه النسخة لعائلة أخرى ولا تُستعاد في حسابك');
   const next=normalizeDB(db),others=next.users.filter(u=>u.familyId!==familyId);
   const mobiles=new Set(others.map(u=>normalizeSaudiMobile(u.mobile)).filter(Boolean));
   const emails=new Set(others.map(u=>clean(u.email).toLowerCase()).filter(Boolean));
   for(const u of b.data.users){
     const m=normalizeSaudiMobile(u.mobile),e=clean(u.email).toLowerCase();
     if(m&&mobiles.has(m))throw new Error('رقم جوال في النسخة مستخدم في عائلة أخرى؛ لم تُستعد النسخة');
     if(e&&emails.has(e))throw new Error('بريد في النسخة مستخدم في عائلة أخرى؛ لم تُستعد النسخة');
     if(m)mobiles.add(m);if(e)emails.add(e);
   }
   next.families=next.families.map(f=>f.id===familyId?cloneJson(b.data.family):f);
   for(const k of['users','items','invites','payments'])
     next[k]=[...next[k].filter(x=>x.familyId!==familyId),...cloneJson(b.data[k])];
   return normalizeDB(next);
 }
 // إعادة ضبط عائلة رب الأسرة: بياناتها اليومية ودعواتها فقط؛ يبقى حسابه وأفرادها واشتراكها وطلبات دفعها
 function resetFamilyData(db,familyId){
   const next=normalizeDB(db);
   if(!next.families.some(f=>f.id===familyId))throw new Error('العائلة غير موجودة');
   const removed={items:next.items.filter(x=>x.familyId===familyId).length,
     invites:next.invites.filter(x=>x.familyId===familyId).length};
   next.items=next.items.filter(x=>x.familyId!==familyId);
   next.invites=next.invites.filter(x=>x.familyId!==familyId);
   return{db:next,removed};
 }
 // إعادة ضبط المنصة للمالك: كل بيانات المنصة والعائلات، ويبقى حساب مدير المنصة وحده للدخول
 function resetPlatformData(db){return defaultDB(normalizeDB(db).admin)}
 function scoped(items,user){return items.filter(x=>canAccessFamily(user,x.familyId)&&!x.archived)}
 return{VERSION,THEMES,PLANS,ROLES,DAY,money,defaultPricing,annualPrice,setAnnualPrice,validTaxNumber,taxBreakdown,createCoupon,couponState,visibleCoupons,applyCoupon,accountInitials,validatePaymentAccount,createPaymentAccount,payableAccounts,setDefaultAccount,invoiceForRequest,cancelPayment,expirePaymentRequests,validateFinanceEntry,createFinanceEntry,financeSummary,normalizeSaudiMobile,validateHeadRegistration,headerDateLine,clockLine,compareVersions,updateStatus,id,clean,trialEnd,subscriptionState,canAccessFamily,canManage,validateInvite,planAllows,paymentRequest,approvePayment,rejectPayment,cancelRenewal,subscriptionSummary,scoped,defaultAdBanner,validateAdBanner,normalizeAdBanner,visibleAdBanner,defaultDB,normalizeDB,platformBackup,parsePlatformBackup,familyBackup,parseFamilyBackup,restoreFamilyBackup,resetFamilyData,resetPlatformData};
})();
if(typeof module!=='undefined')module.exports=FPCore;
