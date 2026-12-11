//go:build windows

package pc

import (
	"os/exec"
	"syscall"
)

const (
	keyEventExtendedKey = 0x0001
	keyEventKeyUp       = 0x0002
)

var keybdEvent = syscall.NewLazyDLL("user32.dll").NewProc("keybd_event")

func Press(vk byte) {
	keybdEvent.Call(uintptr(vk), 0, keyEventExtendedKey, 0)
	keybdEvent.Call(uintptr(vk), 0, keyEventExtendedKey|keyEventKeyUp, 0)
}

func Shutdown() error {
	return hidden("shutdown", "/s", "/t", "10")
}

func AbortShutdown() error {
	return hidden("shutdown", "/a")
}

func Sleep() error {
	return hidden("rundll32.exe", "powrprof.dll,SetSuspendState", "0,1,0")
}

func hidden(name string, args ...string) error {
	cmd := exec.Command(name, args...)
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}

	return cmd.Run()
}
