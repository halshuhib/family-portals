const assert=require('assert');const C=require('../assets/core.js');let n=0;const t=(name,fn)=>{fn();n++;console.log('✓',name)};
const now=Date.UTC(2026,11,23);
t('تجربة 14 يومًا',()=>assert.equal(C.trialEnd(now)-now,14*C.DAY));
t('التجربة تسمح بالتعديل',()=>assert.equal(C.subscriptionState({trialEndsAt:C.trialEnd(now)},now).canEdit,true));
t('انتهاء التجربة قراءة فقط',()=>assert.equal(C.subscriptionState({trialEndsAt:now-1},now).canEdit,false));
t('عزل العائلات',()=>{const u={familyId:'a',role:'member'};assert.equal(C.canAccessFamily(u,'a'),true);assert.equal(C.canAccessFamily(u,'b'),false)});
t('الابن بدعوة ولي فقط',()=>{assert.ok(C.validateInvite('child',false));assert.equal(C.validateInvite('child',true),null)});
t('لا دعوة مالك',()=>assert.ok(C.validateInvite('owner',true)));
t('حد أفراد الباقة',()=>{assert.equal(C.planAllows('basic',5),true);assert.equal(C.planAllows('basic',6),false)});
t('طلب دفع بلا سعر محسوم',()=>{const r=C.paymentRequest('a','family',12,now);assert.equal(r.amount,null);assert.equal(r.status,'pending')});
t('اعتماد الدفع السنوي يفعّل بعد التجربة',()=>{const f={trialEndsAt:C.trialEnd(now)};const r=C.paymentRequest('a','basic',12,now);C.approvePayment(f,r,now);assert.equal(f.subscription.endsAt,C.trialEnd(now)+360*C.DAY)});
t('لا اشتراك شهري',()=>assert.throws(()=>C.paymentRequest('a','basic',1,now)));
t('رفض الدفع بملاحظة',()=>{const r=C.paymentRequest('a','basic',12,now);C.rejectPayment(r,'لم يصل التحويل');assert.equal(r.status,'rejected')});
t('إلغاء التجديد يبقي المدة',()=>{const f={subscription:{status:'active',endsAt:now+C.DAY,autoRenew:true}};C.cancelRenewal(f);assert.equal(C.subscriptionState(f,now).canEdit,true);assert.equal(f.subscription.autoRenew,false)});
t('ملخص مدير المنصة بلا محتوى',()=>{const s=C.subscriptionSummary({id:'a',name:'عائلة',trialEndsAt:C.trialEnd(now),createdAt:now,tasks:['سر']},4,now);assert.equal('tasks' in s,false);assert.equal(s.memberCount,4)});
t('العناصر المؤرشفة مستبعدة',()=>{const u={familyId:'a',role:'owner'};assert.equal(C.scoped([{familyId:'a'},{familyId:'a',archived:true},{familyId:'b'}],u).length,1)});
t('الإدارة للمالك والشريك',()=>{assert.equal(C.canManage({role:'partner'}),true);assert.equal(C.canManage({role:'child'}),false)});

t('تطبيع الجوال السعودي',()=>{assert.equal(C.normalizeSaudiMobile('+966500000000'),'0500000000');assert.equal(C.normalizeSaudiMobile('500000000'),'0500000000');assert.equal(C.normalizeSaudiMobile('123'),null)});
t('تسجيل رب أسرة صحيح',()=>assert.equal(C.validateHeadRegistration({familyName:'عائلة',name:'رب الأسرة',mobile:'0500000000',email:'a@b.sa',birthDate:'1980-01-01',password:'12345678'},[]),null));
t('الجوال لا يتكرر',()=>assert.ok(C.validateHeadRegistration({familyName:'عائلة',name:'رب',mobile:'+966500000000',email:'x@y.sa',birthDate:'1980-01-01',password:'12345678'},[{mobile:'0500000000',email:'a@b.sa'}])));
t('البريد لا يتكرر',()=>assert.ok(C.validateHeadRegistration({familyName:'عائلة',name:'رب',mobile:'0500000001',email:'A@b.sa',birthDate:'1980-01-01',password:'12345678'},[{mobile:'0500000000',email:'a@b.sa'}])));
t('التاريخ هجري وميلادي دون تكرار',()=>{const d=C.headerDateLine(Date.UTC(2026,11,24,5));assert.ok(d.includes('رجب'));assert.ok(d.includes('ديسمبر'));assert.equal((d.match(/هـ/g)||[]).length,1)});
t('الساعة بتوقيت الرياض',()=>assert.ok(C.clockLine(Date.UTC(2026,11,24,5)).includes('٠٨')));
t('الثيمات الثلاث',()=>assert.deepEqual(Object.keys(C.THEMES),['official','boys','girls']));
t('تنبيه التحديث',()=>{assert.equal(C.updateStatus('0.3.0','0.4.0').state,'available');assert.equal(C.updateStatus('0.3.0','0.3.0').state,'current');assert.equal(C.updateStatus('0.3.0',null).state,'unknown');assert.equal(C.updateStatus('0.3.3','0.3.4','0.3.4').state,'dismissed');assert.equal(C.updateStatus('0.3.3','0.3.5','0.3.4').state,'available')});
t('رقم الإصدار',()=>assert.equal(C.VERSION,'0.3.9'));

