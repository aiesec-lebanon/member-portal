-- Pulse answers carry who gave them. Earlier answers have no one.
ALTER TABLE "pulse_answers" ADD COLUMN     "person_id" INTEGER;

-- CreateIndex
CREATE INDEX "pulse_answers_person_id_idx" ON "pulse_answers"("person_id");

-- CreateIndex
CREATE UNIQUE INDEX "pulse_answers_pulse_id_person_id_key" ON "pulse_answers"("pulse_id", "person_id");

-- AddForeignKey
ALTER TABLE "pulse_answers" ADD CONSTRAINT "pulse_answers_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;
