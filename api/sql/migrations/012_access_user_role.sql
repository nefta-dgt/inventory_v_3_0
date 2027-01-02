-- Run in schema access, database company_staging (staging)
-- Extra roles for an account, on top of its main role in hr.users.role.
-- Only inventory reads this table. Rental keeps using the main role, so rental access does not change.
-- Superadmin cannot be an extra role: it stays visible and managed in one place, hr.users.role.
-- Undo with ../rollback/012_access_user_role.sql
BEGIN;

CREATE TABLE access.user_role (
    user_id     UUID NOT NULL REFERENCES hr.users(user_id),
    role        VARCHAR(100) NOT NULL CHECK (btrim(role) <> '' AND lower(role) <> 'superadmin'),
    granted_by  UUID REFERENCES hr.users(user_id),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, role)
);

COMMIT;