// v0.3.0: أسعار سنوية وأكواد خصم وإدارة مالية — بلا أسعار مزروعة
t('لا أسعار مزروعة افتراضيًا',()=>{const pr=C.defaultPricing();assert.equal(C.annualPrice(pr,'basic'),null);assert.equal(pr.paymentDeadlineHours,24)});
t('ضبط السعر السنوي فقط',()=>{const pr=C.defaultPricing();C.setAnnualPrice(pr,'family',299);assert.equal(C.annualPrice(pr,'family'),299);C.setAnnualPrice(pr,'family','');assert.equal(C.annualPrice(pr,'family'),null);assert.throws(()=>C.setAnnualPrice(pr,'family',-1))});
t('ضريبة فقط برقم صحيح وشاملة السعر',()=>{assert.equal(C.validTaxNumber('310000000000003'),true);assert.equal(C.validTaxNumber('123'),false);
 const tb=C.taxBreakdown(115,'310000000000003');assert.equal(tb.net,100);assert.equal(tb.tax,15);
 assert.deepEqual(C.taxBreakdown(115,''),{total:115,net:115,tax:0,rate:0});
 assert.equal(C.taxBreakdown(115,'999').tax,0)});
t('كود خصم مدته 5 أيام فأكثر',()=>{assert.throws(()=>C.createCoupon({code:'A',plan:'basic',percent:10,durationDays:4},now));
 const c=C.createCoupon({code:'a10',plan:'basic',percent:10,durationDays:5},now);assert.equal(c.code,'A10');assert.equal(c.expiresAt,now+5*C.DAY)});
t('بلا خصم افتراضيًا',()=>{const a=C.applyCoupon([],'', 'basic',200,now);assert.equal(a.discount,0);assert.equal(a.total,200);
 assert.equal(C.applyCoupon([],'none','basic',200,now).total,200)});
t('كود باقة لا يعمل في غيرها',()=>{const c=C.createCoupon({code:'B10',plan:'basic',percent:10,durationDays:30},now);
 assert.throws(()=>C.applyCoupon([c],'B10','family',200,now));assert.equal(C.applyCoupon([c],'b10','basic',200,now).total,180)});
t('كود منتهٍ ومخفي',()=>{const h=C.createCoupon({code:'HID',plan:'basic',percent:20,durationDays:5,hidden:true},now);
 assert.equal(C.visibleCoupons([h],'basic',now).length,0);assert.equal(C.applyCoupon([h],'HID','basic',100,now).total,80);
 assert.throws(()=>C.applyCoupon([h],'HID','basic',100,now+6*C.DAY))});
t('حسابات دفع مفعلة والافتراضي أولًا',()=>{const a=C.createPaymentAccount({provider:'برق',holder:'حسين',identifier:'0500000000'},now);
 const b=C.createPaymentAccount({provider:'STCPay',holder:'حسين',identifier:'0500000000',isDefault:true},now+1);
 const off=C.createPaymentAccount({provider:'معطّل',holder:'حسين',identifier:'1',enabled:false},now+2);
 assert.deepEqual(C.payableAccounts([a,b,off]).map(x=>x.provider),['STCPay','برق']);
 C.setDefaultAccount([a,b],a.id);assert.equal(C.payableAccounts([a,b])[0].provider,'برق');
 assert.equal(a.initials,'ب')});
t('طلب سنوي بسعر وكود وضريبة وحساب دفع',()=>{const pr=C.defaultPricing();C.setAnnualPrice(pr,'family',115);pr.taxNumber='310000000000003';
 const c=C.createCoupon({code:'F10',plan:'family',percent:10,durationDays:30},now);
 const r=C.paymentRequest('a','family',12,now,{pricing:pr,coupons:[c],couponCode:'F10',paymentAccountId:'acc1'});
 assert.equal(r.basePrice,115);assert.equal(r.discount,11.5);assert.equal(r.amount,103.5);
 assert.equal(r.netAmount,90);assert.equal(r.taxAmount,13.5);assert.equal(r.paymentAccountId,'acc1');
 assert.equal(r.dueAt,now+24*3600000)});
t('اعتماد يصدر فاتورة وإلغاء يوسمها ملغاة',()=>{const pr=C.defaultPricing();C.setAnnualPrice(pr,'basic',200);
 const f={trialEndsAt:C.trialEnd(now)},invoices=[];
 const r=C.paymentRequest('a','basic',12,now,{pricing:pr});
 C.approvePayment(f,r,now,invoices);assert.equal(invoices.length,1);assert.equal(invoices[0].status,'paid');assert.equal(invoices[0].total,200);
 C.cancelPayment(r,invoices);assert.equal(r.status,'cancelled');assert.equal(invoices[0].status,'cancelled')});
t('مهلة سداد قابلة للضبط وانتهاء الطلب',()=>{const pr=C.defaultPricing();C.setAnnualPrice(pr,'basic',100);pr.paymentDeadlineHours=48;
 const r=C.paymentRequest('a','basic',12,now,{pricing:pr});assert.equal(r.dueAt,now+48*3600000);
 assert.equal(C.expirePaymentRequests([r],now+49*3600000),1);assert.equal(r.status,'expired')});
