-- Undoes ../migrations/011_purchase_request_roles.sql
-- Stops without changing anything if an account already has one of the roles, because it would lose its access.
BEGIN;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM hr.users WHERE role IN ('requester', 'admin_pr')) THEN
        RAISE EXCEPTION 'An account still has the role requester or admin_pr. Change its role first.';
    END IF;
END;
$$;

DELETE FROM access.role_permission
WHERE role IN ('requester', 'admin_pr')
   OR permission_key IN ('purchase_request:view_all', 'purchase_request:accept', 'purchase_request:decline');
DELETE FROM access.user_permission
WHERE permission_key IN ('purchase_request:view_all', 'purchase_request:accept', 'purchase_request:decline');
DELETE FROM access.permission
WHERE key IN ('purchase_request:view_all', 'purchase_request:accept', 'purchase_request:decline');

COMMIT;
