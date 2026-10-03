# Destination polls

Phase 6 adds private destination voting without turning the home page into a
feed. Open polls appear on the home page above the interactive map; the
administrator manages them at `/admin/polls`. The old `/polls` URL redirects
home and is no longer a separate visitor page.

## Administrator workflow

1. Enter a question and optional description.
2. Add 2–8 unique free-text choices, without example placeholder text. Existing
   cities appear in the browser's standard autocomplete dropdown while typing
   (`input` with a native `datalist`, not a custom popup). The browser handles
   filtering, clicking, arrow keys, and Enter selection. The server validates
   the selected place against the city name; exact, unambiguous names also link
   automatically without selecting a result. Custom or new destinations need
   no existing page. Polls do not create locations or perform worldwide searches.
3. Optionally choose a closing date. Voting ends at 11:59 PM on that date in
   Montreal (`America/Toronto`: EST in winter, EDT in summer), regardless of
   the device's timezone. No hour selection is needed.
4. Open the poll. Voting begins immediately and any previous current poll is
   archived automatically. Only one poll can be current at a time.
5. Close voting manually or let the deadline make the poll effectively closed.
6. Archive the current poll, open or closed, when it should move into history.
7. Only the newest poll can be unarchived to reopen it. Votes/results are
   retained. An expired closing time is cleared; a future deadline is retained.
8. Archives are hidden unless **Show archives** is selected. Older archived
   polls can only be deleted, not restored. Deletion requires confirmation and
   permanently removes the poll, options and votes. The server enforces these
   restrictions even for forged or stale forms.

Archiving acts as a switch, not deletion. Closing stops voting until the poll is
archived and reopened. Polls and votes are retained unless explicitly deleted.
Transaction locking and a partial unique index enforce a single
current poll even if creation and reactivation requests overlap.

## Visitor behavior

- Every active invited account has at most one choice per poll.
- An existing destination with published stories has a simple location link;
  new/custom destinations have no link. Voting never requires a story page.
- Submitting another option replaces the existing choice while voting is open.
- Aggregate counts appear after the account votes. The administrator can always
  see aggregates.
- Visitors can read only their own vote row. The results function returns
  counts, not voter identities.
- Closed/expired polls stay on the home page with voting disabled. All active
  invitees may see aggregate results after closing, even without voting. Only
  archived polls disappear. Creating a newer poll archives the previous one.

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
