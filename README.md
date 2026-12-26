# AIESEC in Lebanon member portal

The public recruitment site and the member portal of AIESEC in Lebanon, at [members.aieseclb.org](https://members.aieseclb.org).

- **Public site**: home page, application form and privacy notice. Visitors apply to join a local committee (LAU or AUB).
- **Member portal** (`/app`): members sign in with their AIESEC account. Their roles come from EXPA, so access follows the positions they hold in AIESEC in Lebanon.

The portal is being built into a full HR tool in stages. This README describes the stages built so far: **Foundation**, **Partner offers** and **Recruitment**.

## What it does

| Area | For | What |
|---|---|---|
| Home page | Visitors | Numbers, activities, the leadership path, events, member quotes and questions. All of it is edited from the portal, with no redeploy. |
| Apply | Visitors | Shows the application form from AIESEC Forms once its link is set in the public site editor. Until then, the old form sends applications to the recruitment Google Sheet. The round notice shows the open round and its last day unless the editor sets one. |
| Privacy notice | Everyone | What is collected, who sees it, cookies and rights. |
| Platform status | Everyone | `/status`, linked from the footer: whether the portal and AIESEC sign-in are working, when member data last came from AIESEC, and the last 14 days of updates. Checked at most once a minute. It never shows error messages, counts, versions or addresses. |
| Sign-in | Members | AIESEC account (OAuth). Only people with a position in AIESEC in Lebanon (EXPA office 182 and its committees) get in. |
| Home | Members | Role history, term by term (terms run July to June). Asks current members to check or add their details until they save them or choose "Not now". Newcomers see their first weeks, leavers what to do before they go, and buddies the newcomer they look after. The next meeting you're expected at, the next three events, and for leaders the delivered tasks and logged hours waiting for them and the ended events nobody has marked. An open pulse check to answer, a review waiting for your part, announcements for you, and recognition from the last 14 days. Leaders see reviews they started that need their part. |
| Your profile | Members | Your record as leaders see it, and a form for your details: phone, email, studies, birthday and an emergency contact. All optional. |
| People | Members | Teams view: the president, then each function's VP, team leaders and members, for one committee and term. Members see names and roles in their LC and the MC this term. Leaders step back through past terms, pick any committee they lead and switch to a list with search and filters. |
| Person record | Leaders | Role history with teams, details with the last sign-in, and for people leads the emergency contact. Whoever runs onboarding in the committee also sees the person's checklists, and people leads their hours and attendance this term and check-in notes. Events they took part in and badges show for anyone who can open it, and recognition for their committee and leaders. A growth card shows learning to anyone who can open the page, and to reviewers this term's goals, the latest review and, with "See next-term plans", the next-term plan. |
| Your data | Members | Download everything held about you as JSON, including your details, or ask for deletion. |
| Benefits | Current members | Discounts from partners: what you get, the code to copy, how to use it and until when. An offer can be for every committee or one LC. Ended offers disappear the day after their last day (Beirut time). Alumni don't see offers. |
| Offer editor | MC members | Anyone with a position in the MC office adds, edits and deletes offers. Each change is in the audit log with who made it. Links must start with https://. |
| Public site editor | Platform admin | Edit every section of the home page, page text, universities and member quotes (shown only with recorded written consent). |
| Privacy requests | Data protection officer | Requests from members, with the one-month reply date. Completing a deletion request deletes the data. |
| Recruitment | LC recruiters | Applicants by step: Applied, an optional task, the LC's own steps, then the decision (Joined, Not selected, Withdrew). Search, "Applied twice" flags, and people kept from the last round. |
| Applicant | LC recruiters | Answers, CV link, steps with dates, interview time and interviewers, scores, ready-made emails that open in the recruiter's own mail app, and the decision. Joined reminds the recruiter to add the person in EXPA. |
| Your interviews | Interviewers | Scorecard: each criterion from 1 (Weak) to 4 (Strong) and a note. Others' scores show only after you save yours. The menu shows how many are left to score. |
| Recruitment setup | LCP, LCVP MXP | The LC's steps, task, interview criteria and email templates. |
| National recruitment | MCP, MCVP MXP | Every LC's numbers by step, applications whose university matched no LC, rounds, whether AIESEC Forms is connected, and CV files to delete from Drive. They also delete an application when the applicant asks. |
| Onboarding | MXP teams, LCP, MCP, MCVP MXP | Newcomers and leavers of a committee, with tasks done, overdue tasks, buddy and exit survey. A checklist opens when someone's first role starts in EXPA, or the day after their last role ends, and finishes when its last task is ticked. |
| Checklist | The person, their buddy, the MXP team | Tasks with due dates, for the member or the MXP team; each ticks their own. The MXP team picks a buddy from the committee's current members. Leavers answer a three-question exit survey, which the MXP team and LCP see with their name. |
| Checklists setup | LCP, LCVP MXP, MCP, MCVP MXP | The committee's onboarding and offboarding tasks, each with who does it, days to do it and an optional link. Changes apply to checklists opened afterwards. |
| Meetings | Current members | The meetings you're expected at, upcoming and past. Leaders who run meetings see all of their committee's, plan new ones for the whole committee, one team or its leaders, once or as a weekly, two-weekly or monthly series of up to 26, and see who is away in the next 30 days. |
| Meeting | People expected, leaders | When, where, the online link, agenda and "Add to calendar". Leaders take attendance (Present, Late, Excused, Absent) from an hour before until two weeks after, add or remove people, edit, copy or cancel it. In a series, edits, cancelling and adding or removing people can also apply to the later meetings that haven't started. |
| Events | Current members | Events of your LC and the MC (conferences, trainings, socials, info sessions, partner events), upcoming and past, and any you took part in. Holders of "Create events" add them for their committee; MC roles for any. |
| Event | Members who can see it | When (up to 14 days), where, the online link, "Add to calendar", and how you took part. Creators edit or cancel it. Holders of "Mark who took part" tick members and choose Attended, Organised or Facilitated, from the start until 30 days after the end; at an MC event, LC markers mark their own LC's members. Only people who took part are recorded; events add no hours. |
| Calendar link | Current members | A private link to add your meetings (from 60 days back), your committees' and the MC's events, and away days to Google, Apple or Outlook Calendar. It is signed with `SESSION_SECRET`, so changing that secret stops every link. "Get a new link" replaces it; "Turn off" removes it. Once you no longer hold a position it serves an empty calendar. |
| Hours | Current members | Your hours this term: meetings you attended count their length, and ClickUp tasks you deliver count once they have hours, linking to each task. Members don't type hours. Hours logged before ClickUp still count, and leaders can still decide any that wait. |
| Set hours | Team leaders, the VP of the member's function, the LCP, people leads | Their team's ClickUp tasks this term, delivered ones first, with one Save for the lot. A blank field uses ClickUp's estimate when the task has one. Quarter hours, up to 200 a task, never on your own tasks. Each assignee of a shared task gets their own hours from their own leader. |
| Away days | Current members | Dates you can't take part, with a reason. Leaders see them on Meetings and on the attendance sheet. |
| Announcements | Current members, leaders | Notices for the whole committee, one team or its leaders, shown on Home until their last day (up to 60 days). Whoever holds "Post announcements" posts, edits and deletes them. |
| Recognition | Current members | Thank someone in a committee you're in for something they did, with one of AIESEC's six values. MC members can recognise anyone. The recipient's committee sees it here and on their profile; the giver or recipient can delete it. |
| Badges | Anyone who can open the profile | Earned from what the portal already holds: finished first weeks, meetings, hours, events (taking part, organising or facilitating), recognition, being a buddy, interviews, a handover, terms served. Nothing is stored. |
| Badge posts | The badge's owner | Share on your own badge opens a preview of a square image: a gold medal with the badge's number or icon on AIESEC blue, the badge, your name (or not) and AIESEC in Lebanon, all in Lato. Share sends it to an app on your device; Download image saves it. Drawn fresh each time, never stored. |
| Membership letter | Members and alumni | A printable letter of your roles, committees, dates, hours, how many events you took part in and up to 10 you organised or facilitated. Each printed letter keeps a reference; anyone can check it at /verify, which shows the name, roles and date only, is rate limited and not indexed. |
| Your growth | Members | Up to 5 goals a term with a status and note, your reviews, your learning record (conferences, courses and workshops you add, and trainings attended from Meetings), and what you'd like to do next term. |
| Reviews | Leaders | The people you review in a committee, their goals this term, and a mid-term and end-of-term review each. A review has the member's part and the leader's: what went well, what to work on, the six leadership qualities from AIESEC's Leadership Development Model (Activating leadership, Demonstrating integrity, Enjoying participation, Living diversity, Striving for excellence, Acting sustainably) as Strength, Growing or Focus next, and the leader's next steps. Each side sees the other's part once saved; either marks it discussed, which freezes it. No scores. |
| Next term | MXP leads, presidents | Who wants to lead next term with their role, terms, hours and attendance; each current leader and who wants their role; who is stepping back or not sure. |
| Reports | Presidents, VPs, the MC | A committee's term beside the term before: people (members, leaders, joined, left, stayed), recruitment, onboarding and leaving, meetings and hours, engagement and growth, with a chart of the last four terms. While a term runs it is compared with the term before up to the same date. Targets for six headline figures, set by the LCP or the MC, show as met or not. The MC also compares every LC (with a CSV) and prints an impact summary. Counts only, no names; people who opted out of statistics in EXPA are left out, and averages of answers show from 5 answers. |
| Policies | Members | Policies AIESEC in Lebanon asks members to accept, such as the code of conduct, for every member or for team leaders and above. Each acceptance is kept with its version; "Ask everyone to accept again" makes a new one. Admins write and retire policies; people leads see who in their committee hasn't accepted. |
| Raise a concern | Members and alumni | A concern about behaviour, harassment, safety, money or personal data, sent to an LC's case handlers or to the MC only, with a name or anonymously. Anonymous concerns keep no name, no time of day and no audit entry. The sender sees only Received, Being handled or Closed. |
| Cases | Presidents, MXP leads, the DPO | Concerns as cases: take one, link the people involved (who can then never open it), add notes that can't be edited, move it to the MC, close it with an outcome and a summary, reopen it. Every opening is in the audit log. MC case handlers can delete a closed case. The DPO also reads concerns about personal data. |
| Check-ins | People leads | Members who were absent from their last 2 meetings or haven't signed in for 30 days, a note for each check-in (they leave the list for 30 days), and pulse checks: one question from 1 to 5 and an optional comment. People leads see each answer with its name, lowest first, and who hasn't answered. |
| Handover | Members and alumni | One handover per role held. The next holders of the same role in the same committee read what the people before them wrote. |
| Access | Admins | Which roles hold which recruitment, onboarding, meetings, events, engagement, growth, reports and compliance right. The MCM IM always keeps admin. |
| View as | Admins, test copies only | Shows the portal as another role would see it, read-only, for an hour. Off on the live site whatever the settings say. |
| Audit log | Platform admin, DPO | Sign-ins and changes, including partner offers, newest first. |
| Report a problem | Members and alumni | Describe what went wrong, where (filled in from the page you came from) and add a screenshot if you like: PNG, JPEG, WebP or GIF up to 2 MB. Up to 5 a day. You see each report's status. |
| Bug reports | Admins | New and open reports first, with the page, browser, screenshot and who sent it. Statuses: New, Looking into it, Fixed, Won't fix. The menu counts new reports, and Home shows a card while there are any. Screenshots are re-saved as WebP of at most 2,000 pixels, which drops location and other hidden data, and only admins can open them. |
| Member sync | Admins | Sync now runs the nightly job straight away, and the last 20 runs show when, who pressed it (or the schedule), the result and what changed. One run at a time, at most 6 by hand an hour. |
| ClickUp | Admins | Save ClickUp personal tokens (checked with ClickUp, encrypted, never shown again) and connect any number of lists by link or ID, each to a committee and with the statuses that count as delivered (by default ClickUp's Done and Closed groups). A task counts on the first day it is seen delivered, and stops if it is reopened; delivered tasks that leave the list keep counting. Assignees are matched to members by the email on their portal profile when exactly one member has it; admins link or unlink the rest. Syncs every night and with Sync now. |
| Usage | Admins | Which parts of the portal people open over the last 7, 30 or 90 days, compared with the period before: people, the share of current members, visits, a chart of people each day, and every feature including those nobody opened. Counts only, never names. A person counts once a day per feature; View as and public pages don't count. |
| Nightly job | System | Syncs people and positions from GIS, signs out people who left, opens and closes onboarding and offboarding checklists, syncs ClickUp lists, and clears expired application-limit counters. Admins can also run it from Member sync. |

### Who sees what

Roles come from EXPA positions, through rules stored in the `role_rules` table. An MC manager (MCM) has the same access as the MCVP of the same function: below, MCVP means either.

| Role | Sees |
|---|---|
| Every member | Their own record. Names, roles and teams in their LC and the MC this term |
| LCP | Names and roles in their LC, and every full record there |
| LCVP | Names and roles in their LC. Full records of people in their function; the LCVP MXP sees everyone in the LC |
| MCP, MCVP MXP | Names, roles and full records across AIESEC in Lebanon |
| Other MCVPs | Names and roles across AIESEC in Lebanon |
| IM (MCVP or MCM) | What other MCVPs have, plus platform admin and data protection officer: public site editor, privacy requests, audit log, member sync, ClickUp, bug reports and usage. |

Recruitment rights are set per role on the Access page (table `access_rights`). The defaults: the MCP and MCVP MXP hold every right across all LCs; the LCP and LCVP MXP see, move, interview and set up their LC; MXP team leaders see, move and interview; MXP team members see and interview; other VPs and team leaders interview. Rounds and admin are national rights, for MC roles only. Onboarding rights: the MCP and MCVP MXP see newcomers and leavers in every committee and set up its checklists; the LCP and LCVP MXP do both for their LC; MXP team leaders and members see newcomers and leavers and tick tasks. Meetings rights: the MCP, MCVPs, LCPs, LCVPs and team leaders run meetings; the MCP, MCVP MXP, LCP, LCVP MXP and MXP team leaders see everyone's attendance and hours. Events rights: the MCP, MCVPs, LCPs and LCVPs create events for their committee, MC roles for any; the MCP, MCVP MXP, LCP and LCVP MXP mark who took part at their committee's events, and LC roles also mark their own members at MC events. Engagement rights: the MCP, MCVPs, LCPs, LCVPs and team leaders post announcements; the MCP, MCVP MXP, LCP, LCVP MXP and MXP team leaders check in with members and run pulse checks. Growth rights: the MCP, MCVP MXP, LCP and LCVP MXP review people in their committee who don't rank above them and see next-term plans. Team leaders, LCVPs and presidents always review the people they lead. MC roles hold them in every committee. Reports rights: the MCP, MCVPs, LCP and LCVPs see their committee's reports, and MC roles every committee's, all LCs and the impact summary; the MCP, MCVP MXP and LCP set targets. Compliance rights: the MCP, MCVP MXP, LCP and LCVP MXP see who accepted policies and handle cases in their committee, MC roles in every committee; admins write policies.

VPs open the records of their team and their team leaders' teams: their function in their committee. MXP VPs and presidents open everyone in their committee, and the MCP and MCVP MXP everyone. Anyone who can open a full record sees the details and when the person last signed in. The emergency contact is only for the person, the LCP and LCVP MXP of their LC, the MCP and the MCVP MXP.

### Members' details from EXPA

At each sign-in the portal reads the member's phone, email, birthday and latest studies from EXPA with their own token, and copies them into `person_details`. A detail the member changed in the portal is listed in `member_fields` and is left alone; clearing it in the form hands it back to EXPA. Nothing is written to EXPA. If EXPA can't be read, sign-in still works and the details stay as they were.

## Stack

- [Next.js 16](https://nextjs.org) (App Router, Server Actions), React 19, TypeScript
- Tailwind CSS 4 with a small design system in `app/design-system.css`, light and dark themes
- PostgreSQL on Supabase through [Prisma 7](https://www.prisma.io) and `@prisma/adapter-pg`
- AIESEC sign-in (OAuth) and the GIS GraphQL API, server side only
- Zod for every input, Vitest with an in-memory Postgres (PGlite), Playwright with axe
- Hosted on Vercel; the nightly job runs on a GitHub Actions schedule

## Getting started

Needs Node.js 24 (22 runs the app, but the end-to-end stack needs 24).

```bash
npm install
cp .env.example .env.local   # then fill it in
npx prisma migrate deploy    # creates the tables in the database in DIRECT_URL
npm run dev                  # http://localhost:3000
```

### Environment

Every variable is listed in `.env.example`. Secrets live only in `.env.local` (or `.env`) and in Vercel, never in git.

| Variable | Where it comes from |
|---|---|
| `GOOGLE_SCRIPT_URL` | The Apps Script web app that writes to the recruitment sheet |
| `DATABASE_URL`, `DIRECT_URL` | Supabase, Project Settings > Database (pooled and direct connection) |
| `DATABASE_CA_CERT` | Supabase, Project Settings > Database > SSL configuration > Download certificate. Paste the PEM; `\n` for newlines is fine |
| `GIS_SERVICE_TOKEN` | A service token for this app, used only on the server |
| `AIESEC_CLIENT_ID`, `AIESEC_CLIENT_SECRET`, `AIESEC_REDIRECT_URI` | The OAuth app registered with AIESEC. The callback is `/api/auth/callback` |
| `SESSION_SECRET`, `CRON_SECRET` | 32 or more random characters each: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` |
| `FORMS_WEBHOOK_SECRET` | The signing secret AIESEC Forms shows when you add the webhook. Paste it only into Vercel |
| `SECRETS_KEY` | Encrypts the ClickUp tokens admins save: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`. Paste it only into Vercel. A new key means saving each token again |
| `VIEW_AS` | `on` turns on View as for test copies. Leave it `off`; the live site ignores it |

## Scripts

| Command | Does |
|---|---|
| `npm run dev` | Development server |
| `npm run build`, `npm start` | Production build and server |
| `npm run lint` | ESLint |
| `npm run typecheck` | Route types, then TypeScript |
| `npm test` | Unit and database tests (Vitest, in-memory Postgres) |
| `npm run test:e2e` | End-to-end and accessibility tests (Playwright) |

The end-to-end tests need no real accounts. `e2e/stack.mts` starts an in-memory Postgres, stand-ins for AIESEC sign-in, GIS and Google Sheets, and the app on port 3200. Install the browser once with `npx playwright install chromium`.

CI (`.github/workflows/ci.yml`) runs lint, types, unit tests, end-to-end tests and a gitleaks secret scan on every pull request.

## Deploying

1. Set the environment variables in Vercel. `AIESEC_REDIRECT_URI` is `https://members.aieseclb.org/api/auth/callback`.
2. Apply new migrations before deploying code that needs them: `npx prisma migrate deploy`, run with the production `DIRECT_URL`.
3. `.github/workflows/nightly.yml` calls `/api/cron/nightly` at 01:17 UTC with `CRON_SECRET` as a bearer token. Add the same `CRON_SECRET` in GitHub (Settings, Secrets and variables, Actions, as a repository secret). GitHub runs schedules from the default branch only, can start them late, and turns them off after 60 days without a commit in a public repository; on the workflow's page in the Actions tab, Run workflow starts it by hand and Enable workflow turns it back on.
4. Applications: in AIESEC Forms, open the application form, add a webhook to `https://members.aieseclb.org/api/forms/applications` and copy its signing secret into Vercel as `FORMS_WEBHOOK_SECRET`. Send a test from AIESEC Forms; the national recruitment page then shows the form as connected. Paste the form's share link into the public site editor (Page text, Application form link) to show it on the apply page.
5. ClickUp: set `SECRETS_KEY` in Vercel, then on ClickUp (Admin) save a personal token from a ClickUp account that belongs to the lists' workspaces (in ClickUp: your avatar, Settings, Apps, API Token) and connect each list by its link. Pick the delivered statuses per list on its page. Free plans allow 100 ClickUp requests a minute per token; a sync uses one per 100 tasks.
6. Uptime: point a free monitor, such as UptimeRobot, at `https://members.aieseclb.org/api/health` every 5 minutes. It answers 200 while the portal works, with each check in JSON, and 503 when the database is down. GET and HEAD both work.

Public pages are rendered on request, with their content cached. If the database is down they still load with the default text; the apply page then asks people to write to the contact email, since the list of universities lives in the database.

## Data protection

- The portal keeps only what it needs: name, EXPA ID, positions, the details members keep up to date, sign-ins and an audit log of IDs and action codes. Free text and names never go into the audit log, and logs pass through a redacting logger.
- Data is kept until someone asks for it to be deleted. Nothing is deleted on a schedule; only the hashed network addresses behind the application limit expire after a day.
- Members ask for deletion from Your data; the data protection officer completes it from Privacy requests, which deletes their details, sign-ins, checklists, exit survey answers, attendance, events they took part in, hours, away days, recognition given and received, letters, check-in notes, pulse answers, goals, reviews about them, learning, next-term plans, policy acceptances, their calendar link, problems they reported with their screenshots, their portal use, and their ClickUp link (the email and name ClickUp shows for them). Concerns they sent stay without their name, and cases involving them stay, as other people's safety depends on them; MC case handlers can delete a closed case. Their name, roles and handovers stay, as the committee's history. What they did for others stays without their name: reviews and check-ins they wrote, meetings and events they planned, attendance and event participants they marked, hours they set or confirmed, tasks they ticked, announcements, pulse checks and offers. Interviews they held stay with their name, as part of the applicant's record. Applicants write to the contact email, and the MCP or MCVP MXP deletes the application from its page. Its CV stays in the form owner's Google Drive, so the link is listed on "CVs to delete" until someone deletes the file and marks it done.
- Applications arrive only with a valid AIESEC Forms signature from the last 5 minutes, at most 256 KB each.
- Row-level security is on for every table, so the Supabase API can't read them; only the server connects.
- Member quotes appear on the site only with a recorded consent date and wording.

The privacy notice is in `app/privacy/page.tsx`. Change it together with the AIESEC in Lebanon Privacy & Cookie Policy.

## Project layout

```
app/              routes: public pages, /app (portal), /api (auth, cron, AIESEC Forms, usage, health)
components/       site header and footer, portal parts, design system parts
lib/access/       roles from positions, and the access policy
lib/auth/         OAuth, sessions, the signed-in person
lib/security/     rate limits, bearer checks, client IPs, safe return paths, sealed secrets (AES-256-GCM)
lib/data/         every database read and write, each checked against the policy
lib/gis/          GIS client
lib/jobs/         nightly sync, ClickUp sync, sign-outs and clean-up
lib/clickup/      ClickUp client (read only) and rules: list links, delivered days, hours
lib/content/      public site sections, page text and their validation
lib/benefits/     offer categories and validation
lib/recruitment/  form answers, webhook signatures, rounds, default steps, criteria and emails
lib/people/       members' details: validation, phone numbers, values from EXPA
lib/onboarding/   default checklists, when checklists open, setup validation
lib/meetings/     attendance rules, series dates, calendar files and signed links, meeting and away validation
lib/events/       event kinds and parts, the marking window, terms, form validation
lib/engagement/   AIESEC values, badges and their posts, drift signs, letter codes, pulse results, form validation
lib/growth/       who reviews whom, leadership qualities, next-term seats, form validation
lib/analytics/    how each report figure is counted, targets, CSV
lib/compliance/   case kinds and outcomes, who must accept a policy, form validation
lib/platform/     sync now limits, bug report rules and screenshots, portal features for usage, status checks
prisma/           schema and migrations
assets/fonts/     Lato for badge posts (SIL Open Font License)
tests/, e2e/      unit and database tests, end-to-end tests
```

Pages never import Prisma directly; a test in `tests/architecture.test.ts` enforces this.

## What comes next

1. Partner benefits, next: offers from the partner portal, partner logos

### Category photos

Each offer card shows a photo for its category from `public/images/benefits/` (`food.jpeg`, `learning.jpeg`, `travel.jpeg`, `health.jpeg`, `shopping.jpeg`, `services.jpeg`). Until a photo is added, the card shows the category's icon on a coloured tile. Use 16:9 photos at least 1600 pixels wide, with no text, logos or recognisable faces.
