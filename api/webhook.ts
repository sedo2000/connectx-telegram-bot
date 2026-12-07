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

const copy: Record<string, Record<string,string>> = {
  en:{welcome:'Welcome to ConnectX 👋\nChoose an option below.',choose:'Choose your language:',profile:'My profile',inbox:'My inbox',settings:'Settings',support:'Support ConnectX ⭐',share:'Your personal link:',sent:'Your message was delivered ✨',received:'You received a new message',blocked:'This user cannot receive messages right now.',language:'Language',anonymous:'Anonymous messages',direct:'Direct messages',privacy:'Privacy mode'},
  ar:{welcome:'أهلاً بك في ConnectX 👋\nاختر ما تريد من القائمة.',choose:'اختر لغتك:',profile:'ملفي الشخصي',inbox:'صندوق الوارد',settings:'الإعدادات',support:'ادعم ConnectX ⭐',share:'رابطك الشخصي:',sent:'تم إرسال رسالتك بنجاح ✨',received:'وصلتك رسالة جديدة',blocked:'لا يمكن إرسال الرسالة إلى هذا المستخدم حالياً.',language:'اللغة',anonymous:'رسائل مجهولة',direct:'رسائل مباشرة',privacy:'وضع الخصوصية'},
  tr:{welcome:'ConnectX’e hoş geldiniz 👋',choose:'Dilinizi seçin:',profile:'Profilim',inbox:'Gelen kutusu',settings:'Ayarlar',support:'ConnectX’i destekle ⭐',share:'Kişisel bağlantınız:',sent:'Mesajınız gönderildi ✨',received:'Yeni bir mesaj aldınız',blocked:'Bu kullanıcı şu anda mesaj alamıyor.',language:'Dil',anonymous:'Anonim mesajlar',direct:'Doğrudan mesajlar',privacy:'Gizlilik'},
  ru:{welcome:'Добро пожаловать в ConnectX 👋',choose:'Выберите язык:',profile:'Мой профиль',inbox:'Входящие',settings:'Настройки',support:'Поддержать ConnectX ⭐',share:'Ваша личная ссылка:',sent:'Сообщение отправлено ✨',received:'Вы получили новое сообщение',blocked:'Этот пользователь сейчас не может получать сообщения.',language:'Язык',anonymous:'Анонимные сообщения',direct:'Прямые сообщения',privacy:'Приватность'}
};
const t = (lang:string,key:string) => copy[lang]?.[key] || copy.en[key] || copy.ar[key] || key;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl,supabaseKey,{auth:{persistSession:false}}) : null;
const bot = token ? new Bot(token) : null;