t('ملخص مالي إيرادات ومصروفات وصافي',()=>{const entries=[C.createFinanceEntry({kind:'revenue',title:'أخرى',amount:50},now),
 C.createFinanceEntry({kind:'expense',title:'تشغيل',amount:30},now)];
 const invoices=[{status:'paid',total:115,taxAmount:15},{status:'cancelled',total:999,taxAmount:0}];
 const sum=C.financeSummary({invoices,entries,payments:[{status:'pending',amount:200}]});
 assert.equal(sum.revenue,165);assert.equal(sum.expenses,30);assert.equal(sum.net,135);
 assert.equal(sum.taxCollected,15);assert.equal(sum.pendingAmount,200);assert.equal(sum.cancelledInvoices,1)});
t('حركة مالية غير صالحة مرفوضة',()=>{assert.ok(C.validateFinanceEntry({kind:'x',title:'أ',amount:1}));
 assert.ok(C.validateFinanceEntry({kind:'expense',title:'',amount:1}));assert.throws(()=>C.createFinanceEntry({kind:'expense',title:'أ',amount:0},now))});

t('شاشة دخول واحدة والنماذج تستجيب للإدخال',()=>{const s=require('fs').readFileSync(__dirname+'/../assets/app.js','utf8');
 assert.equal((s.match(/id="login"/g)||[]).length,1); // بطاقة دخول واحدة فقط
 assert.ok(!s.includes('admin-box'));assert.ok(!s.includes('دخول المدير'));
 assert.ok(s.includes('شاشة واحدة للجميع'));assert.ok(s.includes('إعداد مالك المنصة أول مرة'));
 assert.ok(s.includes('onsubmit="event.preventDefault();login()"'));assert.ok(s.includes('onsubmit="event.preventDefault();registerFamily()"'));
 assert.ok(s.includes('الحسابات محلية في متصفح الجهاز'))});
t('زر خروج مخفي عن الزائر ورئيسية وأيقونة بيت مخفية',()=>{const fs=require('fs');
 const html=fs.readFileSync(__dirname+'/../index.html','utf8'),css=fs.readFileSync(__dirname+'/../assets/app.css','utf8'),
 app=fs.readFileSync(__dirname+'/../assets/app.js','utf8');
 assert.ok(css.includes('[hidden]{display:none!important}'));
 assert.ok(html.includes('id="logout" hidden'));assert.ok(html.includes('id="homeBtn"'));assert.ok(html.includes('الصفحة الرئيسية'));
 assert.ok(html.includes('class="portal-home"'));assert.ok(!html.includes('portal-link'));
 assert.ok(html.includes('id="logout" hidden style="display:none"'));
 assert.ok(app.includes('logoutBtn.style.display=validSession'));assert.ok(app.includes("session.kind==='admin'&&DB.admin"));assert.ok(app.includes('validSession'));assert.ok(app.includes('fpc-update-dismissed'));
 assert.ok(app.includes('banner.hidden=true'));assert.ok(!app.includes('onclick="location.reload()"'))});

// v0.3.5: بنر إعلاني للرئيسية فقط ونسخ احتياطية واستعادة وإعادة ضبط
t('بنر إعلاني معطل افتراضيًا ولا يظهر',()=>{assert.equal(C.visibleAdBanner(C.defaultAdBanner()),null);
 assert.equal(C.visibleAdBanner({enabled:false,title:'عرض'}),null);
 assert.equal(C.visibleAdBanner({enabled:true,title:'عرض',text:'نص',ctaLabel:'سجل',ctaUrl:'#register'}).title,'عرض')});
t('بنر إعلاني بلا محتوى أو رابط خطر مرفوض',()=>{assert.ok(C.validateAdBanner({enabled:true}));
 assert.ok(C.validateAdBanner({enabled:true,title:'عرض',ctaLabel:'اضغط',ctaUrl:'javascript:alert(1)'}));
 assert.ok(C.validateAdBanner({enabled:true,title:'عرض',ctaUrl:'https://example.com'}));
 assert.equal(C.normalizeAdBanner({enabled:true,title:'عرض',image:'javascript:x'}).image,null)});
const backupDb=()=>{const db=C.defaultDB({email:'admin@example.sa',passHash:'hash'});
 db.families=[{id:'f1',name:'عائلة أولى',trialEndsAt:C.trialEnd(now),subscription:{plan:'family',status:'active',endsAt:now+C.DAY}},
  {id:'f2',name:'عائلة ثانية',trialEndsAt:C.trialEnd(now)}];
 db.users=[{id:'u1',familyId:'f1',name:'رب أول',mobile:'0500000001',email:'a@example.sa',role:'owner',passHash:'h1'},
  {id:'u2',familyId:'f2',name:'رب ثان',mobile:'0500000002',email:'b@example.sa',role:'owner',passHash:'h2'}];
 db.items=[{id:'i1',familyId:'f1',kind:'task',title:'مهمة أولى'},{id:'i2',familyId:'f2',kind:'task',title:'مهمة ثانية'}];
 db.invites=[{code:'X1',familyId:'f1'},{code:'X2',familyId:'f2'}];
 db.payments=[{id:'p1',familyId:'f1',amount:100,status:'approved'}];
 db.adBanner={enabled:true,title:'إعلان الرئيسية',text:'نص',ctaLabel:'سجل',ctaUrl:'#register',image:null};
 C.setAnnualPrice(db.pricing,'family',299);return db};
