-- CreateEnum
CREATE TYPE "JourneyKind" AS ENUM ('ONBOARDING', 'OFFBOARDING');

-- CreateEnum
CREATE TYPE "TaskFor" AS ENUM ('MEMBER', 'MXP');

-- CreateEnum
CREATE TYPE "LeaveReason" AS ENUM ('STUDIES', 'WORK', 'TIME', 'EXPERIENCE', 'MOVING', 'OTHER');

-- CreateTable
CREATE TABLE "journey_task_setups" (
    "id" UUID NOT NULL,
    "office_id" INTEGER NOT NULL,
    "kind" "JourneyKind" NOT NULL,
    "title" TEXT NOT NULL,
    "details" TEXT NOT NULL DEFAULT '',
    "link" TEXT,
    "for_whom" "TaskFor" NOT NULL,
    "due_days" SMALLINT NOT NULL,
    "sort_order" INTEGER NOT NULL,

    CONSTRAINT "journey_task_setups_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "journey_task_setups_text" CHECK (char_length("title") BETWEEN 1 AND 120 AND char_length("details") <= 500),
    CONSTRAINT "journey_task_setups_link" CHECK ("link" IS NULL OR ("link" ~ '^(https://|/app/)' AND char_length("link") <= 500)),
    CONSTRAINT "journey_task_setups_due_days" CHECK ("due_days" BETWEEN 0 AND 120)
);

-- CreateTable
CREATE TABLE "journeys" (
    "id" UUID NOT NULL,
    "person_id" INTEGER NOT NULL,
    "office_id" INTEGER NOT NULL,
    "kind" "JourneyKind" NOT NULL,
    "starts_on" DATE NOT NULL,
    "buddy_id" INTEGER,
    "closed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "journeys_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "journeys_buddy_not_self" CHECK ("buddy_id" IS NULL OR "buddy_id" <> "person_id")
);

-- CreateTable
CREATE TABLE "journey_tasks" (
    "id" UUID NOT NULL,
    "journey_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "details" TEXT NOT NULL DEFAULT '',
    "link" TEXT,
    "for_whom" "TaskFor" NOT NULL,
    "due_on" DATE NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "done_at" TIMESTAMP(3),
    "done_by_id" INTEGER,

    CONSTRAINT "journey_tasks_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "journey_tasks_text" CHECK (char_length("title") BETWEEN 1 AND 120 AND char_length("details") <= 500),
    CONSTRAINT "journey_tasks_link" CHECK ("link" IS NULL OR ("link" ~ '^(https://|/app/)' AND char_length("link") <= 500)),
    CONSTRAINT "journey_tasks_done" CHECK ("done_at" IS NOT NULL OR "done_by_id" IS NULL)
);

-- CreateTable
CREATE TABLE "exit_surveys" (
    "journey_id" UUID NOT NULL,
    "reason" "LeaveReason" NOT NULL,
    "recommend" SMALLINT NOT NULL,
    "comment" TEXT,
    "saved_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exit_surveys_pkey" PRIMARY KEY ("journey_id"),
    CONSTRAINT "exit_surveys_recommend" CHECK ("recommend" BETWEEN 0 AND 10),
    CONSTRAINT "exit_surveys_comment" CHECK ("comment" IS NULL OR char_length("comment") <= 2000)
);

-- CreateTable
CREATE TABLE "handovers" (
    "position_id" INTEGER NOT NULL,
    "body" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "handovers_pkey" PRIMARY KEY ("position_id"),
    CONSTRAINT "handovers_body" CHECK (char_length("body") BETWEEN 1 AND 20000)
);

-- CreateIndex
CREATE INDEX "journey_task_setups_office_id_kind_sort_order_idx" ON "journey_task_setups"("office_id", "kind", "sort_order");

-- CreateIndex
CREATE INDEX "journeys_office_id_kind_closed_at_idx" ON "journeys"("office_id", "kind", "closed_at");

-- CreateIndex
CREATE INDEX "journeys_buddy_id_idx" ON "journeys"("buddy_id");

-- CreateIndex
CREATE UNIQUE INDEX "journeys_person_id_kind_starts_on_key" ON "journeys"("person_id", "kind", "starts_on");

-- CreateIndex
CREATE INDEX "journey_tasks_journey_id_sort_order_idx" ON "journey_tasks"("journey_id", "sort_order");

-- AddForeignKey
ALTER TABLE "journey_task_setups" ADD CONSTRAINT "journey_task_setups_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "offices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journeys" ADD CONSTRAINT "journeys_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journeys" ADD CONSTRAINT "journeys_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "offices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journeys" ADD CONSTRAINT "journeys_buddy_id_fkey" FOREIGN KEY ("buddy_id") REFERENCES "people"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journey_tasks" ADD CONSTRAINT "journey_tasks_journey_id_fkey" FOREIGN KEY ("journey_id") REFERENCES "journeys"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "journey_tasks" ADD CONSTRAINT "journey_tasks_done_by_id_fkey" FOREIGN KEY ("done_by_id") REFERENCES "people"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exit_surveys" ADD CONSTRAINT "exit_surveys_journey_id_fkey" FOREIGN KEY ("journey_id") REFERENCES "journeys"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "handovers" ADD CONSTRAINT "handovers_position_id_fkey" FOREIGN KEY ("position_id") REFERENCES "positions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Only the server connects; the Supabase API can't read these.
ALTER TABLE "journey_task_setups" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "journeys" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "journey_tasks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "exit_surveys" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "handovers" ENABLE ROW LEVEL SECURITY;

-- Two onboarding rights join the Access page.
ALTER TABLE "access_rights" DROP CONSTRAINT "access_rights_right";
ALTER TABLE "access_rights" ADD CONSTRAINT "access_rights_right" CHECK ("right" IN ('admin', 'see', 'move', 'interview', 'setup', 'rounds', 'onboard', 'onboard_setup'));

INSERT INTO "access_rights" ("role", "right") VALUES
  ('mcp', 'onboard'), ('mcp', 'onboard_setup'),
  ('mcvp_mxp', 'onboard'), ('mcvp_mxp', 'onboard_setup'),
  ('lcp', 'onboard'), ('lcp', 'onboard_setup'),
  ('lcvp_mxp', 'onboard'), ('lcvp_mxp', 'onboard_setup'),
  ('tl_mxp', 'onboard'),
  ('member_mxp', 'onboard')
ON CONFLICT DO NOTHING;
