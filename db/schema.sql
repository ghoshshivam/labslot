DROP TABLE IF EXISTS credit_entries, bookings, slots, equipment, users;

CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  role TEXT NOT NULL CHECK (role IN ('student', 'staff'))
);

CREATE TABLE equipment (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  cost INT NOT NULL CHECK (cost > 0),
  status TEXT NOT NULL DEFAULT 'available'
    CHECK (status IN ('available', 'maintenance'))
);

CREATE TABLE slots (
  id SERIAL PRIMARY KEY,
  equipment_id INT NOT NULL REFERENCES equipment(id),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  UNIQUE (equipment_id, starts_at)
);

CREATE TABLE bookings (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id),
  slot_id INT NOT NULL REFERENCES slots(id),
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'cancelled'))
);

-- only one active booking per slot
CREATE UNIQUE INDEX one_active_booking
  ON bookings (slot_id) WHERE status = 'active';

CREATE TABLE credit_entries (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id),
  booking_id INT REFERENCES bookings(id),
  kind TEXT NOT NULL CHECK (kind IN ('topup', 'charge', 'refund')),
  amount INT NOT NULL,
  request_key TEXT,
  UNIQUE (user_id, request_key),  -- same request counts once
  UNIQUE (booking_id, kind)       -- one charge, one refund
);