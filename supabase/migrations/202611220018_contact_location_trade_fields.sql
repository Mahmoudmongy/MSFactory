-- Preserve the legacy contact fields used by the factory screens. The
-- old browser state had these values, but the original SQL model did not.
ALTER TABLE public.contacts
  ADD COLUMN IF NOT EXISTS governorate varchar(100) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS city varchar(100) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS trade_type varchar(1) NOT NULL DEFAULT 'r';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.contacts'::regclass AND conname='ck_contacts_trade_type'
  ) THEN
    ALTER TABLE public.contacts
      ADD CONSTRAINT ck_contacts_trade_type CHECK (trade_type IN ('r','w'));
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS ix_contacts_company_governorate_city
  ON public.contacts(company_id,governorate,city);
