package main

import (
 "log"
 "net/http"
 "os"
 cleanup "github.com/sedo2000/connectx-telegram-bot/api/cleanup"
 health "github.com/sedo2000/connectx-telegram-bot/api/health"
 webhook "github.com/sedo2000/connectx-telegram-bot/api/webhook"
)

func main() {
 mux:=http.NewServeMux()
 mux.HandleFunc("/api/webhook",webhook.Handler)
 mux.HandleFunc("/api/cleanup",cleanup.Handler)
 mux.HandleFunc("/api/health",health.Handler)
 port:=os.Getenv("PORT")
 if port=="" { port="3000" }
 log.Fatal(http.ListenAndServe(":"+port,mux))
}
