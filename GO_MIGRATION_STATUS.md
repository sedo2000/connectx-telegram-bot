# Blueberry Go migration

This branch is the isolated Go migration. The original TypeScript implementation is archived under `legacy-ts/` for reference. Production webhook configuration has not been changed.


The Go API handlers are wired through the shared `pkg/blueberry` and `pkg/botadmin` packages. The production Telegram webhook remains on the original deployment.
