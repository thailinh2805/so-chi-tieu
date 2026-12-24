# Sổ chi tiêu sinh viên

App web ghi thu chi cho sinh viên, dùng trên điện thoại và máy tính. App hỏi vài câu lúc đầu để lập kế hoạch, rồi cho biết còn tiêu được bao nhiêu mỗi ngày, mỗi tuần, mỗi tháng.

- **Ngày:** ăn uống, gửi xe
- **Tuần:** xăng, cộng các khoản ngày
- **Tháng:** gói cước, mua lặt vặt, cộng các khoản ngày và tuần

Không cần cài đặt, không có máy chủ riêng, chạy được cả khi mất mạng.

## Đưa lên mạng bằng GitHub Pages

1. Mở kho này trên GitHub, vào **Settings**, chọn **Pages**.
2. Mục **Source** chọn **Deploy from a branch**, nhánh **main**, thư mục **/ (root)**, rồi bấm **Save**.
3. Đợi vài phút, app có ở `https://<ten-github>.github.io/<ten-kho>/`.

## Cài lên điện thoại

- **Android (Chrome):** menu ba chấm, chọn **Thêm vào màn hình chính**.
- **iPhone (Safari):** nút **Chia sẻ**, chọn **Thêm vào MH chính**. Hãy thêm ra màn hình chính trước rồi mới nhập dữ liệu, vì app trên màn hình chính và Safari lưu riêng.

## Dữ liệu nằm ở đâu

Dữ liệu lưu trong trình duyệt của từng máy. Kho này chỉ chứa mã nguồn, không chứa số liệu của ai.

Muốn hai máy thấy cùng một sổ, vào **Thiết lập**, mục **Đồng bộ điện thoại và máy tính**:

1. Tạo một kho **Private** khác, chỉ để chứa dữ liệu. App từ chối kho công khai.
2. Tạo [fine-grained token](https://github.com/settings/personal-access-tokens/new) chỉ cho kho đó, quyền **Contents: Read and write**.
3. Điền tên kho và mã vào app. Làm tương tự trên máy còn lại.

Mã truy cập lưu trong trình duyệt và chỉ gửi tới `api.github.com`. Các trang khác cùng địa chỉ `<ten-github>.github.io` cũng đọc được phần lưu này, nên chỉ cấp cho mã quyền vào đúng kho dữ liệu. Mất máy thì xóa mã trong phần cài đặt GitHub.

## Mã PIN

App hỏi mã 4 số mỗi lần mở, và khi quay lại sau hơn 1 phút. Mỗi máy có mã riêng. Nhập sai 5 lần phải chờ, càng sai càng lâu. Đổi hoặc tắt trong **Thiết lập**.

Mã PIN ngăn người cầm máy mở app ra xem. Nó không mã hóa dữ liệu trong trình duyệt, nên người rành kỹ thuật dùng được máy đã mở khóa vẫn có thể đọc. Quên mã thì phải xóa sổ trên máy đó rồi nhập lại từ file sao lưu hoặc đồng bộ.

## Các file

| File | Việc |
|---|---|
| `index.html`, `app.css`, `app.js` | Giao diện và toàn bộ logic, không dùng thư viện |
| `sw.js` | Cho app chạy khi mất mạng |
| `manifest.webmanifest`, `icon-*.png` | Để cài lên màn hình chính |

Chạy thử trên máy: mở thư mục bằng một máy chủ tĩnh bất kỳ, ví dụ `python -m http.server`.
