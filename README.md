# Course Registration API

REST API đăng ký học phần viết bằng **Express 5 + TypeScript + PostgreSQL**, dùng **SQL viết tay** (driver `pg`, không ORM).
Dự án nhỏ mô phỏng bài toán của một hệ thống đại học số: nhiều sinh viên tranh nhau số chỗ có hạn trong lớp học phần.

## Chạy thử

```bash
docker compose up -d        # PostgreSQL 16 tại localhost:5433 (DB course_reg và course_reg_test)
yarn
cp .env.example .env
yarn db:reset               # tạo bảng + nạp dữ liệu mẫu
yarn dev                    # http://localhost:3000
yarn test                   # 39 test tích hợp trên PostgreSQL thật
```

Import `postman/course-registration.postman_collection.json` vào Postman và chạy bằng Collection Runner
(chạy `yarn db:reset` trước mỗi lần chạy lại).

## ERD

```mermaid
erDiagram
  faculties ||--o{ students : has
  faculties ||--o{ courses : owns
  courses ||--o{ sections : "opened as"
  students ||--o{ enrollments : registers
  sections ||--o{ enrollments : contains
  enrollments { int student_id FK  int section_id FK }
```

Ràng buộc chính: `UNIQUE (student_id, section_id)` chặn đăng ký trùng; `CHECK (credits BETWEEN 1 AND 6)`;
`CHECK (start_period <= end_period)`; `UNIQUE (semester, section_code)`; index cho các cột khóa ngoại.

## Endpoint

| Method | Path | Mô tả |
|---|---|---|
| GET | `/sections?semester=2026-1&courseCode=` | Lớp học phần kèm số chỗ còn trống |
| GET | `/students/:id/enrollments?semester=` | Lớp đã đăng ký và tổng tín chỉ |
| GET | `/students/:id/tuition?semester=` | Học phí = tổng tín chỉ × `TUITION_PER_CREDIT` |
| POST | `/enrollments` | Đăng ký `{ studentId, sectionId }` |
| DELETE | `/enrollments/:id` | Hủy đăng ký |
| GET | `/reports/section-fill?semester=&minFillPercent=` | Tỉ lệ lấp đầy từng lớp |
| GET | `/reports/faculty-summary?semester=` | Sinh viên, tín chỉ, học phí theo khoa |

Lỗi trả dạng `{ "error": { "code", "message" } }` với 400 (dữ liệu sai), 404 (không tồn tại), 409 (vi phạm nghiệp vụ:
`SECTION_FULL`, `COURSE_ALREADY_REGISTERED`, `SCHEDULE_CONFLICT`, `CREDIT_LIMIT_EXCEEDED`).

## Các truy vấn đáng chú ý

- **Số chỗ trống** (`section.query.ts`): `LEFT JOIN enrollments` để lớp chưa ai đăng ký vẫn xuất hiện với 0;
  dùng `COUNT(e.id)` chứ không phải `COUNT(*)` vì lớp rỗng có một dòng NULL.
- **Báo cáo lấp đầy**: `GROUP BY` kết hợp `HAVING` để lọc theo kết quả `COUNT` (điều `WHERE` không làm được).
- **Báo cáo theo khoa**: lọc học kỳ trong CTE *trước* các `LEFT JOIN`, để khoa không có đăng ký vẫn hiện với số 0.
  Đặt điều kiện học kỳ ở `WHERE` sau join sẽ biến `LEFT JOIN` thành `INNER JOIN` và làm mất khoa đó.
- **Trùng lịch**: hai khoảng tiết `[a1,a2]` và `[b1,b2]` giao nhau khi `a1 <= b2 AND a2 >= b1`, cùng thứ, cùng học kỳ.
- `COUNT`/`SUM` ép `::int` vì `pg` trả `bigint` dạng chuỗi.

## Concurrency

`registerSection` chạy trong một transaction:

1. `SELECT ... FOR UPDATE` dòng **sinh viên** (hai request cùng sinh viên được kiểm tra lần lượt),
2. `SELECT ... FOR UPDATE` dòng **lớp** (các request vào cùng lớp xếp hàng, đếm chỗ luôn chính xác),
3. kiểm tra sĩ số, trùng môn, trùng lịch, giới hạn 24 tín chỉ, rồi `INSERT`.

Luôn khóa sinh viên trước, lớp sau để hai transaction không chờ nhau theo vòng (deadlock).
`UNIQUE (student_id, section_id)` vẫn cần dù đã kiểm tra trước: đó là lưới an toàn cuối cùng ở tầng database
(qua API, đăng ký lại cùng lớp sẽ trả `COURSE_ALREADY_REGISTERED` vì kiểm tra trùng môn chạy trước; constraint chỉ chặn khi code kiểm tra bị lỗi hoặc có ghi trực tiếp vào DB).
Test `fills a section exactly to capacity under concurrent requests` gửi 50 request vào lớp 10 chỗ và yêu cầu đúng 10 thành công;
khi thử bỏ `FOR UPDATE` thì lớp nhận 12 người. Hai test trong `test/hardening.test.ts` giữ khóa dòng sinh viên/lớp ở một transaction khác
(`FOR NO KEY UPDATE`, để không bị lẫn với khóa khóa-ngoại) và kiểm tra request đăng ký phải chờ; bỏ khóa trong service thì test fail.
Chưa đặt `lock_timeout`/`connectionTimeoutMillis`: lớp rất hot sẽ xếp hàng chờ khóa không giới hạn, đây là điểm cần bổ sung nếu dùng thật.

## Chưa làm / hướng mở rộng

Đăng nhập JWT + phân quyền, Redis cache cho `GET /sections` lúc cao điểm, Swagger, NestJS + ORM, import/export Excel,
cron đóng đợt đăng ký.
