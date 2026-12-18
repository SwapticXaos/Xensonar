#pragma once
// P15.1: Shared JSON parser & Base64 decoders for xg_engine (command batches) and xg_native_worklets (port messages).
//
// Contracts:
//  - JSON: full UTF-16 surrogate-pair decoding (\uD800..\uDBFF + \uDC00..\uDFFF -> 4-byte UTF-8),
//    strict 4-hex-digit validation, raw control-char rejection (< 0x20), valid \u0001t tag preservation,
//    bounded nesting depth (default 64), bounded payload size (default 64 MiB), and full-input consumption check.
//  - Base64: separate variable-size allocating decodeBase64 (message-thread only) and pre-reserved zero-alloc
//    decodeBase64Exact (RT-safe) so no new RT allocations are introduced.

#include <array>
#include <clocale>
#include <cmath>
#include <cstdio>
#include <cstddef>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <string>
#include <string_view>
#include <vector>
#if defined(__APPLE__)
#include <xlocale.h>
#endif

namespace xg
{
namespace json
{
// Locale-independent ASCII floating-point parsing & formatting (POSIX C locale).
// Prevents comma-decimal locales (e.g. de_DE.UTF-8 initialized by GTK/WebKitGTK)
// from breaking JSON command parsing or emitting invalid JSON decimals like "0,5".
inline double parseDoubleC (const char* s, char** endOut) noexcept
{
#if defined(_MSC_VER)
    static const _locale_t cLoc = _create_locale (LC_NUMERIC, "C");
    return cLoc ? _strtod_l (s, endOut, cLoc) : std::strtod (s, endOut);
#elif defined(__APPLE__) || defined(__linux__) || defined(__unix__)
    static const locale_t cLoc = newlocale (LC_NUMERIC_MASK, "C", (locale_t) 0);
    return cLoc ? strtod_l (s, endOut, cLoc) : std::strtod (s, endOut);
#else
    return std::strtod (s, endOut);
#endif
}

inline int formatDoubleC (char* buf, size_t cap, const char* fmt, double v) noexcept
{
    const int n = std::snprintf (buf, cap, fmt, v);
    if (n <= 0) return n;
    const size_t lim = static_cast<size_t> (n) < cap ? static_cast<size_t> (n) : (cap > 0 ? cap - 1 : 0);
    for (size_t i = 0; i < lim; ++i)
        if (buf[i] == ',') buf[i] = '.';
    return n;
}

struct ParseOptions
{
    size_t maxDepth = 64;
    size_t maxBytes = 64u * 1024u * 1024u;
    bool requireFullConsume = true;
};

inline const std::array<int8_t, 256>& base64DecodeTable() noexcept
{
    static const auto table = [] {
        std::array<int8_t, 256> t {};
        t.fill (-1);
        const char* a = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        for (int i = 0; i < 64; ++i)
            t[static_cast<unsigned char> (a[i])] = static_cast<int8_t> (i);
        return t;
    }();
    return table;
}

// Variable-size allocating Base64 decoder (message-thread only).
inline std::vector<uint8_t> decodeBase64 (std::string_view s)
{
    const auto& table = base64DecodeTable();
    std::vector<uint8_t> out;
    out.reserve (s.size() * 3 / 4);
    int val = 0, bits = -8;
    for (unsigned char c : s)
    {
        const int8_t d = table[c];
        if (d < 0) continue;
        val = (val << 6) + d;
        bits += 6;
        if (bits >= 0)
        {
            out.push_back (static_cast<uint8_t> ((val >> bits) & 0xff));
            bits -= 8;
        }
    }
    return out;
}

// Zero-allocation pre-reserved Base64 decoder (RT-safe). Returns true iff exact expectedBytes were decoded.
inline bool decodeBase64Exact (std::string_view s, uint8_t* dst, size_t expectedBytes) noexcept
{
    const auto& table = base64DecodeTable();
    size_t pos = 0;
    int val = 0, bits = -8;
    for (unsigned char c : s)
    {
        const int8_t d = table[c];
        if (d < 0) continue;
        val = (val << 6) + d;
        bits += 6;
        if (bits >= 0)
        {
            if (pos >= expectedBytes) return false;
            dst[pos++] = static_cast<uint8_t> ((val >> bits) & 0xff);
            bits -= 8;
        }
    }
    return pos == expectedBytes;
}

inline int hexNibble (char c) noexcept
{
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return 10 + (c - 'a');
    if (c >= 'A' && c <= 'F') return 10 + (c - 'A');
    return -1;
}

inline bool parseHex4 (const char* p, uint32_t& out) noexcept
{
    const int d0 = hexNibble (p[0]);
    const int d1 = hexNibble (p[1]);
    const int d2 = hexNibble (p[2]);
    const int d3 = hexNibble (p[3]);
    if (d0 < 0 || d1 < 0 || d2 < 0 || d3 < 0) return false;
    out = static_cast<uint32_t> ((d0 << 12) | (d1 << 8) | (d2 << 4) | d3);
    return true;
}

inline void appendUtf8 (std::string& r, uint32_t cp)
{
    if (cp < 0x80u)
    {
        r += static_cast<char> (cp);
    }
    else if (cp < 0x800u)
    {
        r += static_cast<char> (0xC0u | (cp >> 6));
        r += static_cast<char> (0x80u | (cp & 0x3Fu));
    }
    else if (cp < 0x10000u)
    {
        r += static_cast<char> (0xE0u | (cp >> 12));
        r += static_cast<char> (0x80u | ((cp >> 6) & 0x3Fu));
        r += static_cast<char> (0x80u | (cp & 0x3Fu));
    }
    else
    {
        r += static_cast<char> (0xF0u | (cp >> 18));
        r += static_cast<char> (0x80u | ((cp >> 12) & 0x3Fu));
        r += static_cast<char> (0x80u | ((cp >> 6) & 0x3Fu));
        r += static_cast<char> (0x80u | (cp & 0x3Fu));
    }
}

// Generic parser compatible with any node type exposing:
//   enum class T { Null, Num, Str, Bool, Arr, Obj }; T t; double n; std::string s;
//   std::vector<NodeT> a; std::vector<std::pair<std::string, NodeT>> o;
template <typename NodeT>
struct Reader
{
    const char* p = nullptr;
    const char* end = nullptr;
    size_t maxDepth = 64;
    bool ok = true;

