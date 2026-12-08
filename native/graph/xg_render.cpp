// Offline renderer for the A/B tests: reads {"sampleRate", "channels", "length", "commands": [...]} and writes
// the rendered audio as raw little-endian float32, interleaved.
// A recorded session (tools/native-ab/room_probe.cjs) instead has "batches": [[frame, [commands...]], ...], each
// applied before the quantum that contains `frame` (in order), so the session renders with its own timing.
#include "xg_engine.h"
#if XG_HAVE_JSC
 #include "xg_jsc.h"
#endif
#include <cstdio>
#include <fstream>
#include <iostream>
#include <sstream>

int main (int argc, char** argv)
{
    if (argc < 3) { std::fprintf (stderr, "usage: xg_render input.json output.f32\n"); return 2; }
    std::ifstream f (argv[1], std::ios::binary);
    std::stringstream ss; ss << f.rdbuf();
    const std::string text = ss.str();
    auto field = [&] (const char* name, double d)
    {
        const std::string key = std::string ("\"") + name + "\"";
        auto p = text.find (key);
        if (p == std::string::npos) return d;
        p = text.find (':', p);
        return std::strtod (text.c_str() + p + 1, nullptr);
    };
    const double sr = field ("sampleRate", 48000);
    const int channels = (int) field ("channels", 2);
    const size_t length = (size_t) field ("length", sr);
    // the array starting at `p` runs to the matching bracket
    auto arrayEnd = [&] (size_t p)
    {
        int depth = 0; size_t q = p; bool inStr = false;
        for (; q < text.size(); ++q)
        {
            const char c = text[q];
            if (inStr) { if (c == '\\') ++q; else if (c == '"') inStr = false; continue; }
            if (c == '"') inStr = true;
            else if (c == '[') ++depth;
            else if (c == ']' && --depth == 0) break;
        }
        return q;
    };
    xg::Engine engine (sr, channels);
   #if XG_HAVE_JSC
    engine.context().scriptFactory = xg::makeJavaScriptCoreHost;   // AudioWorklets
   #endif
    size_t warnings = 0;
    auto post = [&] (const std::string& json)
    {
        std::string err;
        if (! engine.post (json, &err) || ! err.empty())
            if (++warnings <= 20) std::fprintf (stderr, "warning: %s\n", err.c_str());
    };
    struct Timed { double frame; std::string json; };
    std::vector<Timed> timed;
    if (auto bp = text.find ("\"batches\""); bp != std::string::npos)
    {
        bp = text.find ('[', bp);
        const size_t end = arrayEnd (bp);
        for (size_t i = bp + 1; i < end;)
        {
            const size_t b = text.find ('[', i);
            if (b == std::string::npos || b >= end) break;
            const size_t be = arrayEnd (b);
            const double frame = std::strtod (text.c_str() + b + 1, nullptr);
            const size_t c = text.find ('[', b + 1);
            timed.push_back ({ frame, text.substr (c, arrayEnd (c) - c + 1) });
            i = be + 1;
        }
    }
    else
    {
        auto p = text.find ("\"commands\"");
        if (p == std::string::npos) { std::fprintf (stderr, "no commands\n"); return 2; }
        p = text.find ('[', p);
        post (text.substr (p, arrayEnd (p) - p + 1));
    }
    size_t nextBatch = 0;
    std::vector<std::vector<float>> out ((size_t) channels, std::vector<float> (xg::kQuantum));
    std::vector<float*> ptrs; for (auto& c : out) ptrs.push_back (c.data());
    std::FILE* o = std::fopen (argv[2], "wb");
    if (! o) return 1;
    std::vector<float> inter ((size_t) channels * xg::kQuantum);
    size_t ended = 0;
    for (size_t done = 0; done < length; done += xg::kQuantum)
    {
        while (nextBatch < timed.size() && timed[nextBatch].frame < (double) (done + xg::kQuantum)) post (timed[nextBatch++].json);
        engine.renderQuantum (ptrs.data(), channels);
        const size_t n = std::min ((size_t) xg::kQuantum, length - done);
        for (size_t i = 0; i < n; ++i) for (int c = 0; c < channels; ++c) inter[i * (size_t) channels + (size_t) c] = out[(size_t) c][i];
        std::fwrite (inter.data(), sizeof (float), n * (size_t) channels, o);
        for (auto& e : engine.takeEvents())
        {
            if (e.kind == xg::OutEvent::Kind::Ended) ++ended;
            else if (e.kind == xg::OutEvent::Kind::Message && e.text.rfind ("{\"k\":\"m\"", 0) != 0)
                std::fprintf (stderr, "node %d: %s\n", e.node, e.text.substr (0, 400).c_str());   // errors, console
        }
        engine.collect();
    }
    std::fclose (o);
    std::fprintf (stderr, "rendered %zu frames, %zu ended events, %zu warnings\n", length, ended, warnings);
    return 0;
}
