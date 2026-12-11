// Package pc controls the local computer: media keys, sleep, shutdown and a sleep timer.
package pc

import (
	"log/slog"
	"math"
	"sync"
	"time"
)

const (
	VolMute    byte = 0xAD
	VolDown    byte = 0xAE
	VolUp      byte = 0xAF
	PlayPause  byte = 0xB3
	ArrowRight byte = 0x27
)

// pressGap gives the browser time to handle each key before the next one...
const pressGap = 40 * time.Millisecond

type Mode string

const (
	ModeSleep    Mode = "sleep"
	ModeShutdown Mode = "shutdown"
)

type Timer struct {
	Mode   Mode      `json:"mode"`
	EndsAt time.Time `json:"endsAt"`
}

type State struct {
	OK    bool   `json:"ok"`
	Timer *Timer `json:"timer"`
}

var (
	mu      sync.Mutex
	current *Timer
	pending *time.Timer

	// fire is swapped in tests so the timer never sleeps or shuts down the machine running them.
	fire = func(mode Mode) error {
		Press(PlayPause)
		time.Sleep(500 * time.Millisecond)

		if mode == ModeShutdown {
			return Shutdown()
		}

		return Sleep()
	}
)

func Repeat(vk byte, n int) {
	for i := range n {
		if i > 0 {
			time.Sleep(pressGap)
		}
		Press(vk)
	}
}

// SkipIntro seeks forward by pressing the right arrow once per seekStepSeconds of skipSeconds.
func SkipIntro(skipSeconds, seekStepSeconds int) {
	Repeat(ArrowRight, SeekPresses(skipSeconds, seekStepSeconds))
}

func SeekPresses(skipSeconds, seekStepSeconds int) int {
	if skipSeconds <= 0 || seekStepSeconds <= 0 {
		return 0
	}

	return int(math.Round(float64(skipSeconds) / float64(seekStepSeconds)))
}

// StartTimer replaces any running timer with one that fires after d.
func StartTimer(d time.Duration, mode Mode) Timer {
	mu.Lock()
	defer mu.Unlock()

	stopLocked()

	timer := &Timer{Mode: mode, EndsAt: time.Now().Add(d).UTC()}
	current = timer
	pending = time.AfterFunc(d, func() { run(timer) })

	return *timer
}

// Cancel stops the running timer and reports whether there was one.
func Cancel() bool {
	mu.Lock()
	defer mu.Unlock()

	had := current != nil
	stopLocked()

	return had
}

func Status() State {
	mu.Lock()
	defer mu.Unlock()

	if current == nil {
		return State{OK: true}
	}

	timer := *current

	return State{OK: true, Timer: &timer}
}

func run(timer *Timer) {
	mu.Lock()
	if current != timer {
		mu.Unlock()
		return
	}
	current, pending = nil, nil
	mu.Unlock()

	slog.Info("pc: sleep timer fired", "mode", timer.Mode)

	if err := fire(timer.Mode); err != nil {
		slog.Error("pc: sleep timer failed", "mode", timer.Mode, "error", err)
	}
}

func stopLocked() {
	if pending != nil {
		pending.Stop()
	}
	current, pending = nil, nil
}
