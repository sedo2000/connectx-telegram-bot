package handler

import (
 "context"
 "encoding/json"
 "fmt"
 "net/http"
 "strconv"
 "strings"
 "time"

 "github.com/sedo2000/connectx-telegram-bot/pkg/blueberry"
)

type button struct { Text string `json:"text"`; Data string `json:"callback_data,omitempty"`; Style string `json:"style,omitempty"` }
type keyboard struct { Rows [][]button `json:"inline_keyboard"` }
func btn(text,data string) button { return button{Text:text,Data:data} }
func styled(text,data,style string) button { return button{Text:text,Data:data,Style:style} }
func keys(rows ...[]button) keyboard { return keyboard{Rows:rows} }
func send(ctx context.Context,tg *blueberry.Telegram,chat int64,text string,kb any) { if _,e:=tg.Send(ctx,chat,text,kb);e!=nil { fmt.Println("send:",e) } }
func sendTracked(ctx context.Context,tg *blueberry.Telegram,db *blueberry.DB,user,chat int64,text string,kb any) {
 m,e:=tg.Send(ctx,chat,text,kb); if e!=nil { fmt.Println("send:",e); return }
 _ = db.Update(ctx,"blue_contact_sessions","user_id=eq."+idstr(user),map[string]any{"ui_message_id":m.MessageID})
}
func idstr(id int64) string { return strconv.FormatInt(id,10) }

