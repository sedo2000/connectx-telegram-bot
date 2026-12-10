package botadmin

import (
 "context"
 "encoding/json"
 "fmt"
 "strconv"
 "strings"
 "time"
 "github.com/sedo2000/connectx-telegram-bot/pkg/blueberry"
)
type btn struct{Text string `json:"text"`;Data string `json:"callback_data,omitempty"`;URL string `json:"url,omitempty"`;Copy *copyData `json:"copy_text,omitempty"`}
type copyData struct{Text string `json:"text"`}
type markup struct{Rows [][]btn `json:"inline_keyboard"`}
func kb(rows ...[]btn)markup{return markup{rows}}
func b(s,d string)btn{return btn{Text:s,Data:d}}
func idq(id int64)string{return strconv.FormatInt(id,10)}
func send(c context.Context,t *blueberry.Telegram,id int64,s string,k any){if _,e:=t.Send(c,id,s,k);e!=nil{fmt.Println(e)}}
func admin()markup{return kb([]btn{b("📊 الإحصائيات","admin:stats"),b("📥 الرسائل","admin:inbox")},[]btn{b("👥 المستخدمون","admin:users"),b("⚠️ البلاغات","admin:reports")},[]btn{b("🚫 المحظورون","admin:blocked"),b("🔇 المكتومون","admin:muted")},[]btn{b("⛔ حظر مستخدم","admin:block"),b("🔊 إلغاء حظر","admin:unblock")},[]btn{b("🔇 كتم مستخدم","admin:mute"),b("🔔 إلغاء كتم","admin:unmute")},[]btn{b("🧹 مسح المحظورين","admin:clearblocked"),b("🧹 مسح المكتومين","admin:clearmuted")},[]btn{b("✏️ تعديل الترحيب","admin:setwelcome"),b("♻️ إعادة الترحيب","admin:resetwelcome")},[]btn{b("🧠 الأسئلة والتحديات","admin:questions")},[]btn{b("⚙️ الإعدادات","admin:settings")})}


