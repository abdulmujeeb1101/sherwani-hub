-- Refunds lined up automatically (money that arrived when nothing was owed) have no staff member
-- until someone sends them.
ALTER TABLE "Refund" ALTER COLUMN "staffId" DROP NOT NULL;