t('نسخة منصة كاملة واستعادتها',()=>{const b=C.platformBackup(backupDb(),now);
 const parsed=C.parsePlatformBackup(JSON.stringify(b));
 assert.equal(parsed.data.families.length,2);assert.equal(parsed.data.admin.email,'admin@example.sa');
 assert.equal(C.annualPrice(parsed.data.pricing,'family'),299);assert.equal(parsed.data.adBanner.title,'إعلان الرئيسية');
 assert.throws(()=>C.parsePlatformBackup(C.familyBackup(backupDb(),'f1',now)))});
t('نسخة عائلة بلا غيرها ولا إعدادات منصة',()=>{const b=C.familyBackup(backupDb(),'f1',now);
 assert.equal(b.data.users.length,1);assert.equal(b.data.items[0].title,'مهمة أولى');
 assert.equal('pricing' in b.data,false);assert.equal('admin' in b.data,false);assert.equal('adBanner' in b.data,false);
 assert.throws(()=>C.parseFamilyBackup(C.platformBackup(backupDb(),now)))});
t('استعادة عائلة تستبدل بياناتها فقط',()=>{const db=backupDb(),b=C.familyBackup(db,'f1',now);
 b.data.items=[{id:'i9',familyId:'f1',kind:'shopping',title:'مستعادة'}];
 db.items[0].title='حالية';const next=C.restoreFamilyBackup(db,JSON.stringify(b),'f1');
 assert.deepEqual(next.items.map(x=>x.title).sort(),['مستعادة','مهمة ثانية']);
 assert.equal(next.families.length,2);assert.equal(next.adBanner.title,'إعلان الرئيسية');
 assert.throws(()=>C.restoreFamilyBackup(db,b,'f2'))});
t('استعادة عائلة بجوال عائلة أخرى مرفوضة',()=>{const db=backupDb(),b=C.familyBackup(db,'f1',now);
 b.data.users[0].mobile='0500000002';assert.throws(()=>C.restoreFamilyBackup(db,b,'f1'))});
t('إعادة ضبط عائلة تبقي حسابها واشتراكها ودفعها',()=>{const {db,removed}=C.resetFamilyData(backupDb(),'f1');
 assert.equal(removed.items,1);assert.equal(db.items.length,1);assert.equal(db.items[0].familyId,'f2');
 assert.equal(db.users.length,2);assert.equal(db.payments.length,1);
 assert.equal(db.families[0].subscription.status,'active');assert.equal(db.invites.length,1)});
t('إعادة ضبط منصة تبقي المدير وتمسح البنر والأسعار',()=>{const db=C.resetPlatformData(backupDb());
 assert.equal(db.admin.email,'admin@example.sa');assert.equal(db.families.length,0);
 assert.equal(db.adBanner.enabled,false);assert.equal(C.annualPrice(db.pricing,'family'),null)});
t('بنر وأزرار نسخ في مواضعها فقط',()=>{const app=require('fs').readFileSync(__dirname+'/../assets/app.js','utf8');
 const auth=app.slice(app.indexOf('function renderAuth()'),app.indexOf('async function registerFamily()'));
 const family=app.slice(app.indexOf('function renderFamily('),app.indexOf('function createInvite()'));
 assert.ok(auth.includes('${adBannerHtml()}'));assert.ok(!family.includes('adBannerHtml()'));
 assert.ok(app.includes("['banner','البنر الإعلاني']"));assert.ok(app.includes("backupCard('platform')"));
 assert.ok(family.includes("if(head)body+=backupCard('family')"));
 assert.ok(app.includes('أخذ نسخة احتياطية')&&app.includes('استعادة النسخة')&&app.includes('إعادة ضبط البيانات'));
 assert.ok(app.includes('تحذير استعادة نسخة المنصة')&&app.includes('تحذير إعادة ضبط بيانات عائلتك'))});

t('دخول موحّد يعرف نوع المستخدم ويوجهه للوحته',()=>{
 const db={admin:{email:'owner@example.sa',passHash:'h-admin'},users:[
  {id:'u-head',familyId:'f1',name:'رب',mobile:'0500000010',email:'head@example.sa',role:'owner',passHash:'h-head'},
  {id:'u-wife',familyId:'f1',name:'زوجة',mobile:'0500000011',email:'wife@example.sa',role:'wife',passHash:'h-wife'},
  {id:'u-son',familyId:'f1',name:'ابن',mobile:'0500000012',email:'son@example.sa',role:'son',passHash:'h-son'},
  {id:'u-daughter',familyId:'f1',name:'ابنة',mobile:'0500000013',email:'daughter@example.sa',role:'daughter',passHash:'h-daughter'}]};
 let r=C.resolveUnifiedLogin(db,'owner@example.sa','h-admin');
 assert.equal(r.kind,'admin');assert.equal(r.destination,'members');
 r=C.resolveUnifiedLogin(db,'0500000010','h-head');
 assert.equal(r.kind,'user');assert.equal(r.role,'owner');assert.equal(r.destination,'today');
 assert.equal(C.resolveUnifiedLogin(db,'wife@example.sa','h-wife').role,'wife');
 assert.equal(C.resolveUnifiedLogin(db,'٠٥٠٠٠٠٠٠١٢','h-son').role,'son');
 assert.equal(C.resolveUnifiedLogin(db,'daughter@example.sa','h-daughter').role,'daughter');
 assert.equal(C.resolveUnifiedLogin(db,'head@example.sa','wrong').state,'wrong-password');
 assert.equal(C.resolveUnifiedLogin(db,'nobody@example.sa','h-head').state,'not-found');
 assert.equal(C.resolveUnifiedLogin({admin:null,users:[]},'a@b.sa','x').empty,true)});
