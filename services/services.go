package services

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/config"
)

type Services struct {
	Remote Remote
}

type Remote struct {
	// Pin is the PIN the phone sends in X-Pin. Empty denies every request.
	Pin string
	// SkipSeconds is how far "skip intro" seeks.
	SkipSeconds int
	// SeekStepSeconds is how far one right arrow press seeks in the player.
	SeekStepSeconds int
}

func New(env *config.Env, app *laravel.App) Services {
	return Services{
		Remote: Remote{
			Pin:             env.String("REMOTE_PIN", ""),
			SkipSeconds:     env.Int("SKIP_SECONDS", 85),
			SeekStepSeconds: env.Int("SEEK_STEP_SECONDS", 10),
		},
	}
}

func From(ctx context.Context) *Services {
	return laravel.ServicesOf[*Services](ctx)
}
