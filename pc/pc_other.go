//go:build !windows

package pc

import "log/slog"

func Press(vk byte) {
	slog.Info("pc: press (stub)", "vk", vk)
}

func Shutdown() error {
	slog.Info("pc: shutdown (stub)")
	return nil
}

func AbortShutdown() error {
	slog.Info("pc: abort shutdown (stub)")
	return nil
}

func Sleep() error {
	slog.Info("pc: sleep (stub)")
	return nil
}
