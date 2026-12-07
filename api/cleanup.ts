import { createClient } from '@supabase/supabase-js';

const token=process.env.BOT_TOKEN;
const supabaseUrl=process.env.SUPABASE_URL;
const supabaseKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
const cronSecret=process.env.CRON_SECRET; // Set in Vercel production and preview environments.

export default async function handler(req:any,res:any){
  if(req.method!=='GET'){res.status(405).json({ok:false});return;}
  if(!cronSecret || req.headers.authorization!=='Bearer '+cronSecret){res.status(401).json({ok:false});return;}
  if(!token || !supabaseUrl || !supabaseKey){res.status(500).json({ok:false,error:'Missing configuration'});return;}
  const db=createClient(supabaseUrl,supabaseKey,{auth:{persistSession:false}});
  const {data:jobs,error}=await db.from('message_cleanup_jobs').select('id,chat_id,message_id').lte('delete_after',new Date().toISOString()).order('delete_after',{ascending:true}).limit(100);
  if(error){console.error('cleanup query',error.message);res.status(500).json({ok:false});return;}
  let deleted=0;
  for(const job of jobs||[]){
    try{
      const response=await fetch('https://api.telegram.org/bot'+token+'/deleteMessage',{
        method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({chat_id:job.chat_id,message_id:job.message_id})
      });
      const payload:any=await response.json();
      // Remove the job even if Telegram says the message is already gone or too old.
      if(!payload.ok) console.warn('Telegram cleanup skipped',job.id,payload.description);
      else deleted++;
      await db.from('message_cleanup_jobs').delete().eq('id',job.id);
    }catch(error){console.error('cleanup job failed',job.id,error);}
  }
  res.status(200).json({ok:true,processed:(jobs||[]).length,deleted});
}
