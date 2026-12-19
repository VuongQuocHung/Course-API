INSERT INTO faculties (code, name) VALUES
  ('CNTT', 'Cong nghe thong tin'), ('ATTT', 'An toan thong tin'), ('DTVT', 'Dien tu vien thong');

INSERT INTO students (student_code, full_name, email, faculty_id)
SELECT 'B23DC' || lpad(n::text, 3, '0'), 'Sinh Vien ' || n, 'sv' || n || '@example.com',
       CASE WHEN n <= 10 THEN 1 WHEN n <= 15 THEN 2 ELSE 3 END
FROM generate_series(1, 20) AS n;

INSERT INTO courses (code, name, credits, faculty_id) VALUES
  ('INT1340', 'Nhap mon co so du lieu', 3, 1),
  ('INT1306', 'Cau truc du lieu va giai thuat', 3, 1),
  ('INT1319', 'Lap trinh web', 4, 1),
  ('INT1359', 'Lap trinh Python', 3, 1),
  ('INT1415', 'He dieu hanh', 3, 1),
  ('ATT101',  'Co so an toan thong tin', 3, 2),
  ('ELE101',  'Mach dien tu', 2, 3),
  ('MAT101',  'Giai tich 1', 3, 1);

-- (course, section_code, capacity, day, start, end); INT1340-01 has only 3 seats (and is full) to demo SECTION_FULL; ATT101-02 has 5 seats and is nearly full.
INSERT INTO sections (course_id, semester, section_code, capacity, day_of_week, start_period, end_period) VALUES
  (1, '2026-1', 'INT1340-01',  3, 2, 1, 3),
  (1, '2026-1', 'INT1340-02', 40, 3, 1, 3),
  (2, '2026-1', 'INT1306-01', 40, 2, 4, 6),
  (3, '2026-1', 'INT1319-01', 40, 4, 1, 4),
  (4, '2026-1', 'INT1359-01', 40, 5, 1, 3),
  (5, '2026-1', 'INT1415-01', 40, 5, 4, 6),
  (6, '2026-1', 'ATT101-01',  40, 3, 4, 6),
  (6, '2026-1', 'ATT101-02',   5, 6, 1, 3),
  (7, '2026-1', 'ELE101-01',  40, 4, 5, 6),
  (8, '2026-1', 'MAT101-01',  40, 6, 4, 6),
  (8, '2026-1', 'MAT101-02',  40, 7, 1, 3),
  (2, '2026-1', 'INT1306-02', 40, 7, 4, 6);

-- (student_id, section_id): no duplicate course, no schedule overlap, no section over capacity.
INSERT INTO enrollments (student_id, section_id) VALUES
  (1,1),(1,3),(1,4), (2,1),(2,3),(2,5), (3,1),(3,4),(3,6),
  (4,2),(4,3), (5,2),(5,4),(5,5), (6,2),(6,6),(6,7),
  (7,3),(7,5), (8,4),(8,6), (9,7),(9,10), (10,8),(10,10),
  (11,8),(11,11), (12,8),(12,9), (13,8),(13,5), (14,9),(14,11),
  (15,12),(15,2), (16,12),(16,5), (17,11),(17,6), (18,10),(18,3), (19,4),(19,5);