func HandleAdmin(c context.Context,cfg blueberry.Config,d *blueberry.DB,t *blueberry.Telegram,user,chat int64,data string){
 action:=strings.TrimPrefix(data,"admin:")
 switch {
 case action=="stats"||action=="users":
  var users []map[string]any;var msgs []map[string]any;var reports []map[string]any;var banned []map[string]any
  _=d.Select(c,"users","select=telegram_id&limit=1000",&users)
  _=d.Select(c,"inbox_messages","select=id&limit=1000",&msgs)
  _=d.Select(c,"message_reports","select=id&status=eq.open&limit=1000",&reports)
  _=d.Select(c,"users","select=telegram_id&is_blocked=eq.true&limit=1000",&banned)
  send(c,t,chat,fmt.Sprintf("🫐 إحصائيات Blueberry\n\n👥 المستخدمون: %d\n✉️ الرسائل المستلمة: %d\n⚠️ البلاغات المفتوحة: %d\n🚫 المحظورون: %d",len(users),len(msgs),len(reports),len(banned)),admin())
 case action=="inbox":
  var rows []struct{Sender int64 `json:"sender_id"`;Kind string `json:"content_type"`;Created string `json:"created_at"`;Anon bool `json:"is_anonymous"`}
  e:=d.Select(c,"inbox_messages","select=sender_id,content_type,created_at,is_anonymous&recipient_id=eq."+idq(cfg.AdminID)+"&order=created_at.desc&limit=15",&rows)
  if e!=nil{send(c,t,chat,"تعذر تحميل صندوق الوارد.",nil);return};if len(rows)==0{send(c,t,chat,"📥 لا توجد رسائل واردة حالياً.",nil);return}
  for _,x:=range rows{label:="مستخدم";if x.Anon{label="مرسل مجهول"}else{var us []struct{Username string `json:"username"`;Name string `json:"first_name"`};_ = d.Select(c,"users","select=username,first_name&telegram_id=eq."+idq(x.Sender)+"&limit=1",&us);if len(us)>0{label=us[0].Name;if us[0].Username!=""{label="@"+us[0].Username}}};send(c,t,chat,fmt.Sprintf("💌 %s · %s · %s",label,x.Kind,x.Created),kb([]btn{b("↩️ رد","reply:"+idq(x.Sender)),b("🚫 حظر","block:"+idq(x.Sender))},[]btn{b("⚠️ إبلاغ","report:"+idq(x.Sender))}))}
 case action=="reports":
  var rows []struct{ID int64 `json:"id"`;Reporter int64 `json:"reporter_id"`;Reported int64 `json:"reported_id"`;Reason string `json:"reason"`}
  _=d.Select(c,"message_reports","select=id,reporter_id,reported_id,reason&status=eq.open&order=created_at.desc&limit=20",&rows)
  if len(rows)==0{send(c,t,chat,"لا توجد بلاغات مفتوحة.",nil);return};for _,x:=range rows{send(c,t,chat,fmt.Sprintf("⚠️ بلاغ #%d\nالمبلّغ: %d\nالمبلّغ عنه: %d\nالسبب: %s\n/resolve %d",x.ID,x.Reporter,x.Reported,x.Reason,x.ID),nil)}
 case action=="blocked"||action=="muted":
  table,col:="blocked_users","blocked_id";if action=="muted"{table,col="muted_users","muted_id"}
  var rows []map[string]any;_ = d.Select(c,table,"select="+col+"&owner_id=eq."+idq(cfg.AdminID)+"&limit=50",&rows)
  if len(rows)==0{send(c,t,chat,"القائمة فارغة.",nil);return};for _,x:=range rows{target:=fmt.Sprint(x[col]);cmd:="unblock";label:="🚫 محظور";if action=="muted"{cmd="unmute";label="🔇 مكتوم"};send(c,t,chat,label+": "+target,kb([]btn{b("إلغاء",cmd+":"+target)}))}
 case action=="block"||action=="unblock"||action=="mute"||action=="unmute":
  _=d.Upsert(c,"admin_action_sessions","on_conflict=admin_id",map[string]any{"admin_id":cfg.AdminID,"action":action,"expires_at":time.Now().Add(5*time.Minute).UTC().Format(time.RFC3339)})
  prompts:=map[string]string{"block":"أرسل ID المستخدم الذي تريد حظره:","unblock":"أرسل ID المستخدم لإلغاء حظره:","mute":"أرسل ID المستخدم الذي تريد كتمه:","unmute":"أرسل ID المستخدم لإلغاء كتمه:"}
  send(c,t,chat,prompts[action],nil)
 case action=="clearblocked"||action=="clearmuted":
  table:="blocked_users";if action=="clearmuted"{table="muted_users"};e:=d.Delete(c,table,"owner_id=eq."+idq(cfg.AdminID));if e!=nil{send(c,t,chat,"تعذر مسح القائمة.",nil)}else{send(c,t,chat,"تم مسح القائمة بنجاح.",nil)}
 case action=="setwelcome":
  _=d.Upsert(c,"welcome_editors","on_conflict=user_id",map[string]any{"user_id":cfg.AdminID,"owner_id":0,"expires_at":time.Now().Add(10*time.Minute).UTC().Format(time.RFC3339)})
  send(c,t,chat,"أرسل محتوى الترحيب الآن: نص أو صورة أو فيديو أو GIF أو صوت أو ملف أو ملصق. /cancel للإلغاء.",nil)
 case action=="resetwelcome":
  e:=d.Delete(c,"welcome_settings","owner_id=eq.0");if e!=nil{send(c,t,chat,"تعذر إعادة الترحيب.",nil)}else{send(c,t,chat,"تمت إعادة الترحيب الافتراضي.",nil)}
 case action=="settings":
  send(c,t,chat,"⚙️ إعدادات Blueberry",kb([]btn{b("🛡️ الحماية","admin:security")},[]btn{b("💬 الرسائل","admin:messages")},[]btn{b("👋 الترحيب","admin:welcome")},[]btn{b("⬅️ لوحة المطور","admin:back")}))
 case action=="welcome":
  send(c,t,chat,"👋 إعدادات الترحيب",kb([]btn{b("✏️ تعديل الترحيب","admin:setwelcome")},[]btn{b("♻️ إعادة الافتراضي","admin:resetwelcome")},[]btn{b("⬅️ رجوع","admin:settings")}))
 case action=="questions":
  send(c,t,chat,"🧠 إدارة الأسئلة والتحديات",kb([]btn{b("➕ إضافة سؤال","admin:add_question")},[]btn{b("➕ إضافة تحدٍ","admin:add_challenge")},[]btn{b("📚 عرض الكل","admin:list_questions")},[]btn{b("❓ حذف سؤال","admin:list_question_only"),b("🎯 حذف تحدٍ","admin:list_challenge_only")},[]btn{b("⬅️ رجوع","admin:back")}))
 case action=="list_questions"||action=="list_question_only"||action=="list_challenge_only":
  q:="select=id,kind,body&active=eq.true&order=created_at.desc&limit=30";if action=="list_question_only"{q+="&kind=eq.question"};if action=="list_challenge_only"{q+="&kind=eq.challenge"}
  var rows []struct{ID int64 `json:"id"`;Kind string `json:"kind"`;Body string `json:"body"`};_ = d.Select(c,"blueberry_questions",q,&rows)
  if len(rows)==0{send(c,t,chat,"لا يوجد محتوى في هذه القائمة.",kb([]btn{b("⬅️ رجوع","admin:questions")}));return}
  for _,x:=range rows{send(c,t,chat,x.Body,kb([]btn{b("🗑️ حذف",fmt.Sprintf("admin:delete_content:%d",x.ID))},[]btn{b("⬅️ رجوع","admin:questions")}))}
 case strings.HasPrefix(action,"delete_content:"):
  id,_:=strconv.ParseInt(strings.TrimPrefix(action,"delete_content:"),10,64);if id<=0{send(c,t,chat,"معرّف غير صالح.",nil);return};e:=d.Update(c,"blueberry_questions","id=eq."+idq(id),map[string]any{"active":false});if e!=nil{send(c,t,chat,"تعذر حذف المحتوى.",nil)}else{send(c,t,chat,"🗑️ تم حذف المحتوى.",kb([]btn{b("⬅️ إدارة الأسئلة","admin:questions")}))}
 case action=="back":send(c,t,chat,"🫐 لوحة مطور Blueberry",admin())
 case action=="security"||action=="messages"||action=="notifications":send(c,t,chat,"هذا القسم متاح من لوحة المطور.",admin())
 default:send(c,t,chat,"إدارة Blueberry",admin())
 }
}

