-- Staff say whether a quoted outfit has embroidery, so its order goes through the embroidery stage.
ALTER TABLE "Quote" ADD COLUMN "hasEmbroidery" BOOLEAN NOT NULL DEFAULT false;
