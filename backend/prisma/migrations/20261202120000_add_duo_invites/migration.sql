-- CreateEnum
CREATE TYPE "DuoInviteStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED');

-- CreateTable
CREATE TABLE "DuoInvite" (
    "id" TEXT NOT NULL,
    "fromId" TEXT NOT NULL,
    "toId" TEXT NOT NULL,
    "status" "DuoInviteStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "respondedAt" TIMESTAMP(3),

    CONSTRAINT "DuoInvite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DuoInvite_toId_status_idx" ON "DuoInvite"("toId", "status");

-- CreateIndex
CREATE INDEX "DuoInvite_fromId_status_idx" ON "DuoInvite"("fromId", "status");

-- AddForeignKey
ALTER TABLE "DuoInvite" ADD CONSTRAINT "DuoInvite_fromId_fkey" FOREIGN KEY ("fromId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DuoInvite" ADD CONSTRAINT "DuoInvite_toId_fkey" FOREIGN KEY ("toId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