t('بيانات واحدة للمالك ورب الأسرة تعرض اختيار اللوحة',()=>{
 const db={admin:{email:'same@example.sa',passHash:'h-same'},users:[
  {id:'u-head',familyId:'f1',name:'رب',mobile:'0500000010',email:'same@example.sa',role:'owner',passHash:'h-same'}]};
 const r=C.resolveUnifiedLogin(db,'same@example.sa','h-same');
 assert.equal(r.state,'choice');assert.deepEqual(r.choices.map(c=>c.kind),['admin','user']);
 assert.deepEqual(r.choices.map(c=>c.destination),['members','today']);
 // كلمة مرور مختلفة لكل حساب: كلمة المرور نفسها تحدد النوع دون اختيار
 db.users[0].passHash='h-head';
 assert.equal(C.resolveUnifiedLogin(db,'same@example.sa','h-same').kind,'admin');
 assert.equal(C.resolveUnifiedLogin(db,'same@example.sa','h-head').role,'owner');
 const app=require('fs').readFileSync(__dirname+'/../assets/app.js','utf8');
 const auth=app.slice(app.indexOf('function renderAuth()'),app.indexOf('async function registerFamily()'));
 assert.ok(auth.includes('شاشة دخول واحدة — والنظام يعرف نوع المستخدم'));
 assert.ok(!auth.includes('id="admin"'));assert.ok(!app.includes('adminLogin'));
 assert.ok(app.includes('resolveUnifiedLogin'));assert.ok(app.includes('دخول كمالك المنصة'));
 assert.ok(app.includes("adminTab='members'"));assert.ok(app.includes("tab='today'"))});
// v0.3.7: رب الأسرة كامل الصلاحية وإدخال الزوجة والأبناء ومهام جاهزة بالعمر
const head={id:'head1',familyId:'f1',name:'حسين الشهيب',mobile:'0500000010',email:'head@example.sa',role:'owner'};
const wife=C.buildFamilyMember(head,[head],{role:'wife',name:'فاطمة محمد',mobile:'0500000011',email:'wife@example.sa',birthDate:'1990-01-01',tempPassword:'temp1234'},'hash-wife',now);
const son=C.buildFamilyMember(head,[head,wife],{role:'son',name:'عبدالله',mobile:'0500000012',email:'son@example.sa',birthDate:'2015-06-01',tempPassword:'temp1234'},'hash-son',now);
const daughter=C.buildFamilyMember(head,[head,wife,son],{role:'daughter',name:'سارة',mobile:'0500000013',email:'daughter@example.sa',birthDate:'2020-06-01',tempPassword:'temp1234'},'hash-daughter',now);
const famUsers=[head,wife,son,daughter];
t('رب الأسرة كامل الصلاحية على عائلته فقط',()=>{
 assert.equal(C.headHasFullAuthority(head,'f1'),true);assert.equal(C.headHasFullAuthority(head,'f2'),false);
 assert.equal(C.headHasFullAuthority(wife,'f1'),false);assert.equal(C.canManage(wife),true);
 assert.equal(C.FAMILY_ROLES.owner,'رب الأسرة — كامل الصلاحية')});
t('الزوجة باسمها الكامل والأبناء بالاسم الأول يكمل باسم رب الأسرة',()=>{
 assert.equal(wife.name,'فاطمة محمد');assert.equal('firstName' in wife,false);
 assert.equal(son.firstName,'عبدالله');assert.equal(C.displayName(son,famUsers),'عبدالله حسين الشهيب');
 assert.equal(C.displayName(daughter,famUsers),'سارة حسين الشهيب');
 assert.ok(C.validateMemberName('son','عبدالله حسين'));
 assert.equal(wife.mustChangePassword,true);assert.equal(son.guardianConsent,true)});
t('إدخال الأفراد بيد رب الأسرة ومنع تكرار الجوال والبريد وحد الباقة',()=>{
 const x={role:'son',name:'خالد',mobile:'0500000014',email:'k@example.sa',birthDate:'2018-01-01',tempPassword:'temp1234'};
 assert.ok(C.validateFamilyMemberInput(wife,famUsers,x));
 assert.ok(C.validateFamilyMemberInput(head,famUsers,{...x,mobile:son.mobile}));
 assert.ok(C.validateFamilyMemberInput(head,famUsers,{...x,email:wife.email}));
 assert.ok(C.validateFamilyMemberInput(head,famUsers,{...x,birthDate:''}));
 assert.ok(C.validateFamilyMemberInput(head,famUsers,x,{memberLimit:4}));
 assert.equal(C.validateFamilyMemberInput(head,famUsers,x,{memberLimit:10}),null);
 assert.ok(C.validateFamilyMemberInput(head,famUsers,{role:'wife',name:'زوجة ثانية',mobile:'0500000015',email:'w2@example.sa',tempPassword:'temp1234'}));
 assert.ok(C.validateInvite('son',true));assert.ok(C.validateInvite('wife',true))});
