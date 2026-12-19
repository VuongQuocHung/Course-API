import type pg from "pg";

export const FIXTURE = {
  semester: "2026-1",
  emptySemester: "2030-1",
  studentIds: { first: 1, second: 2, third: 3 },
  sectionIds: { smallMonday: 1, sameCourseTuesday: 2, overlapMonday: 3, wednesday: 4 },
  facultyIds: { cntt: 1, attt: 2, dtvt: 3 },
} as const;

export async function insertFixture(pool: pg.Pool): Promise<void> {
  await pool.query(`
    INSERT INTO faculties (id, code, name) VALUES
      (1, 'CNTT', 'Cong nghe thong tin'), (2, 'ATTT', 'An toan thong tin'), (3, 'DTVT', 'Dien tu vien thong');
    INSERT INTO students (id, student_code, full_name, email, faculty_id) VALUES
      (1, 'B23DCCN001', 'Sinh Vien 1', 's1@example.com', 1),
      (2, 'B23DCCN002', 'Sinh Vien 2', 's2@example.com', 1),
      (3, 'B23DCAT003', 'Sinh Vien 3', 's3@example.com', 2);
    INSERT INTO courses (id, code, name, credits, faculty_id) VALUES
      (1, 'INT1340', 'Nhap mon CSDL', 3, 1),
      (2, 'INT1306', 'Cau truc du lieu', 3, 1),
      (3, 'INT1319', 'Lap trinh web', 4, 1);
    INSERT INTO sections (id, course_id, semester, section_code, capacity, day_of_week, start_period, end_period) VALUES
      (1, 1, '2026-1', 'INT1340-01', 2, 2, 1, 3),
      (2, 1, '2026-1', 'INT1340-02', 40, 3, 1, 3),
      (3, 2, '2026-1', 'INT1306-01', 40, 2, 3, 5),
      (4, 3, '2026-1', 'INT1319-01', 40, 4, 1, 4);
    INSERT INTO enrollments (student_id, section_id) VALUES (2, 4);
    SELECT setval('faculties_id_seq', 3), setval('students_id_seq', 3), setval('courses_id_seq', 3),
           setval('sections_id_seq', 4), setval('enrollments_id_seq', 1);
  `);
}
