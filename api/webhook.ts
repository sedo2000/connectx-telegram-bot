import { Bot, InlineKeyboard, webhookCallback } from 'grammy';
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
  ar:{welcome:'أهلاً بك في ConnectX 👋',choose:'اختر لغتك:',inbox:'صندوق الوارد',profile:'ملفي ورابطي',settings:'الإعدادات',donate:'ادعم ConnectX ⭐',language:'تغيير اللغة',sent:'تم إرسال رسالتك بنجاح ✨',received:'وصلتك رسالة جديدة 💌',blocked:'تعذر الإرسال. قد يكون المستخدم قد حظرك أو عطّل استقبال الرسائل.',menu:'القائمة الرئيسية',noInbox:'لا توجد رسائل في صندوق الوارد بعد.',privacy:'الخصوصية',anonymous:'إرسال مجهول',direct:'إظهار هويتي',sendChoice:'اختر طريقة إرسال رسالتك:',session:'أرسل رسالتك الآن. يمكنك إرسال النصوص والوسائط والملفات. استخدم /stop للإنهاء.',stopped:'تم إنهاء جلسة الإرسال.',reply:'رد على المرسل',block:'حظر المرسل',report:'إبلاغ',blockedOk:'تم حظر هذا المرسل.',reportOk:'تم إرسال البلاغ إلى الإدارة.',link:'رابطك الشخصي:'},
  en:{welcome:'Welcome to ConnectX 👋',choose:'Choose your language:',inbox:'My inbox',profile:'My profile & link',settings:'Settings',donate:'Support ConnectX ⭐',language:'Change language',sent:'Your message was delivered ✨',received:'You received a new message 💌',blocked:'Delivery failed. The user may have blocked you or disabled messages.',menu:'Main menu',noInbox:'Your inbox is empty for now.',privacy:'Privacy',anonymous:'Send anonymously',direct:'Show my identity',sendChoice:'Choose how to send your message:',session:'Send your message now. Text, media and files are supported. Use /stop to finish.',stopped:'Your sending session has ended.',reply:'Reply to sender',block:'Block sender',report:'Report',blockedOk:'Sender blocked.',reportOk:'Report sent to moderation.',link:'Your personal link:'},
  tr:{welcome:'ConnectX’e hoş geldiniz 👋',choose:'Dilinizi seçin:',inbox:'Gelen kutusu',profile:'Profilim ve bağlantım',settings:'Ayarlar',donate:'ConnectX’i destekle ⭐',language:'Dili değiştir',sent:'Mesajınız gönderildi ✨',received:'Yeni bir mesaj aldınız 💌',blocked:'Mesaj teslim edilemedi.',menu:'Ana menü',noInbox:'Gelen kutunuz boş.',privacy:'Gizlilik',anonymous:'Anonim gönder',direct:'Kimliğimi göster',sendChoice:'Gönderim şeklini seçin:',session:'Mesajınızı gönderin. /stop ile bitirin.',stopped:'Gönderim oturumu sona erdi.',reply:'Yanıtla',block:'Engelle',report:'Bildir',blockedOk:'Gönderen engellendi.',reportOk:'Bildirim gönderildi.',link:'Kişisel bağlantınız:'},
  ru:{welcome:'Добро пожаловать в ConnectX 👋',choose:'Выберите язык:',inbox:'Входящие',profile:'Мой профиль и ссылка',settings:'Настройки',donate:'Поддержать ConnectX ⭐',language:'Изменить язык',sent:'Сообщение доставлено ✨',received:'Вы получили новое сообщение 💌',blocked:'Не удалось доставить сообщение.',menu:'Главное меню',noInbox:'Входящих пока нет.',privacy:'Приватность',anonymous:'Анонимно',direct:'Показать мою личность',sendChoice:'Выберите способ отправки:',session:'Отправьте сообщение. Для завершения используйте /stop.',stopped:'Сеанс завершён.',reply:'Ответить',block:'Заблокировать',report:'Пожаловаться',blockedOk:'Отправитель заблокирован.',reportOk:'Жалоба отправлена.',link:'Ваша личная ссылка:'}
};
const tr = (lang:string,key:string) => translations[lang]?.[key] || translations.en[key] || key;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl,supabaseKey,{auth:{persistSession:false}}) : null;
const bot = token ? new Bot(token) : null;

