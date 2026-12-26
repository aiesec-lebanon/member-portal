-- CreateEnum
CREATE TYPE "OfferCategory" AS ENUM ('FOOD', 'LEARNING', 'TRAVEL', 'HEALTH', 'SHOPPING', 'SERVICES');

-- CreateTable
CREATE TABLE "offers" (
    "id" UUID NOT NULL,
    "partner" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "details" TEXT NOT NULL DEFAULT '',
    "code" TEXT,
    "how_to_redeem" TEXT NOT NULL,
    "link" TEXT,
    "category" "OfferCategory" NOT NULL,
    "office_id" INTEGER,
    "expires_on" DATE,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "updated_by_id" INTEGER,

    CONSTRAINT "offers_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "offers_link_https" CHECK ("link" IS NULL OR "link" LIKE 'https://%')
);

-- CreateIndex
CREATE INDEX "offers_expires_on_idx" ON "offers"("expires_on");

-- AddForeignKey
ALTER TABLE "offers" ADD CONSTRAINT "offers_office_id_fkey" FOREIGN KEY ("office_id") REFERENCES "offices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offers" ADD CONSTRAINT "offers_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "people"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Only the server's own role reads or writes, as for every other table.
ALTER TABLE "offers" ENABLE ROW LEVEL SECURITY;
