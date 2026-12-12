/* =========================================================
 *  CẤU HÌNH LEADERBOARD — chỉ cần sửa file này
 * ========================================================= */
window.LEADERBOARD_CONFIG = {
  // ID của Google Sheet: phần nằm giữa /d/ và /edit trong link
  // https://docs.google.com/spreadsheets/d/<<SHEET_ID>>/edit
  // Để trống "" => chạy chế độ DEMO với dữ liệu giả lập.
  SHEET_ID: "1zrgEyd2hAG_eSgyMwmLs8xZoCeQz3wgftAyypnQSh1s",

  // Các bảng thi — mỗi bảng là một TAB (trang tính) trong cùng file Google Sheet.
  //   id    : mã ngắn, dùng trên link (?bang=TH)
  //   label : chữ hiện trên nút chọn bảng
  //   qrTitle: tiêu đề hiện trên cửa sổ mã QR khi đang chọn bảng này
  //   sheet : tên tab, phải gõ CHÍNH XÁC như trong Google Sheet.
  //           (Nếu sai tên, Google sẽ lặng lẽ trả về tab đầu tiên!)
  BOARDS: [
    { id: "TH",   label: "TH",   sheet: "TH",   qrTitle: "Bảng xếp hạng Drone Soccer. Bảng Tiểu học" },
    { id: "THCS", label: "THCS", sheet: "THCS", qrTitle: "Bảng xếp hạng Drone Soccer. Bảng Trung học Cơ sở" },
  ],

  // Chỉ dùng khi BOARDS rỗng: tên tab duy nhất ("" => tab đầu tiên)
  SHEET_NAME: "",

  // (Tuỳ chọn) Link CSV "Xuất bản lên web". Nếu điền, sẽ dùng link này thay cho SHEET_ID.
  CSV_URL: "",

  // Bao nhiêu giây thì lấy dữ liệu mới từ Google Sheet một lần
  REFRESH_SECONDS: 5,

  // Số dòng nhìn thấy cùng lúc ở khung xếp hạng (khung hiện toàn bộ đội, tự cuộn nếu nhiều hơn)
  TOP_N: 16,

  // Tốc độ cuộn hai khung (pixel / giây)
  SCROLL_SPEED: 20,

  // Link công khai của trang web (dùng để tạo mã QR cho điện thoại).
  // Để trống => dùng chính địa chỉ đang mở trên trình duyệt.
  PUBLIC_URL: "",

  // Tiêu đề hiển thị
  TITLE: "BẢNG XẾP HẠNG",
  SUBTITLE: "Drone Soccer",
};
