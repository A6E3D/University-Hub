-- Owner: Borhan Uddin. Corrected building coordinates (OpenStreetMap, see seed/buildings.py).
-- Run once by hand (Supabase Dashboard -> SQL Editor) on your own database. Safe to re-run.
-- Updates the buildings table and moves events still on their building's OLD seeded spot.
-- Hand-placed pins are not touched.

WITH fix(name, old_lat, old_lng, new_lat, new_lng) AS (VALUES
  ('Arts Building',              52.1303, -106.6339, 52.13239, -106.63779),
  ('Thorvaldson Building',       52.1316, -106.6355, 52.13240, -106.63551),
  ('Engineering Building',       52.1286, -106.6328, 52.13234, -106.62922),
  ('Murray Library',             52.1316, -106.6318, 52.13116, -106.63675),
  ('Place Riel',                 52.1302, -106.6302, 52.13080, -106.63619),
  ('Education Building',         52.1293, -106.6318, 52.13513, -106.63705),
  ('Agriculture Building',       52.1334, -106.6378, 52.13276, -106.63195),
  ('Physics Building',           52.1311, -106.6343, 52.13151, -106.63310),
  ('Health Sciences Building',   52.1292, -106.6384, 52.13103, -106.63919),
  ('Geology Building',           52.1325, -106.6355, 52.13184, -106.63446),
  ('Physical Activity Complex',  52.1325, -106.6280, 52.12994, -106.63110),
  ('College of Law',             52.1336, -106.6327, 52.13283, -106.63901),
  ('Edwards School of Business', 52.1338, -106.6302, 52.13315, -106.63810)
),
moved AS (
  UPDATE buildings b SET latitude = f.new_lat, longitude = f.new_lng
  FROM fix f WHERE b.name = f.name
  RETURNING b.id, f.old_lat, f.old_lng, f.new_lat, f.new_lng
)
UPDATE events e SET latitude = m.new_lat, longitude = m.new_lng
FROM moved m
WHERE e.building_id = m.id
  AND e.latitude = m.old_lat AND e.longitude = m.old_lng;
