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
  {
    path: "/app/hours/tasks",
    steps: [
      { title: "Set hours", body: "Give your team's ClickUp tasks the hours they took, so each member's work counts." },
      { target: "#main .tabs", title: "Two lists", body: "Need hours lists tasks still without hours. Hours set holds the rest, if you need to change one." },
      { target: "#main tbody tr", title: "Each member's hours", body: "Type the hours this member spent on the task. Left blank, it uses ClickUp's estimate when there is one." },
      { target: "#main form button[type='submit']", title: "Save hours", body: "Saves every row you changed. Save before you switch lists, or the hours you typed are lost." },
    ],
  },
  {
    path: "/app/meetings",
    steps: [
      { title: "Meetings", body: "Your committee's meetings. Open one for the place, online link and agenda, or to add it to your calendar." },
      { target: "#main .page-head label:has(select)", title: "Pick a committee", body: "Switch to another committee you belong to or lead." },
      { target: "#main a[href='/app/meetings/calendar']", title: "Calendar link", body: "One link brings all your meetings into Google, Apple or Outlook Calendar and keeps them up to date." },
      { target: "#main a[href='/app/away']", title: "Away days", body: "Tell your leaders when exams, travel or a break keep you from meetings." },
      { target: "#main a[href^='/app/meetings/new']", title: "Plan a meeting", body: "Plan one meeting or a series, and choose who is expected." },
      { target: "#main nav[aria-label='When']", title: "Upcoming and past", body: "Past lists earlier meetings with the attendance taken at each." },
      { target: "section[aria-labelledby='away']", title: "Who's away", body: "Members who said they'll miss meetings soon, with the dates and reason. Plan around them." },
    ],
  },
  {
    path: "/app/meetings/[id]",
    steps: [
      { title: "This meeting", body: "When and where it happens, what it covers and who's expected." },
      { target: "#main a[href$='/ics']", title: "Add to calendar", body: "Saves this meeting to the calendar on your phone or computer." },
      { target: "#main a[href^='/app/meetings/new']", title: "Plan another like this", body: "Starts a new meeting with these details filled in. You only pick the date." },
      { target: "section[aria-labelledby='details']", title: "Details", body: "Place, online link and who's expected. Once attendance is taken, your mark shows here too." },
      { target: "section[aria-labelledby='attendance']", title: "Attendance", body: "Everyone expected and, once marked, whether they were present, late, excused or absent." },
      { target: "#main li:has(> fieldset[data-person])", title: "Take attendance", body: "Pick a mark for each person, then Save attendance. Everyone else present fills in whoever is left." },
      { target: "#main form:has(select[name='personId'])", title: "Add someone", body: "Pick a member who should be there but isn't listed yet. They then see the meeting too." },
    ],
  },
  {
    path: "/app/meetings/[id]/edit",
    steps: [
      { title: "Edit meeting", body: "Change when, where or what you'll cover. Everyone expected sees the new details." },
      { target: "#main .field:has([name='scope'])", title: "This or later ones", body: "Choose This and later ones to change the rest of the series the same way." },
      { target: "#main .form-section:has([name='link'])", title: "Place and link", body: "Meeting online? Create a Google Meet link, then paste it into Online link." },
      { target: "#main .field:has([name='agenda'])", title: "Agenda", body: "People expected read it on the meeting's page, so they come prepared." },
    ],
  },
  {
    path: "/app/meetings/new",
    steps: [
      { title: "New meeting", body: "Plan a meeting for your committee, once or as a series. You take attendance on its page afterwards." },
      { target: "#main .field:has([name='repeat'])", title: "Repeat it", body: "Weekly, every two weeks or monthly. Each meeting in the series gets its own page and attendance." },
      { target: "#main .form-section:has([name='link'])", title: "Place and link", body: "Meeting online? Create a Google Meet link, then paste it into Online link." },
      { target: "#main .form-section:has([name='audience'])", title: "Who is expected", body: "Pick the whole committee, one team or leaders. Once it's planned, you add or remove people on its page." },
      { target: "#main .field:has([name='agenda'])", title: "Agenda", body: "People expected read it on the meeting's page, so they come prepared." },
    ],
  },
  {
    path: "/app/meetings/calendar",
    steps: [
      { title: "Calendar link", body: "Bring your meetings and away days into Google, Apple or Outlook Calendar. You set it up once." },
      { target: "#main .card > form", title: "Get your link", body: "Makes a private link just for you. Then add it to your calendar from this page." },
      { target: "#main .field:has(#calendar-link)", title: "Your link", body: "Copy it into any calendar app that can add a calendar from a link." },
      { target: "#main .card div:has(> a[href^='webcal:'])", title: "Add to your calendar", body: "Google Calendar opens in a new tab with your link filled in. Apple and Outlook open it on your device." },
      { target: "#main .card div:has(> form)", title: "Get a new link", body: "Do this if someone else has your link: the old one stops working. Turn off ends it without a new one." },
    ],
  },
  {
    path: "/app/events",
    steps: [
      { title: "Events", body: "Conferences, trainings, socials and more, from your committee and across AIESEC in Lebanon." },
      { target: "#main .page-head label:has(select)", title: "Pick a committee", body: "Show one committee's events, or all of them." },
      { target: "#main a[href^='/app/events/new']", title: "Add an event", body: "Put your committee's next event here so members can add it to their calendar." },
      { target: "#main nav[aria-label='When']", title: "Upcoming and past", body: "Past lists earlier events and how many people took part in each." },
      { target: "#main section[aria-label$='events'] li", title: "An event", body: "Open it for the details and to add it to your calendar. Once you're marked, a tag shows how you took part." },
    ],
  },
  {
    path: "/app/events/[id]",
    steps: [
      { title: "This event", body: "When and where it happens, who hosts it and who took part." },
      { target: "#main a[href$='/ics']", title: "Add to calendar", body: "Saves this event to the calendar on your phone or computer." },
      { target: "section[aria-labelledby='details']", title: "Details", body: "Place, online link and host. Once you're marked, it shows how you took part." },
      { target: "#took-part", title: "Who took part", body: "Everyone marked for this event, and whether they attended, organised or facilitated." },
      { target: "#took-part form:has(select[name^='part_'])", title: "Change a part", body: "Change how someone took part or take them off the list, then Save changes." },
      { target: "#took-part form:has([name='person'])", title: "Add who took part", body: "Find members, tick everyone who took part, choose how, then add them all at once." },
    ],
  },
  {
    path: "/app/events/[id]/edit",
    steps: [
      { title: "Edit event", body: "Change the details members see. Mark who took part on the event's page instead." },
      { target: "#main .field:has([name='officeId'])", title: "Hosted by", body: "Decides who sees the event: the host committee's members, or everyone for an MC event." },
      { target: "#main .field:has([name='endDate'])", title: "Events over several days", body: "Set the last day for a conference or other event that runs over more than one day." },
      { target: "#main .form-section:has([name='link'])", title: "Place and link", body: "Online? Create a Google Meet link, then paste it into Online link." },
    ],
  },
  {
    path: "/app/events/new",
    steps: [
      { title: "New event", body: "Put a conference, training or social in Events, so members can add it to their calendar." },
      { target: "#main .field:has([name='officeId'])", title: "Hosted by", body: "Decides who sees it: the host committee's members, or everyone for an MC event." },
      { target: "#main .field:has([name='endDate'])", title: "Events over several days", body: "Set the last day for a conference or other event that runs over more than one day." },
      { target: "#main .form-section:has([name='link'])", title: "Place and link", body: "Online? Create a Google Meet link, then paste it into Online link." },
      { target: "#main .field:has([name='about'])", title: "About", body: "Members read it on the event's page to decide if it's for them." },
    ],
  },
];
