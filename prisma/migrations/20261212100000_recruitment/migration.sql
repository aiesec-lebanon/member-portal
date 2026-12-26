-- CreateEnum
CREATE TYPE "StepKind" AS ENUM ('APPLIED', 'TASK', 'STEP', 'DECISION');

-- CreateEnum
CREATE TYPE "Outcome" AS ENUM ('JOINED', 'NOT_SELECTED', 'WITHDREW');

-- CreateEnum
CREATE TYPE "EmailKind" AS ENUM ('TASK', 'INVITE', 'JOINED', 'NOT_SELECTED', 'KEPT');

-- CreateTable
CREATE TABLE "recruitment_rounds" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "opens_on" DATE NOT NULL,
    "closes_on" DATE NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recruitment_rounds_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "recruitment_rounds_dates" CHECK ("closes_on" >= "opens_on")
);

-- CreateTable
CREATE TABLE "recruitment_steps" (
    "id" UUID NOT NULL,
    "office_id" INTEGER NOT NULL,
    "kind" "StepKind" NOT NULL,
    "name" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "task" TEXT,
    "due_days" SMALLINT,

    CONSTRAINT "recruitment_steps_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "recruitment_steps_task_only" CHECK ("kind" = 'TASK' OR ("task" IS NULL AND "due_days" IS NULL)),
    CONSTRAINT "recruitment_steps_due_days" CHECK ("due_days" BETWEEN 1 AND 60)
);

