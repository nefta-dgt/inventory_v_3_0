-- Run in schema access, database company_staging (staging), after 012 and 015.
-- Schema access is shared with rental: this only adds rows, existing rows are not changed.
-- Adds three permissions and the role receiver. No account is given the role here.
-- A role exists once it has a permission (role is plain text, matched exactly with hr.users.role and access.user_role.role).
-- Undo with ../rollback/016_goods_received_roles.sql
BEGIN;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM access.role_permission WHERE lower(role) = 'receiver')
        OR EXISTS (SELECT 1 FROM access.user_role WHERE lower(role) = 'receiver')
        OR EXISTS (SELECT 1 FROM hr.users WHERE lower(role) = 'receiver') THEN
        RAISE EXCEPTION 'Role receiver already exists. Check it before adding permissions.';
    END IF;
END;
$$;

INSERT INTO access.permission (key, feature, action, description) VALUES
    ('goods_received:view',    'goods_received', 'view',   'View items waiting to be received, goods received records, and delivery note photos'),
    ('goods_received:create',  'goods_received', 'create', 'Record goods received and add delivery note photos'),
    ('goods_received:void',    'goods_received', 'void',   'Void goods received records');

INSERT INTO access.role_permission (role, permission_key) VALUES
    ('receiver', 'goods_received:view'),
    ('receiver', 'goods_received:create'),
    ('receiver', 'goods_received:void');

COMMIT;
