ALTER TYPE "OnboardingStatus" ADD VALUE 'SKIPPED';

ALTER TABLE "User"
ADD COLUMN "onboardingCurrentStep" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "onboardingCompletedAt" TIMESTAMP(3);
