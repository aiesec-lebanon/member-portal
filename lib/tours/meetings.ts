import type { Tour } from ".";

export const MEETING_TOURS: Tour[] = [
  {
    path: "/app/hours",
    steps: [
      { title: "Your hours", body: "Everything you give AIESEC in Lebanon this term adds up here, from meetings and ClickUp tasks." },
      { target: "#main .stat-card", title: "This term", body: "Your total so far. The cards beside it split it into meetings and tasks." },
      { target: "section[aria-labelledby='team']", title: "Your team's tasks", body: "Tasks your team finished in ClickUp. Add the hours any of them are missing." },
      { target: "section[aria-labelledby='confirm']", title: "Hours to confirm", body: "Hours your team logged by hand wait here until you confirm or decline them." },
      { target: "section[aria-labelledby='tasks']", title: "Delivered tasks", body: "Your finished ClickUp tasks. Each one counts once its hours are set." },
      { target: "section[aria-labelledby='meetings']", title: "Meetings", body: "Meetings you were marked present at count on their own." },
    ],
  },
];
