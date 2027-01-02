-- Run in schema access, database company_staging (staging), after 012 and 013.
-- Schema access is shared with rental: this only adds rows, existing rows are not changed.
-- Adds seven permissions and the role purchasing. No account is given the role here.
-- A role exists once it has a permission (role is plain text, matched exactly with hr.users.role and access.user_role.role).
-- Undo with ../rollback/014_purchase_order_roles.sql
BEGIN;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM access.role_permission WHERE lower(role) = 'purchasing')
        OR EXISTS (SELECT 1 FROM access.user_role WHERE lower(role) = 'purchasing')
        OR EXISTS (SELECT 1 FROM hr.users WHERE lower(role) = 'purchasing') THEN
        RAISE EXCEPTION 'Role purchasing already exists. Check it before adding permissions.';
    END IF;
END;
$$;

INSERT INTO access.permission (key, feature, action, description) VALUES
    ('purchase_order:view',       'purchase_order',    'view',    'View accepted request items and purchase orders, including prices'),
    ('purchase_order:create',     'purchase_order',    'create',  'Create purchase orders and mark request items as unavailable'),
    ('purchase_order:edit',       'purchase_order',    'edit',    'Edit purchase orders that are awaiting receipt'),
    ('purchase_order:cancel',     'purchase_order',    'cancel',  'Cancel purchase orders or their items'),
    ('purchase_order:payment',    'purchase_order',    'payment', 'View, record, and cancel purchase order payments'),
    ('purchase_order:report',     'purchase_order',    'report',  'View and download the purchase order report'),
    ('purchasing_master:manage',  'purchasing_master', 'manage',  'Manage vendors, owners, delivery addresses, and cost of accounting');

INSERT INTO access.role_permission (role, permission_key) VALUES
    ('purchasing', 'purchase_order:view'),
    ('purchasing', 'purchase_order:create'),
    ('purchasing', 'purchase_order:edit'),
    ('purchasing', 'purchase_order:cancel'),
    ('purchasing', 'purchase_order:payment'),
    ('purchasing', 'purchase_order:report'),
    ('purchasing', 'purchasing_master:manage');

COMMIT;
