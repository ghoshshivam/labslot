# LabSlot

**For:** students and staff of a college lab.
**Problem:** equipment bookings clash and usage is hard to track.

## User stories
1. As a student, I can see free equipment slots.
2. As a student, I can book a slot using credits.
3. As a student, I can cancel and get one refund.
4. As staff, I can block equipment that needs repair.
5. As a student, I can book by typing a request and confirming it.

## Data model
- users: id, name, email, password_hash, role
- equipment: id, name, cost, status
- slots: id, equipment_id, starts_at, ends_at
- bookings: id, user_id, slot_id, status
- credit_entries: id, user_id, booking_id, amount, request_key