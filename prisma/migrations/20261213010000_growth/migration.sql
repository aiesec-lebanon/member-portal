-- CreateEnum
CREATE TYPE "GoalStatus" AS ENUM ('NOT_STARTED', 'ON_TRACK', 'AT_RISK', 'DONE', 'DROPPED');

-- CreateEnum
CREATE TYPE "ReviewKind" AS ENUM ('MID', 'END');

-- CreateEnum
CREATE TYPE "ReviewSide" AS ENUM ('SELF', 'LEADER');

-- CreateEnum
CREATE TYPE "QualityLevel" AS ENUM ('STRENGTH', 'GROWING', 'FOCUS');

-- CreateEnum
CREATE TYPE "LearningKind" AS ENUM ('CONFERENCE', 'COURSE', 'WORKSHOP', 'OTHER');

-- CreateEnum
CREATE TYPE "NextTermAim" AS ENUM ('STAY', 'LEAD_TEAM', 'LCVP', 'LCP', 'MC', 'NOT_SURE', 'STEP_BACK');

-- CreateTable
CREATE TABLE "goals" (
    "id" UUID NOT NULL,
    "person_id" INTEGER NOT NULL,
    "term" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "measure" TEXT,
    "due_on" DATE,
    "status" "GoalStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "note" TEXT,
    "by_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "goals_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "goals_term" CHECK ("term" ~ '^[0-9]{2}\.[0-9]{2}$'),
    CONSTRAINT "goals_text" CHECK (char_length("title") BETWEEN 1 AND 120 AND ("measure" IS NULL OR char_length("measure") BETWEEN 1 AND 200) AND ("note" IS NULL OR char_length("note") BETWEEN 1 AND 300))
);

-- CreateTable
CREATE TABLE "reviews" (
    "id" UUID NOT NULL,
    "person_id" INTEGER NOT NULL,
    "office_id" INTEGER NOT NULL,
    "term" TEXT NOT NULL,
    "kind" "ReviewKind" NOT NULL,
    "started_by_id" INTEGER,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "discussed_at" TIMESTAMP(3),

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "reviews_term" CHECK ("term" ~ '^[0-9]{2}\.[0-9]{2}$')
);

-- CreateTable
CREATE TABLE "review_parts" (
    "id" UUID NOT NULL,
    "review_id" UUID NOT NULL,
    "side" "ReviewSide" NOT NULL,
    "author_id" INTEGER,
    "went_well" TEXT NOT NULL,
    "work_on" TEXT NOT NULL,
    "next_steps" TEXT,
    "self_aware" "QualityLevel" NOT NULL,
    "solution_oriented" "QualityLevel" NOT NULL,
    "empowering_others" "QualityLevel" NOT NULL,
    "world_citizen" "QualityLevel" NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "review_parts_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "review_parts_text" CHECK (char_length("went_well") BETWEEN 1 AND 1000 AND char_length("work_on") BETWEEN 1 AND 1000 AND ("next_steps" IS NULL OR char_length("next_steps") BETWEEN 1 AND 1000)),
    CONSTRAINT "review_parts_next_steps" CHECK ("side" = 'LEADER' OR "next_steps" IS NULL)
);

-- CreateTable
CREATE TABLE "learning" (
    "id" UUID NOT NULL,
    "person_id" INTEGER NOT NULL,
    "kind" "LearningKind" NOT NULL,
    "title" TEXT NOT NULL,
    "organiser" TEXT,
    "on" DATE NOT NULL,
    "link" TEXT,
    "takeaway" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "learning_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "learning_text" CHECK (char_length("title") BETWEEN 1 AND 120 AND ("organiser" IS NULL OR char_length("organiser") BETWEEN 1 AND 120) AND ("takeaway" IS NULL OR char_length("takeaway") BETWEEN 1 AND 500)),
    CONSTRAINT "learning_link" CHECK ("link" IS NULL OR ("link" ~ '^https://' AND char_length("link") <= 500))
);

-- CreateTable
CREATE TABLE "next_term_plans" (
    "id" UUID NOT NULL,
    "person_id" INTEGER NOT NULL,
    "term" TEXT NOT NULL,
    "aim" "NextTermAim" NOT NULL,
    "function" TEXT,
    "why" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "next_term_plans_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "next_term_plans_term" CHECK ("term" ~ '^[0-9]{2}\.[0-9]{2}$'),
    CONSTRAINT "next_term_plans_text" CHECK (("function" IS NULL OR char_length("function") BETWEEN 1 AND 60) AND ("why" IS NULL OR char_length("why") BETWEEN 1 AND 500))
);

-- CreateIndex
CREATE INDEX "goals_person_id_term_idx" ON "goals"("person_id", "term");

-- CreateIndex
CREATE INDEX "reviews_office_id_term_idx" ON "reviews"("office_id", "term");

-- CreateIndex
CREATE UNIQUE INDEX "reviews_person_id_term_kind_key" ON "reviews"("person_id", "term", "kind");

-- CreateIndex
CREATE INDEX "review_parts_author_id_idx" ON "review_parts"("author_id");

-- CreateIndex
CREATE UNIQUE INDEX "review_parts_review_id_side_key" ON "review_parts"("review_id", "side");

-- CreateIndex
CREATE INDEX "learning_person_id_on_idx" ON "learning"("person_id", "on");

-- CreateIndex
CREATE UNIQUE INDEX "next_term_plans_person_id_term_key" ON "next_term_plans"("person_id", "term");

-- AddForeignKey
ALTER TABLE "goals" ADD CONSTRAINT "goals_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goals" ADD CONSTRAINT "goals_by_id_fkey" FOREIGN KEY ("by_id") REFERENCES "people"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "offices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_started_by_id_fkey" FOREIGN KEY ("started_by_id") REFERENCES "people"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_parts" ADD CONSTRAINT "review_parts_review_id_fkey" FOREIGN KEY ("review_id") REFERENCES "reviews"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_parts" ADD CONSTRAINT "review_parts_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "people"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "learning" ADD CONSTRAINT "learning_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "next_term_plans" ADD CONSTRAINT "next_term_plans_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Only the server connects; the Supabase API can't read these.
ALTER TABLE "goals" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "reviews" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "review_parts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "learning" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "next_term_plans" ENABLE ROW LEVEL SECURITY;

-- Two growth rights join the Access page.
ALTER TABLE "access_rights" DROP CONSTRAINT "access_rights_right";
ALTER TABLE "access_rights" ADD CONSTRAINT "access_rights_right" CHECK ("right" IN ('admin', 'see', 'move', 'interview', 'setup', 'rounds', 'onboard', 'onboard_setup', 'meet', 'attendance', 'announce', 'checkin', 'review', 'talent'));

INSERT INTO "access_rights" ("role", "right") VALUES
  ('mcp', 'review'), ('mcp', 'talent'),
  ('mcvp_mxp', 'review'), ('mcvp_mxp', 'talent'),
  ('lcp', 'review'), ('lcp', 'talent'),
  ('lcvp_mxp', 'review'), ('lcvp_mxp', 'talent')
ON CONFLICT DO NOTHING;
