package routes

import (
	"go.laravel.com/config"
	"go.laravel.com/routing"

	"app/handlers/remote"
)

// Remote registers the phone remote as bare routes: the phone sends a PIN header instead of using a session.
func Remote(route *routing.Router, cfg *config.Config) {
	route.Get("/remote", remote.Show)

	route.Prefix("/remote").Middleware(remote.RequirePin{}).Group(func(route *routing.Router) {
		route.Get("/status", remote.Status)

		route.Post("/timer/{mode}/{min}", remote.Timer).
			Where("mode", routing.In(remote.Modes...)).
			Where("min", routing.Number)

		route.Post("/{action}", remote.Action).
			Where("action", routing.In(remote.Actions...))
	})
}
