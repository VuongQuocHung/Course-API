# Course Registration SQL API Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** REST API đăng ký học phần bằng Express + TypeScript + PostgreSQL với SQL viết tay, chứng minh thiết kế bảng, JOIN, GROUP BY, PK/FK và xử lý đồng thời.

**Architecture:** Modular theo feature (`sections`, `students`, `enrollments`, `reports`); mỗi module có `*.route.ts`, `*.controller.ts`, `*.query.ts` (SQL), riêng `enrollments` có thêm `enrollment.service.ts` cho transaction. `createApp(deps)` tách khỏi `server.ts` để Supertest dùng. Một hàm `resetDatabase` dùng chung cho CLI `db:reset` và test.

**Tech Stack:** Node 24, Yarn 1, Express 5, TypeScript strict (ESM, `module: NodeNext`), `pg`, Joi, tsx, Vitest, Supertest, PostgreSQL 16 (Docker Compose).

**Spec:** `docs/superpowers/specs/2026-12-19-course-registration-sql-design.md`

## Global Constraints

- Repo: `/home/vqh/STUDY/course-registration-sql` (git repo riêng). Không sửa gì trong `BACKEND_NODEJS`, trừ file CV ở Task 7.
- Mọi SQL dùng tham số `$n`; không nối chuỗi input vào SQL. Không ORM, không query builder.
- File backend: `kebab-case` + hậu tố vai trò (`section.query.ts`, `error.middleware.ts`). Biến/hàm `camelCase`, type `PascalCase`, boolean bắt đầu bằng `is/has/can/should`. Không dùng `any`.
- Response thành công: `{ "data": ... }`. Lỗi: `{ "error": { "code": "UPPER_SNAKE", "message": "..." } }`. Mã HTTP: 400 validation, 404 không tồn tại, 409 vi phạm nghiệp vụ, 500 lỗi bất ngờ (message chung, không lộ SQL).
- Học kỳ có dạng `^\d{4}-[1-3]$` (ví dụ `2026-1`). `MAX_CREDITS_PER_SEMESTER = 24`. `TUITION_PER_CREDIT` mặc định `500000`.
- Postgres chạy ở cổng host `5433`. DB dev `course_reg`, DB test `course_reg_test`. User/password dev là placeholder trong `.env.example`; không commit `.env`.
- JSON trả về dùng camelCase; số đếm/tổng trả về kiểu `number`, không phải string (pg trả `bigint`/`numeric` dạng string nên phải ép `::int` trong SQL).
- Commit cuối mỗi task, message tiếng Anh dạng `feat: ...`/`test: ...`/`docs: ...`, kết thúc bằng dòng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Hai request đồng thời của **cùng một sinh viên** vào hai lớp trùng lịch → chỉ một thành công (khóa dòng sinh viên). Test ở Task 5.
2. Id không phải số nguyên dương (`/students/abc`, `/students/-1`) → 400, không phải 500. Test ở Task 4.
3. Học kỳ không có dữ liệu → mảng rỗng / số 0, không trả `null` hay 404. Test ở Task 3, 4, 6.
4. COUNT/SUM trả về `number`, không phải `"3"`. Assert `typeof` ở Task 3 và 6.
5. Hủy đăng ký giải phóng chỗ: lớp đầy, hủy một đăng ký, người khác đăng ký được. Test ở Task 5.

---

## File Structure

```
course-registration-sql/
  docker-compose.yml            # postgres:16, port 5433, mount docker/init
  docker/init/01-create-test-db.sql
  .env.example  .gitignore  package.json  tsconfig.json  vitest.config.ts
  sql/schema.sql                # DDL: 5 bảng + index
  sql/seed.sql                  # dữ liệu dev
  src/
    server.ts                   # đọc env, tạo pool, listen
    app.ts                      # createApp(deps)
    config/env.ts               # loadEnv()
    db/pool.ts                  # createPool(url)
    db/reset-database.ts        # resetDatabase(pool, options) + CLI
    shared/http-error.ts        # HttpError
    shared/parse-input.ts       # parseInput(schema, value)
    shared/common.schema.ts     # idParam, semesterQuery
    shared/error.middleware.ts  # notFoundHandler, errorHandler
    modules/sections/{section.route,section.controller,section.query}.ts
    modules/students/{student.route,student.controller,student.query}.ts
    modules/enrollments/{enrollment.route,enrollment.controller,enrollment.service,enrollment.schema}.ts
    modules/reports/{report.route,report.controller,report.query}.ts
  test/
    helpers/test-database.ts    # pool test + reset + fixture
    helpers/fixture.ts          # insertFixture(pool) + FIXTURE ids
    schema.test.ts  app.test.ts  sections.test.ts  students.test.ts
    enrollments.test.ts  reports.test.ts
  postman/course-registration.postman_collection.json
  README.md
```

