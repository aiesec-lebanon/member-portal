import type { Tour } from ".";

export const ENGAGEMENT_TOURS: Tour[] = [
  {
    path: "/app/announcements",
    steps: [
      { title: "Your announcements", body: "News from your committees, picked for the roles you hold. The newest also show on Home." },
      { target: "#main .page-head a[href='/app/announcements/new']", title: "New announcement", body: "Post news to a committee, for everyone in it, one team or its leaders." },
      { target: "#main article.card", title: "Each announcement", body: "Its committee and who posted it sit at the bottom. Open link, when there is one, leads to the form or page." },
      { target: "#main article a[href^='/app/announcements/']", title: "Edit a post", body: "Change the words, who sees it or its end date, or delete it." },
    ],
  },
  {
    path: "/app/announcements/new",
    steps: [
      { title: "New announcement", body: "Share news with your committee, such as an event, a deadline or a form to fill in." },
      { target: "#main .page-head select", title: "Which committee", body: "Pick the committee you're posting to. The teams you can choose under For change with it." },
      { target: "#main .field:has([name='audience'])", title: "Who sees it", body: "Whole committee, one team or its leaders. Someone who joins that group later sees it too." },
      { target: "#main .field:has([name='endsOn'])", title: "Show until", body: "After this day it leaves Home and moves to Ended on Announcements." },
    ],
  },
  {
    path: "/app/announcements/[id]",
    steps: [
      { title: "Edit announcement", body: "Change what the post says, who sees it or how long it stays on Home." },
      { target: "#main .page-head button[type='submit']", title: "Delete the post", body: "Takes the post down for everyone at once. You won't be asked to confirm." },
      { target: "#main .field:has([name='audience'])", title: "Who sees it", body: "Whole committee, one team or its leaders. Someone who joins that group later sees it too." },
      { target: "#main .field:has([name='endsOn'])", title: "Show until", body: "Move it later to keep the post up longer. An ended post comes back once this is today or later." },
    ],
  },
  {
    path: "/app/recognition",
    steps: [
      { title: "Say thank you", body: "Celebrate the people you work with, and see who your committees have thanked lately." },
      { target: "section[aria-labelledby='recent']", title: "Recent thank-yous", body: "Thank-yous in your committees, newest first, with the value each showed. You can delete any you gave or received." },
      { target: "section[aria-labelledby='give']", title: "Recognise someone", body: "Pick someone and say what they did. Their committee sees it here and on their profile." },
      { target: "#main .field:has([name='value'])", title: "Value it showed", body: "Each thank-you carries one AIESEC value, shown as a tag beside the names." },
    ],
  },
  {
    path: "/app/benefits",
    steps: [
      { title: "Partner offers", body: "Deals that partners of AIESEC in Lebanon give its members, from food to travel." },
      { target: "#main .page-head a[href='/app/benefits/new']", title: "Add an offer", body: "Add a partner's deal for every committee or just one, with how members use it." },
      { target: "#main nav[aria-label='Categories']", title: "Pick a category", body: "Choose one to see only those offers. Each shows how many there are." },
      { target: "#main article[aria-labelledby^='offer-']", title: "Each offer", body: "What the partner gives you and how to use it, with a code to copy when there is one." },
      { target: "#main article a[href^='/app/benefits/']", title: "Edit an offer", body: "Change the offer, who it's for or its last day, or delete it." },
    ],
  },
  {
    path: "/app/benefits/new",
    steps: [
      { title: "Add an offer", body: "Set out a partner's deal so members know what they get and how to use it." },
      { target: "#main .field:has([name='howToRedeem'])", title: "How to use it", body: "What members do at the partner to get the deal. On the offer it shows below the code, if there is one." },
      { target: "#main .field:has([name='officeId'])", title: "Who it's for", body: "Every committee, or just one. An offer for one committee shows only to its members, tagged with its name." },
      { target: "#main .field:has([name='expiresOn'])", title: "Last day", body: "Leave it empty if the offer doesn't end. After this day it moves to Ended, hidden from members." },
    ],
  },
  {
    path: "/app/benefits/[id]",
    steps: [
      { title: "Edit offer", body: "Change what the offer says, who it's for or when it ends." },
      { target: "#main .field:has([name='officeId'])", title: "Who it's for", body: "Every committee, or just one. An offer for one committee shows only to its members, tagged with its name." },
      { target: "#main .field:has([name='expiresOn'])", title: "Last day", body: "Move it later to show an ended offer again, or clear it so the offer never ends." },
      { target: "#main .form-actions a[href*='confirm=delete']", title: "Delete the offer", body: "You'll be asked to confirm first. Once deleted, members stop seeing it." },
    ],
  },
  {
    path: "/app/concerns",
    steps: [
      { title: "Raise a concern", body: "Share something that worries you. You choose who it goes to and whether your name goes with it." },
      { target: "#main .field:has([name='what'])", title: "What happened", body: "Your own words are enough. Add when it happened and who was involved if you know." },
      { target: "#main .field:has([name='officeId'])", title: "Who it goes to", body: "The people who handle cases for the committee you pick receive it." },
      { target: "#main .field:has([name='anonymous'])", title: "Send it anonymously", body: "Leave it unticked to follow your concern under Your concerns. Anonymous ones don't show there." },
      { target: "section[aria-labelledby='yours']", title: "Your concerns", body: "Each one you sent with your name, marked Received, Being handled or Closed." },
    ],
  },
  {
    path: "/app/cases",
    steps: [
      { title: "Cases to handle", body: "Take a concern, see it through with notes, and close it once it's settled." },
      { target: "#main nav[aria-label='Cases']", title: "Where cases stand", body: "New ones wait for someone to take them. The number by each list is how many it holds." },
      { target: "#main table", title: "Open a case", body: "The About column links to each case, where you read it and see what's been done." },
    ],
  },
  {
    path: "/app/cases/[id]",
    steps: [
      { title: "Handling a case", body: "Read the concern, take it on, keep notes as you go and close it with what was decided." },
      { target: "section[aria-labelledby='raised']", title: "What they wrote", body: "The concern in the words of the person who raised it." },
      { target: "section[aria-labelledby='history']", title: "History and notes", body: "Who took, moved, closed or reopened the case and when, with every note in order." },
      { target: "section[aria-labelledby='stands']", title: "Where it stands", body: "Its status, who's handling it and what you can do next, such as take it or close it with an outcome." },
      { target: "section[aria-labelledby='involved']", title: "People involved", body: "Link anyone the concern is about. You can unlink someone while the case is open." },
    ],
  },
];
