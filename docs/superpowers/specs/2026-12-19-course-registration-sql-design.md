# Course Registration SQL API — Design

Ngày: 2026-12-19 · Trạng thái: đã duyệt

## Mục đích

Mini project 1 ngày để chứng minh bằng code thật các yêu cầu ứng viên của JD Backend Intern (Đại học số PTIT):
"SQL: thiết kế bảng, JOIN, GROUP BY, khóa chính/khóa ngoại" và "HTTP, REST API, JSON; dùng Git và Postman".
Chủ dự án phải giải thích được từng câu SQL khi phỏng vấn, nên SQL viết tay, rõ ràng, có chú thích ý đồ.

## Goals

- Schema PostgreSQL chuẩn hóa: 5 bảng với PK, FK, UNIQUE, CHECK, index cho cột FK hay truy vấn.
- REST API JSON nghiệp vụ đăng ký học phần: xem lớp còn chỗ, đăng ký/hủy, tín chỉ và học phí của sinh viên, 2 báo cáo GROUP BY.
- Đăng ký an toàn khi nhiều người đăng ký cùng lúc: transaction + `SELECT ... FOR UPDATE`, UNIQUE chặn trùng.
- Test tích hợp trên PostgreSQL thật, gồm test âm (400/404/409) và test đồng thời (50 request vào lớp 10 chỗ → đúng 10 thành công).
- Postman collection và README có ERD + giải thích truy vấn.

## Non-goals

Đăng nhập/phân quyền, ORM, frontend, deploy, Redis/queue/cron, Excel, thanh toán, CRUD danh mục (dữ liệu có từ seed).

## Anti-goals

- Dùng ORM hoặc query builder che mất SQL.
- Nối chuỗi SQL với input (luôn dùng tham số `$1`).
- Kiểm tra trùng/sĩ số chỉ bằng code mà không có constraint hoặc lock trong DB.
- Trả HTTP 200 cho lỗi, hoặc lộ message lỗi SQL ra client.

## Constraints

- Express 5 + TypeScript strict + ESM, driver `pg`, Joi, Vitest + Supertest; PostgreSQL 16 qua Docker Compose.
- Repo riêng `~/STUDY/course-registration-sql`, độc lập với `BACKEND_NODEJS`.
- Hoàn thành trong 1 ngày làm việc.

## Approaches

1. **Express + TS + `pg` SQL thuần + PostgreSQL** — chọn. Tận dụng cấu trúc đã quen từ HireHub, SQL hiển thị trực tiếp đúng thứ JD hỏi; PostgreSQL vì JD ghi đầu tiên.
2. NestJS + Prisma — gần mô tả công việc hơn nhưng không vừa 1 ngày và ORM che SQL, trái mục đích.
3. Express + MySQL — quen từ môn học, nhưng PostgreSQL được ưu tiên trong JD và cú pháp tương đương.

Chống vượt sĩ số: khóa dòng (`FOR UPDATE`) trên sinh viên rồi lớp trong transaction, sau đó `COUNT` — chọn vì dễ giải thích, không cần cột đếm phi chuẩn hóa. Khóa cả dòng sinh viên để hai request đồng thời của cùng sinh viên không cùng vượt qua kiểm tra trùng lịch/tín chỉ.

## Nghiệp vụ đăng ký (quyết định)

Một đăng ký bị từ chối (409) khi: lớp đầy; sinh viên đã đăng ký môn đó trong học kỳ (kể cả lớp khác); trùng lịch (cùng thứ, khoảng tiết giao nhau) với lớp đã đăng ký cùng học kỳ; tổng tín chỉ vượt 24. Sinh viên/lớp không tồn tại → 404. Học phí = tổng tín chỉ học kỳ × `TUITION_PER_CREDIT` (mặc định 500000 VND).

## Để lại cho người build

Dữ liệu seed cụ thể, cách đặt tên nội bộ, nội dung README ngoài các mục bắt buộc.
