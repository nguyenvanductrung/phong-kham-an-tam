# Kế hoạch cải thiện frontend theo vai trò

## 1. Mục tiêu và hiện trạng

Khi đăng nhập Nha khoa An Tâm, người dùng cần nhận biết được vai trò của mình, công việc đang chờ và bước tiếp theo ngay trên màn hình đầu tiên. Thiết kế đề xuất dùng chung nhận diện thương hiệu, các thành phần giao diện và API hiện có. Bố cục, menu, dữ liệu nổi bật và hành động chính được tổ chức theo công việc của từng vai trò.

Phạm vi gồm sáu vai trò hiện có: lễ tân, bác sĩ, phụ tá, quản lý phòng khám, quản trị hệ thống và bệnh nhân. Kế hoạch tập trung vào nghiệp vụ MVP đã triển khai.

| Hiện trạng trong mã nguồn | Tác động tới trải nghiệm |
| --- | --- |
| `components/app-shell.tsx` lọc một danh sách menu chung, hiển thị `roles[0]` làm tên vai trò ở header. Trong ảnh tham khảo, khối cơ sở và thông báo bảo vệ dữ liệu chiếm nhiều diện tích sidebar. | Người dùng khó nhận biết không gian làm việc. Tài khoản kiêm nhiệm có thể thấy tên vai trò thiếu ngữ cảnh. |
| `app/(workspace)/dashboard/page.tsx` dùng chung bốn chỉ số và khối thao tác nhanh cho nhân viên. | Bác sĩ/phụ tá thấy gợi ý tạo lịch và thêm bệnh nhân dù các thao tác này dành cho role khác. Chỉ số toàn phòng khám cũng có thể gây hiểu nhầm với lịch cá nhân của bác sĩ. |
| `components/appointments-workspace.tsx` dùng một danh sách lịch; nút được lọc theo role và trạng thái. | Lễ tân, bác sĩ và phụ tá thiếu hàng đợi công việc riêng. Bệnh nhân và nhân viên thấy nhiều thông tin kỹ thuật như mã lịch, mã UUID rút gọn và ghế. |
| `components/patients-workspace.tsx` có liên kết `/appointments?patientId=...`, nhưng màn lịch chưa đọc tham số này. | Lễ tân phải tìm lại bệnh nhân sau khi chuyển sang đặt lịch. |
| `components/clinical-workspace.tsx` chứa nhiều nhóm nghiệp vụ lâm sàng trên một màn hình. | Luồng khám kéo dài, khó xác định đã lưu nội dung nào và bước nào cần làm tiếp. |
| `components/patient-portal.tsx` và `patient-records.tsx` đã có nội dung dành riêng cho bệnh nhân, nhưng vẫn dùng shell nhân viên. | Cổng bệnh nhân cần trải nghiệm đơn giản và phù hợp điện thoại hơn. |
| Menu mobile lấy ba mục đầu tiên của sidebar. Hiệu ứng lễ hội dùng palette toàn ứng dụng. | Menu mobile có thể thiếu tác vụ chính. Trang nghiệp vụ dễ mất tính tập trung khi bảng màu và trang trí xuất hiện cùng dữ liệu. |

## 2. Cấu trúc trải nghiệm đích

| Vai trò | Trang mở đầu | Menu chính theo thứ tự đề xuất | Hành động nổi bật |
| --- | --- | --- | --- |
| Lễ tân (`RECEPTIONIST`) | Quầy tiếp đón hôm nay | Tiếp đón · Lịch hẹn · Hồ sơ bệnh nhân | Tạo lịch hẹn, thêm bệnh nhân, xác nhận, tiếp đón |
| Bác sĩ (`DOCTOR`) | Lịch khám của tôi | Khám hôm nay · Lịch của tôi · Bệnh án | Bắt đầu khám, tiếp tục bệnh án, lưu nháp, chốt bệnh án |
| Phụ tá (`ASSISTANT`) | Điều phối ghế khám | Hỗ trợ hôm nay · Lịch khám | Tiếp đón lịch đã xác nhận, xem ghế và trạng thái ca |
| Quản lý (`CLINIC_MANAGER`) | Tổng quan vận hành | Tổng quan · Thống kê · Lịch phòng khám · Bệnh nhân · Danh mục & ca làm · Tài khoản | Xem báo cáo, điều phối lịch, duyệt nghỉ, cấu hình dịch vụ và ghế |
| Quản trị hệ thống (`SUPER_ADMIN`) | Quản trị tài khoản | Tổng quan quản trị · Tài khoản & quyền · Danh mục · Lịch phòng khám · Bệnh nhân | Tạo tài khoản, phân quyền, quản lý trạng thái tài khoản |
| Bệnh nhân (`PATIENT`) | Chăm sóc của tôi | Trang của tôi · Lịch hẹn của tôi · Kết quả khám | Đặt lịch, xem lịch sắp tới, đổi/hủy lịch hợp lệ, xem kết quả |