t('تصحيح رب الأسرة الاسم وتاريخ الميلاد يعيد فئة العمر',()=>{
 const users=JSON.parse(JSON.stringify(famUsers));
 C.applyMemberCorrection(head,users,son.id,'عبدالرحمن','2012-06-01','2026-12-24');
 const fixed=users.find(u=>u.id===son.id);
 assert.equal(C.displayName(fixed,users),'عبدالرحمن حسين الشهيب');
 assert.equal(C.ageBand(fixed.birthDate,'2026-12-24').id,'13to15');
 assert.throws(()=>C.applyMemberCorrection(wife,users,son.id,'عبدالله','2015-06-01','2026-12-24'));
 C.applyMemberContactUpdate(head,users,daughter.id,'0500000099','sara2@example.sa');
 assert.equal(users.find(u=>u.id===daughter.id).mobile,'0500000099')});
t('رسالة واتساب الحساب بالكلمة المؤقتة ورابطها',()=>{
 const msg=C.memberWhatsappMessage(son,'temp1234','https://example.sa/family-portals/',famUsers);
 assert.ok(msg.includes('عبدالله حسين الشهيب'));assert.ok(msg.includes('temp1234'));assert.ok(msg.includes('تغييرها'));
 assert.ok(C.whatsappLink(son,msg).startsWith('https://wa.me/966500000012?text='))});
t('مهام جاهزة مصنفة بالعمر لكل فئة',()=>{
 assert.deepEqual(Object.keys(C.READY_TASKS),['under6','6to9','10to12','13to15','16plus']);
 for(const band of C.AGE_BANDS)assert.ok(C.READY_TASKS[band.id].length>=4);
 assert.equal(C.ageBand(son.birthDate,'2026-12-24').id,'10to12');
 const ready=C.readyTasksFor(son,'2026-12-24');
 assert.equal(ready.length,4);assert.ok(ready.every(x=>x.bandId==='10to12'&&x.points===15));
 assert.equal(C.readyTasksFor({...son,birthDate:''},'2026-12-24').length,0)});
t('إسناد مهمة جاهزة أو خاصة لفرد ورفض فئة عمر أخرى',()=>{
 const ready=C.readyTasksFor(son,'2026-12-24')[0];
 const task=C.buildAssignedTask(head,son,{templateId:ready.id,dueDate:'2026-12-25',todayStr:'2026-12-24'},famUsers,now);
 assert.equal(task.title,ready.title);assert.equal(task.assigneeId,son.id);assert.equal(task.points,15);
 assert.equal(task.ageBand,'10to12');assert.equal(task.status,'new');
 const custom=C.buildAssignedTask(wife,daughter,{title:'مراجعة الحروف',dueDate:'2026-12-25',points:7,todayStr:'2026-12-24'},famUsers,now);
 assert.equal(custom.title,'مراجعة الحروف');assert.equal(custom.points,7);
 assert.throws(()=>C.buildAssignedTask(head,son,{templateId:'16plus-1',dueDate:'2026-12-25',todayStr:'2026-12-24'},famUsers,now));
 assert.throws(()=>C.buildAssignedTask(son,daughter,{title:'مهمة',dueDate:'2026-12-25'},famUsers,now))});
t('دورة المهمة تأكيد ثم اعتماد ونقاط الشهر',()=>{
 const ready=C.readyTasksFor(son,'2026-12-24')[0];
 const task=C.buildAssignedTask(head,son,{templateId:ready.id,dueDate:'2026-12-25',todayStr:'2026-12-24'},famUsers,now);
 assert.equal(C.canViewTask(daughter,task),false);assert.equal(C.canViewTask(head,task),true);
 assert.throws(()=>C.transitionTask(head,task,'approve','2026-12-25'));
 C.transitionTask(son,task,'claim','2026-12-25');assert.equal(task.status,'claimed');
 assert.throws(()=>C.transitionTask(son,task,'approve','2026-12-25'));
 C.transitionTask(wife,task,'approve','2026-12-25');assert.equal(task.status,'approved');
 assert.equal(C.taskPointsInMonth([task],son.id,'2026-12'),15);
 const msg=C.taskWhatsappMessage(task,son,head,'https://example.sa/',famUsers);
 assert.ok(msg.includes(task.title));assert.ok(msg.includes('النقاط عند اعتماد الإنجاز: 15'))});
t('واجهة إدخال الأفراد والمهام الجاهزة وتغيير الكلمة المؤقتة',()=>{
 const app=require('fs').readFileSync(__dirname+'/../assets/app.js','utf8');
 const family=app.slice(app.indexOf('function renderFamily('),app.indexOf('function renderPlans('));
 assert.ok(family.includes('إدخال بيانات الزوجة والأبناء'));assert.ok(family.includes('اسم الزوجة الكامل'));
 assert.ok(family.includes('الاسم الأول للابن فقط'));assert.ok(family.includes('كلمة المرور المؤقتة'));
 assert.ok(app.includes('رسالة واتساب جاهزة'));assert.ok(!family.includes('<option value="child">ابن/ابنة</option>'));
 assert.ok(app.includes('مهام جاهزة لعمر'));assert.ok(app.includes('أو مهمة خاصة تضيفها لهذا الفرد'));
 assert.ok(app.includes('تكليف'));assert.ok(app.includes('غيّر كلمة المرور المؤقتة'));
 assert.ok(app.includes('رب الأسرة ولك كامل الصلاحية'))});

