-- CreateEnum
CREATE TYPE "ContentSection" AS ENUM ('STAT', 'ACTIVITY', 'PATH_STEP', 'EVENT', 'FAQ', 'UNIVERSITY');

-- CreateTable
CREATE TABLE "content_items" (
    "id" UUID NOT NULL,
    "section" "ContentSection" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "image" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "visible" BOOLEAN NOT NULL DEFAULT true,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "content_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "testimonials" (
    "id" UUID NOT NULL,
    "quote" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "office_id" INTEGER,
    "consent_given_on" DATE,
    "consent_version" TEXT,
    "visible" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "testimonials_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "testimonials_shown_with_consent" CHECK (NOT "visible" OR ("consent_given_on" IS NOT NULL AND "consent_version" IS NOT NULL))
);

-- CreateTable
CREATE TABLE "site_texts" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "site_texts_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "content_items_section_sort_order_idx" ON "content_items"("section", "sort_order");

-- CreateIndex
CREATE INDEX "testimonials_sort_order_idx" ON "testimonials"("sort_order");

-- AddForeignKey
ALTER TABLE "testimonials" ADD CONSTRAINT "testimonials_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "offices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Same lock-down as every other table: only the server's role reads or writes.
ALTER TABLE "content_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "testimonials" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "site_texts" ENABLE ROW LEVEL SECURITY;

-- The approved copy. Member quotes start empty: only real quotes with consent go up.
INSERT INTO "content_items" ("id", "section", "title", "body", "note", "image", "sort_order", "updated_at") VALUES
  (gen_random_uuid(), 'STAT', '2', 'Local committees, at LAU and AUB', '', NULL, 1, now()),
  (gen_random_uuid(), 'STAT', '100+', 'Countries and territories in the AIESEC network', '', NULL, 2, now()),
  (gen_random_uuid(), 'STAT', '3', 'National conferences a year', '', NULL, 3, now()),
  (gen_random_uuid(), 'STAT', '8', 'Hours a week at most, around your classes', '', NULL, 4, now()),
  (gen_random_uuid(), 'ACTIVITY', 'Work in a team with a real target', 'Recruit partners, market an exchange programme or run finance for your committee.', '', 'teamwork', 1, now()),
  (gen_random_uuid(), 'ACTIVITY', 'Send young people abroad', 'Help students go overseas to volunteer or intern, and guide them until they return.', '', 'workshop', 2, now()),
  (gen_random_uuid(), 'ACTIVITY', 'Plan and speak at events', 'Organise conferences, lead sessions and present to hundreds of members.', '', 'summit', 3, now()),
  (gen_random_uuid(), 'PATH_STEP', 'Team member', 'Learn the role inside a team', 'First term', NULL, 1, now()),
  (gen_random_uuid(), 'PATH_STEP', 'Team leader', 'Coach a small team to its target', 'Often after one term', NULL, 2, now()),
  (gen_random_uuid(), 'PATH_STEP', 'LC vice president', 'Run an area for your committee', 'Elected each year', NULL, 3, now()),
  (gen_random_uuid(), 'PATH_STEP', 'LC president', 'Lead the whole local committee', 'Elected each year', NULL, 4, now()),
  (gen_random_uuid(), 'PATH_STEP', 'National board', 'Lead AIESEC in Lebanon', 'Elected each year', NULL, 5, now()),
  (gen_random_uuid(), 'EVENT', 'National conferences', 'Three days of training, planning and celebration with every local committee.', 'Every four months', 'conference', 1, now()),
  (gen_random_uuid(), 'EVENT', 'National outings', 'Trips and community days across Lebanon to meet members outside your committee.', 'Every quarter', 'outing', 2, now()),
  (gen_random_uuid(), 'EVENT', 'Leadership summits', 'Deeper training for team leaders and vice presidents preparing for their next step.', 'Twice a year', 'timeline', 3, now()),
  (gen_random_uuid(), 'FAQ', 'Who can apply?', 'Students aged 18 to 30 at LAU or AUB, in any major and any year. You do not need experience, only time and the wish to lead.', '', NULL, 1, now()),
  (gen_random_uuid(), 'FAQ', 'How much time does it take?', 'About 6 to 8 hours a week, around your classes.', '', NULL, 2, now()),
  (gen_random_uuid(), 'FAQ', 'Is it paid?', 'No. Membership is voluntary.', '', NULL, 3, now()),
  (gen_random_uuid(), 'FAQ', 'What happens after I apply?', 'We contact you within two weeks to set up a short interview.', '', NULL, 4, now()),
  (gen_random_uuid(), 'UNIVERSITY', 'Lebanese American University', '', 'LAU', NULL, 1, now()),
  (gen_random_uuid(), 'UNIVERSITY', 'American University of Beirut', '', 'AUB', NULL, 2, now());