func HandleAdminText(c context.Context,cfg blueberry.Config,d *blueberry.DB,t *blueberry.Telegram,m *blueberry.Message)bool{
 if m.From==nil||m.From.ID!=cfg.AdminID{return false}
 text:=strings.TrimSpace(m.Text)
 if text=="/setwelcome"{_ = d.Upsert(c,"welcome_editors","on_conflict=user_id",map[string]any{"user_id":cfg.AdminID,"owner_id":0,"expires_at":time.Now().Add(10*time.Minute).UTC().Format(time.RFC3339)});send(c,t,m.Chat.ID,"أرسل محتوى الترحيب الآن. /cancel للإلغاء.",nil);return true}
 if text=="/resetwelcome"{e:=d.Delete(c,"welcome_settings","owner_id=eq.0");if e!=nil{send(c,t,m.Chat.ID,"تعذر إعادة الترحيب.",nil)}else{send(c,t,m.Chat.ID,"تمت إعادة الترحيب الافتراضي.",nil)};return true}
 if strings.HasPrefix(text,"/ban ")||strings.HasPrefix(text,"/unban "){
  p:=strings.Fields(text);if len(p)!=2{return true};target,e:=strconv.ParseInt(p[1],10,64);if e!=nil||target<=0||target==cfg.AdminID{send(c,t,m.Chat.ID,"أرسل ID صحيحاً.",nil);return true};blocked:=p[0]=="/ban";e=d.Update(c,"users","telegram_id=eq."+idq(target),map[string]any{"is_blocked":blocked});if blocked{_ = d.Delete(c,"message_sessions","sender_id=eq."+idq(target));_ = d.Delete(c,"message_sessions","recipient_id=eq."+idq(target))};if e!=nil{send(c,t,m.Chat.ID,"تعذر تنفيذ الإجراء.",nil)}else if blocked{send(c,t,m.Chat.ID,"تم حظر المستخدم "+idq(target)+".",nil)}else{send(c,t,m.Chat.ID,"تم إلغاء حظر المستخدم "+idq(target)+".",nil)};return true
 }
 if text=="/reports"{HandleAdmin(c,cfg,d,t,m.From.ID,m.Chat.ID,"admin:reports");return true}
 if strings.HasPrefix(text,"/resolve "){p:=strings.Fields(text);if len(p)==2{id,e:=strconv.ParseInt(p[1],10,64);if e==nil&&id>0{e=d.Update(c,"message_reports","id=eq."+idq(id),map[string]any{"status":"resolved"});if e==nil{send(c,t,m.Chat.ID,"تم إغلاق البلاغ #"+idq(id)+".",nil)}else{send(c,t,m.Chat.ID,"تعذر تحديث البلاغ.",nil)}}};return true}
 var actionRows []struct{Action string `json:"action"`;Expires string `json:"expires_at"`}
 _=d.Select(c,"admin_action_sessions","select=action,expires_at&admin_id=eq."+idq(cfg.AdminID)+"&limit=1",&actionRows)
 if len(actionRows)>0{
  expiry,_:=time.Parse(time.RFC3339,actionRows[0].Expires);if time.Now().After(expiry){_ = d.Delete(c,"admin_action_sessions","admin_id=eq."+idq(cfg.AdminID));return false}
  target,e:=strconv.ParseInt(text,10,64);if e!=nil||target<=0||target==cfg.AdminID{send(c,t,m.Chat.ID,"أرسل رقم ID صحيحاً فقط.",nil);return true}
  a:=actionRows[0].Action;table:="blocked_users";col:="blocked_id";if a=="mute"||a=="unmute"{table="muted_users";col="muted_id"}
  if a=="block"||a=="mute"{e=d.Upsert(c,table,"on_conflict=owner_id,"+col,map[string]any{"owner_id":cfg.AdminID,col:target})}else{e=d.Delete(c,table,"owner_id=eq."+idq(cfg.AdminID)+"&"+col+"=eq."+idq(target))}
  _=d.Delete(c,"admin_action_sessions","admin_id=eq."+idq(cfg.AdminID))
  if e!=nil{send(c,t,m.Chat.ID,"تعذر تنفيذ الإجراء.",nil)}else{labels:=map[string]string{"block":"🚫 تم حظر المستخدم من مراسلة المالك.","unblock":"🔓 تم إلغاء الحظر.","mute":"🔇 تم كتم المستخدم.","unmute":"🔔 تم إلغاء الكتم."};send(c,t,m.Chat.ID,labels[a],nil)};return true
 }
 var editors []struct{Owner int64 `json:"owner_id"`;Expires string `json:"expires_at"`}
 _=d.Select(c,"welcome_editors","select=owner_id,expires_at&user_id=eq."+idq(cfg.AdminID)+"&limit=1",&editors)
 if len(editors)>0{
  exp,_:=time.Parse(time.RFC3339,editors[0].Expires);if time.Now().After(exp){_ = d.Delete(c,"welcome_editors","user_id=eq."+idq(cfg.AdminID));return false}
  msgText:=m.Text;if msgText==""{msgText=m.Caption};mediaType,fileID:=welcomeMedia(*m)
  row:=map[string]any{"owner_id":editors[0].Owner,"message_text":nil,"media_type":nil,"file_id":nil,"caption":nil,"updated_at":time.Now().UTC().Format(time.RFC3339)}
  if msgText!=""{row["message_text"]=msgText};if m.Caption!=""{row["caption"]=m.Caption};if mediaType!=""{row["media_type"]=mediaType;row["file_id"]=fileID}
  e:=d.Upsert(c,"welcome_settings","on_conflict=owner_id",row);_ = d.Delete(c,"welcome_editors","user_id=eq."+idq(cfg.AdminID));if e!=nil{send(c,t,m.Chat.ID,"تعذر حفظ الترحيب.",nil)}else{send(c,t,m.Chat.ID,"✅ تم حفظ رسالة الترحيب.",nil)};return true
 }
 return false
}

