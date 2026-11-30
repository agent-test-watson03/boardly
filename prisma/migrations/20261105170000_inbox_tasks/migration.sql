CREATE TABLE "InboxTask" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InboxTask_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "InboxTask_userId_createdAt_id_idx" ON "InboxTask"("userId", "createdAt", "id");

ALTER TABLE "InboxTask"
ADD CONSTRAINT "InboxTask_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
