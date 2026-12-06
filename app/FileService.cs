using System;
using System.Collections.Generic;
using System.IO;
using System.Text;

namespace EMarkdown
{
    internal sealed class EncodingLossException : Exception
    {
        public EncodingLossException(string enc) : base("Some characters cannot be represented in " + enc) { }
    }

    internal sealed class FileTooLargeException : IOException
    {
        public FileTooLargeException() : base("File is too large (> 64 MB).") { }
    }

    /// <summary>Reading/writing text files with encoding + line ending detection (UTF-8, UTF-8 BOM, Shift-JIS, UTF-16).</summary>
    internal static class FileService
    {
        public const long MaxFileSize = 64L * 1024 * 1024;

        /// <summary>Error code sent to the UI so it can show a translated message (err.<code> in src/i18n.js).</summary>
        public static string ErrorCode(Exception ex)
        {
            if (ex is EncodingLossException) return "encodingLoss";
            if (ex is FileTooLargeException) return "tooLarge";
            if (ex is UnauthorizedAccessException) return "access";
            if (ex is FileNotFoundException || ex is DirectoryNotFoundException) return "notFound";
            if (ex is IOException)
            {
                int win32 = ex.HResult & 0xFFFF;
                if (win32 == 32 || win32 == 33) return "locked"; // ERROR_SHARING_VIOLATION / ERROR_LOCK_VIOLATION
            }
            return "error";
        }

        public static Dictionary<string, object> Read(string path, string forcedEncoding)
        {
            byte[] bytes;
            using (var fs = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
            {
                if (fs.Length > MaxFileSize) throw new FileTooLargeException();
                bytes = new byte[fs.Length];
                int read = 0;
                while (read < bytes.Length)
                {
                    int n = fs.Read(bytes, read, bytes.Length - read);
                    if (n <= 0) break;
                    read += n;
                }
            }

            string enc, text;
            if (!string.IsNullOrEmpty(forcedEncoding)) { enc = forcedEncoding; text = Decode(bytes, enc); }
            else Detect(bytes, out enc, out text);

            string eol = DetectEol(text);
            return new Dictionary<string, object>
            {
                { "path", path },
                { "name", Path.GetFileName(path) },
                { "text", text },
                { "encoding", enc },
                { "eol", eol },
                { "mtime", MTime(path) }
            };
        }

        private static void Detect(byte[] b, out string enc, out string text)
        {
            if (b.Length >= 3 && b[0] == 0xEF && b[1] == 0xBB && b[2] == 0xBF)
            { enc = "utf-8-bom"; text = new UTF8Encoding(false).GetString(b, 3, b.Length - 3); return; }
            if (b.Length >= 2 && b[0] == 0xFF && b[1] == 0xFE)
            { enc = "utf-16le"; text = Encoding.Unicode.GetString(b, 2, b.Length - 2); return; }
            if (b.Length >= 2 && b[0] == 0xFE && b[1] == 0xFF)
            { enc = "utf-16be"; text = Encoding.BigEndianUnicode.GetString(b, 2, b.Length - 2); return; }
            try
            {
                text = new UTF8Encoding(false, true).GetString(b); // strict: throws on invalid UTF-8
                enc = "utf-8";
            }
            catch (DecoderFallbackException)
            {
                text = Encoding.GetEncoding(932).GetString(b);
                enc = "shift_jis";
            }
        }

        private static string Decode(byte[] b, string enc)
        {
            switch (enc)
            {
                case "utf-8":
                case "utf-8-bom":
                    if (b.Length >= 3 && b[0] == 0xEF && b[1] == 0xBB && b[2] == 0xBF)
                        return new UTF8Encoding(false).GetString(b, 3, b.Length - 3);
                    return new UTF8Encoding(false).GetString(b);
                case "shift_jis":
                    return Encoding.GetEncoding(932).GetString(b);
                case "utf-16le":
                    if (b.Length >= 2 && b[0] == 0xFF && b[1] == 0xFE) return Encoding.Unicode.GetString(b, 2, b.Length - 2);
                    return Encoding.Unicode.GetString(b);
                case "utf-16be":
                    if (b.Length >= 2 && b[0] == 0xFE && b[1] == 0xFF) return Encoding.BigEndianUnicode.GetString(b, 2, b.Length - 2);
                    return Encoding.BigEndianUnicode.GetString(b);
                default:
                    throw new ArgumentException("Unknown encoding: " + enc);
            }
        }

        private static string DetectEol(string text)
        {
            int crlf = text.IndexOf("\r\n", StringComparison.Ordinal);
            int lf = text.IndexOf('\n');
            if (crlf >= 0 && crlf <= lf) return "CRLF";
            if (lf >= 0) return "LF";
            if (text.IndexOf('\r') >= 0) return "CR";
            return null; // unknown (single line) -> UI uses its default
        }

        public static Dictionary<string, object> Write(string path, string text, string enc, string eol)
        {
            text = (text ?? "").Replace("\r\n", "\n").Replace('\r', '\n');
            if (eol == "CRLF") text = text.Replace("\n", "\r\n");
            else if (eol == "CR") text = text.Replace('\n', '\r');

            byte[] body, bom = new byte[0];
            switch (enc)
            {
                case "utf-8-bom":
                    bom = new byte[] { 0xEF, 0xBB, 0xBF };
                    body = new UTF8Encoding(false).GetBytes(text);
                    break;
                case "shift_jis":
                    try
                    {
                        var sjis = Encoding.GetEncoding(932, EncoderFallback.ExceptionFallback, DecoderFallback.ReplacementFallback);
                        body = sjis.GetBytes(text);
                    }
                    catch (EncoderFallbackException) { throw new EncodingLossException("Shift-JIS"); }
                    break;
                case "utf-16le":
                    bom = new byte[] { 0xFF, 0xFE };
                    body = Encoding.Unicode.GetBytes(text);
                    break;
                case "utf-16be":
                    bom = new byte[] { 0xFE, 0xFF };
                    body = Encoding.BigEndianUnicode.GetBytes(text);
                    break;
                default:
                    enc = "utf-8";
                    body = new UTF8Encoding(false).GetBytes(text);
                    break;
            }

            string dir = Path.GetDirectoryName(path);
            if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);

            // Safe save: write a temp file first, then replace the original (keeps the original if writing fails).
            string tmp = path + ".emd-tmp";
            bool replaced = false;
            try
            {
                using (var fs = new FileStream(tmp, FileMode.Create, FileAccess.Write, FileShare.None))
                {
                    fs.Write(bom, 0, bom.Length);
                    fs.Write(body, 0, body.Length);
                    fs.Flush(true);
                }
                if (File.Exists(path)) File.Replace(tmp, path, null, true);
                else File.Move(tmp, path);
                replaced = true;
            }
            catch (Exception)
            {
                // e.g. network share / special filesystem: fall back to a direct overwrite
                try { if (File.Exists(tmp)) File.Delete(tmp); } catch { }
                if (!replaced)
                {
                    using (var fs = new FileStream(path, FileMode.Create, FileAccess.Write, FileShare.Read))
                    {
                        fs.Write(bom, 0, bom.Length);
                        fs.Write(body, 0, body.Length);
                    }
                }
            }

            return new Dictionary<string, object>
            {
                { "path", path },
                { "name", Path.GetFileName(path) },
                { "encoding", enc },
                { "mtime", MTime(path) }
            };
        }

        public static double MTime(string path)
        {
            try { return (File.GetLastWriteTimeUtc(path) - new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalMilliseconds; }
            catch { return 0; }
        }
    }
}
