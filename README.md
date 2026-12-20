# Car Discipline Championship

A responsive institute-transport discipline application for Admin, Driver and Parent portals.

## Current application

- Student directory with class, assigned seat, route and family connection.
- Weekly Monday–Sunday championship; each student starts with 100 marks.
- Nine deduction categories and positive conduct rewards.
- Conduct explanations and weekly score recalculation from the full event ledger.
- Parent preview scoped to a family with multiple linked children.
- Driver preview reads its assigned route from the driver account record and limits conduct/leaderboard records to that route; fee navigation is hidden for drivers.
- Parent preview reads the child links on the family account, including multiple children.
- Preview publication status is tracked by scoring week and route. Drivers publish only their assigned route; parents see linked children's results and conduct feedback only after that route is published.
- Transport fee ledger with charges and payment records.
- Per-student fee balances show charges, payments and outstanding amounts separately for each child; admins can edit or remove ledger entries in the local preview.
- Fee entries are validated for a real student, supported transaction type, positive whole-rupee amount, valid calendar date and concise description.
- A local admin activity log records fee changes, conduct additions/edits/removals and route publication, capped at the latest 100 actions.
- Admins can correct or remove conduct records in the browser preview; driver entries are checked against the driver's assigned route and validated before saving.
- Admin can add, edit and remove student records in the browser preview; student IDs are unique and seats cannot be duplicated on the same route.
- Parent and driver preview accounts validate names, prevent duplicate same-role accounts, require active linked children for parents and an existing active route for drivers; removing a student cleans up empty parent links.
- Admin can create parent/driver account records, validate family links and route assignment, then activate or suspend preview records.
- Portal account preview for parents and drivers.
- Responsive dashboard and mobile navigation.

## Run and test

Open `index.html` in a modern browser. For tests, use Node.js 18 or later:

```sh
npm test
npm run check
```

## Important deployment status

This commit establishes the new Car Discipline web design in the existing repository. The existing Supabase project is currently paused/inactive, so live database access, real authentication, invitations, role enforcement and SMS delivery are not yet active. The UI currently uses fictional preview data saved in the current browser. Student edits, conduct records, fee entries and portal account status changes therefore affect only that browser's local preview. Do not enter real student or payment data until backend activation and security testing are complete.

The institute requires a four-digit phone verification code. This must be implemented as a server-side, short-lived OTP with attempt and resend limits; it must not be a permanent password. SMS provider credentials and Supabase service-role keys must never be included in browser code.

## Data safety

The legacy website files are replaced on the active branch, but Git commit history remains available. This website replacement does not drop or modify existing Supabase tables or student records. The new database migration seeds 100-mark weekly score rows for active students, validates Monday–Sunday week boundaries, recalculates scores from the event ledger, and supports route-specific publication, locks driver conduct entry after a route is published, and queues one notification per linked parent per published route (including families with children on multiple routes). The notification queue does not send SMS by itself. The migration will be reviewed and applied only after the existing Supabase project is healthy and its current schema has been inspected.