### Điều hướng và nhận diện

- Dùng nhãn vai trò rõ ràng ngay dưới logo, chẳng hạn **Quầy lễ tân**, kèm tên người dùng ở header hoặc khu vực tài khoản. Với tài khoản kiêm nhiệm, hiển thị vai trò đã cấp và ngữ cảnh trang đang mở.
- Nhóm menu theo tác vụ, đưa nghiệp vụ thường dùng lên đầu. Gộp hai liên kết `Danh mục` và `Cấu hình` trùng đích. Thu gọn thông tin cơ sở thành một dòng và đưa thông tin bảo mật vào ngữ cảnh liên quan đến hồ sơ.
- Sidebar desktop khoảng 230–260 px, cố định theo viewport và cuộn khi menu dài. Trên điện thoại sử dụng các mục ưu tiên theo từng vai trò và menu mở rộng cho những mục còn lại. Bệnh nhân dùng thanh điều hướng gọn với ba mục cố định.
- Giữ màu thương hiệu An Tâm, nền sáng sạch và icon nhất quán. Có thể dùng một điểm nhấn nhỏ cho vai trò (lễ tân xanh ngọc, bác sĩ xanh lam, phụ tá xanh lục, quản lý tím trầm, quản trị slate, bệnh nhân xanh dịu). Màu trạng thái lịch hẹn dùng chung trong toàn hệ thống, luôn kèm nhãn chữ.
- Ưu tiên chữ nội dung 14–16 px, nhãn phụ 12–14 px, nút thường dùng cao khoảng 44 px, khoảng cách nhất quán. Bảng nghiệp vụ giữ đủ mật độ trên desktop; thẻ trên mobile đưa giờ, tên và hành động lên trước.
- Đề xuất chuyển tùy chọn giao diện lễ hội vào menu tài khoản, giữ trang trí nhẹ quanh logo ở khu vực làm việc và dùng hiệu ứng đầy đủ ở trang giới thiệu. Kiểm tra chế độ sáng/tối, tương phản và tùy chọn giảm chuyển động.

### Bố cục trang đầu mỗi vai trò

**Lễ tân**

- Hàng đầu là ngày làm việc, ô tìm bệnh nhân và hai nút tạo lịch, thêm bệnh nhân.
- Các chỉ số có thể bấm để lọc gồm chờ xác nhận (`BOOKED`), đã xác nhận/chờ đến (`CONFIRMED`), đã đến (`ARRIVED`) và đang khám (`IN_PROGRESS`).
- Danh sách ưu tiên trong hôm nay sắp theo trạng thái cần xử lý và giờ hẹn. Mỗi dòng có giờ, bệnh nhân (nếu API cho phép), bác sĩ, dịch vụ, trạng thái và nút tiếp theo. Đổi/hủy nằm trong menu phụ khi phù hợp.
- Chi tiết hồ sơ bệnh nhân có lối tắt đặt lịch với hồ sơ đã chọn, sử dụng API xác thực lại hồ sơ và trạng thái lưu trữ.

**Bác sĩ**

