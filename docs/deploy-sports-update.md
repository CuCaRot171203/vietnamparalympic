# Cập nhật trang bộ môn và thumbnail, giữ dữ liệu cũ

## Bổ sung Aikido người khuyết tật ngày 10/12/2026

Bộ môn **Aikido người khuyết tật** (`para-aikido`) dùng ảnh `web-client/public/back_subjects/ParaAikido.jpg`. Danh mục FE bổ sung môn này trên trang chủ, bộ lọc CLB, đăng ký CLB, danh sách và trang chi tiết bộ môn ngay cả khi API chưa được cập nhật. Bản ghi API cùng slug được ưu tiên để tránh trùng lặp. Ảnh cũng được dùng làm ảnh dự phòng cho CLB thuộc môn này khi chưa có ảnh riêng; danh sách CLB vẫn lấy dữ liệu thực từ API.

Chạy frontend trực tiếp trên máy, không cần Docker, từ thư mục gốc:

```powershell
npm run dev:web
```

Mở `http://localhost:3000/vi` và `http://localhost:3000/vi/clubs`. API vẫn cần hoạt động theo cấu hình môi trường hiện có để tải các dữ liệu khác. Lệnh Docker cũ được giữ ở `npm run dev:web:docker` cho môi trường có Docker.

Trang CLB mặc định sắp xếp **Cũ đến mới** theo ngày tạo bản ghi (`createdAt`), kể cả sau khi xóa bộ lọc. Có thêm lựa chọn **Xa đến gần** theo vị trí người dùng; CLB thiếu tọa độ xếp cuối. Các lựa chọn Mới nhất, Tên A–Z và Gần bạn nhất vẫn có trong danh sách sắp xếp.

Migration bổ sung: `api-server/prisma/migrations/20261210000000_add_para_aikido/migration.sql`. Với database đã quản lý bằng Prisma migrations, sau khi cấu hình kết nối và sao lưu, chạy `npx prisma migrate deploy` trong thư mục `api-server`. Seed bổ sung cũng đã có Aikido. Migration chỉ thêm bản ghi chưa có, không ghi đè nội dung cũ. Việc sửa FE không tự chạy migration hay seed lên database.

## Bổ sung 5 môn ngày 08/12/2026

Thêm **Taekwondo**, **Bóng đá**, **Bóng đá khiếm thị**, **Para Bocce** và **Para Yoga** với ảnh tương ứng trong `web-client/public/back_subjects`. FE đã có danh mục bổ sung để các môn hiển thị trên trang chủ, danh sách và trang chi tiết trước khi backend được cập nhật. Bản ghi API cùng slug luôn được ưu tiên, không tạo thẻ trùng.

Migration mới: `api-server/prisma/migrations/20261208000000_add_five_public_sports/migration.sql`. Chỉ thêm môn chưa có, không ghi đè nội dung đã biên tập. Sau khi sao lưu và build theo quy trình dưới đây, chạy `npx prisma migrate deploy` trong container API nếu database đang được quản lý bằng Prisma migrations. Với database chưa có lịch sử migrations, áp dụng riêng SQL bổ sung sau khi đã có cột `Sport.thumbnail`:

```bash
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U postgres -d vn_paralympic_sport < api-server/prisma/migrations/20261208000000_add_five_public_sports/migration.sql
```

Seed bổ sung `npm run seed:sports-additional -w api-server` cũng đã chứa 5 môn, dùng khi thiết lập dữ liệu môi trường phù hợp; không cần chạy seed toàn bộ. Những lệnh cập nhật database này chưa được chạy tự động trong lần sửa FE.

Kiểm tra 5 slug: `taekwondo`, `bong-da`, `bong-da-khiem-thi`, `para-bocce`, `para-yoga`. Trang `/vi/sports` có phân trang bằng nút **Xem thêm**; cũng có thể tìm theo tên môn.

## Cập nhật trước đó: Recsports và Khiêu vũ khiếm thị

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
