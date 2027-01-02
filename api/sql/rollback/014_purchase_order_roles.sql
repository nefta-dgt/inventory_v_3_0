-- Undoes ../migrations/014_purchase_order_roles.sql
-- Stops without changing anything if an account or another role uses what would be removed, because it would lose its access.
BEGIN;

DO $$
DECLARE
    keys CONSTANT text[] := ARRAY['purchase_order:view', 'purchase_order:create', 'purchase_order:edit', 'purchase_order:cancel',
        'purchase_order:payment', 'purchase_order:report', 'purchasing_master:manage'];
BEGIN
    IF EXISTS (SELECT 1 FROM hr.users WHERE role = 'purchasing')
        OR EXISTS (SELECT 1 FROM access.user_role WHERE role = 'purchasing') THEN
        RAISE EXCEPTION 'An account still has the role purchasing. Remove the role from it first.';
    END IF;
    IF EXISTS (SELECT 1 FROM access.user_permission WHERE permission_key = ANY (keys))
        OR EXISTS (SELECT 1 FROM access.role_permission WHERE permission_key = ANY (keys) AND role <> 'purchasing') THEN
        RAISE EXCEPTION 'An account or another role still has one of these permissions. Remove it first.';
    END IF;

    DELETE FROM access.role_permission WHERE role = 'purchasing';
    DELETE FROM access.permission WHERE key = ANY (keys);
END;
$$;

COMMIT;
