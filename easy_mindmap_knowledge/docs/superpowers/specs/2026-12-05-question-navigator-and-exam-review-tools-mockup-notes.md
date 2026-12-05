# Danh sách câu hỏi và xem lại bài làm

## Mở bản mẫu

Mở trực tiếp mockup.html. Thanh MOCKUP đổi chế độ 26 / 65 / 65 câu, giao diện sáng/tối, khung xem và giảm chuyển động. Mỗi lần «Đến trạng thái» đóng các hộp thoại, đặt lại lượt mẫu và mở đúng tình huống đã chọn. Tình huống chỉ có ở kỳ thi chuyển từ luyện tập sang kiểm tra mốc.

Chọn kiểm tra mốc hoặc thi tổng kết để thấy «Xem lại» bị khóa. Nhấn «Làm hết tất cả câu» trong thanh MOCKUP để mở khóa. Hai lối tắt đến trang xem lại và lượt xem câu gắn cờ tự điền các câu còn trống.

## Vị trí tính năng

- Nhấn «x / y đã làm» trên dải câu để mở danh sách. Tìm theo «12», «Câu 12» hoặc nội dung. Danh sách và trang xem lại dùng vòng tròn, dấu kiểm và cờ có tên trợ năng. Viền xanh và dấu mũi tên chỉ câu hiện tại trong hộp thoại. Chọn câu sẽ đóng hộp thoại.
- Hàng công cụ cao cố định 48 px, nằm ngay trên câu hỏi và ghim ở đầu vùng cuộn giữa. Cạnh trên giữ cùng vị trí dọc khi đổi câu, đổi công cụ hoặc cuộn. Gợi ý nằm trong hàng. Bôi chọn chữ để tô vàng. Nhấn đoạn đã tô để bỏ riêng đoạn đó, hoặc dùng nút tẩy để xóa phần tô của câu.
- Khi vẽ, nền thẻ đổi nhẹ, con trỏ chuyển dạng và gợi ý báo khóa chọn đáp án. Bút và tẩy dùng được trên cả câu hỏi lẫn đáp án. «Xóa hết» xóa nét của câu hiện tại. Nút mũi tên «Quay về» hoặc Esc mở lại thao tác chọn.
- Cờ hiện trên dải câu, danh sách và trang xem lại. Cờ, phần tô và nét vẽ được giữ theo từng câu trong lượt mẫu.
- Hai chế độ thi dùng «Xem lại» đúng vị trí và kích thước của nút «Nộp bài». Gợi ý ghi số câu còn thiếu. Khi đủ 65 câu, nhấn «Xem lại» hoặc đi tiếp sau câu cuối để vào trang xem lại. Đồng hồ vẫn chạy. Trang này có nút «Nộp bài» và hộp thoại xác nhận cũ. Luyện tập nộp bài từ màn hình câu hỏi.
- «Xem lại tất cả» đi theo bộ lọc, với số câu ghi ngay trên nút. Thanh dưới và dải xem lại cùng hiện vị trí trong lượt, ví dụ «2 / 5». Nút trước/sau đi theo danh sách đã chốt. Qua câu cuối hoặc nhấn «Về trang xem lại» sẽ quay lại khi mọi câu vẫn có đáp án.
- Dải câu tính một câu là đã làm khi có ít nhất một lựa chọn. Với điều kiện trả lời hết mới vào trang xem lại, bộ lọc «Câu chưa làm» hiển thị trạng thái trống.

## Bố cục và kiểm tra

- Dùng lại khung và mã của bản đã duyệt, gồm dải đầu, đồng hồ, thẻ đáp án, dải câu, thanh dưới, biểu tượng SVG và hai bộ màu. Cột đọc và cụm điều hướng dưới rộng tối đa 768 px theo mã app. Mẫu giữ thẻ chữ cái, khoảng đệm dải câu và cử chỉ thu nhỏ theo bản đã duyệt.
- **1280 px** · Dải câu trải hết khung, cột đọc ở giữa. Công cụ có chữ và biểu tượng. Danh sách xem lại dùng cùng bề rộng cột.
- **960 px** · Giữ nhãn đầu trang, thu lề ngoài. Hộp thoại và trang xem lại cuộn phần danh sách độc lập.
- **768 px** · Ẩn dấu hiệu thương hiệu ở dải đầu theo bản cũ. Tìm kiếm và bộ lọc xem lại vẫn cùng hàng.
- **390 px** · Công cụ chỉ dùng biểu tượng. Gợi ý xuống dòng trong cùng hàng cao cố định. 65 vạch giữ một hàng. Vùng cuộn của danh sách và thanh hành động xem lại được thu gọn.
- Đã kiểm tra luồng JavaScript cho cả ba chế độ, khóa/mở xem lại, điều hướng theo bộ lọc, xác nhận nộp, khóa đáp án khi vẽ và đặt lại tình huống mẫu.
- Vòng 3 đã đi qua các câu 4–7 ở hai chế độ thi, bốn khung và hai giao diện trong mô phỏng DOM. Câu 5 được mở rộng để thử xuống dòng. DOM và CSS xác nhận hàng công cụ nằm ngoài phần nội dung thay đổi, ghim ở đầu vùng cuộn và giữ chiều cao ở cả ba chế độ công cụ.
- Quyền điều khiển trình duyệt bị từ chối. Chromium headless dừng vì sandbox và WebKit không tải được trang. Chưa đo tọa độ y trên ảnh dựng hoặc kiểm tra thao tác kéo/chạm thực tế.
- Vòng 4 giảm một nửa khoảng cách trên hàng công cụ còn 20 / 15,5 / 13,5 / 11 px ở các khung 1280 / 960 / 768 / 390 px. CSS giữ hàng cao 48 px và ghim ở đầu vùng cuộn. Chưa kiểm chứng bằng ảnh dựng.
