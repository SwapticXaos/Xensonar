// Offline renderer for the A/B tests: reads {"sampleRate", "channels", "length", "commands": [...]} and writes
// the rendered audio as raw little-endian float32, interleaved.
#include "xg_engine.h"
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
    auto p = text.find ("\"commands\"");
    if (p == std::string::npos) { std::fprintf (stderr, "no commands\n"); return 2; }
    p = text.find ('[', p);
    // the commands array runs to the matching bracket
    int depth = 0; size_t q = p; bool inStr = false;
    for (; q < text.size(); ++q)
    {
        const char c = text[q];
        if (inStr) { if (c == '\\') ++q; else if (c == '"') inStr = false; continue; }
        if (c == '"') inStr = true;
        else if (c == '[') ++depth;
        else if (c == ']' && --depth == 0) break;
    }
    xg::Engine engine (sr, channels);
    std::string err;
    if (! engine.post (text.substr (p, q - p + 1), &err)) { std::fprintf (stderr, "post: %s\n", err.c_str()); return 1; }
    if (! err.empty()) std::fprintf (stderr, "warning: %s\n", err.c_str());
    std::vector<std::vector<float>> out ((size_t) channels, std::vector<float> (xg::kQuantum));
    std::vector<float*> ptrs; for (auto& c : out) ptrs.push_back (c.data());
    std::FILE* o = std::fopen (argv[2], "wb");
    if (! o) return 1;
    std::vector<float> inter ((size_t) channels * xg::kQuantum);
    size_t ended = 0;
    for (size_t done = 0; done < length; done += xg::kQuantum)
    {
        engine.renderQuantum (ptrs.data(), channels);
        const size_t n = std::min ((size_t) xg::kQuantum, length - done);
        for (size_t i = 0; i < n; ++i) for (int c = 0; c < channels; ++c) inter[i * (size_t) channels + (size_t) c] = out[(size_t) c][i];
        std::fwrite (inter.data(), sizeof (float), n * (size_t) channels, o);
        for (auto& e : engine.takeEvents()) if (e.kind == xg::OutEvent::Kind::Ended) ++ended;
        engine.collect();
    }
    std::fclose (o);
    std::fprintf (stderr, "rendered %zu frames, %zu ended events\n", length, ended);
    return 0;
}
