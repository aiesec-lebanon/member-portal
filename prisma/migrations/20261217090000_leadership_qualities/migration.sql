-- Reviews use the LDM's six leadership qualities. Parts saved before have none of them set.
ALTER TABLE "review_parts" DROP COLUMN "self_aware",
DROP COLUMN "solution_oriented",
DROP COLUMN "empowering_others",
DROP COLUMN "world_citizen",
ADD COLUMN "activating_leadership" "QualityLevel",
ADD COLUMN "demonstrating_integrity" "QualityLevel",
ADD COLUMN "enjoying_participation" "QualityLevel",
ADD COLUMN "living_diversity" "QualityLevel",
ADD COLUMN "striving_for_excellence" "QualityLevel",
ADD COLUMN "acting_sustainably" "QualityLevel";