// v0.3.8: إدارة مشتركين وفواتيرهم وحسابات بنكية ومحافظ وكود جميع الباقات
t('كود خصم لجميع الباقات يعمل في أي باقة',()=>{
 const all=C.createCoupon({code:'ALL10',plan:'all',percent:10,durationDays:30},now);
 assert.equal(C.COUPON_PLANS.all.name,'جميع الباقات');
 for(const plan of Object.keys(C.PLANS)){
  assert.equal(C.couponState(all,plan,now),'active');
  assert.equal(C.applyCoupon([all],'ALL10',plan,200,now).total,180);
  assert.equal(C.visibleCoupons([all],plan,now).length,1);
 }
 const one=C.createCoupon({code:'ONE10',plan:'basic',percent:10,durationDays:30},now);
 assert.throws(()=>C.applyCoupon([one],'ONE10','family',200,now));
 assert.throws(()=>C.createCoupon({code:'X',plan:'nope',percent:10,durationDays:30},now))});
t('حظر المشترك يوقف الدخول والتعديل وفكه يعيده',()=>{
 const f={id:'fb',name:'محظورة',trialEndsAt:C.trialEnd(now)};
 C.blockFamily(f,'مراجعة',now);
 let st=C.subscriptionState(f,now);
 assert.equal(st.state,'blocked');assert.equal(st.canLogin,false);assert.equal(st.canEdit,false);
 assert.equal(st.blockReason,'مراجعة');
 assert.throws(()=>C.activateSubscription(f,'family',now));
 assert.throws(()=>C.approvePayment(f,{status:'pending',plan:'family',months:12},now,[]));
 C.unblockFamily(f,now+1);st=C.subscriptionState(f,now+1);
 assert.equal(st.state,'trial');assert.equal(st.canLogin,true);assert.equal(st.canEdit,true)});
t('أرشفة المشترك واستعادته دون حذف',()=>{
 const f={id:'fa',name:'مؤرشفة',trialEndsAt:C.trialEnd(now),subscription:{plan:'basic',status:'active',endsAt:now+30*C.DAY}};
 C.archiveFamily(f,now);
 assert.equal(C.subscriptionState(f,now).state,'archived');
 assert.equal(C.subscriptionState(f,now).canLogin,false);
 assert.throws(()=>C.blockFamily(f,'',now));
 C.restoreFamily(f,now+1);
 assert.equal(C.subscriptionState(f,now+1).state,'active')});
t('تفعيل وتمديد وإيقاف وإعادة تفعيل اشتراك المشترك',()=>{
 const f={id:'fs',name:'مشترك',trialEndsAt:C.trialEnd(now)};
 const sub=C.activateSubscription(f,'extended',now);
 assert.equal(sub.plan,'extended');assert.equal(sub.endsAt,C.trialEnd(now)+360*C.DAY);
 assert.equal(C.subscriptionState(f,now).state,'active');
 C.suspendSubscription(f,now+1);
 assert.equal(C.subscriptionState(f,now+1).state,'suspended');
 assert.equal(C.subscriptionState(f,now+1).canEdit,false);
 assert.equal(C.subscriptionState(f,now+1).canLogin,true);
 C.resumeSubscription(f,now+2);
 assert.equal(C.subscriptionState(f,now+2).state,'active');
 C.setAutoRenew(f,false);assert.equal(f.subscription.autoRenew,false);
 assert.throws(()=>C.activateSubscription(f,'family',now,{months:1}))});
t('تمديد تجربة المشترك بحدود واضحة',()=>{
 const f={id:'ft',name:'تجربة',trialEndsAt:now-1};
 assert.equal(C.extendTrial(f,14,now),now+14*C.DAY);
 assert.equal(C.subscriptionState(f,now).state,'trial');
 assert.throws(()=>C.extendTrial(f,0,now));assert.throws(()=>C.extendTrial(f,91,now))});
t('حسابات بنكية ومحافظ رقمية بأنواعها والافتراضي أولًا',()=>{
 const wallet=C.createPaymentAccount({kind:'wallet',provider:'برق',holder:'حسين',identifier:'0500000000'},now);
 const bank=C.createPaymentAccount({kind:'bank',provider:'مصرف الراجحي',holder:'حسين',identifier:'SA0000000000000000000000',isDefault:true},now+1);
 assert.equal(C.PAYMENT_ACCOUNT_KINDS[wallet.kind],'محفظة رقمية');
 assert.equal(C.PAYMENT_ACCOUNT_KINDS[bank.kind],'حساب بنكي');
 assert.deepEqual(C.payableAccounts([wallet,bank]).map(a=>a.provider),['مصرف الراجحي','برق']);
 assert.ok(C.validatePaymentAccount({kind:'bank',provider:'بنك',holder:'حسين',identifier:'SA123'}));
 assert.ok(C.validatePaymentAccount({kind:'wallet',provider:'محفظة',holder:'حسين',identifier:'05123'}));
 assert.ok(C.validatePaymentAccount({kind:'card',provider:'بطاقة',holder:'حسين',identifier:'1'}));
 const legacy=C.normalizeDB({...C.defaultDB(),paymentAccounts:[{id:'old',provider:'STCPay',holder:'حسين',identifier:'0500000000',enabled:true,archived:false,createdAt:now}]});
 assert.equal(legacy.paymentAccounts[0].kind,'wallet');assert.equal(legacy.paymentAccounts[0].isDefault,true)});
