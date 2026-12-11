package remote

import (
	"crypto/subtle"
	"net/http"

	"go.laravel.com/rate"
	"go.laravel.com/web"

	"app/services"
)

// RequirePin rejects requests whose X-Pin header doesn't match REMOTE_PIN, and
// throttles wrong guesses per IP so a short PIN can't be brute forced.
type RequirePin struct{}

var wrongPinLimit = rate.PerMinute(5)

func (RequirePin) Handle(r *web.Request, next web.Next) *web.Response {
	key := "remote-pin:" + r.IP()

	if _, err := rate.Check(r, key, wrongPinLimit); err != nil {
		return web.Fail(err)
	}

	if !pinMatches(r.Header.Get("X-Pin"), services.From(r).Remote.Pin) {
		if err := rate.Hit(r, key, wrongPinLimit); err != nil {
			return web.Fail(err)
		}

		return problem(http.StatusUnauthorized, "Wrong PIN.")
	}

	return next(r)
}

func pinMatches(given, pin string) bool {
	if pin == "" {
		return false
	}

	return subtle.ConstantTimeCompare([]byte(given), []byte(pin)) == 1
}
