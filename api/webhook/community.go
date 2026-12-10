package handler

import (
 "context"
 "fmt"
 "strconv"
 "strings"
 "time"
 "github.com/sedo2000/connectx-telegram-bot/pkg/blueberry"
)

type communitySession struct { UserID int64 `json:"user_id"`; Action string `json:"action"`; PostID int64 `json:"post_id"`; Expires time.Time `json:"expires_at"` }
type communityPost struct { ID int64 `json:"id"`; Kind string `json:"kind"`; Body string `json:"body"`; CreatedAt time.Time `json:"created_at"` }
type pollOption struct { ID int64 `json:"id"`; Label string `json:"label"` }
type pollRow struct { ID int64 `json:"id"`; PostID int64 `json:"post_id"` }

func communityMenu(admin bool) keyboard {
 rows:=[][]button{
  {styled("❓ سؤال اليوم","community:question","primary"),styled("🗳 استطلاعات الرأي","community:polls","success")},
  {styled("🕶 الاعترافات","community:confessions","primary"),styled("🏆 التحديات","community:challenges","success")},
  {styled("⬅️ القائمة الرئيسية","home","primary")},
 }
 if admin { rows=append(rows,[]button{styled("➕ نشر سؤال","community:create_question","success"),styled("➕ إنشاء تصويت","community:create_poll","success")},[]button{styled("➕ نشر تحدي","community:create_challenge","success")},[]button{styled("🛡 مراجعة الاعترافات","community:review_confessions","primary")}) }
 return keys(rows...)
}
func communitySessionGet(ctx context.Context,db *blueberry.DB,id int64)(*communitySession,error){
 var rows []communitySession
 e:=db.Select(ctx,"community_sessions","select=user_id,action,post_id,expires_at&user_id=eq."+idstr(id)+"&limit=1",&rows)
 if e!=nil||len(rows)==0{return nil,e};return &rows[0],nil
}
func communitySessionSet(ctx context.Context,db *blueberry.DB,id int64,action string,post int64){
 _=db.Upsert(ctx,"community_sessions","on_conflict=user_id",map[string]any{"user_id":id,"action":action,"post_id":post,"expires_at":time.Now().Add(30*time.Minute).UTC().Format(time.RFC3339)})
}
func communitySessionClear(ctx context.Context,db *blueberry.DB,id int64){_=db.Delete(ctx,"community_sessions","user_id=eq."+idstr(id))}
func communityInsertPost(ctx context.Context,db *blueberry.DB,kind,body string,owner int64)(int64,error){
 var rows []communityPost
 active:=kind!="confession"
 e:=db.Insert(ctx,"community_posts",map[string]any{"kind":kind,"body":body,"created_by":owner,"active":active},&rows)
 if e!=nil||len(rows)==0{return 0,e};return rows[0].ID,nil
}
func communityCallback(ctx context.Context,cfg blueberry.Config,db *blueberry.DB,tg *blueberry.Telegram,q *blueberry.Callback) bool {
 if q==nil||q.Message==nil||!strings.HasPrefix(q.Data,"community:"){return false}
 user:=q.From.ID;chat:=q.Message.Chat.ID;data:=strings.TrimPrefix(q.Data,"community:")
 _=tg.Answer(ctx,q.ID,"")
 _=tg.Delete(ctx,chat,q.Message.MessageID)
 switch {
 case data=="menu":
  send(ctx,tg,chat,"🌐 مجتمع ConnectX\nاختر القسم الذي تريد استكشافه:",communityMenu(user==cfg.AdminID))
 case data=="question":
  var rows []communityPost
  e:=db.Select(ctx,"community_posts","select=id,kind,body,created_at&kind=eq.daily_question&active=eq.true&order=created_at.desc&limit=1",&rows)
  if e!=nil||len(rows)==0{send(ctx,tg,chat,"لا يوجد سؤال اليوم حالياً.",communityMenu(user==cfg.AdminID));return true}
  p:=rows[0];communitySessionSet(ctx,db,user,"reply_question",p.ID)
  send(ctx,tg,chat,"❓ سؤال اليوم\n\n"+p.Body+"\n\nاكتب إجابتك هنا:",keys([]button{styled("⬅️ رجوع","community:menu","primary")}))
 case data=="confessions":
  var feed []communityPost
  if db.Select(ctx,"community_posts","select=id,kind,body,created_at&kind=eq.confession&active=eq.true&order=created_at.desc&limit=5",&feed)==nil { for _,p:=range feed { send(ctx,tg,chat,"🕶 اعتراف مجهول\n\n"+p.Body,nil) } }
  communitySessionSet(ctx,db,user,"send_confession",0)
  send(ctx,tg,chat,"🕶 مساحة الاعترافات\nاكتب اعترافك، وسيصل إلى Blue للمراجعة قبل نشره. لا تُعرض هويتك في محتوى الاعتراف.",keys([]button{styled("⬅️ رجوع","community:menu","primary")}))
 case data=="polls":
  var rows []communityPost
  e:=db.Select(ctx,"community_posts","select=id,kind,body,created_at&kind=eq.poll&active=eq.true&order=created_at.desc&limit=5",&rows)
  if e!=nil||len(rows)==0{send(ctx,tg,chat,"لا توجد استطلاعات نشطة حالياً.",communityMenu(user==cfg.AdminID));return true}
  for _,p:=range rows {
   var polls []pollRow
   if db.Select(ctx,"community_polls","select=id,post_id&post_id=eq."+idstr(p.ID)+"&limit=1",&polls)!=nil||len(polls)==0{continue}
   var opts []pollOption
   if db.Select(ctx,"community_poll_options","select=id,label&poll_id=eq."+idstr(polls[0].ID)+"&order=id.asc",&opts)!=nil{continue}
   rowsBtn:=[][]button{}
   for _,o:=range opts { rowsBtn=append(rowsBtn,[]button{btn(o.Label,"community:vote:"+idstr(polls[0].ID)+":"+idstr(o.ID))}) }
   send(ctx,tg,chat,"🗳 "+p.Body,keys(rowsBtn...))
  }
 case data=="challenges":
  var rows []communityPost
  e:=db.Select(ctx,"community_posts","select=id,kind,body,created_at&kind=eq.challenge&active=eq.true&order=created_at.desc&limit=10",&rows)
  if e!=nil||len(rows)==0{send(ctx,tg,chat,"لا توجد تحديات حالياً.",communityMenu(user==cfg.AdminID));return true}
  for _,p:=range rows{send(ctx,tg,chat,"🏆 تحدي المجتمع\n\n"+p.Body,nil)}
  send(ctx,tg,chat,"هذه هي التحديات المنشورة.",communityMenu(user==cfg.AdminID))
 case data=="review_confessions":
  if user!=cfg.AdminID{send(ctx,tg,chat,"هذا الخيار متاح لـ Blue فقط.",communityMenu(false));return true}
  var pending []communityPost
  if db.Select(ctx,"community_posts","select=id,kind,body,created_at&kind=eq.confession&active=eq.false&order=created_at.asc&limit=10",&pending)!=nil||len(pending)==0{send(ctx,tg,chat,"لا توجد اعترافات بانتظار المراجعة.",communityMenu(true));return true}
  for _,p:=range pending{send(ctx,tg,chat,"🛡 اعتراف للمراجعة\n\n"+p.Body,keys([]button{styled("نشر","community:approve:"+idstr(p.ID),"success"),styled("رفض","community:reject:"+idstr(p.ID),"danger")}))}
case strings.HasPrefix(data,"approve:")||strings.HasPrefix(data,"reject:"):
  if user!=cfg.AdminID{send(ctx,tg,chat,"غير مصرح.",communityMenu(false));return true}
  parts:=strings.Split(data,":");if len(parts)!=2{send(ctx,tg,chat,"طلب غير صالح.",communityMenu(true));return true}
  postID,err:=strconv.ParseInt(parts[1],10,64);if err!=nil{send(ctx,tg,chat,"طلب غير صالح.",communityMenu(true));return true}
  if parts[0]=="approve"{err=db.Update(ctx,"community_posts","id=eq."+idstr(postID),map[string]any{"active":true})}else{err=db.Delete(ctx,"community_posts","id=eq."+idstr(postID))}
  if err!=nil{send(ctx,tg,chat,"تعذر تنفيذ المراجعة.",communityMenu(true))}else{send(ctx,tg,chat,"تمت معالجة الاعتراف.",communityMenu(true))}
  return true
 case data=="create_question"||data=="create_challenge"||data=="create_poll":
  if user!=cfg.AdminID{send(ctx,tg,chat,"هذا الخيار متاح لـ Blue فقط.",communityMenu(false));return true}
  action:=map[string]string{"create_question":"create_question","create_challenge":"create_challenge","create_poll":"create_poll"}[data]
  communitySessionSet(ctx,db,user,action,0)
  prompt:="أرسل نص السؤال الآن."
  if action=="create_challenge"{prompt="أرسل وصف التحدي الآن."}
  if action=="create_poll"{prompt="أرسل التصويت بهذا التنسيق:\nالسؤال | الخيار الأول | الخيار الثاني | خيار ثالث"}
  send(ctx,tg,chat,prompt,keys([]button{styled("⬅️ إلغاء","community:menu","danger")}))
 case strings.HasPrefix(data,"vote:"):
  parts:=strings.Split(data,":");if len(parts)!=3{send(ctx,tg,chat,"تعذر تسجيل التصويت.",communityMenu(user==cfg.AdminID));return true}
  pollID,_:=strconv.ParseInt(parts[1],10,64);optionID,_:=strconv.ParseInt(parts[2],10,64)
  var opts []pollOption
  if db.Select(ctx,"community_poll_options","select=id,label&poll_id=eq."+idstr(pollID)+"&id=eq."+idstr(optionID)+"&limit=1",&opts)!=nil||len(opts)==0{send(ctx,tg,chat,"خيار التصويت غير صالح.",communityMenu(user==cfg.AdminID));return true}
  // One vote per poll: replace any previous selection atomically from the bot's server-side flow.
  _=db.Delete(ctx,"community_poll_votes","poll_id=eq."+idstr(pollID)+"&user_id=eq."+idstr(user))
  e:=db.Insert(ctx,"community_poll_votes",map[string]any{"poll_id":pollID,"option_id":optionID,"user_id":user},nil)
  if e!=nil{send(ctx,tg,chat,"لم نتمكن من تسجيل صوتك. حاول مرة أخرى.",communityMenu(user==cfg.AdminID))}else{send(ctx,tg,chat,"✅ تم تسجيل تصويتك: "+opts[0].Label,communityMenu(user==cfg.AdminID))}
 default:
  send(ctx,tg,chat,"القسم المطلوب غير متاح.",communityMenu(user==cfg.AdminID))
 }
 return true
}
func communityMessage(ctx context.Context,cfg blueberry.Config,db *blueberry.DB,tg *blueberry.Telegram,m *blueberry.Message) bool {
 if m==nil||m.From==nil{return false}
 s,e:=communitySessionGet(ctx,db,m.From.ID);if e!=nil||s==nil||time.Now().After(s.Expires){return false}
 body:=strings.TrimSpace(m.Text);if body==""{send(ctx,tg,m.Chat.ID,"أرسل النص كتابةً لإكمال هذه الخطوة.",nil);return true}
 switch s.Action {
 case "reply_question":
  e=db.Insert(ctx,"community_replies",map[string]any{"post_id":s.PostID,"user_id":m.From.ID,"body":body,"anonymous":true},nil)
  if e!=nil{send(ctx,tg,m.Chat.ID,"تعذر حفظ إجابتك. حاول مرة أخرى.",nil)}else{send(ctx,tg,m.Chat.ID,"✅ وصلت إجابتك إلى مساحة سؤال اليوم.",communityMenu(m.From.ID==cfg.AdminID))}
 case "send_confession":
  _,e=communityInsertPost(ctx,db,"confession",body,m.From.ID)
  if e!=nil{send(ctx,tg,m.Chat.ID,"تعذر إرسال الاعتراف. حاول مرة أخرى.",nil)}else{send(ctx,tg,m.Chat.ID,"✅ وصل اعترافك إلى Blue للمراجعة. لم يُنشر تلقائياً.",communityMenu(m.From.ID==cfg.AdminID))}
 case "create_question","create_challenge":
  if m.From.ID!=cfg.AdminID{communitySessionClear(ctx,db,m.From.ID);send(ctx,tg,m.Chat.ID,"غير مصرح.",home());return true}
  kind:="daily_question";if s.Action=="create_challenge"{kind="challenge"}
  _,e=communityInsertPost(ctx,db,kind,body,cfg.AdminID)
  if e!=nil{send(ctx,tg,m.Chat.ID,"تعذر النشر. تحقق من قاعدة البيانات ثم أعد المحاولة.",communityMenu(true))}else{send(ctx,tg,m.Chat.ID,"✅ تم نشر المحتوى في المجتمع.",communityMenu(true))}
 case "create_poll":
  if m.From.ID!=cfg.AdminID{communitySessionClear(ctx,db,m.From.ID);send(ctx,tg,m.Chat.ID,"غير مصرح.",home());return true}
  parts:=strings.Split(body,"|");for i:=range parts{parts[i]=strings.TrimSpace(parts[i])}
  if len(parts)<3{send(ctx,tg,m.Chat.ID,"التنسيق غير صحيح. أرسل السؤال وخيارين على الأقل مفصولين بعلامة |.",nil);return true}
  postID,err:=communityInsertPost(ctx,db,"poll",parts[0],cfg.AdminID)
  if err==nil {
   var polls []pollRow
   err=db.Insert(ctx,"community_polls",map[string]any{"post_id":postID},&polls)
   if err==nil&&len(polls)>0 {for _,label:=range parts[1:] {if label!="" {err=db.Insert(ctx,"community_poll_options",map[string]any{"poll_id":polls[0].ID,"label":label},nil);if err!=nil{break}}}}
  }
  if err!=nil{send(ctx,tg,m.Chat.ID,"تعذر إنشاء التصويت. راجع الخيارات وحاول مرة أخرى.",communityMenu(true))}else{send(ctx,tg,m.Chat.ID,"✅ تم إنشاء التصويت ونشره.",communityMenu(true))}
 default:
  send(ctx,tg,m.Chat.ID,"انتهت هذه العملية. افتح قسم المجتمع مجدداً.",communityMenu(m.From.ID==cfg.AdminID))
 }
 communitySessionClear(ctx,db,m.From.ID)
 return true
}
var _ = fmt.Sprintf