func welcomeMedia(m blueberry.Message)(string,string){
 if len(m.Photo)>0{var v struct{FileID string `json:"file_id"`};_ = json.Unmarshal(m.Photo[len(m.Photo)-1],&v);return "photo",v.FileID}
 for _,x:=range []struct{kind string;raw json.RawMessage}{{"video",m.Video},{"animation",m.Animation},{"document",m.Document},{"audio",m.Audio},{"voice",m.Voice},{"video_note",m.VideoNote},{"sticker",m.Sticker}}{if len(x.raw)>0{var v struct{FileID string `json:"file_id"`};_ = json.Unmarshal(x.raw,&v);return x.kind,v.FileID}}
 return "",""
}
func SendWelcome(c context.Context,d *blueberry.DB,t *blueberry.Telegram,chat,owner int64){
 var rows []struct{Text string `json:"message_text"`;Caption string `json:"caption"`;Kind string `json:"media_type"`;FileID string `json:"file_id"`}
 _=d.Select(c,"welcome_settings","select=message_text,caption,media_type,file_id&owner_id=eq."+idq(owner)+"&limit=1",&rows)
 if len(rows)==0&&owner!=0{_=d.Select(c,"welcome_settings","select=message_text,caption,media_type,file_id&owner_id=eq.0&limit=1",&rows)}
 if len(rows)==0{send(c,t,chat,"أهلاً بك في Blueberry! 👋",nil);return}
 x:=rows[0];method:="";field:="";switch x.Kind{case "photo":method="sendPhoto";field="photo";case "video":method="sendVideo";field="video";case "animation":method="sendAnimation";field="animation";case "document":method="sendDocument";field="document";case "audio":method="sendAudio";field="audio";case "voice":method="sendVoice";field="voice";case "video_note":method="sendVideoNote";field="video_note";case "sticker":method="sendSticker";field="sticker"}
 if method!=""&&x.FileID!=""{p:=map[string]any{"chat_id":chat,field:x.FileID};if x.Caption!=""&&field!="video_note"&&field!="sticker"{p["caption"]=x.Caption};if e:=t.Call(c,method,p,nil);e!=nil{send(c,t,chat,x.Text,nil)}}else{msg:=x.Text;if msg==""{msg=x.Caption};if msg!=""{send(c,t,chat,msg,nil)}}
}
