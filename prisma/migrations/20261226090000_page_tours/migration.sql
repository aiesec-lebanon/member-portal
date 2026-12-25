-- CreateTable
CREATE TABLE "tours_seen" (
    "person_id" INTEGER NOT NULL,
    "tour" TEXT NOT NULL,
    "seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tours_seen_pkey" PRIMARY KEY ("person_id","tour")
);

-- AddForeignKey
ALTER TABLE "tours_seen" ADD CONSTRAINT "tours_seen_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;
