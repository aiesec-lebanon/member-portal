import type { Tour } from ".";

export const CORE_TOURS: Tour[] = [
  {
    path: "/app",
    steps: [
      { title: "Your home page", body: "Your to-dos and what's coming up. Each card shows when something needs you and goes once it's done." },
      { target: "#main section[aria-labelledby='nudge']", title: "Your details", body: "Your leaders use them to reach you. If you choose Not now, you can still add them later from your profile." },
      { target: "#main section[aria-labelledby^='journey-']", title: "Your checklist", body: "Tasks for your first weeks or before you leave, with what's due next. Open checklist shows them all." },
      { target: "#main section[aria-labelledby^='pulse-']", title: "A quick check-in", body: "Pick how you're finding AIESEC and send. Add a comment if there's something your leaders should know." },
      { target: "#main section[aria-labelledby='next-meeting']", title: "Meetings and hours", body: "Your next meeting, to join or add to your calendar, and any hours waiting for you to set or confirm." },
      { target: "#main section[aria-labelledby='upcoming-events']", title: "Upcoming events", body: "What's on next. When you take part, a leader marks you and the event joins your profile." },
      { target: "#main section[aria-labelledby='roles']", title: "Your roles", body: "Your roles by term, newest first. If one is wrong, ask your LCVP MXP to fix it." },
    ],
  },
  {
    path: "/app/profile",
    steps: [
      { title: "Your profile", body: "Your roles, events and badges in AIESEC in Lebanon, with the details your leaders use to reach you." },
      { target: "#main a[href='/app/profile/details']", title: "Edit details", body: "Add or update your phone, studies and emergency contact. Only your leaders see them." },
      { target: "#main a[href='/app/letter']", title: "Membership letter", body: "Get a letter that proves your roles, for a job, a visa or a scholarship." },
      { target: "#main section[aria-labelledby='history']", title: "Role history", body: "Your roles by term, newest first. If one is wrong, ask your LCVP MXP to fix it." },
      { target: "#main section[aria-labelledby='events']", title: "Your events", body: "Events you took part in, by term. Each one shows once a leader marks who took part." },
      { target: "#main section[aria-labelledby='badges']", title: "Your badges", body: "Share any badge you've earned. Still to earn shows the next step of each, with your progress." },
      { target: "#main section[aria-labelledby='emergency']", title: "Emergency contact", body: "Who we call if something happens at an AIESEC event. Only presidents and MXP VPs see it." },
    ],
  },
  {
    path: "/app/profile/details",
    steps: [
      { title: "Your details", body: "How your leaders reach you, and who to call in an emergency. Every field is optional." },
      { target: "#main .form-section:has([name='phone'])", title: "About you", body: "Leaders use your phone and email to reach you. Your birthday shows on your profile with your age." },
      { target: "#main .form-section:has([name='university'])", title: "Your studies", body: "Pick your university, or Other to type its name. If you're still studying, give the year you expect to graduate." },
      { target: "#main .form-section:has([name='emergencyName'])", title: "Emergency contact", body: "The person we call if something happens at an AIESEC event. Only presidents and MXP VPs see it." },
    ],
  },
  {
    path: "/app/profile/badges/[key]",
    steps: [
      { title: "Share your badge", body: "Turn your badge into a post for LinkedIn, Instagram or WhatsApp, with a caption ready to go." },
      { target: "#main .field:has(#caption)", title: "Your caption", body: "Change the suggested words as you like, or copy them to paste into your post." },
      { target: "#main div:has(> [aria-labelledby='show-name'])", title: "Show my name", body: "Leave it on to put your name on the image, or turn it off to share the badge alone." },
      { target: "#main div:has(> a[download])", title: "Share or download", body: "Download the image to post it yourself, or use Share, where your device offers it, to send it straight to an app." },
    ],
  },
  {
    path: "/app/letter",
    steps: [
      { title: "Membership letter", body: "Proof of your roles in AIESEC in Lebanon for a job, a visa or a scholarship, with a reference anyone can check." },
      { target: "#main .page-head form", title: "Get a letter", body: "You get a copy with its own reference, ready to print or save as a PDF." },
      { target: "#main article[aria-label='Membership letter']", title: "Letter preview", body: "The letter as it reads today: your roles, plus the hours and events recorded in the portal." },
      { target: "#main section[aria-labelledby='issued']", title: "Letters you printed", body: "Open one to print it again. Each shows your details as they were on the day you got it." },
    ],
  },
  {
    path: "/app/letter/[code]",
    steps: [
      { title: "Your letter", body: "Your letter with its own reference. Get a new one from Membership letter when your roles change." },
      { target: "#main .page-head button", title: "Print or save", body: "Opens your browser's print window. Choose Save as PDF there to send the letter by email." },
      { target: "#main article[aria-label='Membership letter'] header", title: "Letter reference", body: "Whoever receives the letter enters this reference at the address in its footer to check it." },
    ],
  },
  {
    path: "/app/privacy",
    steps: [
      { title: "Your data", body: "What the portal holds about you, and how to get a copy or ask for it to be deleted." },
      { target: "#main section[aria-labelledby='held-title']", title: "What the portal holds", body: "Each kind of data about you. Open or Edit takes you to where you can see or change it." },
      { target: "#main section[aria-labelledby='copy-title']", title: "Download a copy", body: "Saves all of it to one file, including check-in notes and pulse answers you can't see anywhere else." },
      { target: "#erase", title: "Delete my data", body: "Ask for deletion to send a request to the data protection officer. You can keep using the portal until it's done." },
    ],
  },
  {
    path: "/app/away",
    steps: [
      { title: "Away days", body: "Say when you'll miss meetings. Your leaders see it beside your name when they take attendance." },
      { target: "#main section[aria-labelledby='coming']", title: "Coming up", body: "Your away days from today on. If your plans change, delete the dates." },
      { target: "#main section[aria-labelledby='add']", title: "Add away days", body: "Pick From and To, the same date for a single day, and a reason. Add a note if your leaders need more." },
    ],
  },
  {
    path: "/app/bugs",
    steps: [
      { title: "Report a problem", body: "Tell the admins when something in the portal breaks or confuses you, then follow what they do about it." },
      { target: "#main .field:has([name='what'])", title: "What went wrong", body: "Say what you did step by step, so an admin can make it happen again and fix it." },
      { target: "#main .field:has([name='page'])", title: "Where it happened", body: "If you came from another page, it's filled in for you. Change it if the problem was somewhere else." },
      { target: "#main .field:has([name='image'])", title: "Add a screenshot", body: "A picture of the screen often shows the problem faster than words." },
      { target: "#main section[aria-labelledby='yours']", title: "Your reports", body: "Each one shows where it stands: New, Looking into it, Fixed or Won't fix." },
    ],
  },
  {
    path: "/app/policies",
    steps: [
      { title: "Member policies", body: "Read what AIESEC in Lebanon asks of its members, and accept each policy marked To accept." },
      { target: "#main a[href='/app/policies/new']", title: "Add a policy", body: "Write a new policy and choose who must accept it. Those people see it here and on Home." },
      { target: "#main nav[aria-label='Policies']", title: "Who accepted", body: "See who in your committee has accepted each policy, and who still has to." },
      { target: "#main article[id^='policy-'] .card-head", title: "Where you stand", body: "The tag on each policy tells you. Changed since you accepted means read it again and accept the new version." },
      { target: "#main article[id^='policy-'] form", title: "I accept", body: "Read the policy first, and the full version if it links one. Leaders see who has accepted." },
      { target: "#main section[aria-labelledby='retired']", title: "Retired policies", body: "Nobody is asked to accept these now. Bring one back to ask again." },
    ],
  },
  {
    path: "/app/policies/[id]",
    steps: [
      { title: "Edit policy", body: "Change what a policy says or who must accept it, or retire it." },
      { target: "#main .form-section:has([name='title'])", title: "What members read", body: "Members read the title and text before they accept. Link the full document if there is one." },
      { target: "#main .field:has([name='audience'])", title: "Who must accept it", body: "Only the people you choose are asked to accept it, on Home and on Policies." },
      { target: "#main .fields > div:has([name='again'])", title: "Ask everyone again", body: "Tick it for a change people must agree to. Without it, everyone keeps their acceptance." },
      { target: "#main section[aria-labelledby='retire']", title: "Retire it", body: "Stop asking anyone to accept it. You can bring it back from Retired on Policies." },
    ],
  },
];