---

### Task 1: Scaffold, Docker, schema và test constraint

**Files:**
- Create: `package.json`, `tsconfig.json`, `vitest.config.ts`, `.gitignore`, `.env.example`, `docker-compose.yml`, `docker/init/01-create-test-db.sql`, `sql/schema.sql`, `src/db/pool.ts`, `src/db/reset-database.ts`, `test/helpers/test-database.ts`, `test/helpers/fixture.ts`
- Test: `test/schema.test.ts`

**Interfaces:**
- Produces:
  - `createPool(connectionString: string): pg.Pool`
  - `resetDatabase(pool: pg.Pool, options?: { shouldSeed?: boolean }): Promise<void>` — `DROP SCHEMA public CASCADE; CREATE SCHEMA public;` rồi chạy `sql/schema.sql`, và `sql/seed.sql` nếu `shouldSeed`. Khi chạy trực tiếp (`yarn db:reset`) nó đọc `DATABASE_URL` và seed.
  - `getTestPool(): pg.Pool` (singleton, `TEST_DATABASE_URL` mặc định `postgres://course:course_dev@localhost:5433/course_reg_test`)
  - `resetTestDatabase(): Promise<void>` = `resetDatabase(getTestPool())` + `insertFixture(getTestPool())`
  - `FIXTURE` (id cố định, xem bên dưới) và `insertFixture(pool): Promise<void>`

- [ ] **Step 1: Init repo và cài dependency**

```bash
cd /home/vqh/STUDY/course-registration-sql && git init -b main
yarn init -y
yarn add express pg joi dotenv
yarn add -D typescript tsx vitest supertest @types/express @types/pg @types/supertest @types/node
```

`package.json`: `"type": "module"`, scripts `dev: tsx watch src/server.ts`, `build: tsc`, `start: node dist/src/server.js`, `typecheck: tsc --noEmit`, `test: vitest run`, `db:reset: tsx src/db/reset-database.ts`. `tsconfig.json`: `strict: true`, `module/moduleResolution: NodeNext`, `target: ES2022`, `outDir: dist`, include `src`, `test`. `vitest.config.ts`: `fileParallelism: false` (các file test dùng chung một DB). `.gitignore`: `node_modules`, `dist`, `.env`.

- [ ] **Step 2: Docker Compose**

`docker-compose.yml`: service `db`, image `postgres:16`, `POSTGRES_USER=course`, `POSTGRES_PASSWORD=${POSTGRES_PASSWORD:-course_dev}`, `POSTGRES_DB=course_reg`, ports `5433:5432`, volume `./docker/init:/docker-entrypoint-initdb.d`. `01-create-test-db.sql`: `CREATE DATABASE course_reg_test;`. `.env.example`: `DATABASE_URL=postgres://course:course_dev@localhost:5433/course_reg`, `PORT=3000`, `TUITION_PER_CREDIT=500000`.

Run: `docker compose up -d && docker compose exec db psql -U course -l`
Expected: thấy cả `course_reg` và `course_reg_test`.

- [ ] **Step 3: Viết `sql/schema.sql`**

```sql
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
-- PostgreSQL không tự tạo index cho cột FK; các cột này dùng trong JOIN/WHERE thường xuyên.
CREATE INDEX idx_students_faculty ON students(faculty_id);
CREATE INDEX idx_courses_faculty ON courses(faculty_id);
CREATE INDEX idx_sections_course ON sections(course_id);
CREATE INDEX idx_enrollments_section ON enrollments(section_id);
-- enrollments(student_id) đã được phủ bởi UNIQUE (student_id, section_id) vì student_id là cột đầu.
```

