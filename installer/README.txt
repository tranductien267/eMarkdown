eMarkdown - Markdown viewer / editor (Windows 10/11 x64, offline)
=====================================================================

[日本語]
■ インストール
  1. zip を任意の場所に展開します。
  2. install.bat をダブルクリックします（管理者権限は不要）。
     - %LOCALAPPDATA%\Programs\eMarkdown にコピーされます。
     - .md / .markdown が「プログラムから開く」に登録され、スタートメニューに追加されます。
  3. .md の既定アプリにする（初回のみ・Windows の仕様で手動確認が必要）:
     設定 > アプリ > 既定のアプリ > eMarkdown > .md
     または .md を右クリック > プログラムから開く > eMarkdown > 「常に使う」

■ インストールせずに使う（ポータブル）
  eMarkdown.exe をそのまま実行できます。
  同じフォルダーに portable.txt（空ファイル）を置くと、設定もこのフォルダーの data\ に保存されます。

■ 使い方
  - 開いた直後は「表示モード」（レンダリング結果のみ）。
  - Ctrl+E または右上の「編集」で編集モード（左: Markdown / 右: プレビュー）。
  - ファイルごとにタブ表示。設定 (Ctrl+,) で「ファイルごとに別ウィンドウ」に変更できます。
  - Mermaid（```mermaid）、Graphviz（```dot）、数式（$...$, $$...$$）に対応。
  - エンコード: UTF-8 / UTF-8 BOM / Shift-JIS / UTF-16（自動判定、ステータスバーで変更）。
  - インターネット接続は使用しません。

■ アンインストール
  uninstall.bat を実行します。

■ 必要環境
  Windows 10/11 64bit。Microsoft Edge WebView2 ランタイム（Windows 11 と更新済み Windows 10 には標準搭載）。
  .NET Framework 4.8（Windows 10 1903 以降に標準搭載）。

[Tiếng Việt]
■ Cài đặt
  1. Giải nén zip.
  2. Chạy install.bat (không cần quyền admin). App được copy vào %LOCALAPPDATA%\Programs\eMarkdown,
     đăng ký .md/.markdown và tạo shortcut trong Start menu.
  3. Đặt mặc định cho .md (làm 1 lần, Windows bắt buộc người dùng tự xác nhận):
     Settings > Apps > Default apps > eMarkdown > .md
     hoặc chuột phải tệp .md > Open with > eMarkdown > Always.

■ Dùng không cần cài (portable)
  Chạy trực tiếp eMarkdown.exe. Tạo tệp rỗng portable.txt cạnh exe để lưu cài đặt vào thư mục data\.

■ Sử dụng
  - Mặc định là chế độ Hiển thị. Ctrl+E để chuyển sang chế độ Chỉnh sửa (trái: soạn, phải: kết quả).
  - Mỗi tệp một tab; trong Cài đặt (Ctrl+,) có thể chọn "Mỗi tệp một cửa sổ".
  - Hỗ trợ Mermaid, Graphviz (dot), công thức KaTeX. Không dùng Internet.

■ Gỡ cài đặt
  Chạy uninstall.bat.
