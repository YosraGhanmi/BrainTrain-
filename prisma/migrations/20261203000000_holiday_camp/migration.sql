-- Holiday camp requests land in the pre-registration list, tagged with the
-- camp and the week the parent picked.
ALTER TABLE "preinscriptions" ADD COLUMN "campTitle" TEXT;
ALTER TABLE "preinscriptions" ADD COLUMN "campWeek" TEXT;
