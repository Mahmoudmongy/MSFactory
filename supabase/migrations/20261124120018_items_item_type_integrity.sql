-- Manager.io imported 71 catalog-only rows with the legacy item_type='product'.
-- Their names include both finished garments and fabrics/accessories; do not
-- silently classify all of them as purchased. Preserve those records until an
-- authorized user classifies each item as purchased/manufactured/both/service.
--
-- The CHECK permits the legacy value so existing records remain editable.
-- The trigger below prevents creating new product rows or changing a different
-- type back to product. Existing legacy product rows may keep that value until
-- they are explicitly reclassified.

ALTER TABLE public.items
    ADD CONSTRAINT items_item_type_allowed
    CHECK (item_type IN ('purchased', 'manufactured', 'both', 'service', 'product'));

CREATE OR REPLACE FUNCTION private.guard_legacy_item_type()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $item_type_guard$
BEGIN
    IF NEW.item_type = 'product'
       AND (TG_OP = 'INSERT' OR OLD.item_type IS DISTINCT FROM 'product') THEN
        RAISE EXCEPTION
            'Legacy item type product cannot be assigned to a new or reclassified item; choose purchased, manufactured, both, or service'
            USING ERRCODE = '22023';
    END IF;
    RETURN NEW;
END;
$item_type_guard$;

REVOKE ALL ON FUNCTION private.guard_legacy_item_type() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS guard_legacy_item_type ON public.items;
CREATE TRIGGER guard_legacy_item_type
    BEFORE INSERT OR UPDATE OF item_type ON public.items
    FOR EACH ROW
    EXECUTE FUNCTION private.guard_legacy_item_type();
