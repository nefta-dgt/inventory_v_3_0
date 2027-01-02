-- Undoes ../migrations/016_goods_received_roles.sql
-- Stops without changing anything if an account or another role uses what would be removed, because it would lose its access.
BEGIN;

DO $$
DECLARE
    keys CONSTANT text[] := ARRAY['goods_received:view', 'goods_received:create', 'goods_received:void'];
BEGIN
    IF EXISTS (SELECT 1 FROM hr.users WHERE role = 'receiver')
        OR EXISTS (SELECT 1 FROM access.user_role WHERE role = 'receiver') THEN
        RAISE EXCEPTION 'An account still has the role receiver. Remove the role from it first.';
    END IF;
    IF EXISTS (SELECT 1 FROM access.user_permission WHERE permission_key = ANY (keys))
        OR EXISTS (SELECT 1 FROM access.role_permission WHERE permission_key = ANY (keys) AND role <> 'receiver') THEN
        RAISE EXCEPTION 'An account or another role still has one of these permissions. Remove it first.';
    END IF;

    DELETE FROM access.role_permission WHERE role = 'receiver';
    DELETE FROM access.permission WHERE key = ANY (keys);
END;
$$;

COMMIT;