    void ws() noexcept
    {
        while (p < end && (*p == ' ' || *p == '\n' || *p == '\r' || *p == '\t')) ++p;
    }

    bool lit (const char* w, size_t n) noexcept
    {
        if (static_cast<size_t> (end - p) >= n && std::memcmp (p, w, n) == 0)
        {
            p += n;
            return true;
        }
        return false;
    }

    std::string str()
    {
        std::string r;
        if (p >= end || *p != '"') { ok = false; return r; }
        ++p; // opening quote
        const char* start = p;
        while (p < end && static_cast<unsigned char> (*p) >= 0x20u && *p != '"' && *p != '\\') ++p;
        if (p < end && *p == '"')
        {
            r.assign (start, static_cast<size_t> (p - start));
            ++p;
            return r;
        }
        r.reserve (static_cast<size_t> (p - start) + 32);
        r.append (start, static_cast<size_t> (p - start));
        while (p < end && *p != '"')
        {
            const unsigned char ch = static_cast<unsigned char> (*p);
            if (ch < 0x20u) { ok = false; return r; } // RFC 8259 forbids unescaped control characters
            if (*p == '\\')
            {
                if (++p == end) { ok = false; return r; }
                switch (*p)
                {
                    case '"':  r += '"';  ++p; break;
                    case '\\': r += '\\'; ++p; break;
                    case '/':  r += '/';  ++p; break;
                    case 'b':  r += '\b'; ++p; break;
                    case 'f':  r += '\f'; ++p; break;
                    case 'n':  r += '\n'; ++p; break;
                    case 'r':  r += '\r'; ++p; break;
                    case 't':  r += '\t'; ++p; break;
                    case 'u':
                    {
                        if (end - p < 5) { ok = false; return r; }
                        uint32_t cp = 0;
                        if (! parseHex4 (p + 1, cp)) { ok = false; return r; }
                        p += 5;
                        if (cp >= 0xD800u && cp <= 0xDBFFu)
                        {
                            // High surrogate: must be followed by \uXXXX low surrogate (0xDC00..0xDFFF).
                            if (end - p < 6 || p[0] != '\\' || p[1] != 'u') { ok = false; return r; }
                            uint32_t low = 0;
                            if (! parseHex4 (p + 2, low) || low < 0xDC00u || low > 0xDFFFu) { ok = false; return r; }
                            p += 6;
                            cp = 0x10000u + (((cp - 0xD800u) << 10) | (low - 0xDC00u));
                        }
                        else if (cp >= 0xDC00u && cp <= 0xDFFFu)
                        {
                            // Lone trailing low surrogate is invalid UTF-16/UTF-8.
                            ok = false;
                            return r;
                        }
                        appendUtf8 (r, cp);
                        break;
                    }
                    default:
                        ok = false;
                        return r;
                }
            }
            else
            {
                const char* span = p;
                while (p < end && static_cast<unsigned char> (*p) >= 0x20u && *p != '"' && *p != '\\') ++p;
                r.append (span, static_cast<size_t> (p - span));
            }
        }
        if (p < end && *p == '"') ++p; else ok = false;
        return r;
    }

