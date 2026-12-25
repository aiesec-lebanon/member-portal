import type { Tour } from ".";

export const ADMIN_TOURS: Tour[] = [
  {
    path: "/app/admin/access",
    steps: [
      { title: "Who can do what", body: "Give each role its rights in the portal. People get the rights of every role they hold." },
      { target: "#main .page-head button[type='submit']", title: "Save your changes", body: "Ticks take effect once you save, from each person's next page." },
      { target: "#main table", title: "Roles and rights", body: "Tick a box to give a role that right. Member Committee roles get it for every LC, LC roles for their own LC." },
    ],
  },
  {
    path: "/app/admin/audit",
    steps: [
      { title: "Audit log", body: "A record of sensitive actions in the portal, such as sign-ins, access changes and privacy requests, newest first." },
      { target: "#main [role='region'][aria-label='Audit log']", title: "Who did what", body: "Each row is one action. The About column names the record it touched and the start of its ID." },
      { target: "#main a[href^='/app/admin/audit?before=']", title: "Older entries", body: "Go further back in the log, a page at a time." },
    ],
  },
  {
    path: "/app/admin/bugs",
    steps: [
      { title: "Bug reports", body: "What members report going wrong in the portal. Set a status on each so they know where it stands." },
      { target: "#main nav[aria-label='Reports']", title: "Open and closed", body: "Reports marked Fixed or Won't fix move to Closed. Reopen one there if the problem comes back." },
      { target: "#main li.card", title: "Each report", body: "What went wrong, in their words, with the page, the browser and any screenshot they added." },
      { target: "#main li.card div:has(> form)", title: "Set the status", body: "The person who reported it sees the status you pick. Mark it Fixed once the fix is live." },
    ],
  },
  {
    path: "/app/admin/clickup",
    steps: [
      { title: "Hours from ClickUp", body: "Connect your teams' ClickUp lists, so the tasks they deliver count as volunteer hours." },
      { target: "#main section[aria-labelledby='lists'] .card-head button", title: "Sync now", body: "Lists sync every night. Use this to bring in tasks delivered since then." },
      { target: "#main [role='group'][aria-labelledby='lists']", title: "Connected lists", body: "The Counts when column shows the statuses that mark a task delivered. Open a list to change them." },
      { target: "#main form:has([name='link'])", title: "Connect a list", body: "Paste the list's link from ClickUp and pick the committee its hours count for." },
      { target: "section[aria-labelledby='accounts']", title: "ClickUp accounts", body: "Save a token from a ClickUp account that can see the lists you want to connect." },
      { target: "section[aria-labelledby='people']", title: "People to link", body: "Assignees whose email didn't match a member wait here. Link each one, or mark them as not a member." },
    ],
  },
  {
    path: "/app/admin/clickup/[id]",
    steps: [
      { title: "ClickUp list", body: "Choose which committee this list's hours count for, and when its tasks count as delivered." },
      { target: "#main .field:has([name='accountId'])", title: "Read with", body: "The saved account the portal reads this list with. Pick another if its token was removed." },
      { target: "#main fieldset:has([name^='done:'])", title: "Counts as delivered", body: "Tick the statuses that mean done. Until you tick one, no task from this list counts." },
      { target: "section[aria-labelledby='settings'] button[type='submit']", title: "Save and sync", body: "Tasks that now count show up straight away, without waiting for the nightly sync." },
    ],
  },
  {
    path: "/app/admin/content",
    steps: [
      { title: "Public site", body: "Edit what visitors read on the AIESEC in Lebanon website, from member quotes and events to page text." },
      { target: "#main nav[aria-label='Content types']", title: "Parts of the site", body: "Each tab is one part of the public site. The number is how many entries it has." },
      { target: "#main ul:has(button[role='switch'])", title: "Entries in order", body: "They show on the site in this order. Use the arrows to move one, or open it to edit." },
      { target: "#main form:has(> button[role='switch'])", title: "Shown or hidden", body: "Hide an entry to take it off the site without deleting it. A quote can only show with consent on file." },
      { target: "#editor", title: "Edit or add", body: "Save and publish puts it on the site. Save as draft keeps it hidden until you're ready." },
      { target: "section[aria-labelledby='consent-title']", title: "Consent on file", body: "Record when the member agreed in writing to show their quote. Without it, the quote stays hidden." },
      { target: "#main section[aria-label='Page text']", title: "Page text", body: "Headings and short lines across the site, grouped by the page they're on." },
    ],
  },
  {
    path: "/app/admin/privacy",
    steps: [
      { title: "Privacy requests", body: "Members' requests about their own data: to correct or delete it, or to object to or pause a use of it." },
      { target: "#main nav[aria-label='Request status']", title: "Open and closed", body: "Closed requests move to Done or Rejected, so Open shows only what still needs a reply." },
      { target: "#main [role='region'][aria-label='Privacy requests']", title: "Each request", body: "Who asked and what for. Open requests are due a month after they were sent." },
      { target: "#main [role='region'][aria-label='Privacy requests'] td:has(form)", title: "Close a request", body: "Mark it done once you've acted, or reject it. Delete data asks you to confirm first." },
    ],
  },
  {
    path: "/app/admin/sync",
    steps: [
      { title: "Member sync", body: "Keep the portal's people, roles and offices in step with EXPA, and check how each sync went." },
      { target: "[data-tour='sync-now'] button", title: "Sync now", body: "Bring in today's EXPA changes, such as a new role, without waiting for tonight. It takes up to a minute." },
      { target: "section[aria-labelledby='runs']", title: "Recent syncs", body: "Each sync, who ran it and what it updated. If one failed, the reason shows beside it." },
    ],
  },
  {
    path: "/app/admin/usage",
    steps: [
      { title: "Portal usage", body: "How many people open the portal, and which parts they use most and least." },
      { target: "#main nav[aria-label='Period']", title: "Time period", body: "Choose how far back to look. Changes compare with the same number of days before." },
      { target: "#main .stat-card", title: "People and visits", body: "Everyone who opened the portal in the period. The cards beside it show current members and visits." },
      { target: "section[aria-labelledby='daily']", title: "People each day", body: "Pick a bar to see that day's count, or show it as a table to read every day." },
      { target: "section[aria-labelledby='features']", title: "Features used", body: "How many people opened each part of the portal, and whether that rose or fell." },
    ],
  },
  {
    path: "/app/admin/view-as",
    steps: [
      { title: "View as", body: "Check what a role can see and do, such as after you change its ticks on Access." },
      { target: "#main .field:has([name='role'])", title: "Pick a role", body: "The same roles as on the Access page. You see the portal with that role's rights." },
      { target: "#main .field:has([name='officeId'])", title: "Pick the committee", body: "For an LC role, the LC you see it in. Member Committee roles see every LC, so they don't need one." },
      { target: "#main .field:has([name='fn'])", title: "Pick a function", body: "Roles named Other, such as Other LCVPs, need one. You see the portal as someone in that function." },
      { target: "#main form button[type='submit']", title: "Start viewing", body: "A banner stays at the top while you view. Choose Exit on it to go back to your own view." },
    ],
  },
  {
    path: "/app/reports",
    steps: [
      { title: "Committee reports", body: "A committee's term in figures, from people and recruitment to hours and growth, beside the term before." },
      { target: "#main .page-head > div:has(select)", title: "Term and committee", body: "Pick the term to see, and the committee if you see more than one." },
      { target: "#main a[href^='/app/reports/targets']", title: "Set targets", body: "Choose what the committee aims for this term. The main figures then show each target and whether it's met." },
      { target: "#main nav[aria-label='Reports']", title: "More reports", body: "All LCs puts every LC side by side. Impact sums up the term for partners and the national board." },
      { target: "section[aria-labelledby='headline']", title: "Main figures", body: "The term at a glance, each with its change since the term before." },
      { target: "section[aria-labelledby='trend']", title: "Recent terms", body: "How the main figures moved over the last few terms. Show the numbers to read each value." },
      { target: "section[aria-labelledby='people']", title: "In detail", body: "Each card sets the term beside the one before. A dash means there's nothing to count." },
    ],
  },
  {
    path: "/app/reports/impact",
    steps: [
      { title: "Impact report", body: "The term's results for all of AIESEC in Lebanon on one page, ready for partners and the national board." },
      { target: "#main .page-head label:has(select)", title: "Pick a term", body: "The summary covers one term. This term's figures count up to today." },
      { target: "#main .page-head button", title: "Print or share", body: "Print the summary, or save it as a PDF to send. The portal around it is left out." },
      { target: "#main nav[aria-label='Reports']", title: "More reports", body: "Committee shows one committee in depth. All LCs puts every LC side by side." },
      { target: "#main article dl", title: "The figures", body: "Every committee's results added together, from hours volunteered to leavers who would recommend AIESEC." },
    ],
  },
  {
    path: "/app/reports/lcs",
    steps: [
      { title: "All LCs", body: "Every LC's main figures side by side, so you can compare them and see where to help." },
      { target: "#main .page-head label:has(select)", title: "Pick a term", body: "The table covers one term. This term's figures count up to today." },
      { target: "#main a[href^='/app/reports/lcs/csv']", title: "Download CSV", body: "Take the table into a spreadsheet for your own charts or a board report." },
      { target: "#main nav[aria-label='Reports']", title: "More reports", body: "Committee shows one committee in depth. Impact sums up the term for partners and the national board." },
      { target: "#main table", title: "Every LC", body: "Open an LC's name for its full report. The last row adds up all LCs." },
    ],
  },
  {
    path: "/app/reports/targets",
    steps: [
      { title: "Set targets", body: "Give a committee goals for this term or the next, to track on its report." },
      { target: "#main .page-head > div:has(select)", title: "Term and committee", body: "Set this term's targets, or plan the next term's ahead. Pick the committee if you set them for more than one." },
      { target: "section[aria-labelledby='targets']", title: "Meeting a target", body: "A target counts as met once the committee's figure reaches it." },
      { target: "section[aria-labelledby='targets'] button[type='submit']", title: "Save targets", body: "Next term's targets show on its report once that term starts." },
    ],
  },
  {
    path: "/app/policies/new",
    steps: [
      { title: "Add a policy", body: "Write a policy that members must read and accept in the portal." },
      { target: "#main .field:has([name='body'])", title: "What it says", body: "Members read this on Policies before they accept. Sum up a long policy here and link the full text below." },
      { target: "#main .field:has([name='audience'])", title: "Who must accept it", body: "Only people in this group are asked to accept it and see it on Home." },
    ],
  },
  {
    path: "/app/policies/accepted",
    steps: [
      { title: "Who accepted", body: "Check who in your committee has accepted each policy, and who you still need to remind." },
      { target: "#main .page-head label:has(select)", title: "Pick a committee", body: "Acceptances show one committee at a time." },
      { target: "#main section[aria-labelledby^='accepted-']", title: "Each policy", body: "Shows how many have accepted. Anyone still to accept is listed by name, so you can follow up." },
    ],
  },
];
