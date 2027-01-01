-- Undoes ../migrations/012_access_user_role.sql
-- First deploy an API version that does not read access.user_role, otherwise nobody can sign in.
-- Stops without changing anything if extra roles are still assigned.
BEGIN;

LOCK TABLE access.user_role IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM access.user_role) THEN
        RAISE EXCEPTION 'Extra roles are still assigned. Remove them first.';
    END IF;
END;
$$;

DROP TABLE access.user_role;

COMMIT;
