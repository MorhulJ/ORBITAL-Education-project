-- For a new, disposable local cluster only. Run once as the bootstrap user.
-- Login passwords are assigned separately. Never put passwords in this file.
BEGIN;
DO $guard$
BEGIN
    IF current_database() <> 'orbital_probe' THEN
        RAISE EXCEPTION 'This bootstrap is for the disposable ORBITAL cluster only';
    END IF;
END
$guard$;
REVOKE ALL ON DATABASE orbital_probe, postgres, template1 FROM PUBLIC;
REVOKE ALL ON SCHEMA public FROM PUBLIC;

DO $bootstrap$
DECLARE
    module text;
    owner_role text;
    runtime text;
BEGIN
    FOREACH module IN ARRAY ARRAY['identity', 'classrooms', 'lessons', 'progress', 'guide']
    LOOP
        owner_role := 'orbital_' || module || '_migrate';
        runtime := 'orbital_' || module || '_app';
        EXECUTE format('CREATE ROLE %I LOGIN NOINHERIT', owner_role);
        EXECUTE format('CREATE ROLE %I LOGIN NOINHERIT', runtime);
        EXECUTE format('GRANT CONNECT ON DATABASE orbital_probe TO %I, %I', owner_role, runtime);
        EXECUTE format('CREATE SCHEMA %I AUTHORIZATION %I', module, owner_role);
        EXECUTE format('REVOKE ALL ON SCHEMA %I FROM PUBLIC', module);
        EXECUTE format('GRANT USAGE ON SCHEMA %I TO %I', module, runtime);
        EXECUTE format('ALTER ROLE %I SET search_path TO %I', owner_role, module);
        EXECUTE format('ALTER ROLE %I SET search_path TO %I', runtime, module);
        -- Future objects need explicit grants. Never blanket-grant migration history.
        EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC', owner_role);
        EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE %I REVOKE USAGE ON TYPES FROM PUBLIC', owner_role);
    END LOOP;
END
$bootstrap$;
COMMIT;
