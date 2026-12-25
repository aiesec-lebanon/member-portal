import type { Tour } from ".";

export const PEOPLE_TOURS: Tour[] = [
  {
    path: "/app/people",
    steps: [
      { title: "Who does what", body: "Everyone holding a role in your committee this term, from the president down to each team." },
      { target: "#main nav[aria-label='View']", title: "Teams or list", body: "Teams shows one committee at a time. List lets you search everyone by name or EXPA ID." },
      {
        target: "#main nav[aria-label='Committee'], #main form:not([role='search']):has(select[name='office'])",
        title: "Pick a committee",
        body: "Each committee you can see has its own teams. Switch here to see who's in another.",
      },
      { target: "#main [role='group'][aria-label='Term']", title: "Earlier terms", body: "Step back to see who held each role in a past term." },
      { target: "#main form[role='search']", title: "Search and filter", body: "Find anyone by name or EXPA ID, or narrow the list to one committee or function." },
      { target: "#main section[aria-labelledby='committee'] article", title: "Teams by function", body: "Each function's team, with its leaders first. A name you can open leads to that person's profile." },
      { target: "#main section[aria-label='Members']", title: "The member list", body: "Everyone who matches, with their position. Open a name to see that person's profile." },
    ],
  },
  {
    path: "/app/people/[id]",
    steps: [
      { title: "Their profile", body: "Their roles, contact details and how their term is going. You see the parts your role looks after." },
      { target: "#main section[aria-labelledby='activity']", title: "This term", body: "Their hours so far, including any still waiting, and their meeting attendance." },
      {
        target: "#main section[aria-labelledby='recognition']:has(a[href^='/app/recognition'])",
        title: "Recognise them",
        body: "What others have thanked them for. Use Recognise to thank them yourself and name the value it showed.",
      },
      {
        target: "#main section[aria-labelledby='growth']:has(a[href^='/app/growth/'])",
        title: "Their growth",
        body: "Their goals this term, latest review and learning. Open their growth for each goal and review in full.",
      },
      { target: "#main section[aria-labelledby='emergency']", title: "Emergency contact", body: "Who to call if something happens to them. Only presidents and MXP VPs see it." },
      { target: "#main section[aria-labelledby='checklists']", title: "Their checklists", body: "Open their onboarding or offboarding checklist to see what's left to do." },
      { target: "#main section[aria-labelledby='check-ins']", title: "Check-in notes", body: "What earlier check-ins with them covered. Log a new one after you talk." },
    ],
  },
  {
    path: "/app/talent",
    steps: [
      { title: "Plan next term", body: "Members tell you on Your growth what they'd like to do. Use their answers to choose who leads." },
      { target: "#main .page-head select", title: "Pick a committee", body: "Switch to another committee you plan for." },
      { target: "#main section[aria-labelledby='lead']", title: "Want to lead", body: "Who asked for which role, with their terms, hours this term and attendance to help you choose." },
      { target: "#main section[aria-labelledby='seats']", title: "Leaders now", body: "Each current leader's role and who asked for it. Look out for roles nobody has asked for yet." },
      { target: "#main section[aria-labelledby='stepping']", title: "Stepping back", body: "Members who plan to step back from AIESEC next term, with their reason if they gave one." },
      { target: "#main section[aria-labelledby='unsure']", title: "Not sure yet", body: "Members still deciding. A talk now can help them choose." },
    ],
  },
  {
    path: "/app/growth",
    steps: [
      { title: "Your growth", body: "Goals you set, reviews with your leader, what you learn, and what you'd like to do next term." },
      { target: "#main nav[aria-label='Growth']", title: "One tab per part", body: "Open Goals, Reviews, Learning or Next term to move between them." },
      { target: "#main section[aria-labelledby='goals']", title: "Goals for the term", body: "Add up to 5 goals. Update each one as it moves, so your leader sees where it stands." },
      { target: "#main section[aria-labelledby='reviews']", title: "Your reviews", body: "Open a review to write your part. Your leader writes theirs, then you talk it through." },
      {
        target: "#main section[aria-labelledby='add-learning']",
        title: "Add learning",
        body: "Add a conference, course or workshop once you've been. Trainings you're marked present at show up on their own.",
      },
      { target: "#main section[aria-labelledby='next']", title: "Next term", body: "Say whether you'd like to stay, lead or step back, and why. Your leaders plan the team with it." },
    ],
  },
  {
    path: "/app/growth/[personId]",
    steps: [
      { title: "Their growth", body: "What to look at before you talk with them: their goals, past reviews and learning." },
      { target: "#main nav[aria-label='Growth']", title: "One tab per part", body: "Open Reviews or Learning for the rest. Next term shows what they'd like to do, if you plan the team." },
      { target: "#main section[aria-labelledby='goals']", title: "Their goals", body: "Where each goal for this term stands. Add or update goals together after you talk." },
      { target: "#main section[aria-labelledby='reviews']", title: "Their reviews", body: "Open one to write your part or read theirs. Start a new one from Reviews." },
      { target: "#main section[aria-labelledby='added']", title: "What they've learned", body: "Conferences, courses and workshops they added, with the trainings they attended listed below." },
      { target: "#main section[aria-labelledby='next']", title: "Next term", body: "What they'd like to do and why, to help you plan who leads." },
    ],
  },
  {
    path: "/app/reviews",
    steps: [
      { title: "Team reviews", body: "Review the people you lead twice a term, at mid-term and at the end, with their goals in view." },
      { target: "#main .page-head select", title: "Pick a committee", body: "Switch to another committee whose people you review." },
      { target: "#main section[aria-labelledby='people']", title: "People you review", body: "How many goals each person has done. Open a name to see their goals, reviews and learning." },
      {
        target: "#main section[aria-labelledby='people'] button[aria-label^='Start ']",
        title: "Start a review",
        body: "Starting one opens the review so you can write your part. They find it on Your growth.",
      },
      {
        target: "#main section[aria-labelledby='people'] a[href^='/app/reviews/']",
        title: "Review stages",
        body: "Each started review shows where it stands. Open it to write your part or mark it discussed.",
      },
    ],
  },
  {
    path: "/app/reviews/[id]",
    steps: [
      { title: "How a review works", body: "You each write a part, then talk it through and mark it as discussed." },
      {
        target: "#main section:has([name='wentWell'])",
        title: "Write your part",
        body: "Say what went well and what to work on. Rate each leadership quality as Strength, Growing or Focus next.",
      },
      { target: "#main .field:has([name='nextSteps'])", title: "Next steps", body: "Note what you both agree to do, so the next review can start from it." },
      { target: "#main section[aria-labelledby='stands']", title: "Where it stands", body: "Shows whose part is still missing. Once both are in and you've talked, mark it as discussed." },
      { target: "#main section[aria-labelledby='term-goals']", title: "Goals for the term", body: "Each goal and where it stands, to talk through during the review." },
    ],
  },
  {
    path: "/app/check-ins",
    steps: [
      { title: "Check in early", body: "Reach out to members who seem to be drifting away, and ask the whole committee how they're finding AIESEC." },
      { target: "#main .page-head select", title: "Pick a committee", body: "Switch to another committee you check in with." },
      { target: "#main nav[aria-label='Check-ins']", title: "Members or Pulse", body: "Members shows who might need a check-in. Pulse asks everyone how they're doing." },
      {
        target: "#main section[aria-labelledby='drift']",
        title: "Might need a check-in",
        body: "Each name shows why it's here. Log a check-in after you talk, and they leave the list for 30 days.",
      },
      { target: "#main section[aria-labelledby='recent']", title: "Recent check-ins", body: "What was talked about lately, and who logged it. Open a name to see that person." },
      { target: "#main section[aria-labelledby='open']", title: "Open a pulse", body: "Choose how long it runs. Each pulse, open or closed, gets its own results card below." },
      { target: "#main section[aria-labelledby^='pulse-']", title: "Pulse results", body: "The average score, every answer with its comment, and who hasn't answered." },
    ],
  },
  {
    path: "/app/handover",
    steps: [
      { title: "Your handovers", body: "Pass on what you know to whoever takes your role next, and learn from those who held it before." },
      { target: "#main section[aria-labelledby^='role-']", title: "One card per role", body: "Every role you've held has its own handover. The one you hold now is tagged Now." },
      { target: "#main .field:has([name='body'])", title: "Your handover", body: "Add to it during the term, not only at the end. Save as often as you like." },
      { target: "#main section[aria-labelledby^='role-'] div:has(> details)", title: "From those before you", body: "Open a name to read the handover they left for this role." },
    ],
  },
];
