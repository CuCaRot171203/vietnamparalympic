# Dashboard analytics minh họa

Trang `/vi/admin` bổ sung khu vực phân tích website theo mẫu `web-client/public/assets/sample/vietnam_parasports_website_analytics.html`. Các số liệu này là giả định và được ghi rõ trên giao diện; số liệu quản trị thật vẫn giữ nguyên ở phần phía dưới.

Khối analytics nằm sau hàng biểu đồ **Sự phát triển của nền tảng / Tương tác cộng đồng**, trước **Không gian quản lý**. Bảng **Dữ liệu theo ngày** phân trang phía frontend, mặc định 10 dòng; có thể chọn 5, 10 hoặc 20 dòng. Tổng/trung bình ở chân bảng vẫn tính toàn kỳ và xuất CSV vẫn gồm tất cả các ngày. Đã bỏ chú thích "Số liệu giả định cho bản trình diễn" bên dưới tiêu đề bảng.

## Lưu trữ và chỉnh sửa

Một bảng riêng `WebsiteAnalyticsDemo`, bản ghi `website`, lưu bộ dữ liệu theo ngày, nguồn truy cập, thiết bị, người dùng và nhóm trang. Không dùng localStorage và không ghi vào bảng người dùng, bài viết hay câu lạc bộ. Phiên bản bản ghi được kiểm tra khi lưu để tránh ghi đè thay đổi của người quản trị khác.

Mở icon cài đặt ở góc trên phải bảng **Dữ liệu theo ngày**. Drawer có ba tab, hỗ trợ thêm/xóa ngày trong kỳ **01–11/12/2026**, kiểm tra dữ liệu, hủy thay đổi và khôi phục mẫu. Ngày hiển thị theo `DD/MM/YYYY`. Bản nháp hợp lệ cập nhật biểu đồ và bảng ngay; bấm **Áp dụng và lưu** để ghi database, hoặc **Hủy** để quay lại dữ liệu đã lưu.

Các số nguồn truy cập, thiết bị và nội dung là **giá trị tuyệt đối**: nhập 500 thì bảng/tooltip dùng đúng 500, không chia tỷ trọng hoặc ép khớp tổng theo ngày. Mỗi biểu đồ tròn cộng riêng các số của nhóm đó và chỉ tính phần trăm từ tổng riêng. Tổng lượt xem nhóm trang cũng là tổng riêng. Thẻ tổng quan cộng số phiên/lượt xem theo ngày; thời gian và tỷ lệ thoát là trung bình cộng các ngày đang có. Công thức được ghi rõ trong drawer. Thay đổi tổng ngày không làm đổi các số đã nhập ở tab khác.

API `GET` và `PUT /api/v1/statistics/website-analytics-demo` yêu cầu JWT cùng quyền `ADMIN` hoặc `SUPER_ADMIN`. Nếu API chưa được triển khai hoặc chưa chạy migration, giao diện hiển thị rõ bản xem trước và không cho lưu.

## Triển khai

### Cập nhật bằng một lệnh trên production

Sau khi push code mới và `git pull --ff-only` trên server, chạy từ thư mục dự án:

```bash
bash scripts/deploy-website-analytics.sh
```

Script tự sao lưu PostgreSQL, `.env` và `api-server/uploads`; giữ image API/web cũ; build cả hai dịch vụ trước khi thay thế; áp dụng đúng SQL tạo bảng analytics; kiểm thử GET/PUT bằng controller và service thật với database server; rồi cập nhật API/web và kiểm tra health. Các ghi thử cho cả ba tab nằm trong một transaction luôn rollback, không giữ lại số liệu kiểm thử. Nếu kiểm tra thất bại sau khi thay container, script khôi phục image cũ khi có đủ hai image. Không xóa volume hay reset dữ liệu.

