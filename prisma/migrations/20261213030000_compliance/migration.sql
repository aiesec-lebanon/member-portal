-- CreateEnum
CREATE TYPE "CaseKind" AS ENUM ('CONDUCT', 'HARASSMENT', 'SAFETY', 'MONEY', 'PERSONAL_DATA', 'OTHER');

-- CreateEnum
CREATE TYPE "CaseStatus" AS ENUM ('OPEN', 'ACTIVE', 'CLOSED');

-- CreateEnum
CREATE TYPE "CaseOutcome" AS ENUM ('NO_ACTION', 'SUPPORT', 'WARNING', 'REMOVED', 'REFERRED', 'OTHER');

-- CreateEnum
CREATE TYPE "CaseEventKind" AS ENUM ('NOTE', 'TAKEN', 'MOVED', 'CLOSED', 'REOPENED');

-- CreateTable
CREATE TABLE "policies" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "link" TEXT,
    "audience" "Audience" NOT NULL DEFAULT 'ALL',
    "version" INTEGER NOT NULL DEFAULT 1,
    "retired_at" TIMESTAMP(3),
    "updated_by_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "policies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "policy_acceptances" (
    "policy_id" UUID NOT NULL,
    "person_id" INTEGER NOT NULL,
    "version" INTEGER NOT NULL,
    "accepted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "policy_acceptances_pkey" PRIMARY KEY ("policy_id","person_id","version")
);

-- CreateTable
CREATE TABLE "cases" (
    "id" UUID NOT NULL,
    "office_id" INTEGER NOT NULL,
    "kind" "CaseKind" NOT NULL,
    "what" TEXT NOT NULL,
    "happened_on" DATE,
    "involved" TEXT,
    "reporter_id" INTEGER,
    "anonymous" BOOLEAN NOT NULL DEFAULT false,
    "raised_on" DATE NOT NULL,
    "status" "CaseStatus" NOT NULL DEFAULT 'OPEN',
    "handler_id" INTEGER,
    "outcome" "CaseOutcome",
    "summary" TEXT,
    "closed_at" TIMESTAMP(3),

    CONSTRAINT "cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "case_people" (
    "case_id" UUID NOT NULL,
    "person_id" INTEGER NOT NULL,

    CONSTRAINT "case_people_pkey" PRIMARY KEY ("case_id","person_id")
);

-- CreateTable
CREATE TABLE "case_events" (
    "id" UUID NOT NULL,
    "case_id" UUID NOT NULL,
    "kind" "CaseEventKind" NOT NULL,
    "body" TEXT,
    "outcome" "CaseOutcome",
    "by_id" INTEGER,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "case_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "policy_acceptances_person_id_idx" ON "policy_acceptances"("person_id");

-- CreateIndex
CREATE INDEX "cases_office_id_status_idx" ON "cases"("office_id", "status");

-- CreateIndex
CREATE INDEX "cases_reporter_id_idx" ON "cases"("reporter_id");

-- CreateIndex
CREATE INDEX "case_people_person_id_idx" ON "case_people"("person_id");

-- CreateIndex
CREATE INDEX "case_events_case_id_at_idx" ON "case_events"("case_id", "at");

-- AddForeignKey
ALTER TABLE "policies" ADD CONSTRAINT "policies_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "people"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "policy_acceptances" ADD CONSTRAINT "policy_acceptances_policy_id_fkey" FOREIGN KEY ("policy_id") REFERENCES "policies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "policy_acceptances" ADD CONSTRAINT "policy_acceptances_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cases" ADD CONSTRAINT "cases_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "offices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cases" ADD CONSTRAINT "cases_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "people"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cases" ADD CONSTRAINT "cases_handler_id_fkey" FOREIGN KEY ("handler_id") REFERENCES "people"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_people" ADD CONSTRAINT "case_people_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_people" ADD CONSTRAINT "case_people_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_events" ADD CONSTRAINT "case_events_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_events" ADD CONSTRAINT "case_events_by_id_fkey" FOREIGN KEY ("by_id") REFERENCES "people"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Lengths and links, as the forms check them.
ALTER TABLE "policies" ADD CONSTRAINT "policies_title" CHECK (char_length("title") BETWEEN 1 AND 120);
ALTER TABLE "policies" ADD CONSTRAINT "policies_body" CHECK (char_length("body") BETWEEN 1 AND 5000);
ALTER TABLE "policies" ADD CONSTRAINT "policies_link" CHECK ("link" IS NULL OR ("link" LIKE 'https://%' AND char_length("link") <= 500));
ALTER TABLE "policies" ADD CONSTRAINT "policies_audience" CHECK ("audience" IN ('ALL', 'LEADERS'));
ALTER TABLE "policies" ADD CONSTRAINT "policies_version" CHECK ("version" >= 1);
ALTER TABLE "policy_acceptances" ADD CONSTRAINT "policy_acceptances_version" CHECK ("version" >= 1);

ALTER TABLE "cases" ADD CONSTRAINT "cases_what" CHECK (char_length("what") BETWEEN 1 AND 3000);
ALTER TABLE "cases" ADD CONSTRAINT "cases_involved" CHECK ("involved" IS NULL OR char_length("involved") BETWEEN 1 AND 300);
-- An anonymous concern never names who sent it.
ALTER TABLE "cases" ADD CONSTRAINT "cases_anonymous" CHECK (NOT "anonymous" OR "reporter_id" IS NULL);
-- A closed case has its outcome and summary; an open one has neither.
ALTER TABLE "cases" ADD CONSTRAINT "cases_closed" CHECK (
  ("status" = 'CLOSED' AND "outcome" IS NOT NULL AND "summary" IS NOT NULL AND "closed_at" IS NOT NULL)
  OR ("status" <> 'CLOSED' AND "outcome" IS NULL AND "summary" IS NULL AND "closed_at" IS NULL)
);
ALTER TABLE "cases" ADD CONSTRAINT "cases_summary" CHECK ("summary" IS NULL OR char_length("summary") BETWEEN 1 AND 1000);

ALTER TABLE "case_events" ADD CONSTRAINT "case_events_body" CHECK ("body" IS NULL OR char_length("body") BETWEEN 1 AND 2000);
ALTER TABLE "case_events" ADD CONSTRAINT "case_events_note" CHECK ("kind" <> 'NOTE' OR "body" IS NOT NULL);
ALTER TABLE "case_events" ADD CONSTRAINT "case_events_closed" CHECK (("kind" = 'CLOSED') = ("outcome" IS NOT NULL));

-- Only the server connects; the Supabase API can't read them.
ALTER TABLE "policies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "policy_acceptances" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cases" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "case_people" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "case_events" ENABLE ROW LEVEL SECURITY;

-- Two compliance rights join the Access page.
ALTER TABLE "access_rights" DROP CONSTRAINT "access_rights_right";
ALTER TABLE "access_rights" ADD CONSTRAINT "access_rights_right" CHECK ("right" IN ('admin', 'see', 'move', 'interview', 'setup', 'rounds', 'onboard', 'onboard_setup', 'meet', 'attendance', 'announce', 'checkin', 'review', 'talent', 'reports', 'targets', 'policies', 'cases'));

INSERT INTO "access_rights" ("role", "right") VALUES
  ('mcp', 'policies'), ('mcp', 'cases'),
  ('mcvp_mxp', 'policies'), ('mcvp_mxp', 'cases'),
  ('lcp', 'policies'), ('lcp', 'cases'),
  ('lcvp_mxp', 'policies'), ('lcvp_mxp', 'cases')
ON CONFLICT DO NOTHING;
