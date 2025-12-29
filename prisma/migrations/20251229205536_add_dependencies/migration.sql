-- CreateTable
CREATE TABLE "TodoDependency" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "dependeeId" INTEGER NOT NULL,
    "dependerId" INTEGER NOT NULL,
    CONSTRAINT "TodoDependency_dependeeId_fkey" FOREIGN KEY ("dependeeId") REFERENCES "Todo" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TodoDependency_dependerId_fkey" FOREIGN KEY ("dependerId") REFERENCES "Todo" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "TodoDependency_dependeeId_idx" ON "TodoDependency"("dependeeId");

-- CreateIndex
CREATE INDEX "TodoDependency_dependerId_idx" ON "TodoDependency"("dependerId");

-- CreateIndex
CREATE UNIQUE INDEX "TodoDependency_dependeeId_dependerId_key" ON "TodoDependency"("dependeeId", "dependerId");
