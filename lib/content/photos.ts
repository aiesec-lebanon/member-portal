// Photos shipped with the site that admins can pick for a section item.
export const PHOTOS = {
  teamwork: { src: "/images/site/teamwork.webp", alt: "Four members planning around a laptop", width: 1280, height: 720 },
  workshop: { src: "/images/site/workshop.webp", alt: "Young people in a hands-on workshop", width: 1280, height: 720 },
  summit: { src: "/images/events/summit.jpg", alt: "Members on stage at a national summit", width: 1024, height: 683 },
  conference: { src: "/images/events/conference.jpg", alt: "Members cheering at a national conference", width: 1024, height: 683 },
  outing: { src: "/images/events/outing.jpg", alt: "Members presenting to a class", width: 1024, height: 683 },
  timeline: { src: "/images/leadership/timeline.jpg", alt: "Hundreds of members at a leadership summit", width: 1024, height: 683 },
} as const;

export type PhotoKey = keyof typeof PHOTOS;

export function photoFor(key: string | null | undefined) {
  return key && Object.hasOwn(PHOTOS, key) ? PHOTOS[key as PhotoKey] : null;
}
