/*
  Warnings:

  - You are about to drop the column `dependeeId` on the `TodoDependency` table. All the data in the column will be lost.
  - You are about to drop the column `dependerId` on the `TodoDependency` table. All the data in the column will be lost.
  - Added the required column `dependentId` to the `TodoDependency` table without a default value. This is not possible if the table is not empty.
  - Added the required column `requiredId` to the `TodoDependency` table without a default value. This is not possible if the table is not empty.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_TodoDependency" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "dependentId" INTEGER NOT NULL,
    "requiredId" INTEGER NOT NULL,
    CONSTRAINT "TodoDependency_dependentId_fkey" FOREIGN KEY ("dependentId") REFERENCES "Todo" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TodoDependency_requiredId_fkey" FOREIGN KEY ("requiredId") REFERENCES "Todo" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_TodoDependency" ("id") SELECT "id" FROM "TodoDependency";
DROP TABLE "TodoDependency";
ALTER TABLE "new_TodoDependency" RENAME TO "TodoDependency";
CREATE INDEX "TodoDependency_dependentId_idx" ON "TodoDependency"("dependentId");
CREATE INDEX "TodoDependency_requiredId_idx" ON "TodoDependency"("requiredId");
CREATE UNIQUE INDEX "TodoDependency_dependentId_requiredId_key" ON "TodoDependency"("dependentId", "requiredId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