type session struct {
 UserID int64 `json:"user_id"`
 Mode string `json:"mode"`
 Stage string `json:"stage"`
 Pending int64 `json:"pending_message_id"`
 UIMessageID int64 `json:"ui_message_id"`
 Expires time.Time `json:"expires_at"`
}
func getSession(ctx context.Context,db *blueberry.DB,id int64)(*session,error) {
 var rows []session
 e:=db.Select(ctx,"blue_contact_sessions","select=user_id,mode,stage,pending_message_id,ui_message_id,expires_at&user_id=eq."+idstr(id)+"&limit=1",&rows)
 if e!=nil||len(rows)==0{return nil,e};return &rows[0],nil
}
func removeSession(ctx context.Context,db *blueberry.DB,id int64){_ = db.Delete(ctx,"blue_contact_sessions","user_id=eq."+idstr(id))}
func home() keyboard { return keys([]button{styled("💬 تواصل مع Blue","contact","primary")},[]button{styled("🌐 المجتمع","community:menu","success")},[]button{styled("🎮 الألعاب","games","success")}) }
func modes() keyboard { return keys([]button{styled("👤 إظهار هويتي","mode:identified","success")},[]button{styled("🕶 إرسال مجهول","mode:anonymous","primary")},[]button{styled("⬅️ رجوع","back:home","primary")}) }
func cancelKeyboard() keyboard { return keys([]button{styled("❌ إلغاء","cancel","danger")},[]button{styled("⬅️ رجوع","back:modes","primary")}) }
func confirmKeyboard() keyboard { return keys([]button{styled("✅ تأكيد الإرسال","confirm","success")},[]button{styled("✏️ تعديل الرسالة","back:edit","primary")},[]button{styled("❌ إلغاء","cancel","danger")}) }
func Handler(w http.ResponseWriter,r *http.Request) {
 w.Header().Set("Content-Type","application/json; charset=utf-8")
 if r.Method!="POST"{w.WriteHeader(405);_ = json.NewEncoder(w).Encode(map[string]any{"ok":false});return}
 cfg:=blueberry.LoadConfig()
 if cfg.Token==""||cfg.SupabaseURL==""||cfg.SupabaseKey==""{w.WriteHeader(500);_ = json.NewEncoder(w).Encode(map[string]any{"ok":false});return}
 if cfg.Secret==""||r.Header.Get("X-Telegram-Bot-Api-Secret-Token")!=cfg.Secret{w.WriteHeader(401);_ = json.NewEncoder(w).Encode(map[string]any{"ok":false});return}
 var u blueberry.Update
 if e:=json.NewDecoder(http.MaxBytesReader(w,r.Body,10<<20)).Decode(&u);e!=nil{w.WriteHeader(400);_ = json.NewEncoder(w).Encode(map[string]any{"ok":false});return}
 tg:=blueberry.NewTelegram(cfg.Token);db:=blueberry.NewDB(cfg);tg.DB=db;ctx:=r.Context()
 if u.PreCheckoutQuery!=nil{_ = tg.Call(ctx,"answerPreCheckoutQuery",map[string]any{"pre_checkout_query_id":u.PreCheckoutQuery.ID,"ok":true},nil)} else if u.CallbackQuery!=nil{onCallback(ctx,cfg,db,tg,u.CallbackQuery)} else if u.Message!=nil{onMessage(ctx,cfg,db,tg,u.Message)}
 _ = json.NewEncoder(w).Encode(map[string]bool{"ok":true})
}
func onMessage(ctx context.Context,cfg blueberry.Config,db *blueberry.DB,tg *blueberry.Telegram,m *blueberry.Message) {
 if m.From==nil||m.Chat.Type!="private"{return}
 text:=strings.TrimSpace(m.Text)
 if strings.HasPrefix(text,"/start"){
  if old,e:=getSession(ctx,db,m.From.ID);e==nil&&old!=nil&&old.UIMessageID>0{_ = tg.Delete(ctx,m.Chat.ID,old.UIMessageID)}
  removeSession(ctx,db,m.From.ID);send(ctx,tg,m.Chat.ID,"أهلاً بك! هذا بوت تواصل مباشر مع Blue. اختر من القائمة:",home());return
 }
 if text=="/cancel"||text=="/stop"{cancelDraft(ctx,db,tg,m.From.ID,m.Chat.ID);return}
 if m.SuccessfulPayment!=nil{send(ctx,tg,m.Chat.ID,"شكراً جزيلاً على دعمك لـ Blue ⭐",home());return}
 if communityMessage(ctx,cfg,db,tg,m){return}
 s,e:=getSession(ctx,db,m.From.ID)
 if e!=nil{send(ctx,tg,m.Chat.ID,"حدث خطأ مؤقت. حاول مجدداً.",home());return}
 if s==nil||time.Now().After(s.Expires){if s!=nil{removeSession(ctx,db,m.From.ID)};send(ctx,tg,m.Chat.ID,"اختر من القائمة الرئيسية:",home());return}
 if s.Stage=="awaiting_content" {
  if s.UIMessageID>0{_ = tg.Delete(ctx,m.Chat.ID,s.UIMessageID)}
  if blueberry.MessageType(*m)=="other"{sendTracked(ctx,tg,db,m.From.ID,m.Chat.ID,"أرسل نصاً أو صورة أو فيديو أو ملفاً أو أي نوع وسائط تدعمه تيليجرام.",cancelKeyboard());return}
  preview,e:=tg.Copy(ctx,m.Chat.ID,m.Chat.ID,m.MessageID,confirmKeyboard())
  if e!=nil{send(ctx,tg,m.Chat.ID,"تعذر تجهيز المعاينة. أعد المحاولة أو ألغِ العملية.",cancelKeyboard());return}
  _ = db.Update(ctx,"blue_contact_sessions","user_id=eq."+idstr(m.From.ID),map[string]any{"stage":"awaiting_confirmation","pending_message_id":preview.MessageID,"ui_message_id":nil,"updated_at":time.Now().UTC().Format(time.RFC3339),"expires_at":time.Now().Add(30*time.Minute).UTC().Format(time.RFC3339)})
  /* The copied preview itself carries the confirmation keyboard. */
  return
 }
 if s.Stage=="awaiting_confirmation"{send(ctx,tg,m.Chat.ID,"أكد إرسال المعاينة الحالية، أو عدّلها أو ألغِها.",confirmKeyboard())}
}
func cancelDraft(ctx context.Context,db *blueberry.DB,tg *blueberry.Telegram,user,chat int64) {
 s,_:=getSession(ctx,db,user);if s!=nil&&s.Pending>0{_ = tg.Delete(ctx,chat,s.Pending)}
 removeSession(ctx,db,user);send(ctx,tg,chat,"تم إلغاء الإرسال.",home())
}
func onCallback(ctx context.Context,cfg blueberry.Config,db *blueberry.DB,tg *blueberry.Telegram,q *blueberry.Callback) {
 if q.Message==nil{return};user:=q.From.ID;chat:=q.Message.Chat.ID;data:=q.Data;_ = tg.Answer(ctx,q.ID,"")
 if communityCallback(ctx,cfg,db,tg,q){return}
 if data!="confirm"{_ = tg.Delete(ctx,chat,q.Message.MessageID)}
 switch data {
 case "home":send(ctx,tg,chat,"القائمة الرئيسية:",home())
 case "back:home":removeSession(ctx,db,user);send(ctx,tg,chat,"القائمة الرئيسية:",home())
 case "back:modes":removeSession(ctx,db,user);send(ctx,tg,chat,"اختر طريقة إرسال رسالتك:",modes())
 case "back:edit":
  s,e:=getSession(ctx,db,user);if e!=nil||s==nil||s.Stage!="awaiting_confirmation"{send(ctx,tg,chat,"لا توجد معاينة لتعديلها.",home());return}
  if s.Pending>0{_ = tg.Delete(ctx,chat,s.Pending)}
  _ = db.Update(ctx,"blue_contact_sessions","user_id=eq."+idstr(user),map[string]any{"stage":"awaiting_content","pending_message_id":nil,"ui_message_id":nil,"expires_at":time.Now().Add(30*time.Minute).UTC().Format(time.RFC3339)})
  sendTracked(ctx,tg,db,user,chat,"أرسل المحتوى المعدّل الآن. يمكنك الرجوع أو إلغاء العملية.",cancelKeyboard())
 case "contact":send(ctx,tg,chat,"اختر طريقة إرسال رسالتك:",modes())
 case "games":send(ctx,tg,chat,"🎮 الألعاب\nقريباً…",keys([]button{styled("⬅️ رجوع","home","primary")}))
 case "cancel":cancelDraft(ctx,db,tg,user,chat)
 case "confirm":
  s,e:=getSession(ctx,db,user);if e!=nil||s==nil||s.Stage!="awaiting_confirmation"||s.Pending==0{send(ctx,tg,chat,"لا توجد رسالة بانتظار التأكيد.",home());return}
  copied,e:=tg.Copy(ctx,cfg.AdminID,chat,s.Pending,nil);if e!=nil{send(ctx,tg,chat,"تعذر إرسال رسالتك إلى Blue. حاول مجدداً.",nil);return}
  if s.Mode=="identified"{who:=fmt.Sprintf("👤 رسالة بهوية ظاهرة\nالاسم: %s",q.From.FirstName);if q.From.Username!=""{who+="\nالمعرف: @"+q.From.Username};send(ctx,tg,cfg.AdminID,who,nil)}else{send(ctx,tg,cfg.AdminID,"🕶 وصلت رسالة مجهولة من مستخدم.",nil)}
  _ = copied
  _ = tg.Delete(ctx,chat,s.Pending);_ = tg.Delete(ctx,chat,q.Message.MessageID);removeSession(ctx,db,user);send(ctx,tg,chat,"✅ تم إرسال رسالتك إلى Blue بنجاح.",home())
 default:
  if strings.HasPrefix(data,"mode:"){
   mode:=strings.TrimPrefix(data,"mode:");if mode!="identified"&&mode!="anonymous"{return}
   _ = db.Upsert(ctx,"blue_contact_sessions","on_conflict=user_id",map[string]any{"user_id":user,"mode":mode,"stage":"awaiting_content","pending_message_id":nil,"ui_message_id":nil,"expires_at":time.Now().Add(30*time.Minute).UTC().Format(time.RFC3339),"updated_at":time.Now().UTC().Format(time.RFC3339)})
   sendTracked(ctx,tg,db,user,chat,"أرسل الآن رسالتك إلى Blue. يمكنك كتابة نص أو إرفاق صور أو فيديو أو صوت أو ملصق أو مستند أو أي وسائط يدعمها تيليجرام.\n\nيمكنك الرجوع أو إلغاء العملية في أي وقت.",cancelKeyboard())
  }
 }
}
