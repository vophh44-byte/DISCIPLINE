# Car Discipline Championship

A responsive institute-transport discipline application for Admin, Driver and Parent portals.

## Current application

- Student directory with class, assigned seat, route and family connection.
- Weekly Monday–Sunday championship; each student starts with 100 marks.
- Nine deduction categories and positive conduct rewards.
- Conduct explanations and weekly score recalculation from the full event ledger.
- Parent preview scoped to a family with multiple linked children.
- Driver preview restricted to the assigned North Route and weekly conduct/result tasks; fee navigation is hidden for drivers.
- Transport fee ledger with charges and payment records.
- Portal account preview for parents and drivers.
- Responsive dashboard and mobile navigation.

## Run and test

Open `index.html` in a modern browser. For tests, use Node.js 18 or later:

```sh
npm test
npm run check
```

## Important deployment status

This commit establishes the new Car Discipline web design in the existing repository. The existing Supabase project is currently paused/inactive, so live database access, real authentication, invitations, role enforcement and SMS delivery are not yet active. The UI currently uses fictional preview data saved in the current browser. Do not enter real student or payment data until backend activation and security testing are complete.

The institute requires a four-digit phone verification code. This must be implemented as a server-side, short-lived OTP with attempt and resend limits; it must not be a permanent password. SMS provider credentials and Supabase service-role keys must never be included in browser code.

## Data safety

The legacy website files are replaced on the active branch, but Git commit history remains available. This website replacement does not drop or modify existing Supabase tables or student records. The new database migration will be reviewed and applied only after the existing Supabase project is healthy and its current schema has been inspected.