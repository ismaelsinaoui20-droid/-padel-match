-- CreateTable
CREATE TABLE "MatchHistory" (
    "id" TEXT NOT NULL,
    "level" "Level" NOT NULL,
    "region" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "isDuo" BOOLEAN NOT NULL,
    "status" "GroupStatus" NOT NULL,
    "confirmedTime" TEXT,
    "courtBooked" BOOLEAN NOT NULL,
    "playerNames" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MatchHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MatchHistory_date_idx" ON "MatchHistory"("date");
