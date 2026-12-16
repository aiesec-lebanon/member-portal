-- CreateEnum
CREATE TYPE "EventKind" AS ENUM ('CONFERENCE', 'TRAINING', 'SOCIAL', 'INFO_SESSION', 'PARTNER', 'OTHER');

-- CreateEnum
CREATE TYPE "EventPart" AS ENUM ('ATTENDED', 'ORGANISED', 'FACILITATED');

-- CreateTable
CREATE TABLE "events" (
    "id" UUID NOT NULL,
    "office_id" INTEGER NOT NULL,
    "kind" "EventKind" NOT NULL,
    "title" TEXT NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3) NOT NULL,
    "place" TEXT,
    "link" TEXT,
    "about" TEXT,
    "created_by_id" INTEGER,
    "cancelled_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_attendees" (
    "event_id" UUID NOT NULL,
    "person_id" INTEGER NOT NULL,
    "part" "EventPart" NOT NULL DEFAULT 'ATTENDED',
    "marked_by_id" INTEGER,
    "marked_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "event_attendees_pkey" PRIMARY KEY ("event_id","person_id")
);

-- CreateIndex
CREATE INDEX "events_office_id_starts_at_idx" ON "events"("office_id", "starts_at");

-- CreateIndex
CREATE INDEX "event_attendees_person_id_idx" ON "event_attendees"("person_id");

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "offices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "people"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_attendees" ADD CONSTRAINT "event_attendees_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_attendees" ADD CONSTRAINT "event_attendees_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_attendees" ADD CONSTRAINT "event_attendees_marked_by_id_fkey" FOREIGN KEY ("marked_by_id") REFERENCES "people"("id") ON DELETE SET NULL ON UPDATE CASCADE;


ALTER TABLE "events" ADD CONSTRAINT "events_text" CHECK (char_length("title") BETWEEN 1 AND 120 AND char_length(coalesce("place", '')) <= 200 AND char_length(coalesce("about", '')) <= 5000);
ALTER TABLE "events" ADD CONSTRAINT "events_link" CHECK ("link" IS NULL OR ("link" ~ '^https://' AND char_length("link") <= 500));
ALTER TABLE "events" ADD CONSTRAINT "events_times" CHECK ("ends_at" > "starts_at" AND "ends_at" <= "starts_at" + interval '14 days');

ALTER TABLE "events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "event_attendees" ENABLE ROW LEVEL SECURITY;

-- Two events rights join the Access page.
ALTER TABLE "access_rights" DROP CONSTRAINT "access_rights_right";
ALTER TABLE "access_rights" ADD CONSTRAINT "access_rights_right" CHECK ("right" IN ('admin', 'see', 'move', 'interview', 'setup', 'rounds', 'onboard', 'onboard_setup', 'meet', 'attendance', 'announce', 'checkin', 'review', 'talent', 'reports', 'targets', 'policies', 'cases', 'events', 'event_attendance'));

INSERT INTO "access_rights" ("role", "right") VALUES
  ('mcp', 'events'), ('mcp', 'event_attendance'),
  ('mcvp_mxp', 'events'), ('mcvp_mxp', 'event_attendance'),
  ('mcvp_other', 'events'),
  ('lcp', 'events'), ('lcp', 'event_attendance'),
  ('lcvp_mxp', 'events'), ('lcvp_mxp', 'event_attendance'),
  ('lcvp_other', 'events')
ON CONFLICT DO NOTHING;
