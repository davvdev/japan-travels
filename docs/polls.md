# Destination polls

Phase 6 adds private destination voting without turning the home page into a
feed. Open polls appear on the home page above the interactive map; the
administrator manages them at `/admin/polls`. The old `/polls` URL redirects
home and is no longer a separate visitor page.

## Administrator workflow

1. Enter a question and optional description.
2. Add 2–8 unique choices. A choice may link to an existing place, but does not
   require one.
3. Optionally choose a closing time in Montreal's timezone (`America/Toronto`:
   EST in winter, EDT in summer), regardless of the device's timezone. The
   nonexistent spring-forward hour is rejected. For a repeated fall hour, its
   first occurrence is used.
4. Open the poll. Voting begins immediately.
5. Close voting manually or let the deadline make the poll effectively closed.
6. Archive a formally closed poll when it should move into history.

Closure is intentionally irreversible. Polls and votes are retained when
archived so results remain auditable.

## Visitor behavior

- Every active invited account has at most one choice per poll.
- Submitting another option replaces the existing choice while voting is open.
- Aggregate counts appear after the account votes. The administrator can always
  see aggregates.
- Visitors can read only their own vote row. The results function returns
  counts, not voter identities.
- Closed, expired, and archived polls disappear from the home page. Their
  results and history remain available to the administrator.

## Database enforcement

`cast_poll_vote` checks the authenticated account, active access, poll state,
deadline, and option-to-poll relationship while locking the poll row. A
`(poll_id, user_id)` primary key and atomic upsert implement vote replacement.
The same function rejects all changes after closure even if a stale browser
still displays an older form.

Voting is limited to 30 accepted submissions per account per minute, enforced
inside this database function so calling the RPC directly cannot bypass it.

Admin-only create, close, and archive transitions run through security-definer
functions callable by the server role. Anonymous accounts receive no poll table
privileges. Database tests exercise RLS, result gating, revocation, replacement,
closure, and archival.
