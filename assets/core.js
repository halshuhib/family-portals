'use strict';
const FPCore=(()=>{
 const PLANS={basic:{name:'أساسية',members:5,features:['لوحة اليوم','مهام ومشاوير','مقاضي','مواعيد']},
 family:{name:'عائلية',members:10,features:['كل الأساسية','نقاط ومكافآت','مصروفات البيت','مناسبات وهدايا']},
 extended:{name:'موسّعة',members:25,features:['كل العائلية','عائلة ممتدة','تقارير وتصدير أوسع']}};
 const VERSION='0.3.9';
 const THEMES={official:{name:'رسمية',desc:'هادئة وواضحة لرب الأسرة'},boys:{name:'أولاد',desc:'ألوان نشيطة وروح مغامرة'},girls:{name:'بنات',desc:'ألوان ناعمة ومبهجة'}};
 const ROLES=['owner','wife','son','daughter','partner','member','child'];
 const FAMILY_ROLES={owner:'رب الأسرة — كامل الصلاحية',wife:'الزوجة — شريكة إدارة البيت',son:'الابن',daughter:'الابنة',partner:'شريك إدارة',member:'عضو',child:'ابن/ابنة'};
 const DAY=86400000;
 const id=()=>'id-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);
 const clean=s=>String(s||'').trim();
 function trialEnd(start){return start+14*DAY}
 function subscriptionState(family,now=Date.now()){
   if(!family)return{state:'none',canEdit:false,canLogin:false};
   const sub=family.subscription||null;
   const plan=sub&&PLANS[sub.plan]?sub.plan:null;
   const endsAt=sub&&sub.endsAt?sub.endsAt:family.trialEndsAt;
   const base={canEdit:false,canLogin:true,plan,endsAt,autoRenew:!!sub&&sub.autoRenew!==false,
     blocked:!!family.blocked,blockReason:clean(family.blockReason),archived:!!family.archived};
   // الحظر والأرشفة بيد مدير المنصة: يوقفان دخول أفراد العائلة وتعديلهم مع بقاء البيانات
   if(family.archived)return{...base,state:'archived',canLogin:false};
   if(family.blocked)return{...base,state:'blocked',canLogin:false};
   if(sub&&sub.status==='suspended'&&sub.endsAt>now)return{...base,state:'suspended'};
   if(sub&&sub.status==='active'&&sub.endsAt>now)
     return{...base,state:'active',canEdit:true};
   if(family.trialEndsAt>now)return{...base,state:'trial',canEdit:true,plan:'family',endsAt:family.trialEndsAt};
   return{...base,state:'expired',plan:null,endsAt:family.trialEndsAt};
 }
 const SUBSCRIBER_STATES={trial:'تجربة مجانية',active:'اشتراك فعّال',expired:'منتهية',suspended:'اشتراك موقوف',blocked:'محظورة',archived:'مؤرشفة',none:'--'};
 function blockFamily(family,reason='',now=Date.now()){
   if(!family)throw new Error('المشترك غير موجود');
   if(family.archived)throw new Error('المشترك مؤرشف أصلًا؛ استعده أولًا ثم احظره إن لزم');
   family.blocked=true;family.blockedAt=now;family.blockReason=clean(reason);delete family.unblockedAt;
   return family;
 }
 function unblockFamily(family,now=Date.now()){
   if(!family)throw new Error('المشترك غير موجود');
   family.blocked=false;family.unblockedAt=now;delete family.blockedAt;delete family.blockReason;
   return family;
 }
 function archiveFamily(family,now=Date.now()){
   if(!family)throw new Error('المشترك غير موجود');
   family.archived=true;family.archivedAt=now;return family;
 }
 function restoreFamily(family,now=Date.now()){
   if(!family)throw new Error('المشترك غير موجود');
   family.archived=false;family.restoredAt=now;delete family.archivedAt;return family;
 }
 // تفعيل/تمديد يدوي بيد مدير المنصة، برسم سنوي فقط؛ لا يتجاوز حظرًا أو أرشفة
 function activateSubscription(family,plan,now=Date.now(),opts={}){
   if(!family)throw new Error('المشترك غير موجود');
   if(!PLANS[plan])throw new Error('اختر باقة صالحة');
   if(family.archived)throw new Error('المشترك مؤرشف؛ استعده قبل تفعيل اشتراكه');
   if(family.blocked)throw new Error('المشترك محظور؛ فك الحظر قبل تفعيل اشتراكه');
   const months=opts.months===undefined?12:Number(opts.months);
   if(months!==12)throw new Error('الاشتراك برسم سنوي فقط');
   const current=family.subscription&&family.subscription.endsAt||0;
   const base=Math.max(now,current,family.trialEndsAt||0);
   family.subscription={plan,status:'active',startsAt:now,endsAt:base+12*30*DAY,
     autoRenew:opts.autoRenew!==false,activatedBy:'platform-admin',activatedAt:now};
   return family.subscription;
 }
 function suspendSubscription(family,now=Date.now()){
   if(!family||!family.subscription)throw new Error('لا اشتراك مدفوع لهذا المشترك');
   if(family.subscription.endsAt<=now)throw new Error('اشتراك هذا المشترك منتهٍ أصلًا');
   family.subscription.status='suspended';family.subscription.suspendedAt=now;return family.subscription;
 }
 function resumeSubscription(family,now=Date.now()){
   if(!family||!family.subscription||family.subscription.status!=='suspended')
     throw new Error('اشتراك هذا المشترك ليس موقوفًا');
   if(family.archived)throw new Error('المشترك مؤرشف؛ استعده قبل إعادة تفعيل اشتراكه');
   if(family.blocked)throw new Error('المشترك محظور؛ فك الحظر قبل إعادة تفعيل اشتراكه');
   if(family.subscription.endsAt<=now)throw new Error('انتهت مدة الاشتراك أثناء إيقافه؛ فعّله سنة جديدة');
   family.subscription.status='active';family.subscription.resumedAt=now;delete family.subscription.suspendedAt;
   return family.subscription;
 }
 function extendTrial(family,days=14,now=Date.now()){
   if(!family)throw new Error('المشترك غير موجود');
   if(family.archived)throw new Error('المشترك مؤرشف؛ استعده قبل تمديد تجربته');
   if(family.blocked)throw new Error('المشترك محظور؛ فك الحظر قبل تمديد تجربته');
   const d=Number(days);if(!Number.isInteger(d)||d<1||d>90)throw new Error('تمديد التجربة بالأيام من 1 إلى 90');
   family.trialEndsAt=Math.max(now,family.trialEndsAt||0)+d*DAY;return family.trialEndsAt;
 }
 function setAutoRenew(family,enabled){
   if(!family||!family.subscription)throw new Error('لا اشتراك مدفوع لهذا المشترك');
   family.subscription.autoRenew=!!enabled;return family.subscription;
 }
 function canAccessFamily(user,familyId){return !!user&&user.familyId===familyId&&ROLES.includes(user.role)}
 function isHead(user){return !!user&&user.role==='owner'}
 function isParent(user){return !!user&&['owner','wife','partner'].includes(user.role)}
 function isChildRole(role){return ['son','daughter','child'].includes(role)}
 function canManage(user){return isParent(user)}
 // رب الأسرة كامل الصلاحية على عائلته وحدها؛ لا صلاحية له على عائلة أخرى أو المنصة
 function headHasFullAuthority(user,familyId){return isHead(user)&&user.familyId===familyId}
 function validateInvite(role,guardianConsent){
   if(!['partner','member','child'].includes(role))return'الزوجة والأبناء يدخل رب الأسرة بياناتهم بنفسه، والدعوة لشريك إدارة أو عضو فقط';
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
 const COUPON_PLANS={...PLANS,all:{name:'جميع الباقات'}};
 function createCoupon(x={},now=Date.now()){
   const code=clean(x.code).toUpperCase(),percent=Number(x.percent),days=Number(x.durationDays);
   if(!code)throw new Error('أدخل كود الخصم');
   if(!COUPON_PLANS[x.plan])throw new Error('اختر باقة الكود أو جميع الباقات؛ كود باقة محددة لا يعمل في غيرها');
   if(!isFinite(percent)||percent<=0||percent>90)throw new Error('نسبة الخصم بين 1 و90');
   if(!Number.isInteger(days)||days<5)throw new Error('مدة الكود بالأيام ولا تقل عن 5 أيام');
   return{id:id(),code,plan:x.plan,percent,durationDays:days,hidden:!!x.hidden,archived:false,createdAt:now,expiresAt:now+days*DAY,usedCount:0};
 }
 function couponState(c,plan,now=Date.now()){
   if(!c)return'none';if(c.archived)return'archived';if(c.plan!=='all'&&c.plan!==plan)return'wrong-plan';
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
 const PAYMENT_ACCOUNT_KINDS={wallet:'محفظة رقمية',bank:'حساب بنكي'};
 function paymentAccountKind(x){return PAYMENT_ACCOUNT_KINDS[x&&x.kind]?x.kind:'wallet'}
 function validatePaymentAccount(x={}){
   const kind=x.kind===undefined?'wallet':x.kind;
   if(!PAYMENT_ACCOUNT_KINDS[kind])return'اختر نوع الحساب: حساب بنكي أو محفظة رقمية';
   if(!clean(x.provider))return kind==='bank'?'اسم البنك':'اسم المحفظة الرقمية';
   if(!clean(x.holder))return'اسم صاحب الحساب';
   const ident=clean(x.identifier).replace(/\s+/g,'');
   if(!ident)return kind==='bank'?'الآيبان أو رقم الحساب البنكي':'رقم جوال المحفظة أو معرّفها';
   if(kind==='bank'&&/^SA/i.test(ident)&&!/^SA\d{22}$/i.test(ident))
     return'الآيبان السعودي يبدأ بـ SA ثم 22 رقمًا';
   if(kind==='wallet'&&/^(\+?966|0)?5\d/.test(ident)&&!normalizeSaudiMobile(ident))
     return'رقم جوال المحفظة سعودي صحيح يبدأ بـ05';
   return null;
 }
 function createPaymentAccount(x={},now=Date.now()){
   const err=validatePaymentAccount(x);if(err)throw new Error(err);
   return{id:id(),kind:paymentAccountKind(x),provider:clean(x.provider),holder:clean(x.holder),
     identifier:clean(x.identifier),enabled:x.enabled!==false,isDefault:!!x.isDefault,
     logo:x.logo||null,initials:accountInitials(x.provider),archived:false,createdAt:now};
 }
 function updatePaymentAccount(accounts,accountId,x={},now=Date.now()){
   const acc=(accounts||[]).find(a=>a.id===accountId);
   if(!acc)throw new Error('حساب الدفع غير موجود');
   const next={...acc,...x};
   const err=validatePaymentAccount(next);if(err)throw new Error(err);
   acc.kind=paymentAccountKind(next);acc.provider=clean(next.provider);acc.holder=clean(next.holder);
   acc.identifier=clean(next.identifier);acc.initials=accountInitials(next.provider);
   if(x.enabled!==undefined)acc.enabled=!!x.enabled;
   if(x.archived!==undefined)acc.archived=!!x.archived;
   if(Object.prototype.hasOwnProperty.call(x,'logo'))acc.logo=x.logo||null;
   acc.updatedAt=now;
   if(x.isDefault)setDefaultAccount(accounts,acc.id);else ensureDefaultAccount(accounts);
   return acc;
 }
 // جميع الحسابات المفعّلة تظهر للمستفيد، والافتراضي أولًا ومختارًا
 function payableAccounts(accounts=[]){
   return accounts.filter(a=>a.enabled&&!a.archived)
     .sort((a,b)=>(b.isDefault?1:0)-(a.isDefault?1:0)||a.createdAt-b.createdAt);
 }
 function ensureDefaultAccount(accounts=[]){
   const usable=accounts.filter(a=>a.enabled&&!a.archived)
     .sort((a,b)=>a.createdAt-b.createdAt);
   if(!usable.length){accounts.forEach(a=>{a.isDefault=false});return null}
   const current=usable.find(a=>a.isDefault)||usable[0];
   accounts.forEach(a=>{a.isDefault=a.id===current.id});
   return current;
 }
 function setDefaultAccount(accounts,accountId){
   const target=(accounts||[]).find(a=>a.id===accountId);
   if(!target)throw new Error('حساب الدفع غير موجود');
   if(!target.enabled||target.archived)throw new Error('فعّل الحساب واستعده قبل جعله الافتراضي');
   accounts.forEach(a=>{a.isDefault=a.id===accountId});
   return accounts;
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
   if(family&&family.archived)throw new Error('المشترك مؤرشف؛ استعده قبل اعتماد دفعه');
   if(family&&family.blocked)throw new Error('المشترك محظور؛ فك الحظر قبل اعتماد دفعه');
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
   return{familyId:family.id,familyName:family.name,state:s.state,stateLabel:SUBSCRIBER_STATES[s.state]||s.state,
     plan:s.plan,endsAt:s.endsAt,autoRenew:s.autoRenew,blocked:s.blocked,blockReason:s.blockReason,
     archived:s.archived,memberCount,createdAt:family.createdAt};
 }
 // إدارة المشتركين للمالك: اشتراك وتواصل رب الأسرة وفواتيره فقط، بلا أي محتوى عائلي
 function subscriberSummary(family,users=[],payments=[],invoices=[],now=Date.now()){
   const members=(users||[]).filter(u=>u.familyId===family.id);
   const head=members.find(u=>u.role==='owner')||null;
   const ownPayments=(payments||[]).filter(p=>p.familyId===family.id);
   const ownInvoices=(invoices||[]).filter(i=>i.familyId===family.id);
   const pending=ownPayments.filter(p=>p.status==='pending');
   const paid=ownInvoices.filter(i=>i.status==='paid'&&!i.archived);
   return{...subscriptionSummary(family,members.length,now),
     headId:head?head.id:null,headName:head?clean(head.name):'',headMobile:head?normalizeSaudiMobile(head.mobile)||clean(head.mobile):'',
     headEmail:head?clean(head.email).toLowerCase():'',
     pendingCount:pending.length,pendingAmount:money(pending.reduce((s,p)=>s+Number(p.amount||0),0)),
     invoiceCount:ownInvoices.length,paidInvoiceCount:paid.length,
     paidTotal:money(paid.reduce((s,i)=>s+Number(i.total||0),0)),
     cancelledInvoiceCount:ownInvoices.filter(i=>i.status==='cancelled').length,
     trialEndsAt:family.trialEndsAt||null};
 }
 function subscriberSummaries(db,now=Date.now()){
   return(db.families||[]).map(f=>subscriberSummary(f,db.users||[],db.payments||[],db.invoices||[],now));
 }
 function filterSubscribers(list=[],query='',state='all'){
   const q=clean(query).toLowerCase(),digits=q.replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/\D/g,'');
   return list.filter(r=>{
     if(state&&state!=='all'&&r.state!==state)return false;
     if(!q)return true;
     const hay=[r.familyName,r.headName,r.headEmail,r.headMobile].join(' ').toLowerCase();
     return hay.includes(q)||(digits&&String(r.headMobile||'').includes(digits));
   });
 }
 function invoiceSummary(invoices=[]){
   const paid=invoices.filter(i=>i.status==='paid'&&!i.archived);
   const cancelled=invoices.filter(i=>i.status==='cancelled');
   return{count:invoices.length,paidCount:paid.length,paidTotal:money(paid.reduce((s,i)=>s+Number(i.total||0),0)),
     cancelledCount:cancelled.length,cancelledTotal:money(cancelled.reduce((s,i)=>s+Number(i.total||0),0)),
     taxTotal:money(paid.reduce((s,i)=>s+Number(i.taxAmount||0),0))};
 }
 function filterInvoices(invoices=[],families=[],opts={}){
   const q=clean(opts.query).toLowerCase();
   const names=new Map((families||[]).map(f=>[f.id,clean(f.name)]));
   return[...(invoices||[])].sort((a,b)=>(b.issuedAt||0)-(a.issuedAt||0)).filter(i=>{
     if(opts.familyId&&opts.familyId!=='all'&&i.familyId!==opts.familyId)return false;
     if(opts.status&&opts.status!=='all'&&i.status!==opts.status)return false;
     if(!q)return true;
     return[i.number,names.get(i.familyId),i.couponCode,PLANS[i.plan]&&PLANS[i.plan].name]
       .join(' ').toLowerCase().includes(q);
   });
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

 // دخول موحّد (v0.3.9): شاشة واحدة بالجوال أو البريد، والنظام يعرف نوع المستخدم
 // من الحساب المطابق وكلمة مروره: مالك منصة، أو رب أسرة، أو زوجة، أو ابن/ابنة.
 // إن طابقت البيانات نفسها حساب المالك وحساب عائلة معًا (بريد وكلمة مرور نفسهما)
 // يعرض النظام اختيار اللوحة بدل تخمين النوع. لا كلمات مرور في الكود؛ مقارنة تجزئة فقط.
 function resolveUnifiedLogin(db,identifier,passHash){
   const data=db||{},users=Array.isArray(data.users)?data.users:[];
   const ident=clean(identifier),email=ident.toLowerCase(),mobile=normalizeSaudiMobile(ident);
   const adminIdentity=!!(data.admin&&email&&clean(data.admin.email).toLowerCase()===email);
   const adminMatch=adminIdentity&&!!passHash&&data.admin.passHash===passHash;
   const candidates=users.filter(u=>(email&&clean(u.email).toLowerCase()===email)||(mobile&&normalizeSaudiMobile(u.mobile)===mobile));
   const userMatch=candidates.find(u=>!!passHash&&u.passHash===passHash)||null;
   const empty=!users.length&&!data.admin;
   if(adminMatch&&userMatch)return{state:'choice',kind:'choice',user:userMatch,role:userMatch.role,
     choices:[{kind:'admin',label:'مالك المنصة',destination:'members'},
              {kind:'user',label:FAMILY_ROLES[userMatch.role]||userMatch.role,role:userMatch.role,userId:userMatch.id,destination:'today'}]};
   if(adminMatch)return{state:'ok',kind:'admin',role:'admin',label:'مالك المنصة',destination:'members'};
   if(userMatch)return{state:'ok',kind:'user',user:userMatch,role:userMatch.role,
     label:FAMILY_ROLES[userMatch.role]||userMatch.role,destination:'today'};
   if(adminIdentity||candidates.length)return{state:'wrong-password',kind:null,empty:false};
   return{state:'not-found',kind:null,empty};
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


 // --- رب الأسرة كامل الصلاحية، إدخال الزوجة والأبناء، مهام جاهزة بالعمر (v0.3.7) ---
 // منقول من قواعد بوابة عائلته الخاصة دون تكرار حدث: لا دعوة للزوجة والأبناء،
 // رب الأسرة يدخل بياناتهم وكلمة مؤقتة ويرسلها واتساب بنفسه.
 const normalizeName=v=>clean(v).replace(/\s+/g,' ');
 const ownerOf=(users,familyId)=>(users||[]).find(u=>u.familyId===familyId&&u.role==='owner')||null;
 function childFirstName(user){if(!user)return'';const explicit=normalizeName(user.firstName);if(explicit)return explicit.split(' ')[0];return normalizeName(user.name).split(' ')[0]||''}
 function displayName(user,users){
   if(!user)return'--';const stored=normalizeName(user.name);
   if(!isChildRole(user.role))return stored||'--';
   const first=childFirstName(user),owner=ownerOf(users,user.familyId),ownerName=normalizeName(owner&&owner.name);
   if(!first)return stored||'--';
   if(user.firstName)return ownerName?first+' '+ownerName:first;
   if(!stored.includes(' '))return ownerName?stored+' '+ownerName:stored;
   return stored;
 }
 function memberNameForRole(role,enteredName,users,familyId){
   const name=normalizeName(enteredName);if(!isChildRole(role))return name;
   const owner=ownerOf(users,familyId),ownerName=normalizeName(owner&&owner.name);
   return ownerName?name+' '+ownerName:name;
 }
 function validateMemberName(role,enteredName){
   const name=normalizeName(enteredName);
   if(!name)return role==='wife'?'أدخل اسم الزوجة الكامل':'أدخل الاسم الأول فقط';
   if(isChildRole(role)&&name.includes(' '))return'للأبناء أدخل الاسم الأول فقط، وسيكمل النظام الاسم الكامل ملحقًا باسم رب الأسرة';
   return null;
 }
 function parseDate(v){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v||''));if(!m)return null;const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));return d.getUTCFullYear()===+m[1]&&d.getUTCMonth()===+m[2]-1&&d.getUTCDate()===+m[3]?d:null}
 function todayRiyadh(now=Date.now()){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh'}).format(new Date(now))}
 function validBirthDate(v,todayStr=todayRiyadh()){const d=parseDate(v),t=parseDate(todayStr);return !!d&&!!t&&d<=t&&d.getUTCFullYear()>=1900}
 function ageFromBirthDate(birthDate,todayStr=todayRiyadh()){
   const b=parseDate(birthDate),t=parseDate(todayStr);if(!b||!t||b>t)return null;
   let years=t.getUTCFullYear()-b.getUTCFullYear(),months=t.getUTCMonth()-b.getUTCMonth();
   if(t.getUTCDate()<b.getUTCDate())months--;if(months<0){years--;months+=12}
   return{years,months};
 }
 function formatAge(birthDate,todayStr=todayRiyadh()){
   const a=ageFromBirthDate(birthDate,todayStr);if(!a)return'--';
   const y=a.years===0?'':a.years===1?'سنة واحدة':a.years===2?'سنتان':a.years+' سنة';
   const mo=a.months===0?'':a.months===1?'شهر واحد':a.months===2?'شهران':a.months+' أشهر';
   return[y,mo].filter(Boolean).join(' و')||'أقل من شهر';
 }
 const AGE_BANDS=[
  {id:'under6',label:'أقل من 6 سنوات',min:0,max:5,suggestedPoints:5},
  {id:'6to9',label:'6 إلى 9 سنوات',min:6,max:9,suggestedPoints:10},
  {id:'10to12',label:'10 إلى 12 سنة',min:10,max:12,suggestedPoints:15},
  {id:'13to15',label:'13 إلى 15 سنة',min:13,max:15,suggestedPoints:20},
  {id:'16plus',label:'16 سنة فأكثر',min:16,max:200,suggestedPoints:25}];
 function ageBand(birthDate,todayStr=todayRiyadh()){
   const a=ageFromBirthDate(birthDate,todayStr);if(!a)return null;
   return AGE_BANDS.find(b=>a.years>=b.min&&a.years<=b.max)||null;
 }
 // مهام جاهزة من النظام مصنفة بالعمر؛ يختارها رب الأسرة أو الأم ويسندها لفرد،
 // أو يضيف مهمة خاصة به من عنده. النقاط مقترحة وقابلة للتعديل عند الإسناد.
 const READY_TASKS={
  under6:[['ترتيب ألعابه في مكانها',5],['وضع ملابسه في مكانها',5],['مسح طاولة طعامه',5],['وضع حذائه عند الباب',5]],
  '6to9':[['ترتيب غرفته',10],['تجهيز حقيبة المدرسة',10],['سقي النبات',10],['ترتيب سريره صباحًا',10]],
  '10to12':[['غسل الصحون',15],['ترتيب المجلس',15],['مساعدة في المقاضي',15],['تنظيم مكتبه وأدواته',15]],
  '13to15':[['تنظيف السيارة من الداخل',20],['تجهيز وجبة بسيطة',20],['متابعة أخ أصغر في واجب',20],['ترتيب مخزن البيت',20]],
  '16plus':[['مشوار قريب للبيت',25],['صيانة بسيطة في البيت',25],['تنظيم مخزن أو ملفات',25],['متابعة مقاضي الأسبوع',25]]};
 function readyTasksFor(user,todayStr=todayRiyadh()){
   if(!user||!isChildRole(user.role))return[];
   const band=ageBand(user.birthDate,todayStr);if(!band)return[];
   return READY_TASKS[band.id].map(([title,points],i)=>({id:band.id+'-'+(i+1),bandId:band.id,bandLabel:band.label,title,points}));
 }
 function readyTaskById(templateId){
   for(const band of AGE_BANDS){
     const found=READY_TASKS[band.id].map(([title,points],i)=>({id:band.id+'-'+(i+1),bandId:band.id,bandLabel:band.label,title,points}))
       .find(x=>x.id===templateId);
     if(found)return found;
   }
   return null;
 }
 function validateFamilyMemberInput(actor,users,x={},opts={}){
   if(!headHasFullAuthority(actor,actor&&actor.familyId))return'إدخال بيانات الزوجة والأبناء بيد رب الأسرة فقط';
   if(!['wife','son','daughter'].includes(x.role))return'اختر الدور: الزوجة أو الابن أو الابنة';
   const nameErr=validateMemberName(x.role,x.name);if(nameErr)return nameErr;
   const mobile=normalizeSaudiMobile(x.mobile),email=clean(x.email).toLowerCase();
   if(!mobile)return'رقم جوال سعودي صحيح يبدأ بـ05';
   if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return'بريد إلكتروني صحيح';
   if(x.birthDate&&!validBirthDate(x.birthDate,opts.todayStr))return'تاريخ الميلاد غير صحيح';
   if(isChildRole(x.role)&&!x.birthDate)return'تاريخ ميلاد الابن أو الابنة لازم لتصنيف مهامه الجاهزة بحسب عمره';
   if(String(x.tempPassword||'').length<8)return'كلمة المرور المؤقتة 8 أحرف فأكثر';
   if(x.role==='wife'&&(users||[]).some(u=>u.familyId===actor.familyId&&u.role==='wife'))
     return'حساب الزوجة مضبوط أصلًا في عائلتك؛ صحح بياناتها من قسم تصحيح بيانات فرد بدل إنشاء حساب ثانٍ';
   if((users||[]).some(u=>normalizeSaudiMobile(u.mobile)===mobile))return'رقم الجوال مسجل ولا يمكن تكراره لأنه من بيانات الدخول';
   if((users||[]).some(u=>clean(u.email).toLowerCase()===email))return'البريد مسجل ولا يمكن تكراره';
   const limit=Number(opts.memberLimit);
   if(isFinite(limit)&&limit>0&&(users||[]).filter(u=>u.familyId===actor.familyId).length>=limit)
     return'بلغت عائلتك حد أفراد باقتها؛ رقِّ الباقة قبل إضافة فرد جديد';
   return null;
 }
 function buildFamilyMember(actor,users,x={},passHash,now=Date.now()){
   const err=validateFamilyMemberInput(actor,users,x);if(err)throw new Error(err);
   if(!clean(passHash))throw new Error('كلمة المرور المؤقتة غير مضبوطة');
   const member={id:id(),familyId:actor.familyId,role:x.role,
     name:memberNameForRole(x.role,x.name,users,actor.familyId),
     mobile:normalizeSaudiMobile(x.mobile),email:clean(x.email).toLowerCase(),
     birthDate:x.birthDate||'',passHash,mustChangePassword:true,guardianConsent:isChildRole(x.role),createdAt:now};
   if(isChildRole(x.role))member.firstName=normalizeName(x.name);
   return member;
 }
 function canHeadCorrectMember(actor,target){
   return headHasFullAuthority(actor,target&&target.familyId)&&['wife','son','daughter'].includes(target&&target.role);
 }
 function applyMemberCorrection(actor,users,memberId,enteredName,birthDate,todayStr=todayRiyadh()){
   const target=(users||[]).find(u=>u.id===memberId);
   if(!target)throw new Error('الفرد غير موجود');
   if(!canHeadCorrectMember(actor,target))throw new Error('تصحيح اسم وتاريخ ميلاد الزوجة والأبناء بيد رب الأسرة فقط');
   const nameErr=validateMemberName(target.role,enteredName);if(nameErr)throw new Error(nameErr);
   if(birthDate&&!validBirthDate(birthDate,todayStr))throw new Error('تاريخ الميلاد غير صحيح');
   if(isChildRole(target.role)&&!birthDate)throw new Error('تاريخ ميلاد الابن أو الابنة لازم لتصنيف مهامه بحسب عمره');
   const name=normalizeName(enteredName);
   if(isChildRole(target.role)){target.firstName=name;target.name=memberNameForRole(target.role,name,users,target.familyId)}
   else{target.name=name;delete target.firstName}
   target.birthDate=birthDate||'';return target;
 }
 function applyMemberContactUpdate(actor,users,memberId,mobile,email){
   const target=(users||[]).find(u=>u.id===memberId);
   if(!target)throw new Error('الفرد غير موجود');
   if(!headHasFullAuthority(actor,target.familyId)||target.id===actor.id)
     throw new Error('تحديث جوال وبريد أفراد العائلة بيد رب الأسرة فقط');
   const m=normalizeSaudiMobile(mobile),e=clean(email).toLowerCase();
   if(!m)throw new Error('رقم جوال سعودي صحيح يبدأ بـ05');
   if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))throw new Error('بريد إلكتروني صحيح');
   if((users||[]).some(u=>u.id!==memberId&&(normalizeSaudiMobile(u.mobile)===m||clean(u.email).toLowerCase()===e)))
     throw new Error('رقم الجوال أو البريد مسجل لفرد آخر ولا يمكن تكراره');
   target.mobile=m;target.email=e;return target;
 }
 function canSeeBirthDate(viewer,target){
   return !!viewer&&!!target&&viewer.familyId===target.familyId&&(isParent(viewer)||viewer.id===target.id);
 }
 function whatsappPhone(v){const p=normalizeSaudiMobile(v);return p?'966'+p.slice(1):null}
 function whatsappLink(member,text){
   const ph=whatsappPhone(member&&member.mobile);
   return ph?'https://wa.me/'+ph+'?text='+encodeURIComponent(text||''):null;
 }
 function memberWhatsappMessage(member,tempPassword,url,users){
   return 'السلام عليكم '+displayName(member,users||[member])+'، أنشأت لك حسابًا في بوابة العائلات: '+(url||'')+
    '\nالدخول برقم جوالك '+normalizeSaudiMobile(member.mobile)+' أو بريدك '+clean(member.email).toLowerCase()+
    '\nكلمة المرور المؤقتة: '+tempPassword+'\nعند أول دخول سيطلب منك تغييرها إلى كلمة مرور خاصة بك.';
 }
 const TASK_STATUSES={new:'جديدة',claimed:'أكّد إنجازها — بانتظار الاعتماد',approved:'معتمدة',returned:'أُعيدت للإكمال'};
 function taskStatus(task){return task&&TASK_STATUSES[task.status]?task.status:'new'}
 function canAssignTask(actor,assignee){
   return !!actor&&!!assignee&&actor.familyId===assignee.familyId&&(isParent(actor)||headHasFullAuthority(actor,actor.familyId));
 }
 function buildAssignedTask(actor,assignee,x={},users=[],now=Date.now()){
   if(!canAssignTask(actor,assignee))throw new Error('تكليف المهام من رب الأسرة أو الأم فقط، ولفرد من العائلة نفسها');
   const template=x.templateId?readyTaskById(x.templateId):null;
   if(x.templateId&&!template)throw new Error('المهمة الجاهزة غير موجودة');
   const title=clean(x.title||(template&&template.title));
   if(!title)throw new Error('اختر مهمة جاهزة أو اكتب مهمة خاصة');
   const dueDate=clean(x.dueDate);
   if(dueDate&&!parseDate(dueDate))throw new Error('موعد المهمة غير صحيح');
   const band=isChildRole(assignee.role)?ageBand(assignee.birthDate,x.todayStr):null;
   if(template&&(!band||template.bandId!==band.id))
     throw new Error('هذه المهمة الجاهزة لا تناسب فئة عمر '+(displayName(assignee,users))+'؛ اختر من مهامه الجاهزة بحسب عمره');
   let points=x.points===undefined||x.points===null||x.points===''?(template?template.points:(band?band.suggestedPoints:null)):Number(x.points);
   if(points!==null&&(!isFinite(points)||points<0))throw new Error('النقاط صفر أو أكثر');
   if(!isChildRole(assignee.role))points=null;
   return{id:id(),familyId:actor.familyId,kind:'task',title,assigneeId:assignee.id,
     dueDate:dueDate||'',when:dueDate||'',note:clean(x.note),points,
     ageBand:band?band.id:null,readyTemplateId:template?template.id:null,
     status:'new',createdBy:actor.id,by:displayName(actor,users),archived:false,createdAt:now};
 }
 function canViewTask(viewer,task){
   if(!viewer||!task||task.familyId!==viewer.familyId||task.archived)return false;
   return headHasFullAuthority(viewer,viewer.familyId)||isParent(viewer)||task.assigneeId===viewer.id||task.createdBy===viewer.id;
 }
 function canClaimTask(actor,task){
   return !!actor&&!!task&&actor.familyId===task.familyId&&!task.archived&&
     ['new','returned'].includes(taskStatus(task))&&(task.assigneeId===actor.id||headHasFullAuthority(actor,actor.familyId));
 }
 function canApproveTask(actor,task){
   return !!actor&&!!task&&actor.familyId===task.familyId&&!task.archived&&taskStatus(task)==='claimed'&&isParent(actor);
 }
 function transitionTask(actor,task,action,todayStr=todayRiyadh()){
   if(!task)throw new Error('المهمة غير موجودة');
   if(action==='claim'){
     if(!canClaimTask(actor,task))throw new Error('تأكيد إنجاز المهمة بيد المكلف بها أو رب الأسرة');
     task.status='claimed';task.claimedBy=actor.id;task.claimedDate=todayStr;
   }else if(action==='approve'){
     if(!canApproveTask(actor,task))throw new Error('اعتماد إنجاز المهمة من رب الأسرة أو الأم بعد تأكيد المكلف');
     task.status='approved';task.approvedBy=actor.id;task.approvedDate=todayStr;
   }else if(action==='return'){
     if(!canApproveTask(actor,task))throw new Error('إعادة المهمة للإكمال من رب الأسرة أو الأم');
     task.status='returned';task.returnedBy=actor.id;task.returnedDate=todayStr;
   }else if(action==='archive'){
     if(!(headHasFullAuthority(actor,task.familyId)||isParent(actor)||task.createdBy===actor.id))
       throw new Error('أرشفة المهمة بيد رب الأسرة أو الأم أو من أنشأها');
     task.archived=true;
   }else if(action==='restore'){
     if(!(headHasFullAuthority(actor,task.familyId)||isParent(actor)))
       throw new Error('استعادة المهمة بيد رب الأسرة أو الأم');
     task.archived=false;
   }else throw new Error('إجراء مهمة غير صالح');
   return task;
 }
 function taskPointsInMonth(tasks,memberId,monthKey){
   return(tasks||[]).filter(t=>t.assigneeId===memberId&&taskStatus(t)==='approved'&&!t.archived&&
     String(t.approvedDate||t.dueDate||'').slice(0,7)===monthKey)
     .reduce((a,t)=>a+(Number(t.points)||0),0);
 }
 function taskWhatsappMessage(task,assignee,assigner,url,users){
   const lines=['السلام عليكم '+displayName(assignee,users||[assignee])+'، عندك مهمة جديدة في بوابة العائلات:',
     'المهمة: '+clean(task.title),'الموعد: '+(task.dueDate||'--')];
   if(task.points!==null&&task.points!==undefined)lines.push('النقاط عند اعتماد الإنجاز: '+task.points);
   if(clean(task.note))lines.push('ملاحظة: '+clean(task.note));
   lines.push('كلّفها: '+displayName(assigner,users||[assigner]));
   if(url)lines.push('رابط البوابة: '+url);
   lines.push('بعد تنفيذها ادخل البوابة وأكّد إنجازها من تبويب المهام.');
   return lines.join('\n');
 }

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
   db.paymentAccounts=db.paymentAccounts.map(a=>({...a,kind:paymentAccountKind(a),
     initials:a.initials||accountInitials(a.provider)}));
   ensureDefaultAccount(db.paymentAccounts);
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
 return{VERSION,THEMES,PLANS,COUPON_PLANS,PAYMENT_ACCOUNT_KINDS,SUBSCRIBER_STATES,ROLES,FAMILY_ROLES,AGE_BANDS,READY_TASKS,TASK_STATUSES,DAY,isHead,isParent,isChildRole,headHasFullAuthority,normalizeName,ownerOf,childFirstName,displayName,memberNameForRole,validateMemberName,parseDate,todayRiyadh,validBirthDate,ageFromBirthDate,formatAge,ageBand,readyTasksFor,readyTaskById,validateFamilyMemberInput,buildFamilyMember,canHeadCorrectMember,applyMemberCorrection,applyMemberContactUpdate,canSeeBirthDate,whatsappPhone,whatsappLink,memberWhatsappMessage,taskStatus,canAssignTask,buildAssignedTask,canViewTask,canClaimTask,canApproveTask,transitionTask,taskPointsInMonth,taskWhatsappMessage,money,defaultPricing,annualPrice,setAnnualPrice,validTaxNumber,taxBreakdown,createCoupon,couponState,visibleCoupons,applyCoupon,accountInitials,paymentAccountKind,validatePaymentAccount,createPaymentAccount,updatePaymentAccount,payableAccounts,ensureDefaultAccount,setDefaultAccount,invoiceForRequest,cancelPayment,expirePaymentRequests,validateFinanceEntry,createFinanceEntry,financeSummary,normalizeSaudiMobile,validateHeadRegistration,resolveUnifiedLogin,headerDateLine,clockLine,compareVersions,updateStatus,id,clean,trialEnd,subscriptionState,canAccessFamily,canManage,validateInvite,planAllows,paymentRequest,approvePayment,rejectPayment,cancelRenewal,subscriptionSummary,subscriberSummary,subscriberSummaries,filterSubscribers,invoiceSummary,filterInvoices,blockFamily,unblockFamily,archiveFamily,restoreFamily,activateSubscription,suspendSubscription,resumeSubscription,extendTrial,setAutoRenew,scoped,defaultAdBanner,validateAdBanner,normalizeAdBanner,visibleAdBanner,defaultDB,normalizeDB,platformBackup,parsePlatformBackup,familyBackup,parseFamilyBackup,restoreFamilyBackup,resetFamilyData,resetPlatformData};
})();
if(typeof module!=='undefined')module.exports=FPCore;
