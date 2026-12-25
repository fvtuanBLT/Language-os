# Hướng dẫn cài đặt Language OS

Language OS là app Android, bạn tự build miễn phí bằng dịch vụ build trên mây của Expo. Không cần biết code, chỉ cần copy lệnh. Lần đầu mất khoảng 30–60 phút, phần lớn là ngồi chờ build.

> English: [SETUP.md](SETUP.md)
>
> Dự án do [@fvtuanBLT](https://github.com/fvtuanBLT) cùng **Claude** (AI của Anthropic, làm việc qua Claude Code) xây dựng: chủ dự án quyết định làm gì và thử từng thay đổi trên điện thoại thật, Claude viết phần lớn code, test và tài liệu.

## Cần chuẩn bị

- Máy tính Windows, macOS hoặc Linux
- Điện thoại Android
- Cài [Node.js bản LTS](https://nodejs.org) và [Git](https://git-scm.com/downloads)
- Tài khoản [Expo](https://expo.dev/signup) (miễn phí)
- [Gemini API key](https://aistudio.google.com/apikey) (miễn phí, đăng nhập bằng tài khoản Google)

## 1. Tải code về

Mở Terminal (Windows: PowerShell) rồi chạy:

```bash
git clone https://github.com/fvtuanBLT/language-os.git
cd language-os
npm install
```

## 2. Kết nối tài khoản Expo

```bash
npx eas-cli@latest login
npx eas-cli@latest init
```

Lệnh `eas init` tạo một project trên tài khoản Expo của bạn và in ra **project ID** (cũng xem được trên trang project ở expo.dev). App dùng cấu hình động nên lệnh không tự ghi ID vào được. Bạn tạo file `eas.local.json` nằm cạnh `package.json`, với nội dung:

```json
{
  "owner": "ten-dang-nhap-expo-cua-ban",
  "projectId": "project-id-vua-in-ra"
}
```

File này không bao giờ bị đưa lên GitHub, nên tài khoản của bạn được giữ kín.

Bật tính năng cập nhật qua mạng (chỉ cần làm một lần):

```bash
npx eas-cli@latest update:configure --platform android
```

Nếu lệnh này tự sửa `app.json` (thêm `updates` / `runtimeVersion`), hãy hoàn tác các thay đổi đó, vì `app.config.js` đã tự lấy từ `eas.local.json`.

## 3. Build file APK

```bash
npx eas-cli@latest build -p android --profile preview
```

Khi được hỏi có tạo Android keystore mới không, chọn **Yes**. Hàng chờ build miễn phí có thể mất từ vài phút tới một tiếng. Build xong, bạn sẽ nhận được một đường link và mã QR.

## 4. Cài lên điện thoại

1. Mở link hoặc quét mã QR bằng điện thoại, tải file `.apk` về.
2. Khi Android hỏi, cho phép trình duyệt "Cài ứng dụng không rõ nguồn gốc".
3. Mở app **Language OS**.

## 5. Lần đầu sử dụng

1. Vào **Settings** → dán Gemini API key → bấm **Check key**. App phải báo "✓ Key works."
2. Chọn **I'm learning** (ngôn ngữ muốn học) và **Explain in** (ngôn ngữ của bạn, ví dụ Vietnamese).
3. Vào **Talk**, chạm vào vòng tròn, cho phép dùng micro, rồi bắt đầu nói.

Mẹo: khi dùng loa ngoài, micro tự tắt lúc tutor đang nói để tránh vọng tiếng. Khi đeo tai nghe, bật **Headphones mode** để có thể ngắt lời tutor bất cứ lúc nào.

## Cập nhật app

Sau khi sửa code hoặc kéo code mới về, đẩy cập nhật lên app đã cài mà không cần cài lại:

```bash
npx eas-cli@latest update --channel preview --platform android --environment preview --message "update"
```

Trên Windows có thể chạy luôn `publish.cmd`. Sau đó tắt hẳn app rồi mở lại để nhận bản mới.

Nếu thay đổi phần native (thêm thư viện native, sửa `app.json` hoặc các script trong `package.json`), bạn phải build lại APK theo bước 3.

## iPhone / iPad (bản web, miễn phí, không hết hạn)

Không cần tài khoản Apple Developer, không cần Mac. Chạy được từ iOS 15 (cả iPhone 8).

**Người cài đặt (máy tính, đã làm xong bước 2):** chạy `publish-web.cmd`. Lệnh sẽ build bản web, đưa lên EAS Hosting (miễn phí) rồi in ra một đường link `https://….expo.app`.

**Người dùng iPhone / iPad:**
1. Mở link đó bằng **Safari**. Phải là Safari, không dùng Chrome.
2. Bấm nút **Chia sẻ** (ô vuông có mũi tên) → **Thêm vào MH chính** → **Thêm**.
3. Mở **Language OS** từ màn hình chính, không mở từ Safari. Vào **Settings**, dán Gemini key, chọn ngôn ngữ.
4. Lần đầu bấm nói, cho phép dùng micro.

Lưu ý:
- Dữ liệu nằm trong app trên màn hình chính của từng máy. iPhone và iPad không tự đồng bộ với nhau; dùng **Back up / Restore** để chuyển.
- Đừng xoá dữ liệu Safari của trang này, vì sẽ mất từ vựng đã lưu.
- Mỗi lần chạy `publish-web.cmd`, người dùng chỉ cần đóng app rồi mở lại là có bản mới.

## Gặp lỗi?

| Hiện tượng | Cách xử lý |
|---|---|
| Kẹt ở "Connecting…", hoặc Check key báo Gemini phản hồi quá lâu | Điện thoại không tới được máy chủ `generativelanguage.googleapis.com`. Thử chuyển sang 4G thay Wi-Fi, đặt DNS riêng (Private DNS) về Tự động, tắt VPN và app chặn quảng cáo, kiểm tra app có được phép dùng mạng không. |
| "Invalid Gemini API key" | Tạo key mới ở aistudio.google.com/apikey rồi dán lại. |
| Hết lượt miễn phí | Bản miễn phí giới hạn theo phút và theo ngày. App tự chuyển sang model Live miễn phí khác; nếu vẫn hết thì chờ một lúc. |
| Micro không hoạt động | Cài đặt điện thoại → Ứng dụng → Language OS → Quyền → Micro → Cho phép. |
| Cài lại app thì mất dữ liệu | Dữ liệu chỉ nằm trên điện thoại. Nên vào Settings → **Back up** thường xuyên. |
