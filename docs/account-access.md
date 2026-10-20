# Invitation-only access

The owner still invites every account. There is no public registration.
Invitations and later sign-in links are one-time links, not reusable passwords.
The app keeps the signed-in session so users do not need a new link on each visit.

Opening an email link shows a confirmation button. Only pressing **Continue to
Life in Japan** consumes the token; ordinary email-security GET/HEAD previews do
not sign in or use it up. The email templates keep the same `/auth/confirm`
URLs. A consumed, expired, or replaced token cannot be reused.

The admin's Send link action reissues an invitation for an unconfirmed account;
after acceptance it sends a normal sign-in link. The login page also supports
re-requesting an unaccepted invitation without enabling public signup or
auto-confirming email ownership. Unknown and revoked addresses keep the same
neutral login response and receive no message.

Unused links are intended to last 24 hours (86,400 seconds), as selected by the
owner. Local `supabase/config.toml` uses that value. Hosted expiry is controlled
separately in Supabase → Authentication → Sign In / Providers → Email → Email
OTP expiration; the owner must save `86400` there as well. Supabase defaults to
3,600 seconds. The setting covers invitation, sign-in, and other email tokens,
including password recovery. Editing this repository does not change the
hosted setting, and it has not been independently verified here.

Invitation delivery uses Supabase's custom SMTP, independently of Vercel's
story/poll SMTP configuration. The admin reports temporary provider limits
separately and logs only fixed error codes, never addresses or authentication
tokens. Ask recipients to mark a legitimate invitation as Not spam and add the
sender to contacts; no app can guarantee inbox placement.

After signing in, visitors may open Settings → Optional password and enter a
matching password of 12–128 characters. Passwords are sent to Supabase Auth,
never written to the journal database, logs, or browser storage by the app.
Email-link access remains available whether or not a password is set.

The login page offers email links by default and a collapsible password form.
For a forgotten password, request a new sign-in email, follow it, and save a new
password in Settings. Setting/changing a password requires a sign-in within the
last 24 hours. Account password updates are limited to five attempts per 15
minutes; password logins share the existing login/global request limits.

Password login verifies credentials before checking the current active profile.
Only then does it install the browser session. Incorrect credentials, unknown
accounts, revoked profiles and throttled attempts use the same public error.
Private pages and database/storage policies still re-check active access.

Before hosting, keep public signup disabled in Supabase, configure auth SMTP and
redirect URLs, set the provider minimum password length to 12, and review
provider secure-password-change and password-change notification settings.
The local UI and server actions enforce the 12-character minimum themselves.

Browser tests cover setting a password, rejecting mismatched entries, password
sign-in, continuing email-link sign-in, and refusing revoked accounts on desktop
and Android Chrome. See Supabase's official
[password sign-in](https://supabase.com/docs/reference/javascript/auth-signinwithpassword)
and [authenticated password update](https://supabase.com/docs/reference/javascript/auth-updateuser)
documentation.
