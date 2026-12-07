import { Bot, InlineKeyboard, webhookCallback } from 'grammy';
import { randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const token = process.env.BOT_TOKEN;
const adminId = Number(process.env.ADMIN_ID || 0);
const secret = process.env.WEBHOOK_SECRET;
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const languages = [
  ['العربية','ar'],['English','en'],['Türkçe','tr'],['Русский','ru'],
  ['日本語','ja'],['中文','zh'],['한국어','ko'],['Français','fr'],
  ['Deutsch','de'],['Español','es'],['Italiano','it'],['Português','pt'],
  ['فارسی','fa'],['हिन्दी','hi'],['Bahasa Indonesia','id'],['Українська','uk'],
  ['Polski','pl'],['বাংলা','bn'],['اردو','ur'],['ไทย','th']
] as const;

const translations: Record<string,Record<string,string>> = {
  ar:{welcome:'أهلاً بك في Blueberry 👋',choose:'اختر لغتك:',inbox:'صندوق الوارد',profile:'مراسلة المالك',settings:'الإعدادات',donate:'تبرع لبوت Blueberry جعلها في ميزان حسناتك ⭐',language:'تغيير اللغة',sendMode:'وضع الإرسال',sent:'تم إرسال رسالتك بنجاح ✨',received:'وصلتك رسالة جديدة 💌',blocked:'تعذر الإرسال. قد يكون المستخدم قد حظرك أو عطّل استقبال الرسائل.',menu:'القائمة الرئيسية',noInbox:'لا توجد رسائل في صندوق الوارد بعد.',privacy:'الخصوصية',anonymous:'إرسال مجهول',direct:'إظهار هويتي',sendChoice:'اختر طريقة إرسال رسالتك:',session:'أرسل رسالتك الآن. يمكنك إرسال النصوص والوسائط والملفات. استخدم /stop للإنهاء.',stopped:'تم إنهاء جلسة الإرسال.',reply:'رد على المرسل',block:'حظر المرسل',report:'إبلاغ',blockedOk:'تم حظر هذا المرسل.',reportOk:'تم إرسال البلاغ إلى الإدارة.',link:'رابطك الشخصي:',noSession:'أرسل رسالتك هنا مباشرة، وستصل إلى مالك Blueberry.',welcomeSaved:'تم حفظ رسالة الترحيب بنجاح.',welcomePrompt:'أرسل الآن محتوى الترحيب: نصاً أو صورة أو فيديو أو GIF أو صوتاً أو ملفاً أو ملصقاً. أرسل /cancel للإلغاء.',welcomeReset:'تمت إعادة رسالة الترحيب الافتراضية.',welcomeFallback:'أهلاً بك في Blueberry! 👋',blockedList:'قائمة المحظورين',settingsHint:'إدارة الخصوصية والمستخدمين المحظورين.',sendFailed:'تعذر إرسال رسالتك حالياً. حاول مرة أخرى لاحقاً.'},
  en:{welcome:'Welcome to Blueberry 👋',choose:'Choose your language:',inbox:'My inbox',profile:'Message the owner',settings:'Settings',donate:'تبرع لبوت Blueberry جعلها في ميزان حسناتك ⭐',language:'Change language',sendMode:'Sending mode',sent:'Your message was delivered ✨',received:'You received a new message 💌',blocked:'Delivery failed. The user may have blocked you or disabled messages.',menu:'Main menu',noInbox:'Your inbox is empty for now.',privacy:'Privacy',anonymous:'Send anonymously',direct:'Show my identity',sendChoice:'Choose how to send your message:',session:'Send your message now. Text, media and files are supported. Use /stop to finish.',stopped:'Your sending session has ended.',reply:'Reply to sender',block:'Block sender',report:'Report',blockedOk:'Sender blocked.',reportOk:'Report sent to moderation.',link:'Your personal link:',noSession:'Send your message here and it will be delivered directly to the Blueberry owner.',welcomeSaved:'Your welcome message was saved.',welcomePrompt:'Send your welcome content now: text, photo, video, GIF, audio, document or sticker. Send /cancel to cancel.',welcomeReset:'Your default welcome message has been restored.',welcomeFallback:'Welcome to Blueberry! 👋',blockedList:'Blocked users',settingsHint:'Manage privacy and blocked users.',sendFailed:'Your message could not be delivered right now. Please try again later.'},
  tr:{welcome:'Blueberry’e hoş geldiniz 👋',choose:'Dilinizi seçin:',inbox:'Gelen kutusu',profile:'Profilim ve bağlantım',settings:'Ayarlar',donate:'Blueberry’i destekle ⭐',language:'Dili değiştir',sendMode:'Gönderim modu',sent:'Mesajınız gönderildi ✨',received:'Yeni bir mesaj aldınız 💌',blocked:'Mesaj teslim edilemedi.',menu:'Ana menü',noInbox:'Gelen kutunuz boş.',privacy:'Gizlilik',anonymous:'Anonim gönder',direct:'Kimliğimi göster',sendChoice:'Gönderim şeklini seçin:',session:'Mesajınızı gönderin. /stop ile bitirin.',stopped:'Gönderim oturumu sona erdi.',reply:'Yanıtla',block:'Engelle',report:'Bildir',blockedOk:'Gönderen engellendi.',reportOk:'Bildirim gönderildi.',link:'Kişisel bağlantınız:'},
  ru:{welcome:'Добро пожаловать в Blueberry 👋',choose:'Выберите язык:',inbox:'Входящие',profile:'Мой профиль и ссылка',settings:'Настройки',donate:'Поддержать Blueberry ⭐',language:'Изменить язык',sendMode:'Режим отправки',sent:'Сообщение доставлено ✨',received:'Вы получили новое сообщение 💌',blocked:'Не удалось доставить сообщение.',menu:'Главное меню',noInbox:'Входящих пока нет.',privacy:'Приватность',anonymous:'Анонимно',direct:'Показать мою личность',sendChoice:'Выберите способ отправки:',session:'Отправьте сообщение. Для завершения используйте /stop.',stopped:'Сеанс завершён.',reply:'Ответить',block:'Заблокировать',report:'Пожаловаться',blockedOk:'Отправитель заблокирован.',reportOk:'Жалоба отправлена.',link:'Ваша личная ссылка:'}
};
const tr = (lang:string,key:string) => translations[lang]?.[key] || translations.en[key] || translations.ar[key] || key;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl,supabaseKey,{auth:{persistSession:false}}) : null;
const bot = token ? new Bot(token) : null;
// Track bot-sent messages and remove them after 24 hours to keep chats tidy.
if(bot){
  bot.api.config.use(async(prev,method,payload,signal)=>{
    const result:any=await prev(method,payload,signal);
    if(method.startsWith('send') || method==='copyMessage'){
      const messageId=Number(result?.message_id);
      const chatId=Number(result?.chat?.id ?? (payload as any)?.chat_id);
      if(messageId>0 && Number.isSafeInteger(chatId) && supabase){
        try{
          const {error}=await supabase.from('message_cleanup_jobs').upsert({
            chat_id:chatId,message_id:messageId,
            delete_after:new Date(Date.now()+24*60*60*1000).toISOString()
          },{onConflict:'chat_id,message_id'});
          if(error) console.error('queue message cleanup',error.message);
        }catch(error){console.error('queue message cleanup',error);}
      }
    }
    return result;
  });
}
let commandsConfigured=false;
async function configureCommands(){
  if(commandsConfigured || !bot) return;
  try { await bot.api.setMyName('Blueberry'); } catch(e) { console.error('setMyName',e); }
  const userCommands=[
    {command:'start',description:'بدء استخدام Blueberry'},
    {command:'stop',description:'إنهاء جلسة الإرسال'}
  ];
  await bot.api.setMyCommands(userCommands as any,{scope:{type:'default'} as any});
  await bot.api.setMyCommands(userCommands as any,{scope:{type:'all_private_chats'} as any});
  if(adminId>0){
    await bot.api.setMyCommands(userCommands as any,{scope:{type:'chat',chat_id:adminId} as any});
  }
  commandsConfigured=true;
}


