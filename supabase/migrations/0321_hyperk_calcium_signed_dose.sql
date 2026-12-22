-- 0321 — Hyperkalaemia chart: calcium gluconate as the CSO signed it (ADR 0552).
--
-- GATED: owner-applied (`npm run db:migrate`), after 0285. Apply it with the app that ships with it.
--
--   The seed gave calcium gluconate 10% as 10 ml (1 g) over 5 to 10 minutes, every 10 minutes, up to 3 doses.
--   The CSO signed one dose of 30 ml over 10 minutes, only with ECG changes (doctor desk sign-off page, item
--   hk-gluconate, 21 Dec 2026) and chose on 22 Dec 2026 to bring this draft into line. The total stays 3 g (30 ml).
--   The signed line names no repeat, so the chart allows ONE dose (maxDoses 1). Never raise maxDoses without a new
--   signature: at 30 ml a dose, 3 doses would be 90 ml.
--
--   1. seed.calcium: the numbers the chart runs on.
--   2. rules.steps "ca": the words and the dose Prescribe shows. Supply is worked out from it: 3 ampoules of 1 g.
--
-- The seed stays DRAFT and unsigned: two consultants still sign a hospital's own copy in the app (0282). The digoxin
-- time (30 minutes) is unchanged and was not part of the signed line. Magnesium toxicity (1 g) is a different use.
--
-- A hospital's own copies are never changed here. `npm run db:migrate` does not print notices, so look for copies
-- still on the old dose with:
--   SELECT hospital_id, version, status, signer1_at FROM public.protocol_versions
--   WHERE protocol_id = 'hyperk' AND hospital_id IS NOT NULL AND seed #> '{calcium,maxDoses}' <> '1';
-- A copy with one signature can still take its second, and would go live on the old dose (ADR 0552).
-- Re-runnable: it touches only the unsigned seed that still holds exactly the old dose.
-- Reverse: a new migration that sets the two values back.

DO $$
DECLARE copies integer; changed integer;
BEGIN
  UPDATE public.protocol_versions SET
    seed = jsonb_set(seed, '{calcium}',
      '{"g":3,"ml":30,"overMinutesFrom":10,"overMinutesTo":10,"everyMinutes":10,"maxDoses":1,"digoxinMinutes":30}'::jsonb),
    rules = jsonb_set(rules, '{steps,0}',
      '{"id":"ca","kind":"give","title":"Calcium gluconate 10% IV over 10 minutes, once, only with ECG changes","drug":"calcium_gluconate","dose":{"amt":3,"unit":"g"},"at":0,"checks":["ECG changes present"],"text":"30 ml (3 g), one dose. With digoxin, give it over 30 minutes."}'::jsonb)
  WHERE protocol_id = 'hyperk' AND hospital_id IS NULL AND version = 1 AND status = 'draft'
    AND signer1_user_id IS NULL
    AND seed->'calcium' = '{"g":1,"ml":10,"overMinutesFrom":5,"overMinutesTo":10,"everyMinutes":10,"maxDoses":3,"digoxinMinutes":30}'::jsonb
    AND rules #>> '{steps,0,id}' = 'ca'
    AND rules #> '{steps,0,dose}' = '{"amt":1,"unit":"g"}'::jsonb;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed = 0 AND NOT EXISTS (
    SELECT 1 FROM public.protocol_versions
    WHERE protocol_id = 'hyperk' AND hospital_id IS NULL AND version = 1
      AND seed #> '{calcium,maxDoses}' = '1'::jsonb AND seed #> '{calcium,ml}' = '30'::jsonb
      AND rules #> '{steps,0,dose}' = '{"amt":3,"unit":"g"}'::jsonb) THEN
    RAISE EXCEPTION '0321: the hyperkalaemia seed is not as expected (0282 and 0285 applied, unsigned, old dose)';
  END IF;
  SELECT count(*) INTO copies FROM public.protocol_versions
  WHERE protocol_id = 'hyperk' AND hospital_id IS NOT NULL
    AND seed #> '{calcium,maxDoses}' IS DISTINCT FROM '1'::jsonb;
  IF copies > 0 THEN
    RAISE NOTICE '0321: % hospital version(s) of the hyperkalaemia protocol still hold the old calcium dose; see ADR 0552', copies;
  END IF;
END $$;
