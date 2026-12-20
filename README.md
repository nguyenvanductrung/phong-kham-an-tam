# Nha Khoa An Tâm

Hệ thống quản lý phòng khám nha khoa bằng tiếng Việt. Nhân viên sử dụng hệ thống để tiếp nhận bệnh nhân, điều phối lịch khám và lưu bệnh án. Bệnh nhân có cổng riêng để theo dõi lịch hẹn và kết quả khám.

## Trải nghiệm hệ thống

Website đang chạy tại [Nha Khoa An Tâm](https://nhakhoa.nexusbase.io.vn/).

Mật khẩu demo được cung cấp cho website là `Antam-8B2D1AE70B124607`.

| Vai trò | Email demo | Công việc chính |
|---|---|---|
| Lễ tân | `receptionist@antam.local` | Tiếp nhận hồ sơ, đặt và xác nhận lịch |
| Phụ tá | `assistant@antam.local` | Theo dõi lịch khám, hỗ trợ tiếp đón |
| Bác sĩ | `doctor@antam.local` | Khám, ghi bệnh án, lập đơn thuốc và kế hoạch điều trị |
| Quản lý | `manager@antam.local` | Theo dõi vận hành, thống kê, danh mục và ca làm |
| Quản trị | `admin@antam.local` | Quản lý tài khoản, vai trò và cấu hình phòng khám |
| Bệnh nhân | `patient@antam.local` | Đặt lịch và xem kết quả của mình |

## Luồng nghiệp vụ

1. **Tiếp nhận** — Lễ tân tìm hồ sơ bệnh nhân hoặc tạo hồ sơ mới và liên kết tài khoản khi cần.
2. **Đặt lịch** — Bệnh nhân hoặc lễ tân chọn dịch vụ, bác sĩ và giờ khám. Hệ thống kiểm tra ca làm, ghế và xung đột lịch.
3. **Xác nhận và tiếp đón** — Lễ tân xác nhận lịch. Khi bệnh nhân đến, lễ tân hoặc phụ tá thực hiện tiếp đón.
4. **Khám** — Bác sĩ được phân công bắt đầu lượt khám, ghi triệu chứng, chẩn đoán và tình trạng răng. Bệnh án có thể lưu nháp trong quá trình khám.
5. **Hoàn tất** — Bác sĩ chốt bệnh án và lập đơn thuốc hoặc kế hoạch điều trị khi phù hợp. Sự kiện chốt cập nhật lịch hẹn sang trạng thái hoàn tất.
6. **Theo dõi** — Bệnh nhân xem kết quả đã được phép công bố trong cổng bệnh nhân. Quản lý xem thống kê và xuất báo cáo CSV.

Hệ thống kiểm tra quyền theo vai trò và phạm vi hồ sơ. Lịch hẹn đi qua các trạng thái `BOOKED`, `CONFIRMED`, `ARRIVED`, `IN_PROGRESS` và `COMPLETED`. Lịch hủy và khách không đến được lưu trong lịch sử.

## Chạy bằng Docker Compose

Chuẩn bị Windows, PowerShell và Docker Desktop chạy Linux containers với Docker Compose v2. Mở PowerShell tại thư mục gốc dự án.

### Lần đầu

Tạo cấu hình local bằng bootstrap.

```powershell
.\scripts\bootstrap.ps1
```

Bootstrap tạo `.env` và sinh mật khẩu demo riêng. Có thể xem mật khẩu bằng lệnh sau.

```powershell
Select-String '^DEMO_LOGIN_PASSWORD=' .env
```

Build và khởi động hệ thống.

```powershell
docker --context default compose --env-file .env -f infrastructure/compose/docker-compose.yml up --build --wait --wait-timeout 300 -d
```

Mở [http://localhost:3000](http://localhost:3000) và đăng nhập bằng tài khoản demo với mật khẩu trong `.env`. Nếu muốn dùng mật khẩu được ghi ở đầu README cho một cơ sở dữ liệu local mới, đặt `DEMO_LOGIN_PASSWORD` trong `.env` trước khi khởi động lần đầu.

### Chạy lại và xem log

```powershell
docker --context default compose --env-file .env -f infrastructure/compose/docker-compose.yml up --wait --wait-timeout 300 -d
docker --context default compose --env-file .env -f infrastructure/compose/docker-compose.yml ps
docker --context default compose --env-file .env -f infrastructure/compose/docker-compose.yml logs -f web api-gateway
```

Sau khi sửa code, thêm `--build` vào lệnh `up`. Nhấn `Ctrl+C` để thoát theo dõi log.

### Dừng hệ thống

```powershell
docker --context default compose --env-file .env -f infrastructure/compose/docker-compose.yml down
```

Lệnh trên giữ các volume dữ liệu. Seed chỉ tạo tài khoản chưa tồn tại nên thay đổi `DEMO_LOGIN_PASSWORD` sẽ không đổi mật khẩu của tài khoản đã có.

### Địa chỉ local

| Thành phần | Địa chỉ |
|---|---|
| Web | [localhost:3000](http://localhost:3000) |
| API Gateway | [localhost:8081](http://localhost:8081) |
| Email demo Mailpit | [localhost:8025](http://localhost:8025) |
| RabbitMQ Management | [localhost:15673](http://localhost:15673) |
| MinIO Console | [localhost:9001](http://localhost:9001) |

## Mã nguồn và kiến trúc

| Thư mục | Trách nhiệm |
|---|---|
| `frontend/web` | Next.js, React, TypeScript và lớp BFF |
| `backend/api-gateway` | Xác thực và định tuyến API |
| `backend/identity-service` | Tài khoản, token và vai trò |
| `backend/patient-service` | Hồ sơ bệnh nhân |
| `backend/scheduling-service` | Lịch hẹn, dịch vụ và ca làm |
| `backend/clinical-service` | Bệnh án, đơn thuốc, kế hoạch điều trị và tệp |
| `backend/notification-service` | Thông báo và email |
| `backend/common-lib` | Thành phần Java dùng chung |
| `contracts/openapi` | Hợp đồng API |
| `infrastructure/compose` | Cấu hình chạy các dịch vụ |

Trình duyệt gọi Next.js, sau đó BFF gửi yêu cầu qua API Gateway đến các dịch vụ Spring Boot. PostgreSQL lưu dữ liệu theo từng dịch vụ, Redis lưu phiên, RabbitMQ chuyển sự kiện và MinIO lưu tệp lâm sàng.

## Kiểm tra mã nguồn

Backend dùng Java 21 và Maven Wrapper. Kiểm thử tích hợp cần Docker cho Testcontainers.

```powershell
.\mvnw.cmd -B verify
```

Frontend dùng Node.js 24 và pnpm 12 theo cấu hình dự án.

```powershell
pnpm --dir frontend/web install --frozen-lockfile
pnpm --dir frontend/web typecheck
pnpm --dir frontend/web lint
pnpm --dir frontend/web test:e2e
```

Xem [hướng dẫn chạy chi tiết](docs/huong-dan-chay.md), [quy tắc nghiệp vụ](docs/business-rules-summary.md) và [kiến trúc](docs/architecture/overview.md) khi cần tìm hiểu thêm.

Môi trường demo sử dụng dữ liệu tổng hợp. Giữ `.env` và các khóa riêng tư ngoài Git.
