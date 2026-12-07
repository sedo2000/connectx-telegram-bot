import { createClient } from '@supabase/supabase-js';

const token=process.env.BOT_TOKEN;
const supabaseUrl=process.env.SUPABASE_URL;
const supabaseKey=process.env.SUPABASE_SERVICE_ROLE_KEY;
const cronSecret=process.env.CRON_SECRET;

export default async function handler(req:any,res:any){
  const respond=(status:number,body:Record<string,unknown>)=>{
    res.statusCode=status;
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.end(JSON.stringify(body));
  };
  if(req.method!=='GET') return respond(405,{ok:false});
  if(!cronSecret || req.headers.authorization!=='Bearer '+cronSecret) return respond(401,{ok:false});
  if(!token || !supabaseUrl || !supabaseKey) return respond(500,{ok:false,error:'Missing configuration'});
  const db=createClient(supabaseUrl,supabaseKey,{auth:{persistSession:false}});
  const {data:jobs,error}=await db.from('message_cleanup_jobs').select('id,chat_id,message_id').lte('delete_after',new Date().toISOString()).order('delete_after',{ascending:true}).limit(100);
  if(error){console.error('cleanup query',error.message);return respond(500,{ok:false});}
  let deleted=0;
  for(const job of jobs||[]){
    try{
      const response=await fetch('https://api.telegram.org/bot'+token+'/deleteMessage',{
        method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify({chat_id:job.chat_id,message_id:job.message_id})
      });
      const payload:any=await response.json();
      if(!payload.ok) console.warn('Telegram cleanup skipped',job.id,payload.description);
      else deleted++;
      await db.from('message_cleanup_jobs').delete().eq('id',job.id);
    }catch(error){console.error('cleanup job failed',job.id,error);}
  }
  return respond(200,{ok:true,processed:(jobs||[]).length,deleted});
}
