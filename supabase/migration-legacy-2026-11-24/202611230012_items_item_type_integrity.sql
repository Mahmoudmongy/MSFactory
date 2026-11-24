-- The Manager.io importer wrote item_type='product', which is not one of the
-- four values the item RPCs accept (purchased/manufactured/both/service).
-- Every imported item therefor became permanently uneditable: even changing
-- only its warehouse re-sent the stored type and failed with 'Invalid item type'.
-- Normalise the bad rows and add a database-level guard so no future write path
-- can reintroduce an unknown type.
UPDATE public.items SET item_type = 'purchased' WHERE item_type = 'product';

ALTER TABLE public.items
    ADD CONSTRAINT items_item_type_allowed
    CHECK (item_type IN ('purchased', 'manufactured', 'both', 'service'));
