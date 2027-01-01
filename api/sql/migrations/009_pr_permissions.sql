-- Run in schema access, database company_staging (staging)
-- Schema access is shared with rental: this only adds rows, existing rows are not changed.
-- Every active user gets view, create, and edit from BASE_PERMISSIONS in api/src/core/permissions.ts,
-- so only approve is granted by role here.
BEGIN;

INSERT INTO access.permission (key, feature, action, description) VALUES
    ('purchase_request:view',    'purchase_request', 'view',    'View own purchase requests'),
    ('purchase_request:create',  'purchase_request', 'create',  'Create purchase requests'),
    ('purchase_request:edit',    'purchase_request', 'edit',    'Edit own purchase requests before they are processed'),
    ('purchase_request:approve', 'purchase_request', 'approve', 'View all purchase requests; forward or reject items');

INSERT INTO access.role_permission (role, permission_key) VALUES
    ('Admin Warehouse', 'purchase_request:approve');

COMMIT;
