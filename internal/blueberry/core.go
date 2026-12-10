package blueberry

import (
 "bytes"
 "context"
 "encoding/json"
 "errors"
 "fmt"
 "io"
 "net/http"
 "net/url"
 "os"
 "strconv"
 "strings"
 "time"
)

type Config struct { Token, Secret, SupabaseURL, SupabaseKey string; AdminID int64 }
func LoadConfig() Config { id,_:=strconv.ParseInt(os.Getenv("ADMIN_ID"),10,64); return Config{os.Getenv("BOT_TOKEN"),os.Getenv("WEBHOOK_SECRET"),strings.TrimRight(os.Getenv("SUPABASE_URL"),"/"),os.Getenv("SUPABASE_SERVICE_ROLE_KEY"),id} }
func (c Config) Validate() error { if c.Token=="" { return errors.New("BOT_TOKEN is not configured") }; if c.SupabaseURL==""||c.SupabaseKey=="" { return errors.New("Supabase environment variables are not configured") }; return nil }
type User struct { ID int64 `json:"id"`; FirstName string `json:"first_name"`; Username string `json:"username"` }
type Chat struct { ID int64 `json:"id"`; Type string `json:"type"` }
type Message struct {
 MessageID int64 `json:"message_id"`; From *User `json:"from"`; Chat Chat `json:"chat"`; Text string `json:"text"`; Caption string `json:"caption"`
 Photo []json.RawMessage `json:"photo"`; Video json.RawMessage `json:"video"`; Animation json.RawMessage `json:"animation"`; Document json.RawMessage `json:"document"`; Audio json.RawMessage `json:"audio"`; Voice json.RawMessage `json:"voice"`; VideoNote json.RawMessage `json:"video_note"`; Sticker json.RawMessage `json:"sticker"`; Contact json.RawMessage `json:"contact"`; Location json.RawMessage `json:"location"`; Venue json.RawMessage `json:"venue"`; Poll json.RawMessage `json:"poll"`; Dice json.RawMessage `json:"dice"`; Game json.RawMessage `json:"game"`; Invoice json.RawMessage `json:"invoice"`; SuccessfulPayment json.RawMessage `json:"successful_payment"`; WebAppData json.RawMessage `json:"web_app_data"`;PaidMedia json.RawMessage `json:"paid_media"`;Story json.RawMessage `json:"story"`;Checklist json.RawMessage `json:"checklist"`;UsersShared json.RawMessage `json:"users_shared"`;ChatShared json.RawMessage `json:"chat_shared"`
}
type Callback struct { ID string `json:"id"`; From User `json:"from"`; Message *Message `json:"message"`; Data string `json:"data"` }
type PreCheckout struct { ID string `json:"id"` }
type Update struct { UpdateID int64 `json:"update_id"`; Message *Message `json:"message"`; CallbackQuery *Callback `json:"callback_query"`; PreCheckoutQuery *PreCheckout `json:"pre_checkout_query"` }
type Telegram struct { Token string; Client *http.Client; DB *DB }
func NewTelegram(t string)*Telegram{return &Telegram{Token:t,Client:&http.Client{Timeout:20*time.Second}}}
func(t *Telegram)Call(ctx context.Context,m string,p any,out any)error{b,e:=json.Marshal(p);if e!=nil{return e};r,e:=http.NewRequestWithContext(ctx,"POST","https://api.telegram.org/bot"+t.Token+"/"+m,bytes.NewReader(b));if e!=nil{return e};r.Header.Set("Content-Type","application/json");x,e:=t.Client.Do(r);if e!=nil{return e};defer x.Body.Close();raw,e:=io.ReadAll(io.LimitReader(x.Body,8<<20));if e!=nil{return e};var a struct{OK bool `json:"ok"`;Description string `json:"description"`;Result json.RawMessage `json:"result"`};if e=json.Unmarshal(raw,&a);e!=nil{return e};if !a.OK{return fmt.Errorf("Telegram %s: %s",m,a.Description)};if out!=nil{return json.Unmarshal(a.Result,out)};return nil}
func(t *Telegram)Send(ctx context.Context,id int64,s string,k any)(Message,error){p:=map[string]any{"chat_id":id,"text":s};if k!=nil{p["reply_markup"]=k};var m Message;e:=t.Call(ctx,"sendMessage",p,&m);if e==nil{t.queue(ctx,id,m.MessageID)};return m,e}
func(t *Telegram)Copy(ctx context.Context,to,from,msg int64,k any)(Message,error){p:=map[string]any{"chat_id":to,"from_chat_id":from,"message_id":msg};if k!=nil{p["reply_markup"]=k};var m Message;e:=t.Call(ctx,"copyMessage",p,&m);if e==nil{t.queue(ctx,to,m.MessageID)};return m,e}
func(t *Telegram)Answer(ctx context.Context,id,s string)error{p:=map[string]any{"callback_query_id":id};if s!=""{p["text"]=s};return t.Call(ctx,"answerCallbackQuery",p,nil)}
func(t *Telegram)GetMe(ctx context.Context)(User,error){var u User;e:=t.Call(ctx,"getMe",map[string]any{},&u);return u,e}
func(t *Telegram)Delete(ctx context.Context,chat,msg int64)error{return t.Call(ctx,"deleteMessage",map[string]any{"chat_id":chat,"message_id":msg},nil)}
type DB struct{URL,Key string;Client *http.Client}
func NewDB(c Config)*DB{return &DB{c.SupabaseURL,c.SupabaseKey,&http.Client{Timeout:15*time.Second}}}
func(d *DB)Do(ctx context.Context,method,table,q string,body any,prefer string,out any)error{var rd io.Reader;if body!=nil{b,e:=json.Marshal(body);if e!=nil{return e};rd=bytes.NewReader(b)};u:=d.URL+"/rest/v1/"+url.PathEscape(table);if q!=""{u+="?"+q};r,e:=http.NewRequestWithContext(ctx,method,u,rd);if e!=nil{return e};r.Header.Set("apikey",d.Key);r.Header.Set("Authorization","Bearer "+d.Key);r.Header.Set("Content-Type","application/json");if prefer!=""{r.Header.Set("Prefer",prefer)};x,e:=d.Client.Do(r);if e!=nil{return e};defer x.Body.Close();raw,e:=io.ReadAll(io.LimitReader(x.Body,8<<20));if e!=nil{return e};if x.StatusCode<200||x.StatusCode>=300{return fmt.Errorf("Supabase %s %s: %s",method,table,string(raw))};if out!=nil&&len(raw)>0{return json.Unmarshal(raw,out)};return nil}
func(d *DB)Select(c context.Context,t,q string,o any)error{return d.Do(c,"GET",t,q,nil,"",o)}
func(d *DB)Insert(c context.Context,t string,b,o any)error{return d.Do(c,"POST",t,"",b,"return=representation",o)}
func(d *DB)Upsert(c context.Context,t,q string,b any)error{return d.Do(c,"POST",t,q,b,"resolution=merge-duplicates,return=minimal",nil)}
func(d *DB)Update(c context.Context,t,q string,b any)error{return d.Do(c,"PATCH",t,q,b,"return=minimal",nil)}
func(d *DB)Delete(c context.Context,t,q string)error{return d.Do(c,"DELETE",t,q,nil,"return=minimal",nil)}
func MessageType(m Message)string{switch{case m.Text!="":return"text";case len(m.Photo)>0:return"photo";case len(m.Video)>0:return"video";case len(m.Animation)>0:return"animation";case len(m.Document)>0:return"document";case len(m.Audio)>0:return"audio";case len(m.Voice)>0:return"voice";case len(m.VideoNote)>0:return"video_note";case len(m.Sticker)>0:return"sticker";case len(m.Contact)>0:return"contact";case len(m.Location)>0:return"location";case len(m.Venue)>0:return"venue";case len(m.Poll)>0:return"poll";case len(m.Dice)>0:return"dice";case len(m.Game)>0:return"game";case len(m.Invoice)>0:return"invoice";case len(m.SuccessfulPayment)>0:return"successful_payment";case len(m.PaidMedia)>0:return"paid_media";case len(m.Story)>0:return"story";case len(m.Checklist)>0:return"checklist";case len(m.UsersShared)>0:return"users_shared";case len(m.ChatShared)>0:return"chat_shared";case len(m.WebAppData)>0:return"web_app_data";default:return"other"}}
func(t *Telegram)queue(ctx context.Context,chatID,messageID int64){if t.DB==nil||chatID==0||messageID==0{return};e:=t.DB.Upsert(ctx,"message_cleanup_jobs","on_conflict=chat_id,message_id",map[string]any{"chat_id":chatID,"message_id":messageID,"delete_after":time.Now().Add(12*time.Hour).UTC().Format(time.RFC3339)});if e!=nil{fmt.Println("queue message cleanup:",e)}}
