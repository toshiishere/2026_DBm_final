-- Safe to rerun on an existing demo database; custom names are preserved.
BEGIN;
WITH names AS (
    SELECT 'member' || n || '@example.test' AS email,
           '測試會員 ' || n AS old_name,
           (ARRAY['Alice','Bob','Claire','David','Emma','Frank',
                  'Grace','Henry','Iris','Jack','Kate','Liam'])[n] AS new_name
    FROM generate_series(1,12) n
), renamed AS (
    UPDATE member m SET member_name = names.new_name
    FROM names WHERE m.email = names.email AND m.member_name = names.old_name
    RETURNING m.member_id, names.old_name, names.new_name
)
UPDATE member_address a SET recipient_name = renamed.new_name
FROM renamed WHERE a.member_id = renamed.member_id AND a.recipient_name = renamed.old_name;
COMMIT;
