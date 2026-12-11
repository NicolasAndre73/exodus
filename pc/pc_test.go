package pc

import (
	"testing"
	"time"
)

func fakeFire(t *testing.T) <-chan Mode {
	t.Helper()

	fired := make(chan Mode, 1)
	original := fire
	fire = func(mode Mode) error {
		fired <- mode
		return nil
	}
	t.Cleanup(func() {
		Cancel()
		fire = original
	})

	return fired
}

func TestStartTimerReportsTheRunningTimer(t *testing.T) {
	fakeFire(t)

	timer := StartTimer(time.Hour, ModeShutdown)

	state := Status()
	if !state.OK || state.Timer == nil {
		t.Fatalf("Status() = %+v, want a running timer", state)
	}
	if state.Timer.Mode != ModeShutdown || !state.Timer.EndsAt.Equal(timer.EndsAt) {
		t.Fatalf("Status().Timer = %+v, want %+v", *state.Timer, timer)
	}
}

func TestTheTimerFiresAndClears(t *testing.T) {
	fired := fakeFire(t)

	StartTimer(10*time.Millisecond, ModeSleep)

	select {
	case mode := <-fired:
		if mode != ModeSleep {
			t.Fatalf("fired with %q, want %q", mode, ModeSleep)
		}
	case <-time.After(time.Second):
		t.Fatal("the timer never fired")
	}

	if state := Status(); state.Timer != nil {
		t.Fatalf("Status().Timer = %+v after firing, want nil", *state.Timer)
	}
}

func TestCancelStopsTheTimer(t *testing.T) {
	fired := fakeFire(t)

	StartTimer(30*time.Millisecond, ModeShutdown)

	if !Cancel() {
		t.Fatal("Cancel() = false, want true for a running timer")
	}
	if Cancel() {
		t.Fatal("Cancel() = true, want false with no timer")
	}

	select {
	case mode := <-fired:
		t.Fatalf("a cancelled timer fired with %q", mode)
	case <-time.After(100 * time.Millisecond):
	}

	if state := Status(); state.Timer != nil {
		t.Fatalf("Status().Timer = %+v after Cancel, want nil", *state.Timer)
	}
}

func TestStartingATimerReplacesTheRunningOne(t *testing.T) {
	fired := fakeFire(t)

	StartTimer(30*time.Millisecond, ModeShutdown)
	StartTimer(time.Hour, ModeSleep)

	select {
	case mode := <-fired:
		t.Fatalf("the replaced timer fired with %q", mode)
	case <-time.After(100 * time.Millisecond):
	}

	if state := Status(); state.Timer == nil || state.Timer.Mode != ModeSleep {
		t.Fatalf("Status() = %+v, want the sleep timer", state)
	}
}

func TestSeekPresses(t *testing.T) {
	cases := []struct{ skip, step, want int }{
		{85, 10, 9},
		{80, 10, 8},
		{90, 5, 18},
		{85, 0, 0},
		{0, 10, 0},
	}

	for _, c := range cases {
		if got := SeekPresses(c.skip, c.step); got != c.want {
			t.Errorf("SeekPresses(%d, %d) = %d, want %d", c.skip, c.step, got, c.want)
		}
	}
}