- [ ] **Step 4: Viết fixture test**

`test/helpers/fixture.ts` chèn bằng id tường minh, sau đó `SELECT setval(...)` cho từng sequence để INSERT sau không đụng id:

| Bảng | Dữ liệu |
|---|---|
| faculties | 1 `CNTT`, 2 `ATTT`, 3 `DTVT` (DTVT không có sinh viên đăng ký) |
| students | 1 `B23DCCN001` (khoa 1), 2 `B23DCCN002` (khoa 1), 3 `B23DCAT003` (khoa 2) |
| courses | 1 `INT1340` 3 TC, 2 `INT1306` 3 TC, 3 `INT1319` 4 TC (đều khoa 1) |
| sections (`2026-1`) | 1 `INT1340-01` course 1, cap 2, thứ 2, tiết 1–3 · 2 `INT1340-02` course 1, cap 40, thứ 3, tiết 1–3 · 3 `INT1306-01` course 2, cap 40, thứ 2, tiết 3–5 (giao tiết 3 với section 1) · 4 `INT1319-01` course 3, cap 40, thứ 4, tiết 1–4 |
| enrollments | (student 2, section 4) |

`export const FIXTURE = { semester: "2026-1", emptySemester: "2030-1", studentIds: { first: 1, second: 2, third: 3 }, sectionIds: { smallMonday: 1, sameCourseTuesday: 2, overlapMonday: 3, wednesday: 4 }, facultyIds: { cntt: 1, attt: 2, dtvt: 3 } } as const;`

- [ ] **Step 5: Viết test constraint thất bại**

`test/schema.test.ts`, `beforeEach(resetTestDatabase)`, `afterAll(() => getTestPool().end())`:
- `rejects duplicate enrollment` → INSERT (student 2, section 4) lần nữa bị reject, `code === "23505"`.
- `rejects enrollment of unknown student` → INSERT (student 999, section 1), `code === "23503"`.
- `rejects course with zero credits` → `code === "23514"`.
- `rejects section whose end period is before start period` → `code === "23514"`.

Run: `yarn vitest run test/schema.test.ts`
Expected: FAIL (lúc này `reset-database.ts`/fixture chưa có).

- [ ] **Step 6: Implement `createPool`, `resetDatabase`, test helpers**

`resetDatabase` đọc file bằng `fs.readFile(new URL("../../sql/schema.sql", import.meta.url))`. Nhánh CLI dùng `if (import.meta.url === pathToFileURL(process.argv[1]).href)`.

- [ ] **Step 7: Chạy test**

Run: `yarn vitest run test/schema.test.ts && yarn typecheck`
Expected: 4 passed, không lỗi type.

- [ ] **Step 8: Commit**

```bash
git add -A && git commit -m "feat: schema with PK/FK/unique/check constraints and test database"
```

---

### Task 2: App skeleton, env, xử lý lỗi

**Files:**
- Create: `src/config/env.ts`, `src/app.ts`, `src/server.ts`, `src/shared/http-error.ts`, `src/shared/parse-input.ts`, `src/shared/common.schema.ts`, `src/shared/error.middleware.ts`
- Test: `test/app.test.ts`

**Interfaces:**
- Consumes: `createPool`, `getTestPool`
- Produces:
  - `type Env = { databaseUrl: string; port: number; tuitionPerCredit: number }`; `loadEnv(source: NodeJS.ProcessEnv = process.env): Env` (Joi; ném lỗi khi thiếu `DATABASE_URL` hoặc số không hợp lệ)
  - `type AppDeps = { pool: pg.Pool; tuitionPerCredit: number }`; `createApp(deps: AppDeps): express.Express` (`express.json()`, `GET /health` → `200 { data: { status: "ok" } }`, mount router các module, `notFoundHandler`, `errorHandler`)
  - `class HttpError extends Error { constructor(status: number, code: string, message: string) }`
  - `parseInput<T>(schema: Joi.Schema<T>, value: unknown): T` — `abortEarly: false`, `stripUnknown: true`, `convert: true`; lỗi → `HttpError(400, "VALIDATION_ERROR", <các message nối bằng "; ">)`
  - `idParamSchema` (`{ id: Joi.number().integer().positive().required() }`), `semesterSchema` (`Joi.string().pattern(/^\d{4}-[1-3]$/).required()`)
  - `errorHandler`: `HttpError` → status/code của nó; `SyntaxError` do body JSON hỏng (`"body" in err`) → 400 `INVALID_JSON`; còn lại → `console.error(err)` + 500 `INTERNAL_ERROR` "Internal server error"