SQL có thể chạy lại: bảng đã có và số liệu người quản trị đã sửa được giữ nguyên. Script không chạy tất cả migration đang chờ và không sửa lịch sử `_prisma_migrations`; nó phù hợp cả server cũ chưa baseline Prisma. Các migration khác vẫn cần quy trình quản lý riêng. Yêu cầu Docker Compose v2 có hỗ trợ `up --wait` trên **server**, không cần Docker trên máy phát triển.

Lần triển khai có thể gián đoạn ngắn khi thay API/web. Backup nằm tại `$HOME/parasports-backups/analytics-<timestamp>`; có thể đổi thư mục bằng `ANALYTICS_BACKUP_DIR`.

Kiểm tra lại riêng sau triển khai, với toàn bộ ghi thử được rollback:

```bash
docker compose exec -T api node scripts/verify-website-analytics.cjs
```

API yêu cầu đăng nhập và quyền quản trị. Khi mất kết nối, frontend báo rõ lỗi và không mở drawer chỉnh bản mẫu như thể đã kết nối database.

### Thực hiện thủ công

Sao lưu database, `.env` và `api-server/uploads` theo quy trình server trước khi cập nhật. Lần này có thay đổi backend và bảng mới: cần build, cập nhật cả API lẫn web. Không chỉ rebuild frontend.

Migration ban đầu `20261211000000_website_analytics_demo` được giữ nguyên lịch sử. Migration bổ sung `20261211010000_analytics_direct_values_period` đổi kỳ sang **01–11/12/2026** và lưu nguyên bộ dữ liệu trước khi đổi vào cột `periodBackup` của cùng bảng. Bản mẫu chưa chỉnh được thay bằng mẫu kỳ mới; số liệu đã chỉnh ở nguồn/thiết bị/nội dung được giữ nguyên. Với dữ liệu ngày cũ 12–31/12, 11 ngày đầu được chuyển tương ứng sang 01–11/12 và giữ số đã nhập; các ngày còn lại vẫn nằm trong bản lưu `periodBackup`. Các ngày đã đúng kỳ được giữ nguyên, ngày thiếu được bổ sung từ mẫu. Migration chỉ chuyển đổi một lần; chạy lại không ghi đè chỉnh sửa mới. Script triển khai đã chạy cả hai SQL trong cùng transaction. Không chạy seed toàn bộ hoặc reset database.

Với database đã quản lý đầy đủ bằng Prisma migrations, sau khi kiểm tra các migration đang chờ:

```bash
docker compose build api web
docker compose run --rm --no-deps api npx prisma migrate deploy
docker compose up -d --no-deps api web
```

Với database cũ chưa có lịch sử Prisma migrations, sau khi sao lưu có thể áp dụng riêng SQL này (không dùng reset để xử lý P3005):

```bash
docker compose build api web
docker compose exec -T db psql -v ON_ERROR_STOP=1 -1 -U postgres -d vn_paralympic_sport < api-server/prisma/migrations/20261211000000_website_analytics_demo/migration.sql
docker compose exec -T db psql -v ON_ERROR_STOP=1 -1 -U postgres -d vn_paralympic_sport < api-server/prisma/migrations/20261211010000_analytics_direct_values_period/migration.sql
docker compose up -d --no-deps api web
```

Chọn phương án phù hợp với server. Với môi trường không có Docker, build `shared` trước API/web; chạy `npx prisma generate` và migration bằng kết nối database của môi trường đó. Frontend local trỏ API production sẽ chỉ lưu được sau khi API mới và bảng mới đã được triển khai trên production.

## Kiểm tra

Đăng nhập quản trị, mở `/vi/admin`, kiểm tra dashboard, bộ lọc nhóm và xuất CSV. Đổi một số liệu trong drawer, lưu và tải lại trang để xác nhận dữ liệu được đọc lại từ database. Mở hai phiên cùng chỉnh để kiểm tra thông báo xung đột. Kiểm tra giao diện sáng/tối và màn hình nhỏ; các bảng rộng cuộn ngang trong vùng riêng.
