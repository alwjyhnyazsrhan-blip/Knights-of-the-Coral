-- Safe, idempotent SQL diagnostic & repair script for Supabase (public.users)
-- Fixes accounts that legitimately own 3/3 legendary submarines (level 32..37)
-- while data->>'shipTowerLevel' regressed below 30.
--
-- NEVER downgrades any building level.
-- NEVER modifies gold, gems, ships, or accounts already at level >= 30.

-- ============================================================================
-- STEP 1: READ-ONLY DIAGNOSTIC (run this first to preview affected accounts)
-- ============================================================================
WITH user_submarines AS (
  SELECT
    u.id,
    u.name,
    u.email,
    COALESCE(
      CASE
        WHEN (u.data->>'shipTowerLevel') ~ '^\d+$' THEN (u.data->>'shipTowerLevel')::int
        ELSE NULL
      END,
      1
    ) AS current_tower_level,
    COALESCE((
      SELECT COUNT(*)
      FROM jsonb_array_elements(
        CASE WHEN jsonb_typeof(u.data->'ships') = 'array' THEN u.data->'ships' ELSE '[]'::jsonb END
      ) AS ship
      WHERE COALESCE((ship->>'exists')::boolean, false) = true
        AND COALESCE((ship->>'isCargoShip')::boolean, false) = false
        AND (ship->>'level') ~ '^\d+$'
        AND (ship->>'level')::int BETWEEN 32 AND 37
    ), 0) AS submarine_count,
    COALESCE((
      SELECT MAX((ship->>'level')::int)
      FROM jsonb_array_elements(
        CASE WHEN jsonb_typeof(u.data->'ships') = 'array' THEN u.data->'ships' ELSE '[]'::jsonb END
      ) AS ship
      WHERE COALESCE((ship->>'exists')::boolean, false) = true
        AND COALESCE((ship->>'isCargoShip')::boolean, false) = false
        AND (ship->>'level') ~ '^\d+$'
        AND (ship->>'level')::int BETWEEN 32 AND 37
    ), 0) AS max_submarine_level
  FROM public.users u
)
SELECT
  id,
  name,
  email,
  current_tower_level,
  submarine_count,
  max_submarine_level
FROM user_submarines
WHERE submarine_count >= 3
  AND current_tower_level < 30
ORDER BY submarine_count DESC, current_tower_level ASC;

-- ============================================================================
-- STEP 2: SAFE REPAIR FOR ALL AFFECTED ACCOUNTS (3/3 submarines & tower < 30)
-- Run inside a transaction so you can inspect the affected count before COMMIT.
-- ============================================================================
-- BEGIN;
--
-- WITH affected AS (
--   SELECT u.id
--   FROM public.users u
--   WHERE COALESCE(
--     CASE
--       WHEN (u.data->>'shipTowerLevel') ~ '^\d+$' THEN (u.data->>'shipTowerLevel')::int
--       ELSE NULL
--     END,
--     1
--   ) < 30
--   AND COALESCE((
--     SELECT COUNT(*)
--     FROM jsonb_array_elements(
--       CASE WHEN jsonb_typeof(u.data->'ships') = 'array' THEN u.data->'ships' ELSE '[]'::jsonb END
--     ) AS ship
--     WHERE COALESCE((ship->>'exists')::boolean, false) = true
--       AND COALESCE((ship->>'isCargoShip')::boolean, false) = false
--       AND (ship->>'level') ~ '^\d+$'
--       AND (ship->>'level')::int BETWEEN 32 AND 37
--   ), 0) >= 3
-- )
-- UPDATE public.users u
-- SET
--   data = CASE
--     WHEN jsonb_typeof(u.data->'playerData') = 'object' THEN
--       jsonb_set(
--         jsonb_set(COALESCE(u.data, '{}'::jsonb), '{shipTowerLevel}', '30'::jsonb, true),
--         '{playerData,shipTowerLevel}',
--         '30'::jsonb,
--         true
--       )
--     ELSE
--       jsonb_set(COALESCE(u.data, '{}'::jsonb), '{shipTowerLevel}', '30'::jsonb, true)
--   END,
--   updated_at = NOW()
-- FROM affected
-- WHERE u.id = affected.id
-- RETURNING u.id, u.name, u.email, (u.data->>'shipTowerLevel')::int AS repaired_ship_tower_level;
--
-- COMMIT;

-- ============================================================================
-- STEP 3: OPTIONAL SINGLE-ACCOUNT REPAIR (replace 'USER_ID_OR_EMAIL_HERE')
-- ============================================================================
-- UPDATE public.users u
-- SET
--   data = CASE
--     WHEN jsonb_typeof(u.data->'playerData') = 'object' THEN
--       jsonb_set(
--         jsonb_set(COALESCE(u.data, '{}'::jsonb), '{shipTowerLevel}', '30'::jsonb, true),
--         '{playerData,shipTowerLevel}',
--         '30'::jsonb,
--         true
--       )
--     ELSE
--       jsonb_set(COALESCE(u.data, '{}'::jsonb), '{shipTowerLevel}', '30'::jsonb, true)
--   END,
--   updated_at = NOW()
-- WHERE (u.id = 'USER_ID_OR_EMAIL_HERE' OR LOWER(u.email) = LOWER('USER_ID_OR_EMAIL_HERE'))
--   AND COALESCE(
--     CASE
--       WHEN (u.data->>'shipTowerLevel') ~ '^\d+$' THEN (u.data->>'shipTowerLevel')::int
--       ELSE NULL
--     END,
--     1
--   ) < 30
-- RETURNING u.id, u.name, u.email, (u.data->>'shipTowerLevel')::int AS repaired_ship_tower_level;