- [ ] **Step 1: Viết test thất bại** (`test/app.test.ts`, app = `createApp({ pool: getTestPool(), tuitionPerCredit: 500000 })`)
  - `GET /health` → 200, `body.data.status === "ok"`.
  - `GET /nope` → 404, `body.error.code === "NOT_FOUND"`.
  - `POST /enrollments` với body `"{bad"` và `Content-Type: application/json` → 400, `code === "INVALID_JSON"`.
  - `loadEnv({})` ném lỗi; `loadEnv({ DATABASE_URL: "postgres://x" })` trả `port === 3000`, `tuitionPerCredit === 500000`.

- [ ] **Step 2: Chạy** `yarn vitest run test/app.test.ts` → FAIL.
- [ ] **Step 3: Implement các file ở trên.** `server.ts`: `import "dotenv/config"`, `loadEnv()`, `createPool`, `createApp(...).listen(port)`.
- [ ] **Step 4: Chạy** `yarn vitest run test/app.test.ts && yarn typecheck` → PASS.
- [ ] **Step 5: Commit** `feat: app skeleton with env validation and central error handling`

---

### Task 3: `GET /sections` — danh sách lớp và số chỗ còn trống

**Files:**
- Create: `src/modules/sections/section.query.ts`, `section.controller.ts`, `section.route.ts`; Modify: `src/app.ts`
- Test: `test/sections.test.ts`

**Interfaces:**
- Produces: `type SectionSummary = { id: number; sectionCode: string; courseCode: string; courseName: string; credits: number; capacity: number; enrolledCount: number; remainingSeats: number; dayOfWeek: number; startPeriod: number; endPeriod: number }`; `listSections(pool, filter: { semester: string; courseCode?: string }): Promise<SectionSummary[]>`
- Query string: `semester` (bắt buộc), `courseCode` (tùy chọn, `Joi.string().max(20)`).

SQL (điểm mấu chốt cần giải thích được: `LEFT JOIN` để lớp chưa ai đăng ký vẫn hiện với 0; `COUNT(e.id)` chứ không phải `COUNT(*)`; `GROUP BY s.id, c.id` hợp lệ vì cột còn lại phụ thuộc hàm vào khóa chính):

```sql
SELECT s.id, s.section_code AS "sectionCode", c.code AS "courseCode", c.name AS "courseName",
       c.credits, s.capacity, COUNT(e.id)::int AS "enrolledCount",
       (s.capacity - COUNT(e.id))::int AS "remainingSeats",
       s.day_of_week AS "dayOfWeek", s.start_period AS "startPeriod", s.end_period AS "endPeriod"
FROM sections s
JOIN courses c ON c.id = s.course_id
LEFT JOIN enrollments e ON e.section_id = s.id
WHERE s.semester = $1 AND ($2::text IS NULL OR c.code = $2)
GROUP BY s.id, c.id
ORDER BY c.code, s.section_code;
```

- [ ] **Step 1: Viết test thất bại**
  - `lists sections of a semester with seat counts`: `?semester=2026-1` → 200, 4 phần tử, sắp theo `courseCode` rồi `sectionCode`; phần tử `INT1319-01` có `enrolledCount === 1`, `remainingSeats === 39`, `typeof enrolledCount === "number"`.
  - `filters by course code`: `&courseCode=INT1340` → 2 phần tử.
  - `returns empty list for semester without sections`: `?semester=2030-1` → 200, `data` là `[]`.
  - `rejects invalid semester`: `?semester=abc` và khi thiếu `semester` → 400 `VALIDATION_ERROR`.
- [ ] **Step 2: Chạy** `yarn vitest run test/sections.test.ts` → FAIL.
- [ ] **Step 3: Implement query + controller + route**, mount `/sections`.
- [ ] **Step 4: Chạy** → PASS. **Step 5: Commit** `feat: list sections with remaining seats`

