# eMarkdown

[English](README.md) | [日本語](README.ja.md) | **Tiếng Việt**

eMarkdown là trình xem và soạn Markdown cho Windows 10/11 x64. App nhẹ, chạy hoàn toàn **offline**, có hai chế độ: **Hiển thị** (mặc định) và **Chỉnh sửa** (chia đôi màn hình). Hỗ trợ Mermaid, Graphviz, KaTeX, Shift-JIS, giao diện 日本語 / Tiếng Việt / English.

<!-- Ảnh chụp màn hình: bỏ comment dòng dưới sau khi thêm file docs/screenshot.png -->
<!-- ![eMarkdown](docs/screenshot.png) -->

**Tải về:** bản build sẵn (zip) ở trang [Releases](../../releases). Giải nén rồi chạy `install.bat`, hoặc chạy thẳng `eMarkdown.exe`.

- **Phần vỏ:** C# WinForms, .NET Framework 4.8, có sẵn trong Windows.
- **Hiển thị:** WebView2, có sẵn trong Windows 10/11.
- **Giao diện:** HTML/JS, được đóng gói sẵn vào thư mục `web\`. App không tải gì từ Internet.

---

## 1. Chuẩn bị máy build (làm 1 lần)

| Công cụ | Phiên bản | Ghi chú |
|---|---|---|
| Node.js | 20 LTS trở lên | Dùng để đóng gói JS (esbuild, mermaid, CodeMirror…) |
| .NET SDK | 8 trở lên | Dùng để build `eMarkdown.exe` (target .NET Framework 4.8) |

- Máy build cần Internet **lần đầu**, để `npm install` và NuGet tải thư viện. Từ lần sau có thể build offline vì `node_modules` và cache NuGet đã có.
- **Không cần** Visual Studio, Rust hay .NET Framework Developer Pack. Gói `Microsoft.NETFramework.ReferenceAssemblies` đã lo phần này.

## 2. Build

```bat
build.bat            :: build bình thường
build.bat clean      :: xóa node_modules / build / dist rồi build lại từ đầu
build.bat nopause    :: không dừng ở cuối (chạy tự động)
```

Script chạy 4 bước:
1. `npm install`
2. `node scripts\check-i18n.mjs` (kiểm tra bản dịch), rồi `node scripts\build-web.mjs`
3. `dotnet build`
4. Gom file và nén zip.

**Phiên bản** chỉ khai báo ở một chỗ: trường `version` trong `package.json`. `build.bat` tự đọc và truyền vào exe lẫn tên file zip.

**Kết quả:**

```
dist\eMarkdown\                    ← thư mục app (chạy được ngay, portable)
dist\eMarkdown_x64_v1.0.0.zip      ← gói để phân phối
```

**Chạy thử ngay:** `dist\eMarkdown\eMarkdown.exe dist\eMarkdown\samples\sample.md`

**Debug giao diện:** chạy `eMarkdown.exe --devtools`, rồi bấm `Ctrl+Shift+I` để mở DevTools.

## 3. Cài đặt trên máy người dùng

1. Giải nén zip.
2. Chạy `install.bat`. Không cần quyền admin. Script sẽ:
   - Copy app vào `%LOCALAPPDATA%\Programs\eMarkdown`.
   - Đăng ký `.md` / `.markdown` vào HKCU.
   - Tạo shortcut trong Start menu.
3. **Đặt mặc định cho .md (1 lần):** Windows 10/11 không cho app tự ép làm mặc định. Người dùng chọn **Settings > Apps > Default apps > eMarkdown**, hoặc chuột phải file .md > **Open with > eMarkdown > Always**. Trong app cũng có menu **Help > Set as default app for .md** để mở sẵn trang này.

Gỡ cài đặt bằng `uninstall.bat`.

> **Máy không có WebView2** (Win 10 cũ, offline): tải *Evergreen Standalone Installer x64* của Microsoft, đặt vào `redist\MicrosoftEdgeWebView2RuntimeInstallerX64.exe` rồi build lại. `build.bat` sẽ đưa nó vào zip, và `install.bat` sẽ tự cài nếu máy thiếu WebView2.

## 4. Chức năng

| Nhóm | Nội dung |
|---|---|
| Chế độ | Hiển thị (mặc định) / Chỉnh sửa chia đôi (`Ctrl+E`), cuộn đồng bộ, kéo thanh chia (double-click để về 50%) |
| Tab | Mỗi file một tab, kéo thả để đổi thứ tự, click giữa để đóng, menu chuột phải. Settings có tùy chọn **mỗi file một cửa sổ** |
| File | Mới, Mở, Lưu, Lưu thành, Lưu tất cả, File gần đây, Tải lại, Mở lại với encoding, In / Save as PDF, kéo thả file vào cửa sổ, tự tải lại khi file bị sửa bên ngoài, hỏi lưu khi đóng |
| Edit (như メモ帳) | Undo/Redo, Cut/Copy/Paste/Delete, Tìm (`Ctrl+F`), Tìm tiếp (`F3`/`Shift+F3`), Thay thế (`Ctrl+H`, có regex), Đi tới dòng (`Ctrl+G`), Chọn tất cả, Chèn ngày giờ (`F5`) |
| Format / View | Word wrap, Font (hộp thoại font của Windows), Zoom (`Ctrl +/-/0`, `Ctrl+wheel`), Status bar, Số dòng, Theme sáng/tối/theo hệ thống, Toàn màn hình (`F11`) |
| Encoding | Tự nhận UTF-8 / UTF-8 BOM / **Shift-JIS** / UTF-16. Đổi encoding và kiểu xuống dòng (CRLF/LF/CR) ở status bar. Cảnh báo khi ký tự không lưu được bằng Shift-JIS |
| Render | GFM (bảng, task list, footnote, autolink), GitHub alerts (`> [!NOTE]`), highlight code, nút Copy code |
| Biểu đồ | **Mermaid** (flowchart, sequence, gantt, class, ER, state, pie, mindmap, timeline…), **Graphviz** (` ```dot `), **KaTeX** (`$..$`, `$$..$$`, ` ```math `) |
| Ảnh | Đường dẫn tương đối hoặc tuyệt đối tới ảnh trên máy được hiển thị (đọc qua host nội bộ, không ra mạng) |
| Ngôn ngữ UI | 日本語 / Tiếng Việt / English: mặc định theo Windows, đổi bất cứ lúc nào ở **Xem > Ngôn ngữ** hoặc Settings, không cần khởi động lại. Thông báo của chính app cũng được dịch (nút Yes/No theo ngôn ngữ Windows) |
| Bảo mật | CSP chặn mọi kết nối mạng, DOMPurify lọc HTML, link ngoài phải xác nhận trước khi mở bằng trình duyệt |

## 5. Tối ưu tốc độ

- **Lúc khởi động** chỉ nạp markdown-it và DOMPurify.
- **Nạp khi cần:**
  - CodeMirror: khi vào chế độ Chỉnh sửa.
  - Mermaid: khi file có biểu đồ mermaid.
  - Graphviz: khi file có biểu đồ dot.
  - KaTeX: khi file có công thức.
  - highlight.js: khi file có code block.
- Biểu đồ được cache. Khi đang gõ, biểu đồ cũ vẫn được giữ cho tới khi vẽ xong cái mới, nên màn hình không bị nhảy.
- Một tiến trình duy nhất, nên khi mở file thứ hai, tab sẽ mở rất nhanh. Các cửa sổ dùng chung một WebView2 environment.

## 6. Cấu trúc dự án

```
eMarkdown/
├─ build.bat                 ← build + đóng gói zip (version lấy từ package.json)
├─ package.json              ← thư viện JS
├─ scripts/build-web.mjs     ← esbuild bundle + copy KaTeX + THIRD-PARTY-NOTICES
├─ scripts/check-i18n.mjs    ← báo lỗi build nếu thiếu bản dịch
├─ app/                      ← C# (.NET Framework 4.8, WinForms + WebView2)
│  ├─ Program.cs             ← entry, single instance, --register/--unregister
│  ├─ Ipc.cs                 ← named pipe: chuyển file sang tiến trình đang chạy
│  ├─ AppHost.cs             ← quản lý cửa sổ, settings, WebView2 environment
│  ├─ MainForm.cs            ← 1 cửa sổ = 1 WebView2, xử lý lệnh từ JS (RPC)
│  ├─ FileService.cs         ← đọc/ghi, nhận dạng encoding & xuống dòng, lưu an toàn
│  ├─ FileWatch.cs           ← phát hiện file bị sửa bên ngoài
│  ├─ FileAssoc.cs           ← đăng ký .md trong HKCU
│  ├─ Strings.cs             ← chữ ja/vi/en cho hộp thoại của chính app
│  └─ Json.cs, app.ico, app.manifest, eMarkdown.csproj
├─ src/                      ← JS giao diện
│  ├─ main.js                ← điều khiển: tab, chế độ, file, menu, phím tắt
│  ├─ editor.js              ← CodeMirror 6 (lazy)
│  ├─ markdown.js            ← markdown-it + plugin (task, math, alert, data-line)
│  ├─ diagrams.js            ← Mermaid / Graphviz / KaTeX (lazy + cache)
│  ├─ preview.js, findbar.js, ui.js, i18n.js, settings.js, bridge.js
├─ web/                      ← index.html, css, icon
├─ installer/                ← install.bat, uninstall.bat, README.txt (đưa vào zip)
└─ samples/sample.md         ← file test đủ loại biểu đồ
```

**Dữ liệu người dùng:**
- Settings: `%APPDATA%\eMarkdown\settings.json`
- Cache WebView2: `%LOCALAPPDATA%\eMarkdown\WebView2`
- Nếu đặt `portable.txt` cạnh exe, cả hai sẽ nằm trong `data\` cạnh exe.

## 7. Checklist test sau khi build

- [ ] Double-click `sample.md`: mở ở chế độ Hiển thị, tất cả biểu đồ Mermaid, dot và công thức đều hiện.
- [ ] `Ctrl+E`: chia đôi màn hình, gõ thì preview cập nhật, cuộn hai bên đồng bộ.
- [ ] Mở file thứ hai bằng double-click: thành tab mới trong cửa sổ đang mở. Đổi Settings sang "mỗi file một cửa sổ" thì mở cửa sổ mới.
- [ ] File Shift-JIS hiển thị đúng. Lưu lại vẫn là Shift-JIS. Thêm ký tự tiếng Việt rồi lưu thì có cảnh báo.
- [ ] Sửa file bằng chương trình khác: app tự tải lại, hoặc hỏi nếu đang có thay đổi chưa lưu.
- [ ] Đóng cửa sổ khi chưa lưu: có hỏi lưu.
- [ ] **Rút mạng rồi chạy:** mọi thứ vẫn hiển thị đầy đủ.
- [ ] `install.bat` / `uninstall.bat` chạy được bằng user thường.

## 8. Xử lý lỗi build thường gặp

| Lỗi | Cách xử lý |
|---|---|
| `npm install` lỗi mạng / proxy công ty | Cấu hình proxy: `npm config set proxy http://...` và `https-proxy`, rồi chạy lại |
| NuGet không tìm thấy `Microsoft.Web.WebView2 1.0.2792.45` | Sửa `Version` trong `app\eMarkdown.csproj` thành bản có trên nuget.org (1.0.x bất kỳ từ 1.0.1661 trở lên) |
| App mở ra màn hình trắng | Chạy `eMarkdown.exe --devtools`, bấm `Ctrl+Shift+I`, xem tab Console rồi gửi lỗi |
| Báo thiếu WebView2 Runtime | Cài *WebView2 Evergreen Runtime* (xem mục 3) |

## License

[MIT](LICENSE). Thư viện bên thứ ba được liệt kê trong `THIRD-PARTY-NOTICES.txt`, file này được tạo tự động khi build và đi kèm trong zip.