- Hiển thị lịch cá nhân, ca đang khám, bệnh nhân đã đến và lịch hoàn tất trong ngày. Xếp ca đang khám, ca đã đến lên đầu hàng đợi.
- Mỗi ca có hành động theo trạng thái: bắt đầu khám, mở/tiếp tục bệnh án hoặc xem bệnh án đã chốt. Liên kết trực tiếp đến đúng lượt khám đã chọn trong `/clinical`.
- Màn khám desktop có danh sách lượt khám ở trái, hồ sơ ở phải. Dùng các tab/section theo nghiệp vụ: thông tin khám, răng & thủ thuật, tệp, kế hoạch điều trị, đơn thuốc. Hiển thị trạng thái lưu và cảnh báo khi rời trường nhập còn thay đổi.
- Thanh hành động theo bước: lưu nháp, chốt bệnh án khi hợp lệ, sau đó phát hành đơn thuốc hoặc duyệt kế hoạch. Hiển thị trạng thái lịch thật khi sự kiện chốt bệnh án đang đồng bộ.

**Phụ tá**

- Nhóm lịch theo ghế, giờ và bác sĩ, mặc định hôm nay. Hiển thị các ghế có lịch xác nhận, bệnh nhân đã đến và ca đang khám từ dữ liệu lịch thực tế.
- Đưa nút tiếp đón lên trước với lịch `CONFIRMED`. Các trạng thái tiếp theo phản ánh nghiệp vụ do bác sĩ thực hiện. Thông tin bệnh nhân chỉ gồm dữ liệu được backend trả về trong phạm vi quyền.

**Quản lý phòng khám**

- Hiển thị số lịch hôm nay, đang khám, hoàn tất, hủy/vắng mặt và điều hướng tới báo cáo theo khoảng ngày. Có thể bổ sung số yêu cầu nghỉ chờ duyệt từ API cấu hình hiện có.
- Đưa bảng lịch theo bác sĩ/ghế và các việc cần xử lý vào trung tâm. Giữ báo cáo `/statistics` hiện có làm trang phân tích chi tiết, có bộ lọc và liên kết từ các chỉ số thực tế.
- Nhóm cấu hình dịch vụ, ghế, ca làm và lịch nghỉ ở một khu vực quản lý nghiệp vụ. Tách chỉnh sửa tài khoản khỏi các thao tác điều phối hằng ngày.

**Quản trị hệ thống**

- Trang đầu ưu tiên tổng số tài khoản, trạng thái hoạt động/bị khóa và phân bổ role từ dữ liệu tài khoản thực tế. Có nút quản lý tài khoản và tạo tài khoản.
- Hiển thị bảng tài khoản dễ quét, lọc theo trạng thái và vai trò. Mở chi tiết chỉnh quyền hoặc trạng thái tại một khu vực riêng với thông báo kết quả rõ ràng.
- Các chức năng quản lý danh mục, lịch và bệnh nhân vẫn truy cập được qua nhóm nghiệp vụ. Quyền báo cáo thống kê hiện tại thuộc `CLINIC_MANAGER`.

**Bệnh nhân**

- Ưu tiên thiết kế mobile. Màn đầu hiển thị lịch hẹn gần nhất, giờ, dịch vụ, bác sĩ, trạng thái và nút đặt lịch. Tiếp theo là kết quả khám đã công bố và đơn thuốc/kế hoạch đã phát hành hoặc phê duyệt.
- Đặt lịch theo các bước dịch vụ, bác sĩ, ngày/giờ, xác nhận. Ghế khám được chọn từ slot hợp lệ theo API, thông tin kỹ thuật nằm trong chi tiết nếu cần.
- Trình bày kết quả khám bằng thẻ theo ngày, tên dịch vụ và nội dung đã công bố; các tệp và đơn thuốc truy cập từ chi tiết hợp lệ. Có trạng thái hướng dẫn liên hệ phòng khám khi tài khoản chưa liên kết hoặc hồ sơ đã lưu trữ.

## 3. Các luồng nghiệp vụ và phân quyền

Các nút hiển thị phải khớp cả role lẫn trạng thái tài nguyên:

