package feature_test

import (
	"testing"

	"go.laravel.com/laraveltest"

	"app/handlers/remote"
	"app/pc"
	"app/tests"
)

func newRemoteClient(t *testing.T, pin string) *laraveltest.Client {
	t.Helper()
	t.Cleanup(func() { pc.Cancel() })

	return tests.New(t, laraveltest.Env(map[string]string{"REMOTE_PIN": pin}))
}

func TestTheRemotePageIsServedWithoutAPin(t *testing.T) {
	client := newRemoteClient(t, "1234")

	client.Get("/remote").AssertOK().AssertSee("Exodus").AssertHeaderContains("Content-Type", "text/html")
}

func TestTheRemoteRejectsAMissingOrWrongPin(t *testing.T) {
	client := newRemoteClient(t, "1234")

	client.GetJSON("/remote/status").AssertUnauthorized().AssertJSONPath("ok", false)
	client.WithHeader("X-Pin", "0000").GetJSON("/remote/status").AssertUnauthorized()
	client.WithHeader("X-Pin", "0000").PostJSON("/remote/play-pause", nil).AssertUnauthorized()
}

func TestAnEmptyRemotePinDeniesEveryRequest(t *testing.T) {
	client := newRemoteClient(t, "")

	client.GetJSON("/remote/status").AssertUnauthorized()
	client.WithHeader("X-Pin", "").GetJSON("/remote/status").AssertUnauthorized()
}

func TestTheRemoteThrottlesWrongPins(t *testing.T) {
	client := newRemoteClient(t, "1234")
	guess := client.WithHeader("X-Pin", "0000")

	for range 5 {
		guess.GetJSON("/remote/status").AssertUnauthorized()
	}

	client.WithHeader("X-Pin", "1234").GetJSON("/remote/status").AssertTooManyRequests()
}

func TestTheRemoteReportsItsStatus(t *testing.T) {
	client := newRemoteClient(t, "1234").WithHeader("X-Pin", "1234")

	client.GetJSON("/remote/status").AssertOK().AssertExactJSON(map[string]any{"ok": true, "timer": nil})
}

func TestTheRemoteRunsEveryAction(t *testing.T) {
	client := newRemoteClient(t, "1234").WithHeader("X-Pin", "1234")

	for _, action := range remote.Actions {
		t.Run(action, func(t *testing.T) {
			client.PostJSON("/remote/"+action, nil).AssertOK().AssertJSONPath("ok", true)
		})
	}
}

func TestTheRemoteRejectsUnknownActions(t *testing.T) {
	client := newRemoteClient(t, "1234").WithHeader("X-Pin", "1234")

	client.PostJSON("/remote/format-disk", nil).AssertNotFound()
}

func TestTheRemoteStartsAndCancelsASleepTimer(t *testing.T) {
	client := newRemoteClient(t, "1234").WithHeader("X-Pin", "1234")

	client.PostJSON("/remote/timer/shutdown/45", nil).
		AssertOK().
		AssertJSONPath("timer.mode", "shutdown").
		AssertJSONStructure(map[string]any{"timer": []any{"mode", "endsAt"}})

	client.GetJSON("/remote/status").AssertJSONPath("timer.mode", "shutdown")

	client.PostJSON("/remote/cancel", nil).AssertOK().AssertExactJSON(map[string]any{"ok": true, "timer": nil})
}

func TestTheRemoteValidatesTheTimer(t *testing.T) {
	client := newRemoteClient(t, "1234").WithHeader("X-Pin", "1234")

	client.PostJSON("/remote/timer/sleep/0", nil).AssertUnprocessable()
	client.PostJSON("/remote/timer/sleep/301", nil).AssertUnprocessable()
	client.PostJSON("/remote/timer/sleep/abc", nil).AssertNotFound()
	client.PostJSON("/remote/timer/reboot/30", nil).AssertNotFound()

	client.GetJSON("/remote/status").AssertExactJSON(map[string]any{"ok": true, "timer": nil})
}
