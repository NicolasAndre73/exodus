// Package remote serves the phone remote: its page and the endpoints that control the PC.
package remote

import (
	_ "embed"
	"log/slog"
	"net/http"
	"time"

	"go.laravel.com/web"

	"app/pc"
	"app/services"
)

//go:embed page.html
var page string

const (
	MaxTimerMinutes = 300
	volumePresses   = 5
)

// Actions lists the values the {action} route parameter accepts.
var Actions = []string{"play-pause", "vol-up", "vol-down", "mute", "skip", "sleep", "shutdown", "cancel"}

// Modes lists the values the {mode} route parameter accepts.
var Modes = []string{string(pc.ModeSleep), string(pc.ModeShutdown)}

func Show(*web.Request) *web.Response {
	return web.HTML(page)
}

func Status(*web.Request) *web.Response {
	return web.JSON(pc.Status())
}

func Timer(r *web.Request) *web.Response {
	minutes, err := r.PathInt("min")
	if err != nil {
		return web.Fail(err)
	}
	if minutes < 1 || minutes > MaxTimerMinutes {
		return problem(http.StatusUnprocessableEntity, "Minutes must be between 1 and 300.")
	}

	pc.StartTimer(time.Duration(minutes)*time.Minute, pc.Mode(r.PathValue("mode")))

	return web.JSON(pc.Status())
}

func Action(r *web.Request) *web.Response {
	switch r.PathValue("action") {
	case "play-pause":
		pc.Press(pc.PlayPause)
	case "vol-up":
		pc.Repeat(pc.VolUp, volumePresses)
	case "vol-down":
		pc.Repeat(pc.VolDown, volumePresses)
	case "mute":
		pc.Press(pc.VolMute)
	case "skip":
		remote := services.From(r).Remote
		pc.SkipIntro(remote.SkipSeconds, remote.SeekStepSeconds)
	case "sleep":
		pc.Cancel()
		// Suspending right away would drop the response before the phone gets it...
		r.OnFinish(func() { logFailure(pc.Sleep()) })
	case "shutdown":
		pc.Cancel()
		if err := pc.Shutdown(); err != nil {
			return web.Fail(err)
		}
	case "cancel":
		pc.Cancel()
		// "shutdown /a" fails when no shutdown is pending, which is fine here...
		_ = pc.AbortShutdown()
	}

	return web.JSON(pc.Status())
}

func problem(status int, message string) *web.Response {
	return web.JSON(map[string]any{"ok": false, "error": message}).WithStatus(status)
}

func logFailure(err error) {
	if err != nil {
		slog.Error("remote: action failed", "error", err)
	}
}
