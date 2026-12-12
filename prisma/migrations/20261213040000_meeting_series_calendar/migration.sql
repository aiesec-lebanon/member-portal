-- AlterTable
ALTER TABLE "meetings" ADD COLUMN     "series_id" UUID;

-- CreateTable
CREATE TABLE "calendar_feeds" (
    "person_id" INTEGER NOT NULL,
    "key" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "calendar_feeds_pkey" PRIMARY KEY ("person_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "calendar_feeds_key_key" ON "calendar_feeds"("key");

-- CreateIndex
CREATE INDEX "meetings_series_id_idx" ON "meetings"("series_id");

-- AddForeignKey
ALTER TABLE "calendar_feeds" ADD CONSTRAINT "calendar_feeds_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "calendar_feeds" ADD CONSTRAINT "calendar_feeds_key" CHECK ("key" ~ '^[A-Za-z0-9_-]{22}$');

ALTER TABLE "calendar_feeds" ENABLE ROW LEVEL SECURITY;
