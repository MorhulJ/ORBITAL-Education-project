-- Single-use local setup. Run as the Identity migration owner on the disposable
-- database. Set orbital.dev_subject to a verified synthetic teacher UUID first.
-- This is never an application migration or an HTTP action.
DO $local$
DECLARE
    subject_id uuid := current_setting('orbital.dev_subject')::uuid;
BEGIN
    IF current_database() <> 'orbital_probe' OR current_user <> 'orbital_identity_migrate' THEN
        RAISE EXCEPTION 'Development Identity owner required';
    END IF;

    UPDATE identity."AspNetUsers"
       SET "SecurityStamp" = gen_random_uuid()::text, "ConcurrencyStamp" = gen_random_uuid()::text
     WHERE "Id" = subject_id AND "EmailConfirmed"
       AND "NormalizedEmail" LIKE '%@EXAMPLE.INVALID';
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Verified synthetic account required';
    END IF;

    UPDATE identity."AspNetUserRoles"
       SET "RoleId" = (SELECT "Id" FROM identity."AspNetRoles" WHERE "NormalizedName" = 'ADMIN')
     WHERE "UserId" = subject_id
       AND "RoleId" = (SELECT "Id" FROM identity."AspNetRoles" WHERE "NormalizedName" = 'TEACHER');
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Teacher account required';
    END IF;
    DELETE FROM identity."Sessions" WHERE "UserId" = subject_id;
END
$local$;
