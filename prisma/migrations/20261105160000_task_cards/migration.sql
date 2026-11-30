CREATE TYPE "CardPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

CREATE TABLE "Card" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "listId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "priority" "CardPriority",
    "dueDate" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Card_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Card_listId_position_id_idx" ON "Card"("listId", "position", "id");

ALTER TABLE "Card"
ADD CONSTRAINT "Card_listId_fkey"
FOREIGN KEY ("listId") REFERENCES "List"("id") ON DELETE CASCADE ON UPDATE CASCADE;
