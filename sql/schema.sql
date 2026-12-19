CREATE TABLE faculties (
  id SERIAL PRIMARY KEY,
  code VARCHAR(10) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL
);
CREATE TABLE students (
  id SERIAL PRIMARY KEY,
  student_code VARCHAR(20) NOT NULL UNIQUE,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  faculty_id INT NOT NULL REFERENCES faculties(id)
);
CREATE TABLE courses (
  id SERIAL PRIMARY KEY,
  code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  credits SMALLINT NOT NULL CHECK (credits BETWEEN 1 AND 6),
  faculty_id INT NOT NULL REFERENCES faculties(id)
);
CREATE TABLE sections (
  id SERIAL PRIMARY KEY,
  course_id INT NOT NULL REFERENCES courses(id),
  semester VARCHAR(10) NOT NULL,
  section_code VARCHAR(30) NOT NULL,
  capacity SMALLINT NOT NULL CHECK (capacity > 0),
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 2 AND 8),
  start_period SMALLINT NOT NULL,
  end_period SMALLINT NOT NULL,
  CHECK (start_period >= 1 AND end_period <= 12 AND start_period <= end_period),
  UNIQUE (semester, section_code)
);
CREATE TABLE enrollments (
  id SERIAL PRIMARY KEY,
  student_id INT NOT NULL REFERENCES students(id),
  section_id INT NOT NULL REFERENCES sections(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (student_id, section_id)
);
-- PostgreSQL does not index FK columns automatically; these are used in JOIN/WHERE.
CREATE INDEX idx_students_faculty ON students(faculty_id);
CREATE INDEX idx_courses_faculty ON courses(faculty_id);
CREATE INDEX idx_sections_course ON sections(course_id);
CREATE INDEX idx_enrollments_section ON enrollments(section_id);
-- enrollments(student_id) is already covered: it is the leading column of UNIQUE (student_id, section_id).
