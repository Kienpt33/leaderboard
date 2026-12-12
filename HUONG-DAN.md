# Leaderboard FAnRoC — Hướng dẫn sử dụng

Trang web đọc điểm trực tiếp từ Google Sheet (mặc định 5 giây/lần), tự tính hạng và hiển thị:

- **Khung trái**: tất cả đội, tự cuộn liên tục. Đội vừa đổi điểm được tô cam, có nhãn **MỚI** và ô điểm thay đổi nháy sáng.
- **Khung phải**: **Bảng xếp hạng toàn bộ các đội**, tự cuộn liên tục giống khung trái (mỗi lúc nhìn thấy `TOP_N` dòng); các dòng tự trượt lên/xuống khi đổi hạng, kèm mũi tên ▲/▼ số bậc vừa lên/xuống.
- **Mã QR** (góc phải trên, hoặc phím `Q`): khán giả quét để xem trên điện thoại/máy tính bảng. Link QR mở **chế độ người xem** (`?xem=1`): chỉ có bảng điểm và bảng xếp hạng của đúng bảng đang chiếu, không có nút chọn bảng, toàn màn hình hay QR. Trên điện thoại có 2 tab "Tất cả đội" và "Bảng xếp hạng".
- **Toàn màn hình**: nút ⛶ ở góc phải trên hoặc phím `F`.

## 1. Chuẩn bị Google Sheet

1. Tạo một Google Sheet mới, rồi **File → Import** file `mau-google-sheet.csv` (hoặc tự gõ tiêu đề).
2. Dòng 1 là tiêu đề, đúng các cột sau:

   | A | B | C | D | E | F | G |
   |---|---|---|---|---|---|---|
   | Đội thi | Tên đội | Điểm TV 1 | Điểm TV 2 | Điểm TV 3 | Điểm TV 4 | Điểm tổng |

   - **Đội thi**: số báo danh / mã đội (ví dụ `FR001`). Nên định dạng cột này là *Văn bản thuần tuý* (Format → Number → Plain text).
   - **Điểm tổng**: dùng công thức `=IF(COUNT(C2:F2)=0,"",SUM(C2:F2))` rồi kéo xuống. Nếu bỏ trống cột này, web tự cộng 4 điểm thành viên.
   - Đội chưa có điểm nào thì không được xếp hạng (hiện "–") và đứng cuối.
3. **Chia sẻ**: nút *Share* → *General access* → **Anyone with the link → Viewer**. (Bắt buộc, nếu không web sẽ báo lỗi tải dữ liệu.)
4. Lấy **SHEET_ID** trong link:
   `https://docs.google.com/spreadsheets/d/`**`1AbC...xyz`**`/edit`

### Dùng link "Xuất bản lên web" (pubhtml)

Nếu dùng *File → Share → Publish to web*, điền link vào `CSV_URL` trong `config.js` (link `.../pubhtml` cũng được, web tự đổi sang `.../pub?output=csv`).

Link xuất bản phải mở được **khi chưa đăng nhập** (thử mở bằng tab ẩn danh). Nếu nó bắt đăng nhập — thường gặp với tài khoản trường/công ty như `@fpt.edu.vn` — thì:

1. *Publish to web* → mở **Published content & settings** → **bỏ tick** "Restrict access to <tên tổ chức>" (nếu có) → Publish lại.
2. Nếu không có lựa chọn đó (quản trị viên chặn chia sẻ ra ngoài), hãy tạo sheet bằng một **tài khoản Gmail cá nhân** rồi xuất bản lại.

Lưu ý: link xuất bản được Google làm mới chậm hơn (có thể 1–5 phút). Muốn cập nhật gần như tức thì, dùng cách `SHEET_ID` ở trên (chia sẻ "Anyone with the link → Viewer").

### Bảng Tiểu học / THCS

Mỗi bảng là **một tab** trong cùng file Google Sheet, cùng cấu trúc cột như trên. Mặc định web tìm 2 tab tên **`TH`** và **`THCS`** (đổi trong `BOARDS` ở `config.js`).

⚠️ Tên tab phải gõ **chính xác** (kể cả hoa/thường, dấu cách). Nếu sai tên, Google **không báo lỗi** mà trả về tab đầu tiên — khi đó cả 2 bảng sẽ hiện cùng một dữ liệu.

Trên web: bấm nút **TH / THCS** ở góc phải trên, hoặc nhấn phím **1 / 2**. Link và mã QR tự kèm bảng đang chọn (`?bang=TH`, `?bang=THCS`), nên có thể mở 2 màn hình, mỗi màn một bảng.

## 2. Cấu hình web

Mở `config.js`, điền:

```js
SHEET_ID: "1AbC...xyz",
SHEET_NAME: "Sheet1",   // đúng tên tab chứa điểm
```

Các tuỳ chọn khác: `REFRESH_SECONDS`, `TOP_N`, `SCROLL_SPEED`, `TITLE`, `SUBTITLE`, `PUBLIC_URL`.

Không cần sửa file cũng được, chỉ cần thêm vào link: `index.html?sheet=1AbC...xyz&tab=Sheet1`.
Để trống `SHEET_ID` → chạy chế độ **DEMO** với dữ liệu giả lập (hoặc thêm `?demo=1`).

## 3. Chạy

**Trên máy chiếu (cùng máy tính):**

```bash
cd leaderboard
python3 -m http.server 8080
```

Mở `http://localhost:8080`, bấm F11 để toàn màn hình.

**Để điện thoại quét QR được**, trang phải có link mà điện thoại truy cập được:

- *Cách nhanh, cùng Wi-Fi*: chạy lệnh trên, tìm IP máy tính (macOS: `ipconfig getifaddr en0`), điền `PUBLIC_URL: "http://192.168.x.x:8080"` trong `config.js`.
- *Cách ổn định, qua Internet*: đưa cả thư mục lên hosting tĩnh miễn phí (GitHub Pages, Netlify Drop, Cloudflare Pages…), rồi điền link đó vào `PUBLIC_URL`.

Cũng có thể sửa link trực tiếp trong cửa sổ QR (phím `Q`) — mã QR đổi theo ngay.

## 4. Quy tắc xếp hạng

- Sắp theo **Điểm tổng** giảm dần.
- Bằng điểm tổng thì xét **tiêu chí phụ**: đội có **thành viên đạt điểm cao nhất** xếp trước (nếu vẫn bằng thì so tiếp điểm thành viên cao thứ hai, thứ ba…).
- Chỉ **đồng hạng** (1, 1, 3…) khi cả điểm tổng lẫn điểm các thành viên đều giống nhau; khi đó thứ tự hiển thị theo mã đội.
- Khung xếp hạng hiện toàn bộ các đội theo thứ tự trên (đội chưa có điểm xếp cuối, hạng "–").

## Các file

| File | Vai trò |
|---|---|
| `index.html` | Khung trang |
| `style.css` | Giao diện (tone theo fanroc.vn) |
| `app.js` | Đọc sheet, xếp hạng, cuộn, hiệu ứng, QR |
| `config.js` | Cấu hình |
| `mau-google-sheet.csv` | File mẫu để import vào Google Sheet |