    NodeT value (size_t depth = 0)
    {
        NodeT j;
        ws();
        if (! ok || p >= end) { ok = false; return j; }
        const char c = *p;
        if (c == '[')
        {
            if (depth >= maxDepth) { ok = false; return j; }
            j.t = NodeT::T::Arr;
            ++p; ws();
            if (p < end && *p == ']') { ++p; return j; }
            while (ok)
            {
                j.a.push_back (value (depth + 1));
                if (! ok) break;
                ws();
                if (p < end && *p == ',') { ++p; continue; }
                if (p < end && *p == ']') { ++p; break; }
                ok = false;
            }
        }
        else if (c == '{')
        {
            if (depth >= maxDepth) { ok = false; return j; }
            j.t = NodeT::T::Obj;
            ++p; ws();
            if (p < end && *p == '}') { ++p; return j; }
            while (ok)
            {
                ws();
                if (p >= end || *p != '"') { ok = false; break; }
                std::string k = str();
                if (! ok) break;
                ws();
                if (p >= end || *p != ':') { ok = false; break; }
                ++p;
                j.o.emplace_back (std::move (k), value (depth + 1));
                if (! ok) break;
                ws();
                if (p < end && *p == ',') { ++p; continue; }
                if (p < end && *p == '}') { ++p; break; }
                ok = false;
            }
        }
        else if (c == '"') { j.t = NodeT::T::Str; j.s = str(); }
        else if (lit ("true", 4)) { j.t = NodeT::T::Bool; j.n = 1.0; }
        else if (lit ("false", 5)) { j.t = NodeT::T::Bool; j.n = 0.0; }
        else if (lit ("null", 4)) { j.t = NodeT::T::Null; }
        else if (c == '-' || (c >= '0' && c <= '9'))
        {
            // Strict RFC 8259 numeric grammar before strtod so non-JSON forms (NaN, Inf, 0x10, +1) are rejected.
            const char* numStart = p;
            if (*p == '-') ++p;
            if (p >= end) { ok = false; return j; }
            if (*p == '0')
            {
                ++p;
            }
            else if (*p >= '1' && *p <= '9')
            {
                while (p < end && *p >= '0' && *p <= '9') ++p;
            }
            else
            {
                ok = false;
                return j;
            }
            if (p < end && *p == '.')
            {
                ++p;
                if (p >= end || *p < '0' || *p > '9') { ok = false; return j; }
                while (p < end && *p >= '0' && *p <= '9') ++p;
            }
            if (p < end && (*p == 'e' || *p == 'E'))
            {
                ++p;
                if (p < end && (*p == '+' || *p == '-')) ++p;
                if (p >= end || *p < '0' || *p > '9') { ok = false; return j; }
                while (p < end && *p >= '0' && *p <= '9') ++p;
            }
            // Copy into small stack buffer (or fallback string) so parseDoubleC is bounded to [numStart, p).
            const size_t len = static_cast<size_t> (p - numStart);
            double parsed = 0.0;
            char* e = nullptr;
            if (len < 128)
            {
                char buf[128];
                std::memcpy (buf, numStart, len);
                buf[len] = '\0';
                parsed = parseDoubleC (buf, &e);
                if (e != buf + len) { ok = false; return j; }
            }
            else
            {
                std::string tmp (numStart, len);
                parsed = parseDoubleC (tmp.c_str(), &e);
                if (e != tmp.c_str() + len) { ok = false; return j; }
            }
            if (! std::isfinite (parsed)) { ok = false; return j; }
            j.t = NodeT::T::Num;
            j.n = parsed;
        }
        else
        {
            ok = false;
        }
        return j;
    }
};

template <typename NodeT>
inline bool parse (std::string_view text, NodeT& out, const ParseOptions& opts = {})
{
    if (text.size() > opts.maxBytes) return false;
    Reader<NodeT> r { text.data(), text.data() + text.size(), opts.maxDepth, true };
    out = r.value (0);
    if (! r.ok) return false;
    if (opts.requireFullConsume)
    {
        r.ws();
        if (r.p != r.end) return false;
    }
    return true;
}
} // namespace json
} // namespace xg