---

### Task 4: Sinh viên — đăng ký của tôi và học phí

**Files:**
- Create: `src/modules/students/student.query.ts`, `student.controller.ts`, `student.route.ts`; Modify: `src/app.ts`
- Test: `test/students.test.ts`

**Interfaces:**
- Consumes: `idParamSchema`, `semesterSchema`, `AppDeps.tuitionPerCredit`
- Produces:
  - `findStudentById(pool, id): Promise<{ id: number; studentCode: string; fullName: string } | null>`
  - `listStudentEnrollments(pool, studentId, semester): Promise<Array<{ enrollmentId: number; sectionId: number; sectionCode: string; courseCode: string; courseName: string; credits: number; dayOfWeek: number; startPeriod: number; endPeriod: number }>>` (JOIN `enrollments` → `sections` → `courses`, sắp theo `dayOfWeek, startPeriod`)
  - `sumStudentCredits(queryable: pg.Pool | pg.PoolClient, studentId, semester): Promise<number>` — `COALESCE(SUM(c.credits), 0)::int`; Task 5 dùng lại hàm này trong transaction.
- Routes:
  - `GET /students/:id/enrollments?semester=` → `{ data: { student, semester, totalCredits, enrollments } }`
  - `GET /students/:id/tuition?semester=` → `{ data: { studentId, semester, totalCredits, pricePerCredit, amount } }`, `amount = totalCredits * tuitionPerCredit`
  - Sinh viên không tồn tại → 404 `STUDENT_NOT_FOUND`.

- [ ] **Step 1: Viết test thất bại**
  - `lists enrollments of a student`: student 2, `2026-1` → `enrollments.length === 1`, `courseCode === "INT1319"`, `totalCredits === 4`.
  - `returns zero credits for student without enrollments`: student 1 → `enrollments` là `[]`, `totalCredits === 0`.
  - `computes tuition`: student 2 → `amount === 2000000`, `pricePerCredit === 500000`; student 1 → `amount === 0`.
  - `returns 404 for unknown student`: `/students/999/tuition?semester=2026-1` → 404 `STUDENT_NOT_FOUND`.
  - `rejects non-positive or non-numeric id`: `/students/abc/...` và `/students/-1/...` → 400 `VALIDATION_ERROR`.
- [ ] **Step 2: Chạy** `yarn vitest run test/students.test.ts` → FAIL.
- [ ] **Step 3: Implement**, mount `/students`.
- [ ] **Step 4: Chạy** → PASS. **Step 5: Commit** `feat: student enrollments and tuition`

---

### Task 5: Đăng ký và hủy học phần (transaction, khóa dòng)

**Files:**
- Create: `src/modules/enrollments/enrollment.schema.ts`, `enrollment.service.ts`, `enrollment.controller.ts`, `enrollment.route.ts`; Modify: `src/app.ts`
- Test: `test/enrollments.test.ts`

**Interfaces:**
- Consumes: `sumStudentCredits`, `HttpError`, `parseInput`, `idParamSchema`
- Produces:
  - `createEnrollmentSchema`: `{ studentId: positive int, sectionId: positive int }` (bắt buộc)
  - `export const MAX_CREDITS_PER_SEMESTER = 24`
  - `registerSection(pool, input: { studentId: number; sectionId: number }): Promise<{ id: number; studentId: number; sectionId: number; createdAt: string }>`
  - `dropEnrollment(pool, enrollmentId: number): Promise<void>`
- Routes: `POST /enrollments` → 201 `{ data: <enrollment> }`; `DELETE /enrollments/:id` → 204; không tồn tại → 404 `ENROLLMENT_NOT_FOUND`.

Thuật toán `registerSection` (thứ tự khóa luôn là sinh viên trước, lớp sau, để hai transaction không chờ nhau vòng tròn gây deadlock):

