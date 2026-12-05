# Cập nhật trang bộ môn và thumbnail, giữ dữ liệu cũ

Thay đổi database: thêm cột `Sport.thumbnail` (nullable) và thêm hai môn **Recsports**, **Khiêu vũ khiếm thị** nếu chưa có. Migration không xóa bản ghi hoặc sửa icon/nội dung cũ. Không chạy seed toàn bộ, reset, `db push --force-reset`, hay `docker compose down -v`.

Hai ảnh `web-client/public/back_subjects/recsports.jpg` và `web-client/public/back_subjects/khieu_vu_khiem_thi.png` cần được commit cùng code. Dockerfile web đã đóng gói toàn bộ thư mục `public`.

## 1. Sao lưu trên VPS

Đứng trong `/opt/vietnam-parasport-web` và giữ nguyên `.env`, thư mục `api-server/uploads`, volume PostgreSQL.

```bash
mkdir -p /root/parasports-backups
docker compose exec -T db pg_dump -U postgres -d vn_paralympic_sport > "/root/parasports-backups/before-sports-$(date +%F-%H%M%S).sql"
```

Kiểm tra lệnh backup thành công trước khi tiếp tục. Backup ảnh upload riêng nếu cần bảo vệ toàn bộ nội dung media.

## 2. Kéo code và build trước khi thay container

```bash
git pull --ff-only origin main
docker compose build api
docker compose build web
```

## 3. Thêm cột và hai môn trước khi chạy API mới

Nếu database đã được quản lý đầy đủ bằng Prisma migrations:

```bash
docker compose run --rm --no-deps api npx prisma migrate deploy
```

Nếu server trước đây khởi tạo bằng `prisma db push` và chưa có lịch sử migration, không reset database để xử lý P3005. Có thể áp dụng riêng SQL bổ sung an toàn của lần cập nhật này:

```bash
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U postgres -d vn_paralympic_sport < api-server/prisma/migrations/20261117000000_sport_thumbnail/migration.sql
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U postgres -d vn_paralympic_sport < api-server/prisma/migrations/20261205000000_add_recsports_and_vision_dance/migration.sql
```

Hai lệnh SQL chỉ thêm cột và môn còn thiếu; không thiết lập hay thay đổi lịch sử Prisma migrations. Chạy lại không tạo môn trùng. Chọn cách phù hợp với cách server đang quản lý schema, không chạy cả hai phương án một cách máy móc.

Chỉ `git pull` và rebuild container sẽ chưa thêm dữ liệu: phải chạy bước migration này. Dockerfile API hiện không tự chạy migration khi khởi động.

## 4. Khởi động lại API và FE

```bash
docker compose up -d --no-deps api web
docker compose ps
docker compose logs --tail=80 api web
```

Kiểm tra bài bộ môn cũ vẫn hiển thị, sửa một bộ môn để kiểm tra icon/thumbnail, rồi Ctrl+F5 trên trình duyệt. Bộ môn cũ chưa có thumbnail vẫn sử dụng ảnh dự phòng. Trường tiếng Anh vẫn không bắt buộc.

Kiểm tra API production `/api/v1/sports` trả về hai slug `recsports`, `khieu-vu-khiem-thi`; trang chủ phải hiển thị hai môn này cùng ảnh tương ứng. Frontend local đang trỏ API production cũng sẽ nhận hai môn sau khi migration trên production hoàn tất.
