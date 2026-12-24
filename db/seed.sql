INSERT INTO users (name, email, role) VALUES
  ('Asha', 'asha@example.com', 'student'),
  ('Ravi', 'ravi@example.com', 'student'),
  ('Lab Staff', 'staff@example.com', 'staff');

INSERT INTO equipment (name, cost) VALUES
  ('UV Spectrophotometer', 30),
  ('pH Meter', 10),
  ('Centrifuge', 20);

INSERT INTO slots (equipment_id, starts_at, ends_at)
SELECT e.id,
  (current_date + d + make_time(h, 0, 0)) AT TIME ZONE 'Asia/Kolkata',
  (current_date + d + make_time(h + 1, 0, 0)) AT TIME ZONE 'Asia/Kolkata'
FROM equipment e, generate_series(1, 7) d, unnest(ARRAY[10, 12, 15]) h;

INSERT INTO credit_entries (user_id, kind, amount)
SELECT id, 'topup', 100 FROM users WHERE role = 'student';