```
client = await pool.connect(); BEGIN
1. SELECT id FROM students WHERE id = $1 FOR UPDATE          → không có: 404 STUDENT_NOT_FOUND
2. SELECT s.*, c.credits FROM sections s JOIN courses c ON c.id = s.course_id
   WHERE s.id = $1 FOR UPDATE OF s                           → không có: 404 SECTION_NOT_FOUND
3. SELECT COUNT(*)::int FROM enrollments WHERE section_id = $1 → >= capacity: 409 SECTION_FULL
4. Đã có đăng ký cùng course_id trong cùng semester (JOIN enrollments-sections)
                                                             → 409 COURSE_ALREADY_REGISTERED
5. Lớp đã đăng ký cùng semester, cùng day_of_week, start_period <= $end AND end_period >= $start
                                                             → 409 SCHEDULE_CONFLICT (message nêu section_code bị trùng)
6. sumStudentCredits(client, ...) + credits > MAX_CREDITS_PER_SEMESTER → 409 CREDIT_LIMIT_EXCEEDED
7. INSERT ... RETURNING
COMMIT; lỗi → ROLLBACK rồi ném lại; finally client.release()
Lỗi pg code 23505 ở bước 7 → 409 ALREADY_ENROLLED (lưới an toàn cuối cùng là constraint UNIQUE)
```

- [ ] **Step 1: Viết test thất bại** (mỗi test bắt đầu bằng `resetTestDatabase`)
  - `registers a section`: student 1 → section 4 → 201, `data.id` là số; `GET /sections?semester=2026-1&courseCode=INT1319` cho `enrolledCount === 2`.
  - `rejects when section is full`: student 1 và 2 vào section 1 (cap 2) đều 201; student 3 → 409 `SECTION_FULL`.
  - `rejects same course in another section`: student 1 → section 1 (201) rồi → section 2 → 409 `COURSE_ALREADY_REGISTERED`.
  - `rejects schedule conflict`: student 1 → section 1 rồi → section 3 → 409 `SCHEDULE_CONFLICT`.
  - `rejects exceeding 24 credits`: test tự chèn 4 course 6 TC và 4 section ở thứ 5, 6, 7, 8, cho student 1 đăng ký đủ 24 TC qua API, rồi → section 2 (3 TC) → 409 `CREDIT_LIMIT_EXCEEDED`.
  - `returns 404 for unknown student or section` (`STUDENT_NOT_FOUND`, `SECTION_NOT_FOUND`) và `400 for missing or invalid body` (`{}`, `{ studentId: "x", sectionId: 1 }`).
  - `fills a section exactly to capacity under concurrent requests`: chèn 50 sinh viên mới (`generate_series`, khoa 1) và một lớp mới của course 3, học kỳ `2026-1`, cap 10, thứ 7, tiết 1–3; gửi 50 `POST` cùng lúc bằng `Promise.all` → đúng 10 response 201, 40 response 409 `SECTION_FULL`; `SELECT COUNT(*)` của lớp đó bằng 10.
  - `prevents one student registering two overlapping sections concurrently`: `Promise.all` student 1 → section 1 và → section 3 → đúng một 201, một 409 `SCHEDULE_CONFLICT`.
  - `drops an enrollment and frees the seat`: lấp đầy section 1, `DELETE /enrollments/:id` của student 1 → 204; student 3 → section 1 → 201. `DELETE /enrollments/9999` → 404 `ENROLLMENT_NOT_FOUND`.
- [ ] **Step 2: Chạy** `yarn vitest run test/enrollments.test.ts` → FAIL.
- [ ] **Step 3: Implement service, controller, route**, mount `/enrollments`. Pool mặc định của `pg` có 10 kết nối là đủ; các request đồng thời chờ lock theo hàng đợi.
- [ ] **Step 4: Chạy** `yarn vitest run test/enrollments.test.ts` 3 lần liên tiếp → PASS cả 3 (để bắt test chập chờn khi chạy đồng thời).
- [ ] **Step 5: Commit** `feat: transactional section registration with row locks`

---

### Task 6: Báo cáo GROUP BY

**Files:**
- Create: `src/modules/reports/report.query.ts`, `report.controller.ts`, `report.route.ts`; Modify: `src/app.ts`
- Test: `test/reports.test.ts`