async function getUser(id:number) {
  if (!supabase) return null;
  const {data} = await supabase.from('users').select('*').eq('telegram_id',id).maybeSingle();
  return data;
}
async function saveUser(id:number, lang?:string, username?:string) {
  if (!supabase) return;
  const values:any = {telegram_id:id, updated_at:new Date().toISOString()};
  if (lang) values.language=lang;
  if (username !== undefined) values.username=username;
  await supabase.from('users').upsert(values,{onConflict:'telegram_id'});
}
function languageKeyboard() {
  const kb = new InlineKeyboard();
  languages.forEach(([label,code],i)=>{ kb.text(label,`lang:${code}`); if(i%2===1) kb.row(); });
  return kb;
}
function homeKeyboard(lang:string) {
  return new InlineKeyboard()
    .text('💬 '+t(lang,'inbox'),'inbox').text('👤 '+t(lang,'profile'),'profile').row()
    .text('⚙️ '+t(lang,'settings'),'settings').text('⭐ '+t(lang,'support'),'donate').row()
    .text('🌐 '+t(lang,'language'),'change_language');
}
async function ensureUser(ctx:any, lang?:string) {
  const from=ctx.from;
  if(from) await saveUser(from.id,lang,from.username);
}
if (bot) {
  bot.command('start', async ctx => {
    if(!ctx.from) return;
    const payload=ctx.match?.trim();
    await ensureUser(ctx);
    if(payload?.startsWith('u_')){
      const recipient=Number(payload.slice(2));
      if(recipient && recipient!==ctx.from.id){
        await supabase?.from('message_sessions').upsert({sender_id:ctx.from.id,recipient_id:recipient},{onConflict:'sender_id'});
      }
    }
    const existing=await getUser(ctx.from.id);
    if(!existing?.language){
      await ctx.reply(t('en','choose'),{reply_markup:languageKeyboard()});
      return;
    }
    if(payload?.startsWith('u_')){
      const recipient=Number(payload.slice(2));
      if(recipient && recipient!==ctx.from.id){
        await ctx.reply('Send your message now. Text, photos, videos, voice notes, files and supported Telegram media are welcome. Use /stop to end this message session.');
        return;
      }
    }
    await ctx.reply(t(existing.language,'welcome'),{reply_markup:homeKeyboard(existing.language)});
  });
  bot.callbackQuery(/^lang:(.+)$/,async ctx=>{
    if(!ctx.from) return;
    const lang=ctx.match[1];
    await saveUser(ctx.from.id,lang,ctx.from.username);
    await ctx.answerCallbackQuery({text:'Language saved'});
    await ctx.editMessageText(t(lang,'welcome'),{reply_markup:homeKeyboard(lang)});
  });
  bot.callbackQuery('change_language',async ctx=>{
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(t('en','choose'),{reply_markup:languageKeyboard()});
  });
  bot.callbackQuery('profile',async ctx=>{
    const user=await getUser(ctx.from.id);
    const lang=user?.language||'en';
    const me=await bot.api.getMe();
    const link=`https://t.me/${me.username}?start=u_${ctx.from.id}`;
    await ctx.answerCallbackQuery();
    await ctx.reply(`${t(lang,'share')}\n${link}`,{reply_markup:new InlineKeyboard().text('📋 Share link','share_link').row().text('⬅️ Menu','home')});
  });
  bot.callbackQuery('share_link',async ctx=>{
    const me=await bot.api.getMe();
    const link=`https://t.me/${me.username}?start=u_${ctx.from.id}`;
    await ctx.answerCallbackQuery({text:'Copy or share your link'});
    await ctx.reply(link);
  });
  bot.callbackQuery('home',async ctx=>{
    const user=await getUser(ctx.from.id); const lang=user?.language||'en';
    await ctx.answerCallbackQuery(); await ctx.reply(t(lang,'welcome'),{reply_markup:homeKeyboard(lang)});
  });
  bot.callbackQuery('settings',async ctx=>{
    const user=await getUser(ctx.from.id); const lang=user?.language||'en';
    await ctx.answerCallbackQuery();
    await ctx.reply('⚙️ '+t(lang,'settings'),{reply_markup:new InlineKeyboard().text('🌐 '+t(lang,'language'),'change_language').row().text('⬅️ Menu','home')});
  });
  bot.callbackQuery(/^reply:(\d+)$/,async ctx=>{
    if(!ctx.from) return;
    if(!supabase) return ctx.answerCallbackQuery({text:'Storage is unavailable'});
    const recipient=Number(ctx.match[1]);
    await supabase.from('message_sessions').upsert({sender_id:ctx.from.id,recipient_id:recipient},{onConflict:'sender_id'});
    await ctx.answerCallbackQuery({text:'Reply mode enabled'});
    await ctx.reply('Send your reply now. Use /stop to finish.');
  });
  bot.command('stop',async ctx=>{
    if(!ctx.from) return;
    await supabase?.from('message_sessions').delete().eq('sender_id',ctx.from.id);
    await ctx.reply('Message session ended.');
  });
  bot.callbackQuery('inbox',async ctx=>{
    const user=await getUser(ctx.from.id); const lang=user?.language||'en';
    await ctx.answerCallbackQuery();
    await ctx.reply('📥 Inbox is ready. New messages will appear here.');
  });
  bot.callbackQuery('donate',async ctx=>{
    await ctx.answerCallbackQuery();
    await ctx.reply('⭐ Support ConnectX with Telegram Stars. Choose an amount:',{reply_markup:new InlineKeyboard().text('⭐ 10','stars:10').text('⭐ 50','stars:50').row().text('⭐ 100','stars:100').text('⭐ 250','stars:250')});
  });
  bot.callbackQuery(/^stars:(\d+)$/,async ctx=>{
    const amount=Number(ctx.match[1]);
    await ctx.answerCallbackQuery();
    await ctx.replyWithInvoice('Support ConnectX','Voluntary support for the ConnectX project','donation', 'XTR', [{label:`${amount} Telegram Stars`,amount}],{});
  });
  bot.on('pre_checkout_query',ctx=>ctx.answerPreCheckoutQuery(true));
  bot.on('message:successful_payment',async ctx=>{
    await ctx.reply('Thank you for supporting ConnectX! ⭐');
  });
  bot.on('message',async ctx=>{
    if(!ctx.from) return;
    const msg=ctx.message;
    if(msg.text?.startsWith('/')) return;
    const from=ctx.from.id;
    const sender=await getUser(from);
    if(!sender?.language){
      await ctx.reply(t('en','choose'),{reply_markup:languageKeyboard()}); return;
    }
    if(supabase){
      await supabase.from('inbox_messages').insert({sender_id:from,telegram_message_id:msg.message_id,content_type:Object.keys(msg).filter(k=>['text','photo','video','audio','voice','video_note','document','sticker','animation','contact','location','poll'].includes(k)).join(',')||'other'});
    }
    // A private deep-link sender is placed into a one-message target flow by the start payload.
    const state=await supabase?.from('message_sessions').select('recipient_id').eq('sender_id',from).maybeSingle();
    const recipient=state?.data?.recipient_id;
    if(recipient){
      try{
        await bot!.api.copyMessage(recipient,ctx.chat.id,msg.message_id);
        const owner=await getUser(recipient); const lang=owner?.language||'en';
        await bot!.api.sendMessage(recipient,'💌 '+t(lang,'received'),{reply_markup:new InlineKeyboard().text('↩️ Reply','reply:'+from)});
        await ctx.reply(t(sender.language,'sent'));
      }catch{
        await ctx.reply(t(sender.language,'blocked'));
      }
      return;
    }
    if(from===adminId){
      await ctx.reply('🛡 ConnectX Admin\nUse /admin to open developer tools.');
    } else {
      await ctx.reply('Open a personal link to send a message, or use /start to view your menu.');
    }
  });
  bot.command('admin',async ctx=>{
    if(!ctx.from) return;
    if(ctx.from.id!==adminId) return;
    const {count}=await supabase!.from('users').select('*',{count:'exact',head:true});
    await ctx.reply(`🛡 ConnectX Admin\nUsers: ${count??0}`,{reply_markup:new InlineKeyboard().text('📊 Refresh stats','admin_stats')});
  });
  bot.callbackQuery('admin_stats',async ctx=>{
    if(ctx.from.id!==adminId) return ctx.answerCallbackQuery({text:'Not authorized'});
    const {count}=await supabase!.from('users').select('*',{count:'exact',head:true});
    await ctx.answerCallbackQuery();
    await ctx.reply(`📊 Total users: ${count??0}`);
  });
}

export default async function handler(req:any,res:any) {
  if(req.method!=='POST') return res.status(405).json({ok:false,error:'Method not allowed'});
  if(!token||!bot) return res.status(500).json({ok:false,error:'BOT_TOKEN is not configured'});
  if(!supabase) return res.status(500).json({ok:false,error:'Supabase environment variables are not configured'});
  if(secret && req.headers['x-telegram-bot-api-secret-token']!==secret) return res.status(401).json({ok:false,error:'Unauthorized webhook'});
  try {
    const callback=webhookCallback(bot,'https');
    await callback(req,res);
  } catch(error) {
    console.error('ConnectX webhook error',error);
    if(!res.headersSent) res.status(200).json({ok:true});
  }
}
