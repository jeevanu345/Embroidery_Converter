-- 004_create_updated_at_trigger.sql

-- Reusable trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    -- Only update timestamp if row actually changed
    IF NEW IS DISTINCT FROM OLD THEN
        NEW.updated_at = NOW();
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
    tbl TEXT;
    trigger_name TEXT;
    tables TEXT[] := ARRAY['users', 'jobs'];
BEGIN
    FOREACH tbl IN ARRAY tables LOOP
        trigger_name := format('trg_%s_updated_at', tbl);

        -- Create trigger only if it does not exist
        IF NOT EXISTS (
            SELECT 1
            FROM pg_trigger t
            JOIN pg_class c ON c.oid = t.tgrelid
            WHERE t.tgname = trigger_name
              AND c.relname = tbl
        ) THEN
            EXECUTE format(
                '
                CREATE TRIGGER %I
                BEFORE UPDATE ON %I
                FOR EACH ROW
                EXECUTE FUNCTION update_updated_at_column();
                ',
                trigger_name,
                tbl
            );
        END IF;
    END LOOP;
END;
$$;