async function getUser(id:number) {
  if(!supabase) return null;
  const {data,error}=await supabase.from('users').select('telegram_id,username,first_name,language,language_selected,is_blocked,privacy_mode,pending_recipient_id,consultation_code,confession_code,pending_confession,last_start_message_id,last_start_at').eq('telegram_id',id).maybeSingle();
  if(error) console.error('getUser',error.message);
  return data;
}
async function saveUser(from:any,lang?:string) {
  if(!supabase || !from) return;
  const values:any={telegram_id:from.id,username:from.username||null,first_name:from.first_name||null,updated_at:new Date().toISOString()};
  if(lang){ values.language=lang; values.language_selected=true; }
  const {error}=await supabase.from('users').upsert(values,{onConflict:'telegram_id'});
  if(error) console.error('saveUser',error.message);
}
function langKeyboard():any{
  const rows:any[][]=[];
  languages.forEach(([label,code],i)=>{
    if(i%2===0) rows.push([]);
    rows[rows.length-1].push({text:label,data:'lang:'+code,style:'primary'});
  });
  return coloredKeyboard(rows);
}
function homeKeyboard(lang:string):any{
  return coloredKeyboard([
    [{text:'🫐 شاورني',data:'consult',style:'success'}],
    [{text:'💌 الاعترافات',data:'confessions',style:'primary'},{text:'🎮 الألعاب والأسئلة',data:'games',style:'primary'}],
    [{text:'⭐ '+tr(lang,'donate'),data:'donate',style:'success'},{text:'🌐 '+tr(lang,'language'),data:'change_language',style:'primary'}]
  ]);
}
function askLinkKeyboard(ownerId:number){return coloredKeyboard([[{text:'🫐 شاورني',data:'ask:'+ownerId,style:'success'}]]);}
let donationLinkCache:string|null=null;
async function getDonationLink():Promise<string>{
  if(donationLinkCache)return donationLinkCache;
  donationLinkCache=await bot!.api.createInvoiceLink('تبرع لبوت Blueberry جعلها في ميزان حسناتك','تبرع لبوت Blueberry جعلها في ميزان حسناتك','blueberry-support','', 'XTR',[{label:'دعم Blueberry',amount:10}]);
  return donationLinkCache;
}
async function donationKeyboard(){return coloredKeyboard([[{text:'تبرع لبوت Blueberry ⭐',url:await getDonationLink(),style:'success'}]]);}
function sendModeKeyboard(lang:string):any{
  return coloredKeyboard([
    [{text:'👤 '+tr(lang,'direct'),data:'choosemode:direct',style:'primary'}],
    [{text:'🕶 '+tr(lang,'anonymous'),data:'choosemode:anon',style:'success'}]
  ]);
}
function adminKeyboard():any{
  return coloredKeyboard([
    [{text:'📊 الإحصائيات',data:'admin:stats',style:'primary'},{text:'📥 الرسائل',data:'admin:inbox',style:'primary'}],
    [{text:'👥 المستخدمون',data:'admin:users',style:'primary'},{text:'⚠️ البلاغات',data:'admin:reports',style:'danger'}],
    [{text:'🚫 المحظورون',data:'admin:blocked',style:'danger'},{text:'🔇 المكتومون',data:'admin:muted',style:'danger'}],
    [{text:'⛔ حظر مستخدم',data:'admin:block',style:'danger'},{text:'🔊 إلغاء حظر',data:'admin:unblock',style:'success'}],
    [{text:'🔇 كتم مستخدم',data:'admin:mute',style:'danger'},{text:'🔔 إلغاء كتم',data:'admin:unmute',style:'success'}],
    [{text:'🧹 مسح قائمة المحظورين',data:'admin:clearblocked',style:'danger'}],
    [{text:'🧹 مسح قائمة المكتومين',data:'admin:clearmuted',style:'danger'}],
    [{text:'✏️ تعديل الترحيب',data:'admin:setwelcome',style:'success'},{text:'♻️ إعادة الترحيب',data:'admin:resetwelcome',style:'danger'}],
    [{text:'➕ إضافة سؤال',data:'admin:add_question',style:'success'},{text:'➕ إضافة تحدٍ',data:'admin:add_challenge',style:'success'}],
    [{text:'🧠 إدارة الأسئلة والتحديات',data:'admin:questions',style:'primary'}],
    [{text:'⚙️ أقسام الإعدادات',data:'admin:settings',style:'primary'}]
  ]);
}
async function showAdminPanel(ctx:any){
  const [u,m,r,b]=await Promise.all([
    supabase!.from('users').select('*',{count:'exact',head:true}),
    supabase!.from('inbox_messages').select('*',{count:'exact',head:true}),
    supabase!.from('message_reports').select('*',{count:'exact',head:true}).eq('status','open'),
    supabase!.from('users').select('*',{count:'exact',head:true}).eq('is_blocked',true)
  ]);
  await ctx.reply('🫐 لوحة مطور Blueberry\n\n👥 المستخدمون: '+(u.count??0)+'\n✉️ الرسائل المستلمة: '+(m.count??0)+'\n⚠️ البلاغات المفتوحة: '+(r.count??0)+'\n🚫 المحظورون: '+(b.count??0),{reply_markup:adminKeyboard()});
}
function coloredKeyboard(rows:any[][]):any{
  return {inline_keyboard:rows.map(row=>row.map(b=>{
    const button:any={text:b.text,style:b.style||'primary'};
    if(b.data!==undefined) button.callback_data=b.data;
    if(b.url!==undefined) button.url=b.url;
    if(b.copy_text!==undefined) button.copy_text=b.copy_text;
    if(b.web_app!==undefined) button.web_app=b.web_app;
    return button;
  }))};
}
function messageType(msg:any){
  const keys=['text','photo','video','video_note','voice','audio','document','sticker','animation','paid_media','contact','location','venue','poll','dice','game','story','checklist','invoice','successful_payment','users_shared','chat_shared','web_app_data'];
  return keys.find(k=>msg[k]!==undefined)||'other';
}
async function isBlocked(owner:number,sender:number){
  const [{data:relation,error:relationError},{data:users,error:usersError}]=await Promise.all([
    supabase!.from('blocked_users').select('owner_id').eq('owner_id',owner).eq('blocked_id',sender).maybeSingle(),
    supabase!.from('users').select('telegram_id,is_blocked').in('telegram_id',[owner,sender])
  ]);
  if(relationError) console.error('isBlocked relation',relationError.message);
  if(usersError) console.error('isBlocked users',usersError.message);
  return !!relation || !!users?.some((u:any)=>u.is_blocked);
}
async function getPunishment(userId:number):Promise<'banned'|'blocked'|'muted'|null>{
  const [{data:user,error:userError},{data:block,error:blockError},{data:mute,error:muteError}]=await Promise.all([
    supabase!.from('users').select('is_blocked').eq('telegram_id',userId).maybeSingle(),
    supabase!.from('blocked_users').select('blocked_id').eq('owner_id',adminId).eq('blocked_id',userId).maybeSingle(),
    supabase!.from('muted_users').select('muted_id').eq('owner_id',adminId).eq('muted_id',userId).maybeSingle()
  ]);
  if(userError) console.error('punishment user lookup',userError.message);
  if(blockError) console.error('punishment block lookup',blockError.message);
  if(muteError) console.error('punishment mute lookup',muteError.message);
  if(user?.is_blocked) return 'banned';
  if(block) return 'blocked';
  if(mute) return 'muted';
  return null;
}
async function ownsConversation(owner:number,sender:number){
  const {data,error}=await supabase!.from('inbox_messages').select('id').eq('recipient_id',owner).eq('sender_id',sender).limit(1).maybeSingle();
  if(error) console.error('ownsConversation',error.message);
  return !!data;
}
async function saveWelcome(ownerId:number,msg:any){
  const messageText=typeof msg.text==='string'?msg.text:null;
  const caption=typeof msg.caption==='string'?msg.caption:null;
  const media:[string,string|undefined][]=[
    ['photo',msg.photo?.[msg.photo.length-1]?.file_id],['video',msg.video?.file_id],
    ['animation',msg.animation?.file_id],['document',msg.document?.file_id],
    ['audio',msg.audio?.file_id],['voice',msg.voice?.file_id],
    ['video_note',msg.video_note?.file_id],['sticker',msg.sticker?.file_id]
  ];
  const selected=media.find(([,fileId])=>!!fileId);
  const {error}=await supabase!.from('welcome_settings').upsert({
    owner_id:ownerId,message_text:messageText,media_type:selected?.[0]||null,
    file_id:selected?.[1]||null,caption,updated_at:new Date().toISOString()
  },{onConflict:'owner_id'});
  if(error) throw error;
}
async function sendWelcome(ctx:any,ownerId:number,lang:string){
  const own=await supabase!.from('welcome_settings').select('message_text,media_type,file_id,caption').eq('owner_id',ownerId).maybeSingle();
  if(own.error) console.error('welcome lookup',own.error.message);
  let cfg=own.data;
  if(!cfg && ownerId!==0){
    const global=await supabase!.from('welcome_settings').select('message_text,media_type,file_id,caption').eq('owner_id',0).maybeSingle();
    cfg=global.data;
  }
  if(!cfg){await ctx.reply(tr(lang,'welcomeFallback'));return;}
  const fallback=cfg.message_text||cfg.caption||tr(lang,'welcomeFallback');
  try{
    switch(cfg.media_type){
      case 'photo': await bot!.api.sendPhoto(ctx.chat.id,cfg.file_id,{caption:cfg.caption||undefined});break;
      case 'video': await bot!.api.sendVideo(ctx.chat.id,cfg.file_id,{caption:cfg.caption||undefined});break;
      case 'animation': await bot!.api.sendAnimation(ctx.chat.id,cfg.file_id,{caption:cfg.caption||undefined});break;
      case 'document': await bot!.api.sendDocument(ctx.chat.id,cfg.file_id,{caption:cfg.caption||undefined});break;
      case 'audio': await bot!.api.sendAudio(ctx.chat.id,cfg.file_id,{caption:cfg.caption||undefined});break;
      case 'voice': await bot!.api.sendVoice(ctx.chat.id,cfg.file_id,{caption:cfg.caption||undefined});break;
      case 'video_note': await bot!.api.sendVideoNote(ctx.chat.id,cfg.file_id);break;
      case 'sticker': await bot!.api.sendSticker(ctx.chat.id,cfg.file_id);break;
      default: await ctx.reply(cfg.message_text||cfg.caption||tr(lang,'welcomeFallback'));
    }
    if(cfg.media_type && cfg.message_text && cfg.message_text!==cfg.caption) await ctx.reply(cfg.message_text);
  }catch(error){console.error('welcome media delivery',error);await ctx.reply(fallback);}
  await ctx.reply(tr(lang,'welcome'));
}
async function startSession(ctx:any,recipient:number,isAnonymous:boolean){
  const {error}=await supabase!.from('message_sessions').upsert({sender_id:ctx.from.id,recipient_id:recipient,is_anonymous:isAnonymous,expires_at:new Date(Date.now()+30*60*1000).toISOString()},{onConflict:'sender_id'});
  const user=await getUser(ctx.from.id);
  if(error){console.error('startSession',error.message);await ctx.reply(tr(user?.language||'ar','sendFailed'));return;}
  await ctx.reply(tr(user?.language||'ar','session'));
}
if(bot){
  async function sendOrEditStartPanel(ctx:any,text:string,keyboard:any){
    const user=await getUser(ctx.from.id);
    const previous=Number(user?.last_start_message_id||0);
    if(previous>0){
      try{
        await bot!.api.editMessageText(ctx.chat.id,previous,text,{reply_markup:keyboard});
        await supabase!.from('users').update({last_start_at:new Date().toISOString()}).eq('telegram_id',ctx.from.id);
        return;
      }catch(error){console.error('start panel edit fallback',error);}
    }
    const sent=await ctx.reply(text,{reply_markup:keyboard});
    await supabase!.from('users').update({last_start_message_id:sent.message_id,last_start_at:new Date().toISOString()}).eq('telegram_id',ctx.from.id);
  }
  bot.command('start',async ctx=>{
    if(!ctx.from||ctx.chat.type!=='private')return;
    await saveUser(ctx.from);
    const payload=String(ctx.match||'').trim();
    let referralOwner:number|null=null;
    if(payload && /^[A-Za-z0-9_-]{8,16}$/.test(payload)){
      const {data:owner,error}=await supabase!.from('users').select('telegram_id').eq('consultation_code',payload).maybeSingle();
      if(!error&&owner?.telegram_id && Number(owner.telegram_id)!==ctx.from.id){
        referralOwner=Number(owner.telegram_id);
        await supabase!.from('users').update({pending_recipient_id:referralOwner}).eq('telegram_id',ctx.from.id);
      }
    }
    const user=await getUser(ctx.from.id);
    const isFirstStart=!Number(user?.last_start_message_id||0);
    let confessionOwner:number|null=null;
    if(payload && /^[A-Za-z0-9_-]{8,16}$/.test(payload)){
      const {data:owner}=await supabase!.from('users').select('telegram_id').eq('confession_code',payload).maybeSingle();
      if(owner?.telegram_id && Number(owner.telegram_id)!==ctx.from.id){ confessionOwner=Number(owner.telegram_id); await supabase!.from('users').update({pending_recipient_id:confessionOwner,pending_confession:true}).eq('telegram_id',ctx.from.id); }
    }
    if(!user?.language_selected){
      await sendOrEditStartPanel(ctx,tr('ar','choose'),langKeyboard());
      return;
    }
    const lang=user.language||'ar';
    if(ctx.from.id===adminId){
      if(isFirstStart) await showAdminPanel(ctx);
      await sendOrEditStartPanel(ctx,'🫐 القائمة الرئيسية',homeKeyboard(lang));
      return;
    }
    if(confessionOwner){
      await sendOrEditStartPanel(ctx,'💌 وصلت إلى رابط اعتراف خاص. يمكنك إرسال اعتراف مجهول لصاحب الرابط.',coloredKeyboard([[{text:'💖 إرسال اعتراف',data:'confession:link_send',style:'success'}]])); return;
    }
    if(referralOwner){
      await sendOrEditStartPanel(ctx,'💖 تريد إرسال استشارة إلى صاحب هذا الرابط؟',askLinkKeyboard(referralOwner));
      return;
    }
    if(isFirstStart){
      await sendWelcome(ctx,0,lang);
      await sendOrEditStartPanel(ctx,'🫐 القائمة الرئيسية',homeKeyboard(lang));
      await ctx.reply(tr(lang,'sendChoice'),{reply_markup:sendModeKeyboard(lang)});
      return;
    }
    await sendOrEditStartPanel(ctx,'🫐 القائمة الرئيسية',homeKeyboard(lang));
  });

      bot.callbackQuery(/^lang:(.+)$/,async ctx=>{
    const lang=ctx.match[1];
    if(!languages.some(x=>x[1]===lang)){await ctx.answerCallbackQuery({text:'لغة غير صالحة'});return;}
    await saveUser(ctx.from,lang);await ctx.answerCallbackQuery({text:'تم حفظ اللغة'});
    await ctx.editMessageText(tr(lang,'welcome'),{reply_markup:homeKeyboard(lang)});
    const u=await getUser(ctx.from.id);
    if(ctx.from.id!==adminId){
      if(u?.pending_recipient_id)await ctx.reply('💖 اضغط الزر لبدء الاستشارة:',{reply_markup:askLinkKeyboard(Number(u.pending_recipient_id))});
      else await ctx.reply(tr(lang,'sendChoice'),{reply_markup:sendModeKeyboard(lang)});
    }
  });
  bot.callbackQuery('confessions',async ctx=>{
    await ctx.answerCallbackQuery();
    await ctx.reply('💌 قسم الاعترافات\nأنشئ رابطك الخاص لاستقبال الاعترافات، أو أرسل اعترافاً مجهولاً.',{reply_markup:coloredKeyboard([
      [{text:'🔗 إنشاء رابط اعترافاتي',data:'confession:create',style:'success'}],
      [{text:'💖 إرسال اعتراف مجهول',data:'confession:send',style:'primary'}],
      [{text:'⬅️ رجوع للقائمة',data:'home',style:'primary'},{text:'🗑️ حذف الرسالة',data:'ui:delete',style:'danger'}]
    ])});
  });
  bot.callbackQuery('confession:create',async ctx=>{
    await ctx.answerCallbackQuery({text:'يتم إنشاء رابطك...'});
    const user=await getUser(ctx.from.id); let code=String(user?.confession_code||'');
    if(!/^[A-Za-z0-9_-]{8,16}$/.test(code)){
      code=randomBytes(7).toString('base64url');
      const {error}=await supabase!.from('users').update({confession_code:code}).eq('telegram_id',ctx.from.id);
      if(error){console.error('save confession code',error.message);await ctx.reply('تعذر إنشاء الرابط الآن.');return;}
    }
    const me=await bot!.api.getMe(); if(!me.username){await ctx.reply('تعذر الحصول على اسم البوت.');return;}
    const link='https://t.me/'+me.username+'?start='+code;
    const share='https://t.me/share/url?url='+encodeURIComponent(link)+'&text='+encodeURIComponent('💌 أرسل لي اعترافاً مجهولاً عبر Blueberry');
    await ctx.reply('💌 تم إنشاء رابط اعترافاتك! استخدم النسخ أو المشاركة لنشره.',{reply_markup:coloredKeyboard([
      [{text:'📋 نسخ رابط الاعترافات',copy_text:{text:link},style:'success'}],
      [{text:'📤 مشاركة الرابط',url:share,style:'primary'}],
      [{text:'⬅️ رجوع للاعترافات',data:'confessions',style:'primary'},{text:'🗑️ حذف الرسالة',data:'ui:delete',style:'danger'}]
    ])});
  });
  bot.callbackQuery('confession:link_send',async ctx=>{
    const user=await getUser(ctx.from.id); const recipient=Number(user?.pending_recipient_id||0);
    await ctx.answerCallbackQuery();
    if(!recipient||recipient===ctx.from.id){await ctx.reply('الرابط غير صالح أو منتهي.');return;}
    await supabase!.from('users').update({pending_recipient_id:null,pending_confession:false}).eq('telegram_id',ctx.from.id);
    await startSession(ctx,recipient,true);
  });
  bot.callbackQuery('confession:send',async ctx=>{
    await ctx.answerCallbackQuery();
    await startSession(ctx,adminId,true);
  });
  bot.callbackQuery('games',async ctx=>{
    await ctx.answerCallbackQuery();
    await ctx.reply('🎮 الألعاب والتحديات والأسئلة\nاختر ما تريد تجربته:',{reply_markup:coloredKeyboard([
      [{text:'❓ سؤال عشوائي',data:'play:question',style:'primary'}],
      [{text:'🎯 تحدٍ عشوائي',data:'play:challenge',style:'success'}],
      [{text:'⬅️ رجوع للقائمة',data:'home',style:'primary'},{text:'🗑️ حذف الرسالة',data:'ui:delete',style:'danger'}]
    ])});
  });
  bot.callbackQuery(/^play:(question|challenge)$/,async ctx=>{
    const kind=ctx.match[1];
    const {data,error}=await supabase!.from('blueberry_questions').select('id,body').eq('kind',kind).eq('active',true).limit(100);
    await ctx.answerCallbackQuery();
    if(error){console.error('load game content',error.message);await ctx.reply('تعذر تحميل المحتوى الآن.');return;}
    if(!data?.length){await ctx.reply(kind==='question'?'لم يضف المطور أسئلة بعد. عُد لاحقاً!':'لم يضف المطور تحديات بعد. عُد لاحقاً!');return;}
    const item=data[Math.floor(Math.random()*data.length)];
    await ctx.reply((kind==='question'?'❓ سؤال لك:\n\n':'🎯 تحديك:\n\n')+item.body,{reply_markup:coloredKeyboard([
      [{text:'🔄 واحد آخر',data:'play:'+kind,style:'primary'}],
      [{text:'🏠 القائمة الرئيسية',data:'home',style:'success'}]
    ])});
  });
  bot.callbackQuery('consult',async ctx=>{
    await ctx.answerCallbackQuery();
    await ctx.reply('🫐 قسم شاورني\nأنشئ رابطك الشخصي لاستقبال الاستشارات من الآخرين.',{
      reply_markup:coloredKeyboard([[{text:'✨ إنشاء رابطي الخاص',data:'consult:create',style:'success'}]])
    });
  });
  bot.callbackQuery('consult:create',async ctx=>{
    await ctx.answerCallbackQuery({text:'يتم تجهيز رابطك الشخصي...'});
    const user=await getUser(ctx.from.id);
    let code=String(user?.consultation_code||'');
    if(!/^[A-Za-z0-9_-]{8,16}$/.test(code)){
      code=randomBytes(7).toString('base64url');
      const {error}=await supabase!.from('users').update({consultation_code:code}).eq('telegram_id',ctx.from.id);
      if(error){console.error('consultation code save failed',error.message);await ctx.reply('تعذر إنشاء الرابط الآن، حاول مرة أخرى.');return;}
    }
    const me=await bot!.api.getMe();
    if(!me.username){await ctx.reply('تعذر الحصول على اسم البوت حالياً.');return;}
    const link='https://t.me/'+me.username+'?start='+code;
    const share='https://t.me/share/url?url='+encodeURIComponent(link)+'&text='+encodeURIComponent('💖 شاورني عبر Blueberry');
    const keyboard:any=coloredKeyboard([
      [{text:'📋 نسخ الرابط',copy_text:{text:link},style:'success'}],
      [{text:'📤 مشاركة الرابط',url:share,style:'primary'}],
      [{text:'🔄 عرض رابط شاورني',data:'consult:create',style:'primary'}]
    ]);
    await ctx.reply('💖 تم إنشاء رابطك الشخصي بنجاح!\nاستخدم زر «نسخ الرابط» أو «مشاركة الرابط» لنشره.\n\nرابطك محفوظ ويمكنك العودة إلى هذا القسم في أي وقت.',{reply_markup:keyboard});
  });
  bot.callbackQuery(/^ask:(\d+)$/,async ctx=>{
    const ownerId=Number(ctx.match[1]);
    if(!Number.isSafeInteger(ownerId)||ownerId<=0||ownerId===ctx.from.id){await ctx.answerCallbackQuery({text:'رابط غير صالح'});return;}
    const u=await getUser(ctx.from.id);
    await supabase!.from('users').update({pending_recipient_id:ownerId}).eq('telegram_id',ctx.from.id);
    await ctx.answerCallbackQuery();
    if(!u?.language_selected){await ctx.reply(tr('ar','choose'),{reply_markup:langKeyboard()});return;}
    await ctx.reply('اختر طريقة إرسال استشارتك:',{reply_markup:coloredKeyboard([[{text:'👤 إظهار هويتي',data:'choosemode:direct',style:'primary'}],[{text:'🕶 إرسال مجهول',data:'choosemode:anon',style:'success'}]])});
  });
    bot.callbackQuery('send_mode',async ctx=>{
    const lang=(await getUser(ctx.from.id))?.language||'ar';
    await ctx.answerCallbackQuery();
    await ctx.reply(tr(lang,'sendChoice'),{reply_markup:sendModeKeyboard(lang)});
  });
  bot.callbackQuery(/^choosemode:(anon|direct)$/,async ctx=>{
    if(ctx.from.id===adminId){await ctx.answerCallbackQuery({text:'لوحة المطور لا تستخدم وضع الإرسال'});return;}
    const user=await getUser(ctx.from.id);const recipient=Number(user?.pending_recipient_id||adminId);
    if(!Number.isSafeInteger(recipient)||recipient<=0||recipient===ctx.from.id){await ctx.answerCallbackQuery({text:'رابط غير صالح'});return;}
    await supabase!.from('users').update({pending_recipient_id:null}).eq('telegram_id',ctx.from.id);
    await ctx.answerCallbackQuery();
    await startSession(ctx,recipient,ctx.match[1]==='anon');
    if(ctx.match[1]==='anon')await ctx.reply('🔒 الإرسال المجهول يخفي اسمك عن صاحب الرابط في إشعار الرسالة، لكن البوت يعالج معرّفك لتوصيل الرسالة والرد.');
  });
    bot.callbackQuery(/^mode:(anon|direct):(\d+)$/,async ctx=>{
    const recipient=Number(ctx.match[2]);
    if(recipient===ctx.from.id){await ctx.answerCallbackQuery({text:'Invalid recipient'});return;}
    if(await isBlocked(recipient,ctx.from.id)){await ctx.answerCallbackQuery({text:'You cannot message this user'});return;}
    await ctx.answerCallbackQuery();
    await startSession(ctx,recipient,ctx.match[1]==='anon');
  });
  bot.callbackQuery('ui:delete',async ctx=>{
    await ctx.answerCallbackQuery({text:'تم حذف الرسالة'});
    try{await ctx.deleteMessage();}catch(e){console.error('delete UI message',e);}
  });
  bot.callbackQuery('home',async ctx=>{
    const u=await getUser(ctx.from.id);const lang=u?.language||'en';
    await ctx.answerCallbackQuery();try{await ctx.deleteMessage();}catch{} await ctx.reply(tr(lang,'welcome'),{reply_markup:homeKeyboard(lang)});
  });
  bot.callbackQuery('settings',async ctx=>{
    if(ctx.from.id!==adminId){await ctx.answerCallbackQuery({text:'هذه الإعدادات للمطور فقط'});return;}
    const u=await getUser(ctx.from.id);const lang=u?.language||'en';
    await ctx.answerCallbackQuery();
    await ctx.reply('⚙️ '+tr(lang,'settings')+'\n'+tr(lang,'settingsHint'),{reply_markup:coloredKeyboard([[{text:'🚫 '+tr(lang,'blockedList'),data:'listblocked',style:'danger'}],[{text:'⬅️ '+tr(lang,'menu'),data:'home',style:'primary'}]])});
  });  bot.command('setwelcome',async ctx=>{
    if(!ctx.from || ctx.from.id!==adminId || ctx.chat.type!=='private') return;
    const {error}=await supabase!.from('welcome_editors').upsert({user_id:ctx.from.id,owner_id:0,expires_at:new Date(Date.now()+10*60*1000).toISOString()},{onConflict:'user_id'});
    if(error){await ctx.reply('تعذر بدء تعديل الترحيب.');return;}
    await ctx.reply(tr((await getUser(ctx.from.id))?.language||'ar','welcomePrompt'));
  });
  bot.command('resetwelcome',async ctx=>{
    if(!ctx.from || ctx.from.id!==adminId || ctx.chat.type!=='private') return;
    const {error}=await supabase!.from('welcome_settings').delete().eq('owner_id',0);
    await ctx.reply(error?'تعذر إعادة الترحيب.':'تمت إعادة الترحيب الافتراضي بنجاح.');
  });
  bot.command('cancel',async ctx=>{
    if(!ctx.from)return;
    await supabase!.from('welcome_editors').delete().eq('user_id',ctx.from.id);
    await ctx.reply(tr((await getUser(ctx.from.id))?.language||'ar','stopped'));
  });
  bot.callbackQuery(/^admin:(.+)$/,async ctx=>{
    if(ctx.from.id!==adminId){await ctx.answerCallbackQuery({text:'غير مصرح'});return;}
    const action=ctx.match[1]; await ctx.answerCallbackQuery();
    if(action==='stats'){await showAdminPanel(ctx);return;}
    if(action==='questions'){
      await ctx.reply('🧠 إدارة بنك الأسئلة والتحديات\nأضف محتوى ليظهر للمستخدمين في قسم الألعاب والأسئلة.',{reply_markup:coloredKeyboard([
        [{text:'➕ إضافة سؤال',data:'admin:add_question',style:'success'}],
        [{text:'➕ إضافة تحدٍ',data:'admin:add_challenge',style:'success'}],
        [{text:'📚 عرض الكل',data:'admin:list_questions',style:'primary'}],
        [{text:'❓ حذف سؤال',data:'admin:list_question_only',style:'danger'},{text:'🎯 حذف تحدٍ',data:'admin:list_challenge_only',style:'danger'}],
        [{text:'⬅️ لوحة المطور',data:'admin:back',style:'primary'},{text:'🗑️ حذف الرسالة',data:'ui:delete',style:'danger'}]
      ])});return;
    }
    if(action==='add_question'||action==='add_challenge'){
      await supabase!.from('admin_content_sessions').upsert({admin_id:adminId,action,expires_at:new Date(Date.now()+10*60*1000).toISOString()},{onConflict:'admin_id'});
      await ctx.reply(action==='add_question'?'أرسل نص السؤال الجديد الآن.':'أرسل نص التحدي الجديد الآن.\nسيظهر للمستخدمين في قسم الألعاب والأسئلة.');
      return;
    }
    if(action==='list_questions'||action==='list_question_only'||action==='list_challenge_only'){
      let query=supabase!.from('blueberry_questions').select('id,kind,body,active').eq('active',true).order('created_at',{ascending:false}).limit(30);
      if(action==='list_question_only') query=query.eq('kind','question');
      if(action==='list_challenge_only') query=query.eq('kind','challenge');
      const {data,error}=await query;
      if(error){await ctx.reply('تعذر تحميل الأسئلة.');return;}
      if(!data?.length){await ctx.reply(action==='list_question_only'?'لا توجد أسئلة للحذف.':action==='list_challenge_only'?'لا توجد تحديات للحذف.':'لا توجد أسئلة أو تحديات بعد.',{reply_markup:coloredKeyboard([[{text:'⬅️ رجوع',data:'admin:questions',style:'primary'},{text:'🗑️ حذف الرسالة',data:'ui:delete',style:'danger'}]])});return;}
      for(const item of data){
        await ctx.reply((item.kind==='question'?'❓ سؤال: ':'🎯 تحدٍ: ')+item.body,{reply_markup:coloredKeyboard([[{text:'🗑️ حذف '+(item.kind==='question'?'السؤال':'التحدي'),data:'admin:delete_content:'+item.id,style:'danger'}],[{text:'⬅️ رجوع',data:'admin:questions',style:'primary'}]])});
      }return;
    }
    if(action.startsWith('delete_content:')){
      const id=Number(action.split(':')[1]);
      if(!Number.isSafeInteger(id)||id<=0){await ctx.reply('معرّف غير صالح.');return;}
      const {error}=await supabase!.from('blueberry_questions').update({active:false}).eq('id',id);
      await ctx.reply(error?'تعذر حذف المحتوى.':'🗑️ تم حذف المحتوى بنجاح.',{reply_markup:coloredKeyboard([[{text:'⬅️ رجوع لإدارة الأسئلة',data:'admin:questions',style:'primary'}]])});
      return;
    }
    if(action==='inbox'){await ctx.reply('📥 الرسائل الواردة: استخدم الأزرار الموجودة أسفل إشعارات الرسائل.');return;}
    if(action==='reports'){await ctx.reply('لعرض البلاغات اضغط /reports');return;}
    if(action==='users'){const {count}=await supabase!.from('users').select('*',{count:'exact',head:true});await ctx.reply('👥 إجمالي المستخدمين: '+(count??0)+'\nللحظر: /ban USER_ID\nلرفع الحظر: /unban USER_ID');return;}
    if(action==='setwelcome'){await supabase!.from('welcome_editors').upsert({user_id:adminId,owner_id:0,expires_at:new Date(Date.now()+10*60*1000).toISOString()},{onConflict:'user_id'});await ctx.reply(tr((await getUser(adminId))?.language||'ar','welcomePrompt'));return;}
    if(action==='resetwelcome'){const {error}=await supabase!.from('welcome_settings').delete().eq('owner_id',0);await ctx.reply(error?'تعذر إعادة الترحيب.':'تمت إعادة الترحيب الافتراضي.');return;}
    if(action==='settings'){
      await ctx.reply('⚙️ أقسام إعدادات Blueberry',{reply_markup:coloredKeyboard([
        [{text:'🛡️ إدارة الحماية',data:'admin:security',style:'primary'}],
        [{text:'💬 إعدادات الرسائل',data:'admin:messages',style:'primary'}],
        [{text:'👋 إعدادات الترحيب',data:'admin:welcome',style:'success'}],
        [{text:'🔔 إعدادات الإشعارات',data:'admin:notifications',style:'primary'}],
        [{text:'⬅️ لوحة المطور',data:'admin:back',style:'primary'}]
      ])});return;
    }
    if(action==='back'){await showAdminPanel(ctx);return;}
    if(action==='security'){await ctx.reply('🛡️ إدارة الحماية: الحظر والكتم والقوائم.',{reply_markup:adminKeyboard()});return;}
    if(action==='messages'){await ctx.reply('💬 الرسائل الواردة تُدار من أزرار الرد أسفل إشعار كل رسالة.',{reply_markup:adminKeyboard()});return;}
    if(action==='welcome'){await ctx.reply('👋 إعدادات الترحيب',{reply_markup:coloredKeyboard([[{text:'✏️ تعديل الترحيب',data:'admin:setwelcome',style:'success'},{text:'♻️ إعادة الافتراضي',data:'admin:resetwelcome',style:'danger'}]])});return;}
    if(action==='notifications'){await ctx.reply('🔔 إشعارات الرسائل والبلاغات مفعّلة حالياً.');return;}
    if(action==='block'||action==='unblock'||action==='mute'||action==='unmute'){
      await supabase!.from('admin_action_sessions').upsert({admin_id:adminId,action,expires_at:new Date(Date.now()+5*60*1000).toISOString()},{onConflict:'admin_id'});
      const labels:any={block:'أرسل ID المستخدم الذي تريد حظره:',unblock:'أرسل ID المستخدم لإلغاء حظره:',mute:'أرسل ID المستخدم الذي تريد كتمه:',unmute:'أرسل ID المستخدم لإلغاء كتمه:'};
      await ctx.reply(labels[action]);return;
    }
    if(action==='blocked'||action==='muted'){
      const table=action==='blocked'?'blocked_users':'muted_users';
      const column=action==='blocked'?'blocked_id':'muted_id';
      const {data,error}=await supabase!.from(table).select(column+',created_at').eq('owner_id',adminId).order('created_at',{ascending:false}).limit(50);
      if(error){await ctx.reply('تعذر تحميل القائمة.');return;}
      if(!data?.length){await ctx.reply(action==='blocked'?'قائمة المحظورين فارغة.':'قائمة المكتومين فارغة.');return;}
      for(const row of data){
        const id=Number((row as any)[column]);
        await ctx.reply((action==='blocked'?'🚫 محظور: ':'🔇 مكتوم: ')+id,{reply_markup:coloredKeyboard([[{text:action==='blocked'?'🔓 إلغاء الحظر':'🔔 إلغاء الكتم',data:(action==='blocked'?'unblock':'unmute')+':'+id,style:'success'}]])});
      }return;
    }
    if(action==='clearblocked'||action==='clearmuted'){
      const table=action==='clearblocked'?'blocked_users':'muted_users';
      const {error}=await supabase!.from(table).delete().eq('owner_id',adminId);
      await ctx.reply(error?'تعذر مسح القائمة.':'تم مسح القائمة بنجاح.');
      return;
    }
  });
  bot.callbackQuery('inbox',async ctx=>{
    if(ctx.from.id!==adminId){await ctx.answerCallbackQuery({text:'غير مصرح'});return;}
    if(!ctx.chat || ctx.chat.type!=='private'){await ctx.answerCallbackQuery({text:'Open your inbox in a private chat'});return;}
    const lang=(await getUser(ctx.from.id))?.language||'en';
    const {data,error}=await supabase!.from('inbox_messages').select('id,sender_id,telegram_message_id,content_type,created_at,is_anonymous').eq('recipient_id',ctx.from.id).order('created_at',{ascending:false}).limit(10);
    await ctx.answerCallbackQuery();
    if(error){await ctx.reply('Inbox temporarily unavailable.');return;}
    if(!data?.length){await ctx.reply(tr(lang,'noInbox'));return;}
    for(const item of data){
      const sender=Number(item.sender_id);
      const senderUser=item.is_anonymous?null:await getUser(sender);
      const senderLabel=item.is_anonymous?'مرسل مجهول':senderUser?.username?'@'+senderUser.username:(senderUser?.first_name||'مستخدم تيليجرام');
      const who=item.is_anonymous?'💌 '+senderLabel:'💌 <a href="tg://user?id='+sender+'">'+senderLabel+'</a>';
      const kb=coloredKeyboard([[{text:'↩️ '+tr(lang,'reply'),data:'reply:'+sender,style:'primary'},{text:'🚫 '+tr(lang,'block'),data:'block:'+sender,style:'danger'}],[{text:'⚠️ '+tr(lang,'report'),data:'report:'+sender,style:'danger'}]]);
      await ctx.reply(who+' · '+item.content_type+' · '+new Date(item.created_at).toLocaleString(),{parse_mode:'HTML',reply_markup:kb});
    }
  });
  bot.callbackQuery(/^reply:(\d+)$/,async ctx=>{
    const sender=Number(ctx.match[1]);
    if(!sender||sender===ctx.from.id||!(await ownsConversation(ctx.from.id,sender))){await ctx.answerCallbackQuery({text:'الرسالة غير موجودة'});return;}
    if(await isBlocked(sender,ctx.from.id)){await ctx.answerCallbackQuery({text:'لا يمكن مراسلة هذا المستخدم'});return;}
    await ctx.answerCallbackQuery();
    await ctx.reply('اختر طريقة الرد:',{reply_markup:coloredKeyboard([[{text:'🕶 رد مجهول',data:'replymode:anon:'+sender,style:'success'}],[{text:'👤 إظهار هويتي',data:'replymode:direct:'+sender,style:'primary'}]])});
  });
  bot.callbackQuery(/^replymode:(anon|direct):(\d+)$/,async ctx=>{
    const sender=Number(ctx.match[2]);
    if(!sender||sender===ctx.from.id||!(await ownsConversation(ctx.from.id,sender))||await isBlocked(sender,ctx.from.id)){await ctx.answerCallbackQuery({text:'المحادثة غير متاحة'});return;}
    await ctx.answerCallbackQuery();await startSession(ctx,sender,ctx.match[1]==='anon');
  });
    bot.callbackQuery(/^block:(\d+)$/,async ctx=>{
    const sender=Number(ctx.match[1]);
    if(!sender||sender===ctx.from.id||!(await ownsConversation(ctx.from.id,sender))){await ctx.answerCallbackQuery({text:'غير مصرح'});return;}
    const {error}=await supabase!.from('blocked_users').upsert({owner_id:ctx.from.id,blocked_id:sender},{onConflict:'owner_id,blocked_id'});
    if(error){await ctx.answerCallbackQuery({text:'تعذر الحظر'});return;}
    await supabase!.from('message_sessions').delete().eq('sender_id',sender).eq('recipient_id',ctx.from.id);
    await ctx.answerCallbackQuery({text:'تم حظر المرسل'});
  });
  bot.callbackQuery(/^report:(\d+)$/,async ctx=>{
    const sender=Number(ctx.match[1]);
    if(!sender||sender===ctx.from.id||!(await ownsConversation(ctx.from.id,sender))){await ctx.answerCallbackQuery({text:'غير مصرح'});return;}
    const {error}=await supabase!.from('message_reports').insert({reporter_id:ctx.from.id,reported_id:sender,reason:'Reported from inbox',status:'open'});
    if(error){await ctx.answerCallbackQuery({text:'تعذر إرسال البلاغ'});return;}
    await ctx.answerCallbackQuery({text:'تم إرسال البلاغ'});
    if(adminId)await bot!.api.sendMessage(adminId,'⚠️ بلاغ Blueberry من المالك '+ctx.from.id+' ضد المستخدم '+sender);
  });
    bot.command('stop',async ctx=>{
    if(!ctx.from) return;
    await supabase!.from('message_sessions').delete().eq('sender_id',ctx.from.id);
    await ctx.reply(tr((await getUser(ctx.from.id))?.language||'en','stopped'));
  });
  bot.callbackQuery('donate',async ctx=>{
    await ctx.answerCallbackQuery();
    await ctx.reply('تبرع لبوت Blueberry جعلها في ميزان حسناتك',{reply_markup:await donationKeyboard()});
  });
  bot.callbackQuery(/^stars:(\d+)$/,async ctx=>{
    const amount=Number(ctx.match[1]);
    if(![10,50,100,250].includes(amount)){await ctx.answerCallbackQuery({text:'Invalid amount'});return;}
    await ctx.answerCallbackQuery();
    await ctx.replyWithInvoice('تبرع لبوت Blueberry جعلها في ميزان حسناتك','تبرع لبوت Blueberry جعلها في ميزان حسناتك','blueberry-donation','XTR',[{label:amount+' Telegram Stars',amount}],{});
  });
  bot.on('pre_checkout_query',ctx=>ctx.answerPreCheckoutQuery(true));
  bot.on('message:successful_payment',async ctx=>{await ctx.reply('شكراً لتبرعك لبوت Blueberry، جعلها الله في ميزان حسناتك ⭐');});
  bot.command('admin',async ctx=>{if(!ctx.from || ctx.from.id!==adminId || ctx.chat.type!=='private')return;await showAdminPanel(ctx);});  bot.command('reports',async ctx=>{
    if(!ctx.from || ctx.from.id!==adminId || ctx.chat.type!=='private') return;
    const {data,error}=await supabase!.from('message_reports').select('id,reporter_id,reported_id,reason,created_at').eq('status','open').order('created_at',{ascending:false}).limit(10);
    if(error){await ctx.reply('Could not load reports.');return;}
    if(!data?.length){await ctx.reply('No open reports.');return;}
    for(const report of data) await ctx.reply('⚠️ Report #'+report.id+'\nReporter: '+report.reporter_id+'\nReported: '+report.reported_id+'\nReason: '+report.reason+'\n/resolve '+report.id);
  });
  bot.command('resolve',async ctx=>{
    if(!ctx.from || ctx.from.id!==adminId || ctx.chat.type!=='private') return;
    const id=Number(String(ctx.match||'').trim());
    if(!Number.isSafeInteger(id)||id<=0){await ctx.reply('Usage: /resolve REPORT_ID');return;}
    const {error}=await supabase!.from('message_reports').update({status:'resolved'}).eq('id',id);
    await ctx.reply(error?'Could not update report.':'Report #'+id+' marked as resolved.');
  });
  bot.command('ban',async ctx=>{
    if(!ctx.from || ctx.from.id!==adminId || ctx.chat.type!=='private') return;
    const id=Number(String(ctx.match||'').trim());
    if(!Number.isSafeInteger(id)||id<=0||id===adminId){await ctx.reply('Usage: /ban USER_ID');return;}
    const {error}=await supabase!.from('users').update({is_blocked:true}).eq('telegram_id',id);
    if(error){await ctx.reply('Could not ban user.');return;}
    await supabase!.from('message_sessions').delete().or('sender_id.eq.'+id+',recipient_id.eq.'+id);
    await ctx.reply('User '+id+' has been banned.');
  });
  bot.command('unban',async ctx=>{
    if(!ctx.from || ctx.from.id!==adminId || ctx.chat.type!=='private') return;
    const id=Number(String(ctx.match||'').trim());
    if(!Number.isSafeInteger(id)||id<=0){await ctx.reply('Usage: /unban USER_ID');return;}
    const {error}=await supabase!.from('users').update({is_blocked:false}).eq('telegram_id',id);
    await ctx.reply(error?'Could not unban user.':'User '+id+' has been unbanned.');
  });
  bot.callbackQuery(/^unblock:(\d+)$/,async ctx=>{
    if(ctx.from.id!==adminId){await ctx.answerCallbackQuery({text:'غير مصرح'});return;}
    const id=Number(ctx.match[1]);const {error}=await supabase!.from('blocked_users').delete().eq('owner_id',adminId).eq('blocked_id',id);
    await ctx.answerCallbackQuery({text:error?'تعذر إلغاء الحظر':'تم إلغاء الحظر'});
  });
  bot.callbackQuery(/^unmute:(\d+)$/,async ctx=>{
    if(ctx.from.id!==adminId){await ctx.answerCallbackQuery({text:'غير مصرح'});return;}
    const id=Number(ctx.match[1]);const {error}=await supabase!.from('muted_users').delete().eq('owner_id',adminId).eq('muted_id',id);
    await ctx.answerCallbackQuery({text:error?'تعذر إلغاء الكتم':'تم إلغاء الكتم'});
  });
  bot.callbackQuery('listblocked',async ctx=>{
    const {data,error}=await supabase!.from('blocked_users').select('blocked_id').eq('owner_id',ctx.from.id).order('created_at',{ascending:false}).limit(20);
    await ctx.answerCallbackQuery();
    if(error||!data?.length){await ctx.reply('Your blocked list is empty.');return;}
    for(const item of data) await ctx.reply('Blocked user: '+item.blocked_id,{reply_markup:coloredKeyboard([[{text:'🔓 إلغاء الحظر',data:'unblock:'+item.blocked_id,style:'success'}]])});
  });
  bot.callbackQuery(/^unblock:(\d+)$/,async ctx=>{
    const id=Number(ctx.match[1]);
    const {error}=await supabase!.from('blocked_users').delete().eq('owner_id',ctx.from.id).eq('blocked_id',id);
    await ctx.answerCallbackQuery({text:error?'Could not unblock':'User unblocked'});
  });
  bot.command('unblock',async ctx=>{
    if(!ctx.from || ctx.chat.type!=='private') return;
    const id=Number(String(ctx.match||'').trim());
    if(!Number.isSafeInteger(id)||id<=0){await ctx.reply('Usage: /unblock USER_ID');return;}
    const {error}=await supabase!.from('blocked_users').delete().eq('owner_id',ctx.from.id).eq('blocked_id',id);
    await ctx.reply(error?'Could not unblock user.':'User '+id+' unblocked.');
  });
  bot.on('message',async ctx=>{
    if(!ctx.from || ctx.chat.type!=='private') return;
    const msg:any=ctx.message;
    if(msg.successful_payment || msg.invoice || msg.web_app_data) return;
    if(msg.text?.startsWith('/')) return;

    if(ctx.from.id===adminId){
      const pending=await supabase!.from('admin_action_sessions').select('action,expires_at').eq('admin_id',adminId).maybeSingle();
      if(pending.data && new Date(pending.data.expires_at).getTime()>Date.now()){
        const raw=String(msg.text||'').trim();const target=Number(raw);
        if(!/^\d+$/.test(raw)||!Number.isSafeInteger(target)||target<=0||target===adminId){await ctx.reply('أرسل رقم ID صحيحاً فقط.');return;}
        const action=pending.data.action;let result:any;
        if(action==='block') result=await supabase!.from('blocked_users').upsert({owner_id:adminId,blocked_id:target},{onConflict:'owner_id,blocked_id'});
        if(action==='unblock') result=await supabase!.from('blocked_users').delete().eq('owner_id',adminId).eq('blocked_id',target);
        if(action==='mute') result=await supabase!.from('muted_users').upsert({owner_id:adminId,muted_id:target},{onConflict:'owner_id,muted_id'});
        if(action==='unmute') result=await supabase!.from('muted_users').delete().eq('owner_id',adminId).eq('muted_id',target);
        await supabase!.from('admin_action_sessions').delete().eq('admin_id',adminId);
        await ctx.reply(result?.error?'تعذر تنفيذ الإجراء.':({block:'🚫 تم حظر المستخدم من مراسلة المالك.',unblock:'🔓 تم إلغاء الحظر.',mute:'🔇 تم كتم المستخدم.',unmute:'🔔 تم إلغاء الكتم.'} as any)[action]);
        return;
      }
      if(pending.data) await supabase!.from('admin_action_sessions').delete().eq('admin_id',adminId);
    }
    const contentSession=await supabase!.from('admin_content_sessions').select('action,expires_at').eq('admin_id',adminId).maybeSingle();
    if(ctx.from.id===adminId && contentSession.data && new Date(contentSession.data.expires_at).getTime()>Date.now()){
      const body=String(msg.text||msg.caption||'').trim();
      if(!body){await ctx.reply('أرسل نصاً صالحاً من فضلك.');return;}
      const kind=contentSession.data.action==='add_challenge'?'challenge':'question';
      const {error}=await supabase!.from('blueberry_questions').insert({kind,body,created_by:adminId,active:true});
      await supabase!.from('admin_content_sessions').delete().eq('admin_id',adminId);
      await ctx.reply(error?'تعذر حفظ المحتوى.':'✅ تمت إضافة '+(kind==='question'?'السؤال':'التحدي')+' بنجاح، وسيظهر للمستخدمين.',{reply_markup:coloredKeyboard([[{text:'🧠 العودة لإدارة الأسئلة',data:'admin:questions',style:'primary'}]])});
      return;
    }
    if(ctx.from.id===adminId && contentSession.data) await supabase!.from('admin_content_sessions').delete().eq('admin_id',adminId);
    const editorResult=await supabase!.from('welcome_editors').select('owner_id,expires_at').eq('user_id',ctx.from.id).maybeSingle();
    const editor=editorResult.data;
    if(editor && new Date(editor.expires_at).getTime()>Date.now()){
      try{
        await saveWelcome(Number(editor.owner_id),msg);
        await supabase!.from('welcome_editors').delete().eq('user_id',ctx.from.id);
        await ctx.reply(tr((await getUser(ctx.from.id))?.language||'ar','welcomeSaved'));
      }catch(error){
        console.error('save welcome',error);
        await ctx.reply('تعذر حفظ الترحيب.');
      }
      return;
    }
    if(editor) await supabase!.from('welcome_editors').delete().eq('user_id',ctx.from.id);

    let sender=await getUser(ctx.from.id);
    if(!sender){await saveUser(ctx.from);sender=await getUser(ctx.from.id);}
    if(!sender?.language_selected){
      await ctx.reply(tr('ar','choose'),{reply_markup:langKeyboard()});
      return;
    }
    if(ctx.from.id!==adminId){
      const punishment=await getPunishment(ctx.from.id);
      if(punishment){
        const messages:any={
          banned:'⛔ تم حظرك من استخدام Blueberry. لن تصل رسائلك إلى المالك.',
          blocked:'🚫 تم منعك من مراسلة مالك Blueberry. لن تصل رسائلك إليه.',
          muted:'🔇 أنت مكتوم حالياً في Blueberry. رسائلك لن تصل إلى المالك حتى يتم إلغاء كتمك.'
        };
        await ctx.reply(messages[punishment]);return;
      }
    }

    const sessionResult=await supabase!.from('message_sessions').select('*').eq('sender_id',ctx.from.id).maybeSingle();
    let session:any=sessionResult.data;
    if(!session || new Date(session.expires_at).getTime()<Date.now()){
      if(ctx.from.id!==adminId){
        await supabase!.from('message_sessions').delete().eq('sender_id',ctx.from.id);
        await ctx.reply(tr(sender.language||'ar','sendChoice'),{reply_markup:sendModeKeyboard(sender.language||'ar')});
      }else{
        await ctx.reply('لا توجد محادثة رد نشطة. اختر زر «رد» من إشعار رسالة واردة.');
      }
      return;
    }

    const recipient=Number(session.recipient_id);
    const ownerReply=await ownsConversation(ctx.from.id,recipient);
    if(ownerReply){
      if(recipient===ctx.from.id || await isBlocked(recipient,ctx.from.id)){
        await ctx.reply('لا يمكن إرسال الرد إلى هذا المستخدم.');
        await supabase!.from('message_sessions').delete().eq('sender_id',ctx.from.id);
        return;
      }
    }else{
      if(await isBlocked(recipient,ctx.from.id)){
        await supabase!.from('message_sessions').delete().eq('sender_id',ctx.from.id);
        await ctx.reply(tr(sender.language||'ar','blocked'));
        return;
      }
      const [{data:muted},{data:blocked}]=await Promise.all([
        supabase!.from('muted_users').select('muted_id').eq('owner_id',recipient).eq('muted_id',ctx.from.id).maybeSingle(),
        supabase!.from('blocked_users').select('blocked_id').eq('owner_id',recipient).eq('blocked_id',ctx.from.id).maybeSingle()
      ]);
      if(muted||blocked){
        await supabase!.from('message_sessions').delete().eq('sender_id',ctx.from.id);
        await ctx.reply(muted?'🔇 أنت مكتوم لدى صاحب هذا الرابط، ولن تصل استشارتك.':'🚫 لا يمكنك مراسلة صاحب هذا الرابط.');
        return;
      }
    }

    try{
      const type=messageType(msg);
      const anonymous=!!session.is_anonymous;
      if(ownerReply){
        const copied=await bot!.api.copyMessage(recipient,ctx.chat.id,msg.message_id,{reply_markup:await donationKeyboard()});
        const {error:insertError}=await supabase!.from('inbox_messages').insert({
          sender_id:ctx.from.id,recipient_id:recipient,telegram_message_id:copied.message_id,
          content_type:type,is_anonymous:anonymous,status:'delivered'
        });
        if(insertError) throw insertError;
        const owner=await getUser(ctx.from.id);
        const identity=owner?.username?'@'+owner.username:(owner?.first_name||'صاحب الرابط');
        const notice=anonymous?'💌 وصلك رد مجهول من صاحب الرابط':'💌 وصلك رد من '+identity;
        await bot!.api.sendMessage(recipient,notice,{reply_markup:await donationKeyboard()});
        await ctx.reply('تم إرسال الرد بنجاح.',{reply_markup:await donationKeyboard()});
      }else{
        const notice='💮 وصلت لك رسالة جديدة\n\n💖 المحتوى\n↓↓↓';
        const keyboard=coloredKeyboard([
          [{text:'↩️ رد',data:'reply:'+ctx.from.id,style:'primary'}],
          [{text:'🚫 حظر',data:'block:'+ctx.from.id,style:'danger'},{text:'⚠️ إبلاغ',data:'report:'+ctx.from.id,style:'danger'}]
        ]);
        await bot!.api.sendMessage(recipient,notice,{reply_markup:keyboard});
        const copied=await bot!.api.copyMessage(recipient,ctx.chat.id,msg.message_id,{reply_markup:await donationKeyboard()});
        const {error:insertError}=await supabase!.from('inbox_messages').insert({
          sender_id:ctx.from.id,recipient_id:recipient,telegram_message_id:copied.message_id,
          content_type:type,is_anonymous:anonymous,status:'delivered'
        });
        if(insertError) throw insertError;
        await ctx.reply(tr(sender.language||'ar','sent'),{reply_markup:await donationKeyboard()});
      }
    }catch(error){
      console.error('message delivery',error);
      await ctx.reply(tr(sender.language||'ar','sendFailed'));
    }
  });
  bot.catch(err=>console.error('Blueberry bot error',err));
}

export default async function handler(req:any,res:any){
  const respond=(status:number,body:Record<string,unknown>)=>{
    res.statusCode=status;
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.end(JSON.stringify(body));
  };
  if(req.method!=='POST') return respond(405,{ok:false,error:'Method not allowed'});
  if(!token || !bot) return respond(500,{ok:false,error:'BOT_TOKEN is not configured'});
  if(!supabase) return respond(500,{ok:false,error:'Supabase environment variables are not configured'});
  if(!secret || req.headers['x-telegram-bot-api-secret-token']!==secret) return respond(401,{ok:false,error:'Unauthorized webhook'});
  try{
    try{await configureCommands();}catch(commandError){console.error('Telegram command menu setup failed',commandError);}
    const callback=webhookCallback(bot,'https');
    await callback(req,res);
  }catch(error){
    console.error('Blueberry webhook error',error);
    if(!res.headersSent) respond(200,{ok:true});
  }
}
