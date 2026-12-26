import type { Tour } from ".";

export const RECRUITMENT_TOURS: Tour[] = [
  {
    path: "/app/recruitment",
    steps: [
      { title: "Recruitment", body: "Follow everyone who applies to join AIESEC in Lebanon, from their application to the decision." },
      { target: "[data-tour='round']", title: "Round", body: "Pick a round to see who applied in it. You start on the latest one to open." },
      { target: "#main div:has(> table th[scope='row'])", title: "Committees", body: "Applicants at every step and outcome, per committee. Open a committee to see who they are." },
      { target: "[data-tour='rounds']", title: "Rounds", body: "Each round's dates and whether it's open. Applications join the latest round to have opened when they arrive." },
      { target: "#main nav[aria-label='Steps']", title: "Steps", body: "How many applicants are at each step. Pick one, or an outcome at the end, to list them." },
      { target: "#main a[href*='kept=1']", title: "Kept from earlier rounds", body: "People not selected in an earlier round who asked to be considered again." },
      { target: "#main div:has(> table a[href^='/app/recruitment/'])", title: "Applicants", body: "Open anyone to see their answers, interview and scores." },
    ],
  },
  {
    path: "/app/recruitment/[id]",
    steps: [
      { title: "Applicant", body: "One person's application, their interview and where they stand in your steps." },
      { target: "#main details:has(a[href^='mailto:'])", title: "Email", body: "Pick an email for any step. It opens in your email app, filled in with their details." },
      { target: "[data-tour='applicant-actions']:has(> form)", title: "Decision", body: "Mark them Joined or Not selected. If they pull out, Withdrew is in the ⋯ menu." },
      { target: "[data-tour='track']:has(button)", title: "Move them on", body: "Pick a step to move them there. Each step shows the day they reached it." },
      { target: "[data-tour='track']:not(:has(button))", title: "Their steps", body: "Where they are in your process, with the day they reached each step." },
      { target: "[data-tour='interview']", title: "Interview", body: "When it is, who interviews, and their scores. Interviewers see others' scores once they save their own." },
      { target: "[data-tour='answers']", title: "Answers", body: "What they wrote when they applied, with their CV if they sent one." },
    ],
  },
  {
    path: "/app/recruitment/cvs",
    steps: [
      { title: "CVs to delete", body: "Deleted applications leave their CVs in Drive. Remove each file, then clear the list." },
      { target: "#main section.card > ul", title: "The files", body: "Each link opens a CV in Drive. Delete the file there." },
      { target: "#main section.card form", title: "I deleted them all", body: "Once every file is gone from Drive and its bin, choose this to clear the list." },
    ],
  },
  {
    path: "/app/recruitment/interviews",
    steps: [
      { title: "Your interviews", body: "Everyone you've been asked to interview, with a scorecard for each." },
      { target: "#main ul:has(a[href^='/app/recruitment/interviews?i='])", title: "Applicants", body: "Pick someone to open their scorecard. Those still to score come first, and a tick marks the ones you've done." },
      { target: "#main section.card details", title: "Answers", body: "Open to read what they wrote when they applied, and their task answer if they sent one." },
      { target: "#main section.card fieldset", title: "Scores", body: "Rate them from 1 to 4 on each criterion your committee set." },
      { target: "#main section.card form button[type='submit']", title: "Save", body: "Other interviewers only see your scores once they've saved their own. You can change yours at any time." },
    ],
  },
  {
    path: "/app/recruitment/setup",
    steps: [
      { title: "Recruitment setup", body: "Shape how your committee recruits: the steps applicants go through, what interviewers score and the emails you send." },
      { target: "#main .tabs", title: "Switch tabs", body: "Steps and interview criteria are on one tab, the emails you send applicants on the other." },
      { target: "[data-tour='steps']", title: "Steps", body: "Add, rename or reorder the steps between Applied and Decision. Switch the task on if you send one." },
      { target: "[data-tour='criteria']", title: "Interview criteria", body: "What interviewers score each applicant on, from 1 to 4. Add, rename or reorder them." },
      { target: "#main ul:has(a[href*='tab=emails&t='])", title: "Emails", body: "Pick an email to edit. It opens, filled in, from the Email menu on each applicant's page." },
      { target: "#main p[aria-label='You can use']", title: "Details that fill in", body: "Use these in the subject or message. Each is swapped for the real detail, such as their first name." },
    ],
  },
  {
    path: "/app/onboarding",
    steps: [
      { title: "Onboarding", body: "Every newcomer and leaver in your committee gets a checklist. Follow how far each one has got." },
      { target: "#main a[href^='/app/onboarding/setup']", title: "Checklists", body: "Choose the tasks your committee's newcomers and leavers get, who does each and when." },
      { target: "#main nav[aria-label='Who']", title: "Newcomers and leavers", body: "Switch between people joining and people leaving. The numbers count checklists still open." },
      { target: "#main nav[aria-label='Show']", title: "In progress or finished", body: "A checklist moves to Finished once its last task is ticked." },
      { target: "#main section.card:has(table)", title: "Progress", body: "Open anyone to see their checklist and tick off tasks. The overdue tag shows who needs a nudge." },
    ],
  },
  {
    path: "/app/onboarding/[id]",
    steps: [
      { title: "Checklist", body: "What to do in the first weeks after joining, or before leaving, and who does each part." },
      { target: "#main section[aria-labelledby='tasks']:has(button[aria-pressed])", title: "Tasks", body: "Tick a task once it's done. The tag says whose it is, and the date says when it's due." },
      { target: "#main section[aria-labelledby='tasks']:not(:has(button[aria-pressed]))", title: "Tasks", body: "Each task, whose it is and when it's due. A tick marks the ones done." },
      { target: "#main section[aria-labelledby='buddy']:has(select)", title: "Buddy", body: "Pair them with an experienced member who can answer their questions. Pick one and save." },
      { target: "#main section[aria-labelledby='buddy']:not(:has(select))", title: "Buddy", body: "An experienced member there to answer questions during the first weeks." },
      { target: "#main section[aria-labelledby='survey']:has(form)", title: "Exit survey", body: "Why you're leaving and whether you'd recommend AIESEC. You can change your answers after sending." },
      { target: "#main section[aria-labelledby='handover']:has(a[href='/app/handover'])", title: "Handover", body: "Leave notes for whoever takes your role next, so they don't start from nothing." },
    ],
  },
  {
    path: "/app/onboarding/setup",
    steps: [
      { title: "Checklists", body: "The tasks every newcomer and leaver in your committee gets, with who does each and when." },
      { target: "#main section[aria-labelledby='ONBOARDING']", title: "Newcomers", body: "Open a task to change it, or move it with the arrows. Due days count from their first role's start." },
      { target: "#main ol > li:last-child > details", title: "Add a task", body: "Name it, say who does it and when. A link can point to any web page or portal page." },
      { target: "#main section[aria-labelledby='OFFBOARDING']", title: "Leavers", body: "Tasks after someone's last role ends. Every leaver also gets the exit survey and handover." },
    ],
  },
];