-- CreateTable
CREATE TABLE "recruitment_criteria" (
    "id" UUID NOT NULL,
    "office_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "removed_at" TIMESTAMP(3),

    CONSTRAINT "recruitment_criteria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_templates" (
    "office_id" INTEGER NOT NULL,
    "kind" "EmailKind" NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "email_templates_pkey" PRIMARY KEY ("office_id","kind")
);

-- CreateTable
CREATE TABLE "applications" (
    "id" UUID NOT NULL,
    "response_id" TEXT NOT NULL,
    "round_id" UUID,
    "office_id" INTEGER,
    "step_id" UUID,
    "outcome" "Outcome",
    "full_name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "birthday" DATE,
    "university" TEXT,
    "field_of_study" TEXT,
    "area" TEXT,
    "motivation" TEXT,
    "cv_url" TEXT,
    "keep" BOOLEAN NOT NULL DEFAULT false,
    "other_answers" JSONB NOT NULL DEFAULT '[]',
    "task_link" TEXT,
    "interview_at" TIMESTAMP(3),
    "kept_from_id" UUID,
    "submitted_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_moves" (
    "id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "step_id" UUID,
    "outcome" "Outcome",
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "application_moves_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "application_moves_step_or_outcome" CHECK (("step_id" IS NULL) <> ("outcome" IS NULL))
);

-- CreateTable
CREATE TABLE "interviews" (
    "id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "person_id" INTEGER NOT NULL,
    "note" TEXT,
    "saved_at" TIMESTAMP(3),

    CONSTRAINT "interviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interview_scores" (
    "interview_id" UUID NOT NULL,
    "criterion_id" UUID NOT NULL,
    "score" SMALLINT NOT NULL,

    CONSTRAINT "interview_scores_pkey" PRIMARY KEY ("interview_id","criterion_id"),
    CONSTRAINT "interview_scores_scale" CHECK ("score" BETWEEN 1 AND 4)
);

-- CreateTable
CREATE TABLE "cv_deletions" (
    "id" UUID NOT NULL,
    "url" TEXT NOT NULL,
    "round_name" TEXT NOT NULL,
    "deleted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cv_deletions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "access_rights" (
    "role" TEXT NOT NULL,
    "right" TEXT NOT NULL,

    CONSTRAINT "access_rights_pkey" PRIMARY KEY ("role","right"),
    CONSTRAINT "access_rights_role" CHECK ("role" IN ('mcp', 'mcvp_mxp', 'mcvp_other', 'mcm_im', 'mc_member', 'lcp', 'lcvp_mxp', 'lcvp_other', 'tl_mxp', 'tl_other', 'member_mxp', 'member_other')),
    CONSTRAINT "access_rights_right" CHECK ("right" IN ('admin', 'see', 'move', 'interview', 'setup', 'rounds')),
    CONSTRAINT "access_rights_national_only" CHECK ("right" NOT IN ('admin', 'rounds') OR "role" IN ('mcp', 'mcvp_mxp', 'mcvp_other', 'mcm_im', 'mc_member'))
);

-- CreateIndex
CREATE INDEX "recruitment_rounds_opens_on_idx" ON "recruitment_rounds"("opens_on");

-- CreateIndex
CREATE INDEX "recruitment_steps_office_id_sort_order_idx" ON "recruitment_steps"("office_id", "sort_order");

-- CreateIndex
CREATE INDEX "recruitment_criteria_office_id_sort_order_idx" ON "recruitment_criteria"("office_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "applications_response_id_key" ON "applications"("response_id");

-- CreateIndex
CREATE INDEX "applications_round_id_office_id_idx" ON "applications"("round_id", "office_id");

-- CreateIndex
CREATE INDEX "applications_round_id_email_idx" ON "applications"("round_id", "email");

-- CreateIndex
CREATE INDEX "applications_office_id_outcome_idx" ON "applications"("office_id", "outcome");

-- CreateIndex
CREATE INDEX "application_moves_application_id_at_idx" ON "application_moves"("application_id", "at");

-- CreateIndex
CREATE INDEX "interviews_person_id_idx" ON "interviews"("person_id");

-- CreateIndex
CREATE UNIQUE INDEX "interviews_application_id_person_id_key" ON "interviews"("application_id", "person_id");

-- AddForeignKey
ALTER TABLE "recruitment_steps" ADD CONSTRAINT "recruitment_steps_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "offices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recruitment_criteria" ADD CONSTRAINT "recruitment_criteria_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "offices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_templates" ADD CONSTRAINT "email_templates_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "offices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_round_id_fkey" FOREIGN KEY ("round_id") REFERENCES "recruitment_rounds"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "offices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_step_id_fkey" FOREIGN KEY ("step_id") REFERENCES "recruitment_steps"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_kept_from_id_fkey" FOREIGN KEY ("kept_from_id") REFERENCES "recruitment_rounds"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_moves" ADD CONSTRAINT "application_moves_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_moves" ADD CONSTRAINT "application_moves_step_id_fkey" FOREIGN KEY ("step_id") REFERENCES "recruitment_steps"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interviews" ADD CONSTRAINT "interviews_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interviews" ADD CONSTRAINT "interviews_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interview_scores" ADD CONSTRAINT "interview_scores_interview_id_fkey" FOREIGN KEY ("interview_id") REFERENCES "interviews"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interview_scores" ADD CONSTRAINT "interview_scores_criterion_id_fkey" FOREIGN KEY ("criterion_id") REFERENCES "recruitment_criteria"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Only the server's own role reads or writes, as for every other table.
ALTER TABLE "recruitment_rounds" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "recruitment_steps" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "recruitment_criteria" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "email_templates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "applications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "application_moves" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "interviews" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "interview_scores" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cv_deletions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "access_rights" ENABLE ROW LEVEL SECURITY;

-- Default rights, as approved on the design canvas. Admins change them on the Access page.
INSERT INTO "access_rights" ("role", "right") VALUES
  ('mcp', 'admin'), ('mcp', 'see'), ('mcp', 'move'), ('mcp', 'interview'), ('mcp', 'setup'), ('mcp', 'rounds'),
  ('mcvp_mxp', 'admin'), ('mcvp_mxp', 'see'), ('mcvp_mxp', 'move'), ('mcvp_mxp', 'interview'), ('mcvp_mxp', 'setup'), ('mcvp_mxp', 'rounds'),
  ('mcvp_other', 'interview'),
  ('mcm_im', 'admin'),
  ('lcp', 'see'), ('lcp', 'move'), ('lcp', 'interview'), ('lcp', 'setup'),
  ('lcvp_mxp', 'see'), ('lcvp_mxp', 'move'), ('lcvp_mxp', 'interview'), ('lcvp_mxp', 'setup'),
  ('lcvp_other', 'interview'),
  ('tl_mxp', 'see'), ('tl_mxp', 'move'), ('tl_mxp', 'interview'),
  ('tl_other', 'interview'),
  ('member_mxp', 'see'), ('member_mxp', 'interview');