**Interfaces:**
- Consumes: `semesterSchema`, `AppDeps.tuitionPerCredit`
- Produces:
  - `getSectionFillReport(pool, { semester, minFillPercent }): Promise<Array<{ sectionCode: string; courseCode: string; capacity: number; enrolledCount: number; fillPercent: number }>>` — `GROUP BY s.id, c.id HAVING COUNT(e.id) * 100.0 / s.capacity >= $2`, `fillPercent = ROUND(COUNT(e.id) * 100.0 / s.capacity, 1)::float8`, sắp `fillPercent DESC, sectionCode`. Query `minFillPercent`: `Joi.number().min(0).max(100).default(0)`.
  - `getFacultySummary(pool, semester, tuitionPerCredit): Promise<Array<{ facultyCode: string; facultyName: string; registeredStudents: number; enrollmentCount: number; totalCredits: number; tuitionAmount: number }>>` — mọi khoa đều có mặt, kể cả khoa không có đăng ký (giá trị 0). Lọc học kỳ trong CTE trước rồi mới `LEFT JOIN`. Nếu nối thẳng `sections` và đặt `s.semester = $1` ở `WHERE` sau các `LEFT JOIN`, dòng NULL bị loại và `LEFT JOIN` thực chất thành `INNER JOIN`, làm mất khoa DTVT:

```sql
WITH semester_enrollments AS (
  SELECT e.id, e.student_id, c.credits
  FROM enrollments e
  JOIN sections s ON s.id = e.section_id
  JOIN courses c ON c.id = s.course_id
  WHERE s.semester = $1
)
SELECT f.code AS "facultyCode", f.name AS "facultyName",
       COUNT(DISTINCT se.student_id)::int AS "registeredStudents",
       COUNT(se.id)::int AS "enrollmentCount",
       COALESCE(SUM(se.credits), 0)::int AS "totalCredits"
FROM faculties f
LEFT JOIN students st ON st.faculty_id = f.id
LEFT JOIN semester_enrollments se ON se.student_id = st.id
GROUP BY f.id
ORDER BY f.code;
```

  (`tuitionAmount = totalCredits * tuitionPerCredit` tính ở controller.)
- Routes: `GET /reports/section-fill?semester=&minFillPercent=`, `GET /reports/faculty-summary?semester=`.

- [ ] **Step 1: Viết test thất bại**
  - `reports fill percent per section`: sau khi student 1 và 2 đăng ký section 1 (cap 2) qua API → phần tử đầu là `INT1340-01` với `fillPercent === 100`; `typeof fillPercent === "number"`; `INT1319-01` có `fillPercent === 2.5`.
  - `filters by minimum fill percent with HAVING`: `minFillPercent=50` → chỉ còn `INT1340-01`.
  - `summarizes credits per faculty including faculties without enrollments`: fixture gốc (student 2 → section 4) → 3 dòng `ATTT, CNTT, DTVT`; CNTT có `registeredStudents === 1`, `enrollmentCount === 1`, `totalCredits === 4`, `tuitionAmount === 2000000`; ATTT và DTVT đều là 0.
  - `returns zeros for empty semester`: `2030-1` → 3 dòng, tất cả là 0.
  - `rejects minFillPercent above 100` → 400.
- [ ] **Step 2: Chạy** `yarn vitest run test/reports.test.ts` → FAIL.
- [ ] **Step 3: Implement**, mount `/reports`.
- [ ] **Step 4: Chạy toàn bộ** `yarn test && yarn typecheck && yarn build` → PASS.
- [ ] **Step 5: Commit** `feat: section fill and faculty summary reports`

---

### Task 7: Seed, Postman, README, cập nhật CV

**Files:**
- Create: `sql/seed.sql`, `postman/course-registration.postman_collection.json`, `README.md`
- Modify: `/home/vqh/STUDY/BACKEND_NODEJS/cv-latex/Intern Backend NodeJS_Vương Quốc Hưng.tex`

- [ ] **Step 1: `sql/seed.sql`** — 3 khoa, 20 sinh viên, 8 môn (1–4 TC), 12 lớp học kỳ `2026-1` ở nhiều thứ/tiết, khoảng 30 đăng ký hợp lệ (không trùng lịch, không vượt sĩ số), chạy `setval` sau khi chèn id tường minh.
  Run: `cp .env.example .env && yarn db:reset && yarn dev`, rồi `curl -s "localhost:3000/sections?semester=2026-1"` → JSON có 12 lớp.
