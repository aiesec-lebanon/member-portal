-- CreateEnum
CREATE TYPE "MeetingKind" AS ENUM ('GENERAL_ASSEMBLY', 'TEAM', 'LEADERSHIP', 'TRAINING', 'EVENT', 'OTHER');

-- CreateEnum
CREATE TYPE "Audience" AS ENUM ('ALL', 'TEAM', 'LEADERS');

-- CreateEnum
CREATE TYPE "AttendanceMark" AS ENUM ('PRESENT', 'LATE', 'EXCUSED', 'ABSENT');

-- CreateEnum
CREATE TYPE "HourCategory" AS ENUM ('PROJECT', 'EVENT', 'TRAINING', 'ADMIN', 'OTHER');

-- CreateEnum
CREATE TYPE "HourStatus" AS ENUM ('PENDING', 'CONFIRMED', 'DECLINED');

-- CreateEnum
CREATE TYPE "AwayReason" AS ENUM ('EXAMS', 'TRAVEL', 'PERSONAL');

-- CreateTable
CREATE TABLE "meetings" (
    "id" UUID NOT NULL,
    "office_id" INTEGER NOT NULL,
    "audience" "Audience" NOT NULL,
    "team" TEXT,
    "kind" "MeetingKind" NOT NULL,
    "title" TEXT NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3) NOT NULL,
    "place" TEXT,
    "link" TEXT,
    "agenda" TEXT,
    "created_by_id" INTEGER,
    "cancelled_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "meetings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "meetings_text" CHECK (char_length("title") BETWEEN 1 AND 120 AND char_length(coalesce("place", '')) <= 200 AND char_length(coalesce("agenda", '')) <= 5000),
    CONSTRAINT "meetings_link" CHECK ("link" IS NULL OR ("link" ~ '^https://' AND char_length("link") <= 500)),
    CONSTRAINT "meetings_times" CHECK ("ends_at" > "starts_at" AND "ends_at" <= "starts_at" + interval '24 hours'),
    CONSTRAINT "meetings_team" CHECK (("audience" = 'TEAM') = ("team" IS NOT NULL))
);

-- CreateTable
CREATE TABLE "meeting_invites" (
    "meeting_id" UUID NOT NULL,
    "person_id" INTEGER NOT NULL,
    "mark" "AttendanceMark",
    "marked_by_id" INTEGER,
    "marked_at" TIMESTAMP(3),

    CONSTRAINT "meeting_invites_pkey" PRIMARY KEY ("meeting_id","person_id"),
    CONSTRAINT "meeting_invites_marked" CHECK (("mark" IS NULL) = ("marked_at" IS NULL))
);

-- CreateTable
CREATE TABLE "hour_logs" (
    "id" UUID NOT NULL,
    "person_id" INTEGER NOT NULL,
    "office_id" INTEGER NOT NULL,
    "function" TEXT,
    "worked_on" DATE NOT NULL,
    "minutes" SMALLINT NOT NULL,
    "what" TEXT NOT NULL,
    "category" "HourCategory" NOT NULL,
    "status" "HourStatus" NOT NULL DEFAULT 'PENDING',
    "decided_by_id" INTEGER,
    "decided_at" TIMESTAMP(3),
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hour_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hour_logs_minutes" CHECK ("minutes" BETWEEN 30 AND 720 AND "minutes" % 30 = 0),
    CONSTRAINT "hour_logs_text" CHECK (char_length("what") BETWEEN 1 AND 300 AND char_length(coalesce("note", '')) <= 300),
    CONSTRAINT "hour_logs_decided" CHECK (("status" = 'PENDING') = ("decided_at" IS NULL))
);

-- CreateTable
CREATE TABLE "away_periods" (
    "id" UUID NOT NULL,
    "person_id" INTEGER NOT NULL,
    "starts_on" DATE NOT NULL,
    "ends_on" DATE NOT NULL,
    "reason" "AwayReason" NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "away_periods_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "away_periods_dates" CHECK ("ends_on" >= "starts_on" AND "ends_on" <= "starts_on" + 366),
    CONSTRAINT "away_periods_note" CHECK (char_length(coalesce("note", '')) <= 200)
);

-- CreateIndex
CREATE INDEX "meetings_office_id_starts_at_idx" ON "meetings"("office_id", "starts_at");

-- CreateIndex
CREATE INDEX "meeting_invites_person_id_idx" ON "meeting_invites"("person_id");

-- CreateIndex
CREATE INDEX "hour_logs_person_id_worked_on_idx" ON "hour_logs"("person_id", "worked_on");

-- CreateIndex
CREATE INDEX "hour_logs_office_id_status_idx" ON "hour_logs"("office_id", "status");

-- CreateIndex
CREATE INDEX "away_periods_person_id_ends_on_idx" ON "away_periods"("person_id", "ends_on");

-- AddForeignKey
ALTER TABLE "meetings" ADD CONSTRAINT "meetings_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "offices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meetings" ADD CONSTRAINT "meetings_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "people"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_invites" ADD CONSTRAINT "meeting_invites_meeting_id_fkey" FOREIGN KEY ("meeting_id") REFERENCES "meetings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_invites" ADD CONSTRAINT "meeting_invites_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meeting_invites" ADD CONSTRAINT "meeting_invites_marked_by_id_fkey" FOREIGN KEY ("marked_by_id") REFERENCES "people"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hour_logs" ADD CONSTRAINT "hour_logs_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hour_logs" ADD CONSTRAINT "hour_logs_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "offices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hour_logs" ADD CONSTRAINT "hour_logs_decided_by_id_fkey" FOREIGN KEY ("decided_by_id") REFERENCES "people"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "away_periods" ADD CONSTRAINT "away_periods_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Only the server connects; the Supabase API can't read these.
ALTER TABLE "meetings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "meeting_invites" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hour_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "away_periods" ENABLE ROW LEVEL SECURITY;

-- Two meeting rights join the Access page.
ALTER TABLE "access_rights" DROP CONSTRAINT "access_rights_right";
ALTER TABLE "access_rights" ADD CONSTRAINT "access_rights_right" CHECK ("right" IN ('admin', 'see', 'move', 'interview', 'setup', 'rounds', 'onboard', 'onboard_setup', 'meet', 'attendance'));

INSERT INTO "access_rights" ("role", "right") VALUES
  ('mcp', 'meet'), ('mcp', 'attendance'),
  ('mcvp_mxp', 'meet'), ('mcvp_mxp', 'attendance'),
  ('mcvp_other', 'meet'),
  ('lcp', 'meet'), ('lcp', 'attendance'),
  ('lcvp_mxp', 'meet'), ('lcvp_mxp', 'attendance'),
  ('lcvp_other', 'meet'),
  ('tl_mxp', 'meet'), ('tl_mxp', 'attendance'),
  ('tl_other', 'meet')
ON CONFLICT DO NOTHING;
