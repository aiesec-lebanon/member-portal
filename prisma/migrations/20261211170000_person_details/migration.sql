-- CreateTable
CREATE TABLE "person_details" (
    "person_id" INTEGER NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "birthday" DATE,
    "university_id" UUID,
    "university_other" TEXT,
    "field_of_study" TEXT,
    "graduation_year" SMALLINT,
    "emergency_name" TEXT,
    "emergency_relation" TEXT,
    "emergency_phone" TEXT,
    "member_fields" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "checked_at" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "person_details_pkey" PRIMARY KEY ("person_id"),
    CONSTRAINT "person_details_one_university" CHECK ("university_id" IS NULL OR "university_other" IS NULL),
    CONSTRAINT "person_details_graduation_year" CHECK ("graduation_year" BETWEEN 1950 AND 2100),
    CONSTRAINT "person_details_phone_e164" CHECK ("phone" ~ '^\+[1-9][0-9]{7,14}$'),
    CONSTRAINT "person_details_emergency_phone_e164" CHECK ("emergency_phone" ~ '^\+[1-9][0-9]{7,14}$')
);

-- AddForeignKey
ALTER TABLE "person_details" ADD CONSTRAINT "person_details_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_details" ADD CONSTRAINT "person_details_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "content_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Only the server's own role reads or writes, as for every other table.
ALTER TABLE "person_details" ENABLE ROW LEVEL SECURITY;