- [ ] **Step 2: Postman collection** (schema v2.1): biến `baseUrl = http://localhost:3000`; một request cho mỗi endpoint, cộng các request lỗi mẫu (lớp đầy, trùng lịch, id sai). Mỗi request có test script `pm.response.to.have.status(...)`.
  Verify: import vào Postman, chạy Collection Runner trên dữ liệu seed vừa reset → tất cả pass.
- [ ] **Step 3: README** gồm: mục đích; cách chạy (`docker compose up -d`, `yarn`, `yarn db:reset`, `yarn dev`, `yarn test`); ERD bằng Mermaid `erDiagram`; bảng endpoint; giải thích từng truy vấn quan trọng (số chỗ trống, kiểm tra trùng lịch, báo cáo theo khoa); mục "Concurrency" (thứ tự khóa, vì sao cần UNIQUE dù đã kiểm tra trước); mục "Hướng mở rộng" (auth JWT + RBAC, Redis cache `GET /sections` lúc cao điểm, NestJS + Prisma, Swagger).
- [ ] **Step 4: Cập nhật CV** — thêm project ngay sau HireHub (đẩy TravelHub, LaptopStore xuống), 3 bullet, chỉ ghi những gì test đã chứng minh:
  - Thiết kế schema PostgreSQL 5 bảng với PK/FK, UNIQUE, CHECK và index cho cột FK; REST API Express + TypeScript dùng SQL viết tay có tham số (JOIN, LEFT JOIN, GROUP BY/HAVING).
  - Đăng ký học phần trong transaction với `SELECT ... FOR UPDATE`, kiểm tra sĩ số, trùng lịch, trùng môn, giới hạn 24 tín chỉ; test 50 request đồng thời vào lớp 10 chỗ cho đúng 10 thành công.
  - Báo cáo tỉ lệ lấp đầy lớp và tín chỉ/học phí theo khoa; tích hợp test trên PostgreSQL thật (Vitest, Supertest) và Postman collection.
  Thêm `Postman` vào dòng Testing nếu chưa có, `PostgreSQL` vào dòng Database. Kiểm tra CV vẫn vừa trong số trang hiện tại; nếu tràn thì bớt 1 bullet của LaptopStore.
- [ ] **Step 5: Kiểm tra cuối** `yarn test && yarn typecheck && yarn build` → PASS; `git status` không có `.env`.
- [ ] **Step 6: Commit** (chỉ repo dự án) `docs: seed data, Postman collection and README`. Việc tạo repo GitHub và push phải hỏi chủ dự án trước.

---

## Câu hỏi phỏng vấn bạn phải trả lời được (ôn sau khi xong)

1. Vì sao `GET /sections` dùng `LEFT JOIN enrollments` mà không dùng `JOIN`? Đổi `COUNT(e.id)` thành `COUNT(*)` thì kết quả sai ở đâu?
2. Vì sao `GROUP BY s.id, c.id` chạy được trên PostgreSQL mà không cần liệt kê mọi cột? MySQL với `ONLY_FULL_GROUP_BY` thì sao?
3. `WHERE` khác `HAVING` thế nào? Trong báo cáo khoa, nếu bỏ CTE, nối thẳng `sections` rồi đặt `s.semester = $1` ở `WHERE` thì vì sao khoa DTVT biến mất?
4. Đã kiểm tra trùng bằng SELECT rồi, sao vẫn cần `UNIQUE (student_id, section_id)`?
5. Nếu bỏ `FOR UPDATE` thì test 50 request đồng thời hỏng thế nào? Vì sao khóa sinh viên trước rồi mới khóa lớp?
6. Vì sao phải tự tạo index cho cột FK trong PostgreSQL? Index `UNIQUE (student_id, section_id)` có dùng được cho `WHERE section_id = ?` không?
7. Điều kiện hai khoảng tiết giao nhau là `a.start <= b.end AND a.end >= b.start`. Tại sao?
8. Tham số `$1` chống SQL injection như thế nào, so với nối chuỗi?
9. Vì sao `pg` trả `COUNT` dưới dạng string, và bạn xử lý thế nào?
10. Lúc cao điểm có 10.000 sinh viên cùng gọi `GET /sections`, bạn sẽ cache gì bằng Redis, invalidate khi nào?