t('تعديل حساب دفع وتعطيل الافتراضي يرقّي التالي',()=>{
 const a=C.createPaymentAccount({kind:'wallet',provider:'برق',holder:'حسين',identifier:'0500000000',isDefault:true},now);
 const b=C.createPaymentAccount({kind:'bank',provider:'بنك الإنماء',holder:'حسين',identifier:'123456789',enabled:true},now+1);
 const accounts=[a,b];
 C.updatePaymentAccount(accounts,b.id,{kind:'bank',provider:'بنك الإنماء',holder:'حسين الشهيب',identifier:'SA1111111111111111111111'},now+2);
 assert.equal(b.holder,'حسين الشهيب');assert.equal(b.updatedAt,now+2);
 a.enabled=false;C.ensureDefaultAccount(accounts);
 assert.equal(a.isDefault,false);assert.equal(b.isDefault,true);
 assert.deepEqual(C.payableAccounts(accounts).map(x=>x.id),[b.id]);
 assert.throws(()=>C.setDefaultAccount(accounts,a.id))});
t('ملخص مشترك للمالك بتواصل وفواتير بلا محتوى عائلي',()=>{
 const db=backupDb();db.items[0].title='سر عائلي';
 db.invoices=[{id:'inv1',number:'INV-00001',familyId:'f1',plan:'family',status:'paid',total:299,taxAmount:0,issuedAt:now},
  {id:'inv2',number:'INV-00002',familyId:'f1',plan:'family',status:'cancelled',total:299,taxAmount:0,issuedAt:now}];
 db.payments.push({id:'p2',familyId:'f1',amount:299,status:'pending'});
 const rows=C.subscriberSummaries(db,now),r=rows.find(x=>x.familyId==='f1');
 assert.equal(r.headName,'رب أول');assert.equal(r.headMobile,'0500000001');
 assert.equal(r.pendingCount,1);assert.equal(r.paidInvoiceCount,1);assert.equal(r.paidTotal,299);
 assert.equal('items' in r,false);assert.equal(JSON.stringify(r).includes('سر عائلي'),false);
 assert.equal(C.filterSubscribers(rows,'0500000001','all').length,1);
 assert.equal(C.filterSubscribers(rows,'','active').length,1);
 assert.equal(C.filterSubscribers(rows,'رب ثان','trial').length,1)});
t('تصفية فواتير المشتركين وملخصها',()=>{
 const invoices=[{id:'i1',number:'INV-00001',familyId:'f1',plan:'basic',status:'paid',total:115,taxAmount:15,issuedAt:now},
  {id:'i2',number:'INV-00002',familyId:'f2',plan:'family',status:'cancelled',total:200,taxAmount:0,issuedAt:now+1,couponCode:'ALL10'}];
 const fams=[{id:'f1',name:'عائلة أولى'},{id:'f2',name:'عائلة ثانية'}];
 assert.equal(C.filterInvoices(invoices,fams,{familyId:'f1'}).length,1);
 assert.equal(C.filterInvoices(invoices,fams,{status:'cancelled'}).length,1);
 assert.equal(C.filterInvoices(invoices,fams,{query:'all10'}).length,1);
 assert.equal(C.filterInvoices(invoices,fams,{query:'ثانية'}).length,1);
 const sum=C.invoiceSummary(invoices);
 assert.equal(sum.paidTotal,115);assert.equal(sum.cancelledTotal,200);assert.equal(sum.taxTotal,15)});
t('صفحات المالك المستقلة وكود جميع الباقات في الواجهة',()=>{
 const app=require('fs').readFileSync(__dirname+'/../assets/app.js','utf8');
 const admin=app.slice(app.indexOf('function renderAdmin()'),app.indexOf('function stateBadge('));
 assert.ok(admin.includes("['members','إدارة المشتركين']"));
 assert.ok(admin.includes("['invoices','فواتير المشتركين']"));
 assert.ok(admin.includes("['accounts','حساباتي البنكية ومحافظي']"));
 assert.ok(app.includes('function renderMembers()'));assert.ok(app.includes('حظر المشترك'));
 assert.ok(app.includes('فك الحظر'));assert.ok(app.includes('تفعيل / تمديد سنة'));
 assert.ok(app.includes('function renderInvoicesPage()'));assert.ok(app.includes('تنزيل الفاتورة'));
 assert.ok(app.includes('function renderAccountsPage()'));assert.ok(app.includes('محفظة رقمية'));
 assert.ok(app.includes('حساب بنكي'));assert.ok(app.includes('الافتراضي — يظهر أولًا ومختارًا'));
 assert.ok(admin.includes('<option value="all">جميع الباقات</option>'));
 assert.ok(admin.includes('باقة ${pl.name} فقط'));
 const finance=app.slice(app.indexOf('function renderFinance()'),app.indexOf('async function addAccount()'));
 assert.ok(!finance.includes('id="accProvider"'));assert.ok(!finance.includes('<h2>الفواتير</h2>'));
 assert.ok(finance.includes("adminTab='invoices'"));assert.ok(finance.includes("adminTab='accounts'"))});

console.log(`\n${n}/${n} ناجحة`);
