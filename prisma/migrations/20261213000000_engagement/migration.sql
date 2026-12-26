-- CreateEnum
CREATE TYPE "AiesecValue" AS ENUM ('ACTIVATING_LEADERSHIP', 'DEMONSTRATING_INTEGRITY', 'ENJOYING_PARTICIPATION', 'LIVING_DIVERSITY', 'STRIVING_FOR_EXCELLENCE', 'ACTING_SUSTAINABLY');

-- CreateTable
CREATE TABLE "announcements" (
    "id" UUID NOT NULL,
    "office_id" INTEGER NOT NULL,
    "audience" "Audience" NOT NULL,
    "team" TEXT,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "link" TEXT,
    "created_by_id" INTEGER,
    "ends_on" DATE NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "announcements_text" CHECK (char_length("title") BETWEEN 1 AND 120 AND char_length("body") BETWEEN 1 AND 1000),
    CONSTRAINT "announcements_link" CHECK ("link" IS NULL OR ("link" ~ '^https://' AND char_length("link") <= 500)),
    CONSTRAINT "announcements_team" CHECK (("audience" = 'TEAM') = ("team" IS NOT NULL)),
    CONSTRAINT "announcements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recognitions" (
    "id" UUID NOT NULL,
    "giver_id" INTEGER NOT NULL,
    "receiver_id" INTEGER NOT NULL,
    "office_id" INTEGER NOT NULL,
    "value" "AiesecValue" NOT NULL,
    "message" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recognitions_message" CHECK (char_length("message") BETWEEN 1 AND 300),
    CONSTRAINT "recognitions_not_self" CHECK ("giver_id" <> "receiver_id"),
    CONSTRAINT "recognitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "letters" (
    "code" TEXT NOT NULL,
    "person_id" INTEGER NOT NULL,
    "issued_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "snapshot" JSONB NOT NULL,

    CONSTRAINT "letters_code" CHECK ("code" ~ '^[A-Z2-9]{12}$'),
    CONSTRAINT "letters_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "check_ins" (
    "id" UUID NOT NULL,
    "person_id" INTEGER NOT NULL,
    "office_id" INTEGER NOT NULL,
    "by_id" INTEGER,
    "note" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "check_ins_note" CHECK (char_length("note") BETWEEN 1 AND 500),
    CONSTRAINT "check_ins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pulses" (
    "id" UUID NOT NULL,
    "office_id" INTEGER NOT NULL,
    "opens_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closes_at" TIMESTAMP(3) NOT NULL,
    "created_by_id" INTEGER,

    CONSTRAINT "pulses_window" CHECK ("closes_at" > "opens_at" AND "closes_at" <= "opens_at" + interval '14 days'),
    CONSTRAINT "pulses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pulse_answers" (
    "id" UUID NOT NULL,
    "pulse_id" UUID NOT NULL,
    "score" SMALLINT NOT NULL,
    "comment" TEXT,

    CONSTRAINT "pulse_answers_score" CHECK ("score" BETWEEN 1 AND 5),
    CONSTRAINT "pulse_answers_comment" CHECK ("comment" IS NULL OR char_length("comment") BETWEEN 1 AND 500),
    CONSTRAINT "pulse_answers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pulse_responders" (
    "pulse_id" UUID NOT NULL,
    "person_id" INTEGER NOT NULL,

    CONSTRAINT "pulse_responders_pkey" PRIMARY KEY ("pulse_id","person_id")
);

-- CreateIndex
CREATE INDEX "announcements_office_id_ends_on_idx" ON "announcements"("office_id", "ends_on");

-- CreateIndex
CREATE INDEX "recognitions_office_id_created_at_idx" ON "recognitions"("office_id", "created_at");

-- CreateIndex
CREATE INDEX "recognitions_receiver_id_idx" ON "recognitions"("receiver_id");

-- CreateIndex
CREATE INDEX "recognitions_giver_id_idx" ON "recognitions"("giver_id");

-- CreateIndex
CREATE INDEX "letters_person_id_idx" ON "letters"("person_id");

-- CreateIndex
CREATE INDEX "check_ins_person_id_created_at_idx" ON "check_ins"("person_id", "created_at");

-- CreateIndex
CREATE INDEX "check_ins_office_id_created_at_idx" ON "check_ins"("office_id", "created_at");

-- CreateIndex
CREATE INDEX "pulses_office_id_closes_at_idx" ON "pulses"("office_id", "closes_at");

-- CreateIndex
CREATE INDEX "pulse_answers_pulse_id_idx" ON "pulse_answers"("pulse_id");

-- CreateIndex
CREATE INDEX "pulse_responders_person_id_idx" ON "pulse_responders"("person_id");

-- AddForeignKey
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "offices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "people"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recognitions" ADD CONSTRAINT "recognitions_giver_id_fkey" FOREIGN KEY ("giver_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recognitions" ADD CONSTRAINT "recognitions_receiver_id_fkey" FOREIGN KEY ("receiver_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recognitions" ADD CONSTRAINT "recognitions_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "offices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "letters" ADD CONSTRAINT "letters_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "check_ins" ADD CONSTRAINT "check_ins_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "check_ins" ADD CONSTRAINT "check_ins_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "offices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "check_ins" ADD CONSTRAINT "check_ins_by_id_fkey" FOREIGN KEY ("by_id") REFERENCES "people"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pulses" ADD CONSTRAINT "pulses_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "offices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pulses" ADD CONSTRAINT "pulses_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "people"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pulse_answers" ADD CONSTRAINT "pulse_answers_pulse_id_fkey" FOREIGN KEY ("pulse_id") REFERENCES "pulses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pulse_responders" ADD CONSTRAINT "pulse_responders_pulse_id_fkey" FOREIGN KEY ("pulse_id") REFERENCES "pulses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pulse_responders" ADD CONSTRAINT "pulse_responders_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Only the server connects; the Supabase API can't read these.
ALTER TABLE "announcements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "recognitions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "letters" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "check_ins" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pulses" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pulse_answers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pulse_responders" ENABLE ROW LEVEL SECURITY;

-- Two engagement rights join the Access page.
ALTER TABLE "access_rights" DROP CONSTRAINT "access_rights_right";
ALTER TABLE "access_rights" ADD CONSTRAINT "access_rights_right" CHECK ("right" IN ('admin', 'see', 'move', 'interview', 'setup', 'rounds', 'onboard', 'onboard_setup', 'meet', 'attendance', 'announce', 'checkin'));

INSERT INTO "access_rights" ("role", "right") VALUES
  ('mcp', 'announce'), ('mcp', 'checkin'),
  ('mcvp_mxp', 'announce'), ('mcvp_mxp', 'checkin'),
  ('mcvp_other', 'announce'),
  ('lcp', 'announce'), ('lcp', 'checkin'),
  ('lcvp_mxp', 'announce'), ('lcvp_mxp', 'checkin'),
  ('lcvp_other', 'announce'),
  ('tl_mxp', 'announce'), ('tl_mxp', 'checkin'),
  ('tl_other', 'announce')
ON CONFLICT DO NOTHING;