| Trạng thái lịch | Hành động chính | Vai trò thực hiện |
| --- | --- | --- |
| Đã đặt (`BOOKED`) | Xác nhận | Lễ tân, quản lý, quản trị |
| Đã xác nhận (`CONFIRMED`) | Tiếp đón | Lễ tân, phụ tá, quản lý, quản trị |
| Đã đến (`ARRIVED`) | Bắt đầu khám | Bác sĩ được phân công |
| Đang khám (`IN_PROGRESS`) | Mở/tiếp tục bệnh án, chốt khi hợp lệ | Bác sĩ được phân công |
| Hoàn tất (`COMPLETED`) | Xem kết quả theo quyền | Bác sĩ phụ trách, bệnh nhân sở hữu kết quả đã công bố; nhân viên xem thông tin lịch hành chính |

Đổi/hủy/vắng mặt dùng điều kiện hiện hành từ API và máy trạng thái. Bệnh nhân hủy lịch cá nhân trước giờ hẹn ít nhất hai tiếng. Khi chốt bệnh án, trạng thái hoàn tất được cập nhật từ sự kiện backend.

Tài khoản đa vai trò cần kiểm tra quyền hiệu dụng theo toàn bộ danh sách role và phạm vi dữ liệu. Backend lịch hẹn hiện ưu tiên `PATIENT` (lịch cá nhân) và áp dụng lọc theo bác sĩ nếu tài khoản có `DOCTOR`. Vì vậy tài khoản kiêm quản lý và bác sĩ chỉ nhận lịch của bác sĩ đó; trang thống kê toàn phòng khám yêu cầu ngữ cảnh tài khoản phù hợp. Menu và chỉ số cần phản ánh chính xác giới hạn này. Backend tiếp tục xác thực quyền trên từng API, kể cả truy cập URL trực tiếp.

Dùng tên bệnh nhân thay UUID khi có dữ liệu được phép truy cập. Endpoint `/api/v1/patients/{id}` kiểm tra quyền sở hữu/phân công với bác sĩ, phụ tá và bệnh nhân. Nếu cần lấy tên cho nhiều lượt khám, cần kiểm tra contract và khả năng truy vấn; cân nhắc bổ sung endpoint batch được phân quyền sau khi xác định nhu cầu. Tránh một request cho mỗi dòng lịch; trong thời gian thiếu dữ liệu dùng mã lịch hoặc mã hồ sơ có sẵn.

Luồng xuyên vai trò cần kiểm chứng: lễ tân tạo và xác nhận lịch → lễ tân/phụ tá tiếp đón → bác sĩ bắt đầu và chốt bệnh án → bệnh nhân thấy kết quả đã công bố. Dashboard và hàng đợi cập nhật sau mutation, khi quay lại trang hoặc khi refetch phù hợp. Dữ liệu lỗi hiển thị thông báo thử lại; dữ liệu trống có hướng dẫn phù hợp tác vụ và quyền.

## 4. Kế hoạch triển khai

Định hướng kỹ thuật là giữ tuyến đường hiện tại, tái sử dụng các component lịch hẹn, form, bảng, badge và bộ API có kiểu TypeScript. Tạo cấu hình vai trò dùng chung cho menu, trang đích, nhãn và phần hiển thị theo khả năng. Dữ liệu và thao tác vẫn dùng các service hiện tại.

| Giai đoạn | Công việc và đầu ra | Ưu tiên | Ước lượng công phát triển* |
| --- | --- | --- | --- |
| 1. Nền tảng và sidebar | Kiểm tra ma trận quyền; xác định nội dung/menu, trang đích, trạng thái theo role; cập nhật shell, header, mobile nav và bỏ liên kết trùng; chỉnh typography và hiệu ứng lễ hội; dựng bố cục mẫu cho lễ tân và bác sĩ. | P0 | 1–2 ngày |
| 2. Dashboard sáu vai trò | Tách phần hiển thị dashboard thành các component tập trung theo nhiệm vụ; lễ tân, bác sĩ, phụ tá trước; quản lý, admin, bệnh nhân tiếp theo. Đưa đúng tác vụ, dữ liệu thật và trạng thái tải/lỗi/trống; nối KPI tới bộ lọc phù hợp. | P0 | 3–4 ngày |
| 3. Luồng nghiệp vụ | Cải tiến lịch hẹn, bộ lọc theo vai trò, hàng đợi, liên kết hồ sơ → đặt lịch và lịch → lượt khám; chuẩn hóa thao tác/trạng thái. Cải tiến màn bệnh án, form đặt lịch của bệnh nhân và chi tiết kết quả khám. | P1 | 3–5 ngày |
| 4. Rà soát và nghiệm thu | Kiểm tra role đơn/kiêm nhiệm, deep link, dữ liệu chéo quyền, desktop/mobile, bàn phím, sáng/tối, trạng thái lỗi; chạy lint, typecheck, build và E2E. | P0 trước khi bàn giao | 1–2 ngày |

