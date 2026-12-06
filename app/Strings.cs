using System.Collections.Generic;
using System.Globalization;

namespace EMarkdown
{
    /// <summary>
    /// UI strings shown by the C# host itself (message boxes that can appear before or
    /// without the web UI). Everything else is translated in src/i18n.js.
    /// The language follows the "lang" setting; "auto" follows the Windows UI language,
    /// the same rule as resolveLang() in src/i18n.js.
    /// </summary>
    internal static class Strings
    {
        /// <summary>"auto", "ja", "vi" or "en" (set from settings.json).</summary>
        public static string Pref = "auto";

        private static readonly Dictionary<string, Dictionary<string, string>> S =
            new Dictionary<string, Dictionary<string, string>>
        {
            { "ja", new Dictionary<string, string>
            {
                { "webMissing", "eMarkdown.exe と同じ場所に 'web' フォルダーがありません。\r\n{0}" },
                { "wv2NotFound", "Microsoft Edge WebView2 ランタイムが見つかりません。\r\nWebView2 ランタイム (Evergreen) をインストールしてから、eMarkdown を再起動してください。" },
                { "wv2Failed", "WebView2 を起動できませんでした:\r\n{0}" },
                { "engineCrashed", "表示エンジンが予期せず停止しました。ウィンドウを再読み込みします。\r\n保存していない変更は失われる可能性があります。" },
                { "notResponding", "ウィンドウが応答していません。強制的に閉じますか?\r\n保存していない変更は失われます。" },
                { "registerFailed", ".md ファイルの関連付けを登録できませんでした:\r\n{0}" },
                { "unregisterFailed", ".md ファイルの関連付けを解除できませんでした:\r\n{0}" },
            } },
            { "vi", new Dictionary<string, string>
            {
                { "webMissing", "Không tìm thấy thư mục 'web' cạnh eMarkdown.exe.\r\n{0}" },
                { "wv2NotFound", "Không tìm thấy Microsoft Edge WebView2 Runtime.\r\nHãy cài WebView2 Runtime (Evergreen) rồi khởi động lại eMarkdown." },
                { "wv2Failed", "Không khởi động được WebView2:\r\n{0}" },
                { "engineCrashed", "Bộ hiển thị bị dừng đột ngột. Cửa sổ sẽ được tải lại.\r\nCác thay đổi chưa lưu có thể bị mất." },
                { "notResponding", "Cửa sổ không phản hồi. Vẫn đóng?\r\nCác thay đổi chưa lưu sẽ bị mất." },
                { "registerFailed", "Không đăng ký được kiểu tệp .md:\r\n{0}" },
                { "unregisterFailed", "Không gỡ được đăng ký kiểu tệp .md:\r\n{0}" },
            } },
            { "en", new Dictionary<string, string>
            {
                { "webMissing", "The 'web' folder is missing next to eMarkdown.exe.\r\n{0}" },
                { "wv2NotFound", "Microsoft Edge WebView2 Runtime was not found.\r\nPlease install the WebView2 Runtime (Evergreen) and start eMarkdown again." },
                { "wv2Failed", "Failed to start WebView2:\r\n{0}" },
                { "engineCrashed", "The display engine stopped unexpectedly. The window will be reloaded.\r\nUnsaved changes may be lost." },
                { "notResponding", "The window is not responding. Close anyway?\r\nUnsaved changes will be lost." },
                { "registerFailed", "Could not register the .md file type:\r\n{0}" },
                { "unregisterFailed", "Could not remove the .md file type registration:\r\n{0}" },
            } },
        };

        public static string Lang
        {
            get
            {
                if (Pref != null && S.ContainsKey(Pref)) return Pref;
                string n = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName;
                return n == "vi" || n == "ja" ? n : "en";
            }
        }

        public static string Get(string key, params object[] args)
        {
            string s;
            if (!S[Lang].TryGetValue(key, out s) && !S["en"].TryGetValue(key, out s)) s = key;
            return args.Length > 0 ? string.Format(CultureInfo.InvariantCulture, s, args) : s;
        }

        /// <summary>The message in the current language, followed by the English text when they differ.
        /// For errors a user may need to search for or report.</summary>
        public static string GetWithEnglish(string key, params object[] args)
        {
            string s = Get(key, args);
            if (Lang == "en") return s;
            string en;
            if (!S["en"].TryGetValue(key, out en)) return s;
            return s + "\r\n\r\n" + (args.Length > 0 ? string.Format(CultureInfo.InvariantCulture, en, args) : en);
        }
    }
}