async function getUser(id:number) {
  if(!supabase) return null;
  const {data,error}=await supabase.from('users').select('*').eq('telegram_id',id).maybeSingle();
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
function langKeyboard(){
  const kb=new InlineKeyboard();
  languages.forEach(([label,code],i)=>{kb.text(label,'lang:'+code);if(i%2===1)kb.row();});
  return kb;
}
function homeKeyboard(lang:string){
  return new InlineKeyboard().text('📥 '+tr(lang,'inbox'),'inbox').text('👤 '+tr(lang,'profile'),'profile').row()
    .text('⚙️ '+tr(lang,'settings'),'settings').text('⭐ '+tr(lang,'donate'),'donate').row()
    .text('🌐 '+tr(lang,'language'),'change_language');
}
function messageType(msg:any){
  const keys=['text','photo','video','video_note','voice','audio','document','sticker','animation','paid_media','contact','location','venue','poll','dice','game','story','checklist','invoice','successful_payment','users_shared','chat_shared','web_app_data'];
  return keys.find(k=>msg[k]!==undefined)||'other';
}
async function isBlocked(owner:number,sender:number){
  const [{data:relation,error:relationError},{data:ownerUser,error:ownerError},{data:senderUser,error:senderError}]=await Promise.all([
    supabase!.from('blocked_users').select('owner_id').eq('owner_id',owner).eq('blocked_id',sender).maybeSingle(),
    supabase!.from('users').select('is_blocked').eq('telegram_id',owner).maybeSingle(),
    supabase!.from('users').select('is_blocked').eq('telegram_id',sender).maybeSingle()
  ]);
  if(relationError) console.error('isBlocked relation',relationError.message);
  if(ownerError) console.error('isBlocked owner',ownerError.message);
  if(senderError) console.error('isBlocked sender',senderError.message);
  return !!relation || !!ownerUser?.is_blocked || !!senderUser?.is_blocked;
}
async function ownsConversation(owner:number,sender:number){
  const {data,error}=await supabase!.from('inbox_messages').select('id').eq('recipient_id',owner).eq('sender_id',sender).limit(1).maybeSingle();
  if(error) console.error('ownsConversation',error.message);
  return !!data;
}
async function startSession(ctx:any,recipient:number,isAnonymous:boolean){
  await supabase!.from('message_sessions').upsert({sender_id:ctx.from.id,recipient_id:recipient,is_anonymous:isAnonymous,expires_at:new Date(Date.now()+30*60*1000).toISOString()},{onConflict:'sender_id'});
  const user=await getUser(ctx.from.id);
  await ctx.reply(tr(user?.language||'en','session'));
}
if(bot){
  bot.command('start',async ctx=>{
    if(!ctx.from || ctx.chat.type!=='private') return;
    await saveUser(ctx.from);
    const payload=String(ctx.match||'').trim();
    let pendingRecipient=0;
    if(payload.startsWith('u_')){
      const recipient=Number(payload.slice(2));
      if(recipient && recipient!==ctx.from.id){
        const target=await getUser(recipient);
        if(!target){await ctx.reply('This personal link is not active yet.');return;}
        pendingRecipient=recipient;
      }
    }
    if(pendingRecipient){
      await supabase!.from('users').update({pending_recipient_id:pendingRecipient}).eq('telegram_id',ctx.from.id);
    }
    const user=await getUser(ctx.from.id);
    if(!user?.language_selected){await ctx.reply(tr('en','choose'),{reply_markup:langKeyboard()});return;}
    if(pendingRecipient){
      const lang=user.language||'en';
      await ctx.reply(tr(lang,'sendChoice'),{reply_markup:new InlineKeyboard().text('🕶 '+tr(lang,'anonymous'),'mode:anon:'+pendingRecipient).row().text('👤 '+tr(lang,'direct'),'mode:direct:'+pendingRecipient)});
      return;
    }
    await ctx.reply(tr(user.language,'welcome'),{reply_markup:homeKeyboard(user.language)});
  });

  bot.callbackQuery(/^lang:(.+)$/,async ctx=>{
    const lang=ctx.match[1];
    if(!languages.some(x=>x[1]===lang)){await ctx.answerCallbackQuery({text:'Invalid language'});return;}
    await saveUser(ctx.from,lang);
    await ctx.answerCallbackQuery({text:'Saved'});
    const {data:user}=await supabase!.from('users').select('pending_recipient_id').eq('telegram_id',ctx.from.id).maybeSingle();
    const pending=Number(user?.pending_recipient_id||0);
    if(pending){
      await supabase!.from('users').update({pending_recipient_id:null}).eq('telegram_id',ctx.from.id);
      await ctx.editMessageText(tr(lang,'sendChoice'),{reply_markup:new InlineKeyboard().text('🕶 '+tr(lang,'anonymous'),'mode:anon:'+pending).row().text('👤 '+tr(lang,'direct'),'mode:direct:'+pending)});
      return;
    }
    await ctx.editMessageText(tr(lang,'welcome'),{reply_markup:homeKeyboard(lang)});
  });
  bot.callbackQuery('change_language',async ctx=>{await ctx.answerCallbackQuery();await ctx.editMessageText(tr('en','choose'),{reply_markup:langKeyboard()});});
  bot.callbackQuery(/^mode:(anon|direct):(\d+)$/,async ctx=>{
    const recipient=Number(ctx.match[2]);
    if(recipient===ctx.from.id){await ctx.answerCallbackQuery({text:'Invalid recipient'});return;}
    if(await isBlocked(recipient,ctx.from.id)){await ctx.answerCallbackQuery({text:'You cannot message this user'});return;}
    await ctx.answerCallbackQuery();
    await startSession(ctx,recipient,ctx.match[1]==='anon');
  });
  bot.callbackQuery('profile',async ctx=>{
    const me=await bot.api.getMe();const user=await getUser(ctx.from.id);const lang=user?.language||'en';
    const link='https://t.me/'+me.username+'?start=u_'+ctx.from.id;
    await ctx.answerCallbackQuery();
    await ctx.reply(tr(lang,'link')+'\n'+link,{reply_markup:new InlineKeyboard().url('Share link','https://t.me/share/url?url='+encodeURIComponent(link)).row().text('⬅️ '+tr(lang,'menu'),'home')});
  });
  bot.callbackQuery('home',async ctx=>{
    const u=await getUser(ctx.from.id);const lang=u?.language||'en';
    await ctx.answerCallbackQuery();await ctx.reply(tr(lang,'welcome'),{reply_markup:homeKeyboard(lang)});
  });
  bot.callbackQuery('settings',async ctx=>{
    const u=await getUser(ctx.from.id);const lang=u?.language||'en';
    await ctx.answerCallbackQuery();
    await ctx.reply('⚙️ '+tr(lang,'settings')+'\\nManage who can contact you and review your blocked users.',{reply_markup:new InlineKeyboard().text('🚫 Blocked users','listblocked').row().text('⬅️ '+tr(lang,'menu'),'home')});
  });  bot.callbackQuery('inbox',async ctx=>{
    if(!ctx.chat || ctx.chat.type!=='private'){await ctx.answerCallbackQuery({text:'Open your inbox in a private chat'});return;}
    const lang=(await getUser(ctx.from.id))?.language||'en';
    const {data,error}=await supabase!.from('inbox_messages').select('id,sender_id,telegram_message_id,content_type,created_at,is_anonymous').eq('recipient_id',ctx.from.id).order('created_at',{ascending:false}).limit(10);
    await ctx.answerCallbackQuery();
    if(error){await ctx.reply('Inbox temporarily unavailable.');return;}
    if(!data?.length){await ctx.reply(tr(lang,'noInbox'));return;}
    for(const item of data){
      const sender=Number(item.sender_id);
      const who=item.is_anonymous?'Anonymous sender':'User '+sender;
      try{
        await bot.api.copyMessage(ctx.from.id,ctx.from.id,Number(item.telegram_message_id));
      }catch(error){
        console.error('inbox message replay',error);
      }
      const kb=new InlineKeyboard().text('↩️ '+tr(lang,'reply'), 'reply:'+sender).text('🚫 '+tr(lang,'block'),'block:'+sender).row().text('⚠️ '+tr(lang,'report'),'report:'+sender);
      await ctx.reply('💌 '+who+' · '+item.content_type+' · '+new Date(item.created_at).toLocaleString(),{reply_markup:kb});
    }
  });
  bot.callbackQuery(/^reply:(\d+)$/,async ctx=>{
    const sender=Number(ctx.match[1]);
    if(!sender || sender===ctx.from.id || !(await ownsConversation(ctx.from.id,sender))){
      await ctx.answerCallbackQuery({text:'Message not found'});return;
    }
    if(await isBlocked(sender,ctx.from.id)){
      await ctx.answerCallbackQuery({text:'This user has blocked messages from you'});return;
    }
    const lang=(await getUser(ctx.from.id))?.language||'en';
    await ctx.answerCallbackQuery();
    await ctx.reply(tr(lang,'sendChoice'),{reply_markup:new InlineKeyboard().text('🕶 '+tr(lang,'anonymous'),'replymode:anon:'+sender).row().text('👤 '+tr(lang,'direct'),'replymode:direct:'+sender)});
  });
  bot.callbackQuery(/^replymode:(anon|direct):(\d+)$/,async ctx=>{
    const sender=Number(ctx.match[2]);
    if(!sender || sender===ctx.from.id || !(await ownsConversation(ctx.from.id,sender)) || await isBlocked(sender,ctx.from.id)){
      await ctx.answerCallbackQuery({text:'Conversation unavailable'});return;
    }
    await ctx.answerCallbackQuery();
    await startSession(ctx,sender,ctx.match[1]==='anon');
  });
  bot.callbackQuery(/^block:(\d+)$/,async ctx=>{
    const sender=Number(ctx.match[1]);
    if(!sender || sender===ctx.from.id || !(await ownsConversation(ctx.from.id,sender))){
      await ctx.answerCallbackQuery({text:'Message not found'});return;
    }
    const {error}=await supabase!.from('blocked_users').upsert({owner_id:ctx.from.id,blocked_id:sender},{onConflict:'owner_id,blocked_id'});
    if(error){console.error('block user',error.message);await ctx.answerCallbackQuery({text:'Could not block this user'});return;}
    await supabase!.from('message_sessions').delete().eq('sender_id',sender).eq('recipient_id',ctx.from.id);
    await ctx.answerCallbackQuery({text:tr((await getUser(ctx.from.id))?.language||'en','blockedOk')});
  });
  bot.callbackQuery(/^report:(\d+)$/,async ctx=>{
    const sender=Number(ctx.match[1]);
    if(!sender || sender===ctx.from.id || !(await ownsConversation(ctx.from.id,sender))){
      await ctx.answerCallbackQuery({text:'Message not found'});return;
    }
    const {error}=await supabase!.from('message_reports').insert({reporter_id:ctx.from.id,reported_id:sender,reason:'Reported from inbox',status:'open'});
    if(error){console.error('report user',error.message);await ctx.answerCallbackQuery({text:'Could not send report'});return;}
    await ctx.answerCallbackQuery({text:tr((await getUser(ctx.from.id))?.language||'en','reportOk')});
    if(adminId) await bot.api.sendMessage(adminId,'⚠️ ConnectX report\\nReporter: '+ctx.from.id+'\\nReported user: '+sender);
  });
  bot.command('stop',async ctx=>{
    if(!ctx.from) return;
    await supabase!.from('message_sessions').delete().eq('sender_id',ctx.from.id);
    await ctx.reply(tr((await getUser(ctx.from.id))?.language||'en','stopped'));
  });
  bot.callbackQuery('donate',async ctx=>{
    await ctx.answerCallbackQuery();
    await ctx.reply('⭐ Support ConnectX with Telegram Stars:',{reply_markup:new InlineKeyboard().text('⭐ 10','stars:10').text('⭐ 50','stars:50').row().text('⭐ 100','stars:100').text('⭐ 250','stars:250')});
  });
  bot.callbackQuery(/^stars:(\d+)$/,async ctx=>{
    const amount=Number(ctx.match[1]);
    if(![10,50,100,250].includes(amount)){await ctx.answerCallbackQuery({text:'Invalid amount'});return;}
    await ctx.answerCallbackQuery();
    await ctx.replyWithInvoice('Support ConnectX','Voluntary support for ConnectX','connectx-donation','XTR',[{label:amount+' Telegram Stars',amount}],{});
  });
  bot.on('pre_checkout_query',ctx=>ctx.answerPreCheckoutQuery(true));
  bot.on('message:successful_payment',async ctx=>{await ctx.reply('Thank you for supporting ConnectX! ⭐');});
  bot.command('admin',async ctx=>{
    if(!ctx.from || ctx.from.id!==adminId || ctx.chat.type!=='private') return;
    const [u,m,r,b]=await Promise.all([
      supabase!.from('users').select('*',{count:'exact',head:true}),
      supabase!.from('inbox_messages').select('*',{count:'exact',head:true}),
      supabase!.from('message_reports').select('*',{count:'exact',head:true}).eq('status','open'),
      supabase!.from('users').select('*',{count:'exact',head:true}).eq('is_blocked',true)
    ]);
    await ctx.reply('🛡 ConnectX Admin Panel\nUsers: '+(u.count??0)+'\nDelivered messages: '+(m.count??0)+'\nOpen reports: '+(r.count??0)+'\nBanned users: '+(b.count??0)+'\n\nCommands: /reports /ban ID /unban ID /resolve ID');
  });
  bot.command('reports',async ctx=>{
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
  bot.callbackQuery('listblocked',async ctx=>{
    const {data,error}=await supabase!.from('blocked_users').select('blocked_id').eq('owner_id',ctx.from.id).order('created_at',{ascending:false}).limit(20);
    await ctx.answerCallbackQuery();
    if(error||!data?.length){await ctx.reply('Your blocked list is empty.');return;}
    for(const item of data) await ctx.reply('Blocked user: '+item.blocked_id,{reply_markup:new InlineKeyboard().text('Unblock','unblock:'+item.blocked_id)});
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
    if(msg.text?.startsWith('/') || msg.successful_payment || msg.invoice || msg.web_app_data) return;
    await saveUser(ctx.from);
    const sender=await getUser(ctx.from.id);
    if(!sender?.language){await ctx.reply(tr('en','choose'),{reply_markup:langKeyboard()});return;}
    const {data:session}=await supabase!.from('message_sessions').select('*').eq('sender_id',ctx.from.id).maybeSingle();
    if(!session || new Date(session.expires_at).getTime()<Date.now()){
      if(session) await supabase!.from('message_sessions').delete().eq('sender_id',ctx.from.id);
      await ctx.reply('Open a personal ConnectX link first, or use /start.');
      return;
    }
    const recipient=Number(session.recipient_id);
    if(await isBlocked(recipient,ctx.from.id)){
      await supabase!.from('message_sessions').delete().eq('sender_id',ctx.from.id);
      await ctx.reply(tr(sender.language,'blocked'));return;
    }
    try{
      const copied=await bot.api.copyMessage(recipient,ctx.chat.id,msg.message_id);
      const type=messageType(msg);
      const {error:insertError}=await supabase!.from('inbox_messages').insert({
        sender_id:ctx.from.id,recipient_id:recipient,telegram_message_id:copied.message_id,
        content_type:type,is_anonymous:!!session.is_anonymous,status:'delivered'
      });
      if(insertError) console.error('inbox insert',insertError.message);
      const keyboard=new InlineKeyboard().text('↩️ '+tr((await getUser(recipient))?.language||'en','reply'),'reply:'+ctx.from.id)
        .text('🚫 '+tr((await getUser(recipient))?.language||'en','block'),'block:'+ctx.from.id).row()
        .text('⚠️ '+tr((await getUser(recipient))?.language||'en','report'),'report:'+ctx.from.id);
      const who=session.is_anonymous?'🕶 Anonymous message':'👤 Message from '+(ctx.from.username?'@'+ctx.from.username:ctx.from.first_name||'Telegram user');
      await bot.api.sendMessage(recipient,'💌 '+who,{reply_markup:keyboard});
      await ctx.reply(tr(sender.language,'sent'));
    }catch(error){
      console.error('message delivery',error);
      await ctx.reply(tr(sender.language,'blocked'));
    }
  });
  bot.catch(err=>console.error('ConnectX bot error',err));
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
    const callback=webhookCallback(bot,'https');
    await callback(req,res);
  }catch(error){
    console.error('ConnectX webhook error',error);
    if(!res.headersSent) respond(200,{ok:true});
  }
}