\* Ước lượng 8–13 ngày công frontend cho một developer đã quen dự án, với API hiện có. Các thay đổi API mới, nếu cần, cần ước lượng sau khi rà soát dữ liệu.

### Các vị trí mã nguồn dự kiến chỉnh sửa

- `frontend/web/src/components/app-shell.tsx` và một module cấu hình quyền/điều hướng dùng chung cho frontend. Đồng bộ trang đích tại `login-form.tsx`, `app/login/page.tsx` và `app/page.tsx`.
- `frontend/web/src/app/(workspace)/dashboard/page.tsx` cùng các component dashboard theo nhiệm vụ. Các page guard của `clinical`, `patients`, `catalog`, `accounts`, `statistics`, `portal`, `records` dùng cùng quy tắc hiển thị và kiểm tra điều hướng.
- `frontend/web/src/components/appointments-workspace.tsx`, `patients-workspace.tsx`, `clinical-workspace.tsx`, `patient-portal.tsx`, `patient-records.tsx`, `accounts-workspace.tsx` và `catalog-workspace.tsx`.
- `frontend/web/src/app/globals.css`, `event-theme.css`, `components/event-decor.tsx` và các thành phần UI dùng chung.
- `frontend/web/e2e/clinic-flow.spec.ts` cùng các kịch bản nghiệm thu role/UI, bổ sung những ca kiểm thử cần thiết cho hồi quy.

## 5. Tiêu chí nghiệm thu

| Hạng mục | Điều kiện đạt |
| --- | --- |
| Nhận diện role | Cả sáu vai trò nhận biết công việc chính ngay trên màn đầu; role ở header/sidebar rõ ràng. Tài khoản kiêm nhiệm phản ánh đúng phạm vi dữ liệu. |
| Điều hướng | Nút chính xuất hiện ngay khi vào dashboard, trong tối đa hai thao tác điều hướng đến công việc cần làm. Menu mobile đưa đúng tác vụ thường dùng của role. |
| Quyền | Mọi CTA và dữ liệu phù hợp với quyền/trạng thái. Kiểm tra truy cập URL trực tiếp và tài khoản bác sĩ/bệnh nhân khác, cùng các tổ hợp role có phạm vi đặc biệt. |
| Công việc hằng ngày | Thực hiện trọn luồng xác nhận → tiếp đón → bắt đầu khám → chốt bệnh án → xem kết quả; trạng thái được đồng bộ giữa các vai trò. Liên kết đặt lịch từ hồ sơ giữ đúng bệnh nhân. |
| Dữ liệu | Chỉ số/dashboard phản ánh API, giờ Việt Nam và phạm vi đúng. Lỗi tải dữ liệu và danh sách trống có màn hình riêng và thao tác phù hợp. |
| Responsive và khả năng tiếp cận | Kiểm tra 360, 390, 768, 1280 và 1440 px; thao tác chính vừa viewport, menu sử dụng được, focus bàn phím rõ, nhãn biểu mẫu đầy đủ, trạng thái có chữ và màu, hiệu ứng tôn trọng tùy chọn giảm chuyển động. |
| Kiểm tra code | Từ `frontend/web`, `pnpm lint`, `pnpm typecheck`, `pnpm build` và E2E liên quan đạt trong môi trường kiểm thử sẵn sàng. |

Nguồn đối chiếu trong dự án: [phân quyền](../architecture/authorization.md), [trạng thái lịch hẹn](../architecture/appointment-state-machine.md), [phạm vi MVP](limits.md). Kế hoạch được lập dựa trên mã nguồn hiện tại và ảnh sidebar người dùng cung cấp; ước lượng và bố cục đích là đề xuất triển khai, cần kiểm chứng khi dựng giao diện thực tế.
