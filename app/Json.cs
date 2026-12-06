using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Web.Script.Serialization;

namespace EMarkdown
{
    internal static class Json
    {
        private static readonly JavaScriptSerializer S = new JavaScriptSerializer { MaxJsonLength = int.MaxValue, RecursionLimit = 64 };

        public static string Serialize(object o) { return S.Serialize(o); }

        public static Dictionary<string, object> Parse(string json)
        {
            if (string.IsNullOrWhiteSpace(json)) return null;
            return S.DeserializeObject(json) as Dictionary<string, object>;
        }

        public static string Str(Dictionary<string, object> d, string key, string def = null)
        {
            object v;
            if (d != null && d.TryGetValue(key, out v) && v != null) return Convert.ToString(v, System.Globalization.CultureInfo.InvariantCulture);
            return def;
        }

        public static bool Bool(Dictionary<string, object> d, string key, bool def = false)
        {
            object v;
            if (d != null && d.TryGetValue(key, out v) && v is bool) return (bool)v;
            return def;
        }

        public static double Num(Dictionary<string, object> d, string key, double def = 0)
        {
            object v;
            if (d != null && d.TryGetValue(key, out v) && v != null)
            {
                try { return Convert.ToDouble(v, System.Globalization.CultureInfo.InvariantCulture); } catch { }
            }
            return def;
        }

        public static List<string> StrList(Dictionary<string, object> d, string key)
        {
            object v;
            var list = new List<string>();
            if (d != null && d.TryGetValue(key, out v) && v is IEnumerable && !(v is string))
                list.AddRange(((IEnumerable)v).Cast<object>().Where(x => x != null).Select(x => x.ToString()));
            return list;
        }

        public static Dictionary<string, object> Obj(Dictionary<string, object> d, string key)
        {
            object v;
            if (d != null && d.TryGetValue(key, out v)) return v as Dictionary<string, object>;
            return null;
        }
    }
}
