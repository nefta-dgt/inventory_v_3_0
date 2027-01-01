-- Run in schema access, database company_staging (staging), after 009.
-- Schema access is shared with rental: this only adds rows, existing rows are not changed.
-- Adds three permissions and the roles requester and admin_pr. No account is given a role here.
-- A role exists once it has a permission (role is plain text, matched exactly with hr.users.role).
-- purchase_request:approve from 009 is kept, but the new API does not use it.
-- Undo with ../rollback/011_purchase_request_roles.sql
BEGIN;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM access.role_permission WHERE lower(role) IN ('requester', 'admin_pr'))
        OR EXISTS (SELECT 1 FROM hr.users WHERE lower(role) IN ('requester', 'admin_pr')) THEN
        RAISE EXCEPTION 'Role requester or admin_pr already exists. Check it before adding permissions.';
    END IF;
END;
$$;

INSERT INTO access.permission (key, feature, action, description) VALUES
    ('purchase_request:view_all', 'purchase_request', 'view_all', 'View all purchase requests'),
    ('purchase_request:accept',   'purchase_request', 'accept',   'Accept, return, and close purchase request items'),
    ('purchase_request:decline',  'purchase_request', 'decline',  'Decline purchase request items');

INSERT INTO access.role_permission (role, permission_key) VALUES
    ('requester', 'purchase_request:view'),
    ('requester', 'purchase_request:create'),
    ('requester', 'purchase_request:edit'),
    ('admin_pr',  'purchase_request:view_all'),
    ('admin_pr',  'purchase_request:accept'),
    ('admin_pr',  'purchase_request:decline');

COMMIT;
