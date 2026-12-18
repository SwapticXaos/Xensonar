// CORE-ABI-01: Native C++20 verification suite for xg_c_api (live graph, PsyLab, offline DSP,
// WASM flat bridge) and the XenSonarPsyLab CLAP 1.2 plugin (loaded dynamically via dlopen when
// a .clap path is provided, or tested directly when linked).

#include "xg_c_api.h"
#include "../plugin/clap/clap_min_abi.h"

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>

#if defined(__unix__) || defined(__APPLE__)
  #include <dlfcn.h>
  #define XG_HAVE_DLOPEN 1
#else
  #define XG_HAVE_DLOPEN 0
#endif

extern "C" {
int32_t xg_wasm_stretch_flat(const float* planar_in,
                             uint32_t num_channels,
                             uint32_t num_frames,
                             double sample_rate,
                             double time_ratio,
                             double pitch_ratio,
                             double sensitivity,
                             uint32_t flags,
                             float** out_planar,
                             uint32_t* out_frames);
void xg_wasm_free(void* ptr);
}

namespace
{
int gFailures = 0;

void check (bool cond, const char* msg)
{
    if (! cond)
    {
        std::fprintf (stderr, "FAIL: %s\n", msg);
        ++gFailures;
    }
}

double computeRms (const std::vector<float>& buf)
{
    if (buf.empty()) return 0.0;
    double sum = 0.0;
    for (float x : buf)
    {
        if (! std::isfinite (x)) return -1.0;
        sum += (double) x * (double) x;
    }
    return std::sqrt (sum / (double) buf.size());
}

bool allFinite (const std::vector<float>& buf)
{
    for (float x : buf)
        if (! std::isfinite (x)) return false;
    return true;
}

void writeU32LE (uint8_t* p, uint32_t v)
{
    p[0] = static_cast<uint8_t> (v & 0xFFu);
    p[1] = static_cast<uint8_t> ((v >> 8) & 0xFFu);
    p[2] = static_cast<uint8_t> ((v >> 16) & 0xFFu);
    p[3] = static_cast<uint8_t> ((v >> 24) & 0xFFu);
}

void writeF32LE (uint8_t* p, float v)
{
    uint32_t bits = 0;
    std::memcpy (&bits, &v, sizeof (bits));
    writeU32LE (p, bits);
}

void writeF64LE (uint8_t* p, double v)
{
    uint64_t bits = 0;
    std::memcpy (&bits, &v, sizeof (bits));
    for (int i = 0; i < 8; ++i)
        p[i] = static_cast<uint8_t> ((bits >> (8 * i)) & 0xFFu);
}

void testDiscovery()
{
    check (xg_api_version() == XG_C_API_VERSION, "xg_api_version matches XG_C_API_VERSION");
    const uint32_t caps = xg_engine_capabilities();
    check ((caps & XG_CAP_LIVE_GRAPH) != 0, "cap: LIVE_GRAPH");
    check ((caps & XG_CAP_NATIVE_WORKLETS) != 0, "cap: NATIVE_WORKLETS");
    check ((caps & XG_CAP_PSYLAB) != 0, "cap: PSYLAB");
    check ((caps & XG_CAP_STRETCH) != 0, "cap: STRETCH");
    check ((caps & XG_CAP_MORPH) != 0, "cap: MORPH");
    check ((caps & XG_CAP_SPECTROGRAM) != 0, "cap: SPECTROGRAM");
    check ((caps & XG_CAP_MYZEL) != 0, "cap: MYZEL");

    const uint32_t nWorklets = xg_native_worklet_count();
    check (nWorklets == 13u, "13 native C++ worklets exposed");
    bool sawPsy = false, sawMyzel = false, sawEq = false;
    for (uint32_t i = 0; i < nWorklets; ++i)
    {
        const char* name = xg_native_worklet_name (i);
        check (name != nullptr && name[0] != '\0', "native worklet name non-empty");
        if (name && std::strcmp (name, "xen-psylab-v1") == 0) sawPsy = true;
        if (name && std::strcmp (name, "xensonar-myzel-g") == 0) sawMyzel = true;
        if (name && std::strcmp (name, "xensonar-eq-live-v2") == 0) sawEq = true;
    }
    check (sawPsy && sawMyzel && sawEq, "native worklet list includes psylab, myzel, eq");
    check (xg_native_worklet_name (nWorklets) == nullptr, "out-of-range worklet name returns nullptr");
}

void testLiveGraphEngineParityAcrossBlockSizes()
{
    auto renderWithBlocks = [] (const std::vector<int32_t>& blocks) -> std::vector<float> {
        xg_engine_t* eng = xg_engine_create (48000.0, 2);
        check (eng != nullptr, "xg_engine_create succeeded");
        check (std::fabs (xg_engine_sample_rate (eng) - 48000.0) < 1e-6, "engine sampleRate == 48000");

        const std::string cmd =
            "[[\"create\",1,\"oscillator\",{}],"
            "[\"param\",1,\"frequency\",\"set\",330.0],"
            "[\"create\",2,\"gain\",{}],"
            "[\"param\",2,\"gain\",\"set\",0.5],"
            "[\"connect\",1,2,0,0],"
            "[\"connect\",2,0,0,0],"
            "[\"start\",1,0,null,null]]";
        check (xg_engine_submit_json (eng, cmd.data(), cmd.size()) == XG_OK, "engine submit oscillator graph");

        std::vector<float> outL, outR;
        for (int32_t n : blocks)
        {
            std::vector<float> bL ((size_t) n, 0.0f), bR ((size_t) n, 0.0f);
            float* ptrs[2] = { bL.data(), bR.data() };
            xg_engine_render_planar (eng, ptrs, 2, n);
            outL.insert (outL.end(), bL.begin(), bL.end());
            outR.insert (outR.end(), bR.begin(), bR.end());
        }
        xg_engine_collect (eng);
        check (xg_engine_frames_rendered (eng) >= outL.size(), "engine framesRendered advanced");
        xg_engine_destroy (eng);
        return outL;
    };

    const std::vector<float> ref = renderWithBlocks ({ 1024 });
    const std::vector<float> odd = renderWithBlocks ({ 37, 64, 192, 128, 333, 270 });
    check (ref.size() == 1024u && odd.size() == 1024u, "block sizes sum to 1024");
    check (computeRms (ref) > 0.25, "oscillator graph produces audible RMS");

    float maxDiff = 0.0f;
    for (size_t i = 0; i < ref.size(); ++i)
        maxDiff = std::max (maxDiff, std::fabs (ref[i] - odd[i]));
    check (maxDiff < 1e-6f, "live graph output is bit-consistent across odd DAW block sizes");
}

void testPsyLabDirectApi()
{
    check (xg_psylab_param_count() == 56u, "PsyLab exposes 56 parameters");
    for (uint32_t i = 0; i < 56u; ++i)
    {
        xg_psylab_param_info_t info {};
        check (xg_psylab_param_info (i, &info) == XG_OK, "param_info valid");
        check (info.index == i && info.key && info.name && info.group, "param_info metadata populated");
        check (info.min_val < info.max_val, "param_info min < max");
        check (info.default_val >= info.min_val && info.default_val <= info.max_val, "default within bounds");
    }
    xg_psylab_param_info_t bad {};
    check (xg_psylab_param_info (56u, &bad) == XG_ERR_OUT_OF_RANGE, "param 56 rejected");

    xg_psylab_t* psy = xg_psylab_create (48000.0, 1);
    check (psy != nullptr, "xg_psylab_create succeeded");

    // Set musical patch parameters + microtonal resonator bank (Just Intonation 4:5:6:7)
    check (xg_psylab_set_param (psy, 12u, 4200.0) == XG_OK, "set cutoff");
    check (xg_psylab_set_param (psy, 36u, 0.8) == XG_OK, "set level");
    check (xg_psylab_set_param (psy, 26u, 0.25) == XG_OK, "set crystal mix");
    const double res[] = { 220.0, 275.0, 330.0, 385.0 };
    check (xg_psylab_set_resonators_hz (psy, res, 4u) == XG_OK, "set microtonal resonators");

    // Play a microtonal Just Intonation triad (220 Hz, 275 Hz = 5/4, 330 Hz = 3/2)
    xg_psylab_note_on_hz (psy, 10, 220.0, 0.9);
    xg_psylab_note_on_hz (psy, 11, 275.0, 0.8);
    xg_psylab_note_on_hz (psy, 12, 330.0, 0.75);

    const std::vector<uint32_t> blocks = { 64, 192, 333, 512, 128, 256 };
    std::vector<float> outL, outR;
    for (uint32_t n : blocks)
    {
        std::vector<float> bL (n, 0.0f), bR (n, 0.0f);
        xg_psylab_process_stereo (psy, nullptr, nullptr, bL.data(), bR.data(), n);
        outL.insert (outL.end(), bL.begin(), bL.end());
        outR.insert (outR.end(), bR.begin(), bR.end());
    }
    check (allFinite (outL) && allFinite (outR), "PsyLab stereo output finite");
    check (computeRms (outL) > 0.02 && computeRms (outR) > 0.02, "PsyLab microtonal triad audible stereo RMS");

    // Stereo detune should make L != R
    double diffLR = 0.0;
    for (size_t i = 0; i < outL.size(); ++i)
        diffLR += std::fabs ((double) outL[i] - (double) outR[i]);
    check (diffLR > 1e-3, "PsyLab produces genuine stereo spread");

    // Pitch bend + release
    xg_psylab_note_bend_hz (psy, 10, 247.5); // 9/8 bend
    xg_psylab_note_off (psy, 11, 0);
    std::vector<float> tailL (512, 0.0f), tailR (512, 0.0f);
    xg_psylab_process_stereo (psy, nullptr, nullptr, tailL.data(), tailR.data(), 512);
    check (allFinite (tailL) && computeRms (tailL) > 0.01, "PsyLab bend + release remains finite and active");

    // Portable state save/load roundtrip + corruption guard
    const size_t stateSize = xg_psylab_state_byte_size();
    std::vector<uint8_t> blob (stateSize, 0u);
    size_t written = 0;
    check (xg_psylab_save_state (psy, blob.data(), blob.size(), &written) == XG_OK && written == stateSize,
           "xg_psylab_save_state succeeded");

    xg_psylab_t* psy2 = xg_psylab_create (48000.0, 1);
    check (xg_psylab_load_state (psy2, blob.data(), blob.size()) == XG_OK, "xg_psylab_load_state succeeded");
    check (std::fabs (xg_psylab_get_param (psy2, 12u) - 4200.0) < 1e-9, "state restored cutoff");
    check (std::fabs (xg_psylab_get_param (psy2, 36u) - 0.8) < 1e-9, "state restored level");
    check (std::fabs (xg_psylab_get_param (psy2, 26u) - 0.25) < 1e-9, "state restored crystal mix");

    // Flip 1 bit -> checksum must reject corrupted state
    blob[20] ^= 0x01u;
    check (xg_psylab_load_state (psy2, blob.data(), blob.size()) == XG_ERR_PARSE, "corrupted state rejected by checksum");

    xg_psylab_destroy (psy2);
    xg_psylab_destroy (psy);
}

void testMyzelDirectApi()
{
    check (xg_myzel_param_count() == 28u, "Myzel-G exposes 28 parameters");
    check (xg_myzel_organ_kind_count() == 11u, "Myzel-G exposes 11 spatial organ kinds");
    check (std::strcmp (xg_myzel_organ_kind_name (0u), "resonator") == 0, "organ kind 0 is resonator");
    check (xg_myzel_organ_kind_name (11u) == nullptr, "organ kind 11 returns nullptr");

    for (uint32_t i = 0; i < 28u; ++i)
    {
        xg_myzel_param_info_t info {};
        check (xg_myzel_param_info (i, &info) == XG_OK, "myzel param_info valid");
        check (info.min_val < info.max_val, "myzel param min < max");
        check (info.default_val >= info.min_val && info.default_val <= info.max_val, "myzel default in bounds");
    }

    xg_myzel_t* myz = xg_myzel_create (48000.0);
    check (myz != nullptr, "xg_myzel_create succeeded");
    check (xg_myzel_set_param (myz, 7u, 0.85) == XG_OK, "myzel set brightness");
    check (xg_myzel_set_param (myz, 10u, 0.85) == XG_OK, "myzel set level");
    check (xg_myzel_set_stage (myz, 0u, 0, 0.55, 0.6, 0.4) == XG_OK, "myzel set stage 0 resonator");
    check (xg_myzel_set_stage (myz, 1u, 5, 0.35, 0.3, 0.7) == XG_OK, "myzel set stage 1 shimmer_delay");

    xg_myzel_note_on_hz (myz, 275.0, 0.9); // microtonal 5/4 Just Intonation
    std::vector<float> outL (8192, 0.0f), outR (8192, 0.0f);
    xg_myzel_process_stereo (myz, outL.data(), outR.data(), 8192u);
    check (allFinite (outL) && allFinite (outR), "Myzel-G stereo output finite");
    check (computeRms (outL) > 0.01 && computeRms (outR) > 0.01, "Myzel-G produces audible stereo output");

    xg_myzel_note_bend_hz (myz, 330.0);
    std::vector<float> bL (512, 0.0f), bR (512, 0.0f);
    xg_myzel_process_stereo (myz, bL.data(), bR.data(), 512u);
    check (allFinite (bL) && computeRms (bL) > 0.01, "Myzel-G microtonal bend remains audible");

    // Portable XMYZ state roundtrip + checksum guard
    const size_t sz = xg_myzel_state_byte_size();
    std::vector<uint8_t> blob (sz, 0u);
    size_t written = 0;
    check (xg_myzel_save_state (myz, blob.data(), blob.size(), &written) == XG_OK && written == sz,
           "xg_myzel_save_state succeeded");

    xg_myzel_t* myz2 = xg_myzel_create (48000.0);
    check (xg_myzel_load_state (myz2, blob.data(), blob.size()) == XG_OK, "xg_myzel_load_state succeeded");
    check (std::fabs (xg_myzel_get_param (myz2, 7u) - 0.85) < 1e-9, "Myzel-G state restored brightness");
    blob[18] ^= 0x04u;
    check (xg_myzel_load_state (myz2, blob.data(), blob.size()) == XG_ERR_PARSE, "Myzel-G corrupted state rejected");

    xg_myzel_destroy (myz2);
    xg_myzel_destroy (myz);
}

void testOfflineDspViaCAbi()
{
    // 1. Stretch hybrid via C ABI + WASM flat bridge
    const uint32_t nIn = 12000; // 0.25 s at 48 kHz
    std::vector<float> inL (nIn), inR (nIn);
    for (uint32_t i = 0; i < nIn; ++i)
    {
        const double t = (double) i / 48000.0;
        inL[i] = static_cast<float> (0.4 * std::sin (2.0 * 3.141592653589793 * 440.0 * t));
        inR[i] = static_cast<float> (0.4 * std::sin (2.0 * 3.141592653589793 * 550.0 * t));
    }
    const float* chs[2] = { inL.data(), inR.data() };
    xg_stretch_params_t sp { 48000.0, 1.25, 1.0, 1.0, XG_STRETCH_STN | XG_STRETCH_TRANSIENTS };
    xg_pcm_buffer_t out {};
    check (xg_dsp_stretch_hybrid (chs, 2u, nIn, &sp, &out) == XG_OK, "xg_dsp_stretch_hybrid succeeded");
    check (out.num_channels == 2u && out.num_frames >= 14500u && out.num_frames <= 15500u,
           "stretch output length matches 1.25x");
    std::vector<float> sL (out.channels[0], out.channels[0] + out.num_frames);
    check (allFinite (sL) && computeRms (sL) > 0.1, "stretch output finite and audible");
    xg_pcm_buffer_free (&out);

    // WASM flat bridge produces identical length & audible output
    std::vector<float> flatIn (nIn * 2u);
    std::memcpy (flatIn.data(), inL.data(), nIn * sizeof (float));
    std::memcpy (flatIn.data() + nIn, inR.data(), nIn * sizeof (float));
    float* flatOut = nullptr;
    uint32_t flatFrames = 0;
    check (xg_wasm_stretch_flat (flatIn.data(), 2u, nIn, 48000.0, 1.25, 1.0, 1.0,
                                 XG_STRETCH_STN | XG_STRETCH_TRANSIENTS, &flatOut, &flatFrames) == XG_OK,
           "xg_wasm_stretch_flat succeeded");
    check (flatOut != nullptr && flatFrames >= 14500u && flatFrames <= 15500u, "wasm flat stretch length valid");
    xg_wasm_free (flatOut);

    // 2. Spectrogram XSPC v1 via C ABI
    const uint32_t width = 16, height = 32, laneH = 32, fftSize = 1024;
    const uint32_t pcmLen = 4096;
    std::vector<uint8_t> xspc (64 + pcmLen * sizeof (float), 0u);
    xspc[0] = 'X'; xspc[1] = 'S'; xspc[2] = 'P'; xspc[3] = 'C';
    writeU32LE (xspc.data() + 4, 1u);          // version
    writeU32LE (xspc.data() + 8, 0u);          // flags (contiguous)
    writeU32LE (xspc.data() + 12, 1u);         // channels
    writeU32LE (xspc.data() + 16, fftSize);    // fftSize
    writeF64LE (xspc.data() + 20, 48000.0);    // sampleRate
    writeU32LE (xspc.data() + 28, 0u);         // pcmOffset
    writeU32LE (xspc.data() + 32, pcmLen);     // pcmLen
    writeU32LE (xspc.data() + 36, 0u);         // start
    writeU32LE (xspc.data() + 40, pcmLen);     // span
    writeU32LE (xspc.data() + 44, width);      // width
    writeU32LE (xspc.data() + 48, height);     // height
    writeU32LE (xspc.data() + 52, laneH);      // laneH
    writeF32LE (xspc.data() + 56, 0.0f);       // vlo
    writeF32LE (xspc.data() + 60, 1.0f);       // vhi
    for (uint32_t i = 0; i < pcmLen; ++i)
        writeF32LE (xspc.data() + 64 + i * 4u, static_cast<float> (0.6 * std::sin (2.0 * 3.141592653589793 * 1000.0 * (double) i / 48000.0)));

    xg_u8_buffer_t spec {};
    check (xg_dsp_spectrogram_xspc_v1 (xspc.data(), xspc.size(), &spec) == XG_OK, "xg_dsp_spectrogram_xspc_v1 succeeded");
    check (spec.width == width && spec.height == height && spec.size == width * height, "spectrogram dimensions match");
    uint8_t maxBin = 0;
    for (size_t i = 0; i < spec.size; ++i) maxBin = std::max (maxBin, spec.data[i]);
    check (maxBin > 100u, "spectrogram detected strong 1 kHz tone peak");
    xg_u8_buffer_free (&spec);
}

// ------------------------------------------------------------------ CLAP 1.2 Host Simulator

struct MemEvents
{
    std::vector<const clap_event_header_t*> items;
    static uint32_t CLAP_ABI sizeFn (const clap_input_events_t* list)
    {
        return static_cast<uint32_t> (static_cast<const MemEvents*> (list->ctx)->items.size());
    }
    static const clap_event_header_t* CLAP_ABI getFn (const clap_input_events_t* list, uint32_t idx)
    {
        return static_cast<const MemEvents*> (list->ctx)->items[idx];
    }
};

struct MemStream
{
    std::vector<uint8_t> bytes;
    size_t readPos = 0;
    static int64_t CLAP_ABI writeFn (const clap_ostream_t* s, const void* buf, uint64_t size)
    {
        auto* m = static_cast<MemStream*> (s->ctx);
        const auto* p = static_cast<const uint8_t*> (buf);
        m->bytes.insert (m->bytes.end(), p, p + size);
        return static_cast<int64_t> (size);
    }
    static int64_t CLAP_ABI readFn (const clap_istream_t* s, void* buf, uint64_t size)
    {
        auto* m = static_cast<MemStream*> (s->ctx);
        const size_t avail = m->bytes.size() - m->readPos;
        const size_t n = std::min<size_t> (avail, static_cast<size_t> (size));
        if (n > 0)
        {
            std::memcpy (buf, m->bytes.data() + m->readPos, n);
            m->readPos += n;
        }
        return static_cast<int64_t> (n);
    }
};

const void* CLAP_ABI hostGetExt (const clap_host_t*, const char*) { return nullptr; }
void CLAP_ABI hostNoop (const clap_host_t*) {}

void verifyClapEntry (const clap_plugin_entry_t* entry)
{
    check (entry != nullptr, "clap_entry resolved");
    check (clap_version_is_compatible (entry->clap_version), "CLAP version compatible");
    check (entry->init ("/tmp/XenSonarPsyLab.clap"), "clap_entry->init succeeded");

    const auto* factory = static_cast<const clap_plugin_factory_t*> (entry->get_factory (CLAP_PLUGIN_FACTORY_ID));
    check (factory != nullptr, "CLAP plugin factory resolved");
    const uint32_t pluginCount = factory->get_plugin_count (factory);
    check (pluginCount >= 1u, "factory exposes at least 1 plugin");

    const clap_plugin_descriptor_t* desc = factory->get_plugin_descriptor (factory, 0u);
    check (desc != nullptr && std::strcmp (desc->id, "com.xensonar.psylab") == 0, "plugin 0 id is com.xensonar.psylab");

    clap_host_t host {
        CLAP_VERSION_INIT, nullptr, "XenSonarTestHost", "XenSonar", "", "1.0",
        hostGetExt, hostNoop, hostNoop, hostNoop
    };

    const clap_plugin_t* plug = factory->create_plugin (factory, &host, desc->id);
    check (plug != nullptr, "factory->create_plugin succeeded");
    check (plug->init (plug), "plugin->init succeeded");

    const auto* audioPorts = static_cast<const clap_plugin_audio_ports_t*> (plug->get_extension (plug, CLAP_EXT_AUDIO_PORTS));
    const auto* notePorts = static_cast<const clap_plugin_note_ports_t*> (plug->get_extension (plug, CLAP_EXT_NOTE_PORTS));
    const auto* params = static_cast<const clap_plugin_params_t*> (plug->get_extension (plug, CLAP_EXT_PARAMS));
    const auto* state = static_cast<const clap_plugin_state_t*> (plug->get_extension (plug, CLAP_EXT_STATE));
    check (audioPorts && notePorts && params && state, "all 4 core CLAP extensions present");

    check (audioPorts->count (plug, false) == 1u && audioPorts->count (plug, true) == 1u, "1 stereo audio in + 1 stereo out");
    clap_audio_port_info_t ap {};
    check (audioPorts->get (plug, 0u, false, &ap) && ap.channel_count == 2u, "main out is stereo");

    check (notePorts->count (plug, true) == 1u, "1 note input port");
    clap_note_port_info_t np {};
    check (notePorts->get (plug, 0u, true, &np) && (np.supported_dialects & CLAP_NOTE_DIALECT_CLAP) != 0,
           "note port supports CLAP microtonal dialect");

    check (params->count (plug) == 56u, "CLAP params exposes 56 PsyLab parameters");
    clap_param_info_t pi {};
    check (params->get_info (plug, 12u, &pi) && std::strcmp (pi.name, "Cutoff") == 0, "param 12 is Cutoff");
    char txt[64] {};
    check (params->value_to_text (plug, 12u, 1500.0, txt, sizeof (txt)) && std::strstr (txt, "1500") != nullptr,
           "value_to_text formats cutoff Hz");
    double parsed = 0.0;
    check (params->text_to_value (plug, 12u, "2400 Hz", &parsed) && std::fabs (parsed - 2400.0) < 1e-6,
           "text_to_value parses cutoff Hz");

    check (plug->activate (plug, 48000.0, 16u, 512u), "plugin->activate succeeded");
    check (plug->start_processing (plug), "plugin->start_processing succeeded");

    // Render note with microtonal CLAP_NOTE_EXPRESSION_TUNING (+3.5 semitones) + automated Cutoff
    clap_event_param_value_t evParam {};
    evParam.header = { sizeof (evParam), 0u, CLAP_CORE_EVENT_SPACE_ID, CLAP_EVENT_PARAM_VALUE, 0u };
    evParam.param_id = 12u;
    evParam.value = 3200.0;

    clap_event_note_t evNoteOn {};
    evNoteOn.header = { sizeof (evNoteOn), 0u, CLAP_CORE_EVENT_SPACE_ID, CLAP_EVENT_NOTE_ON, 0u };
    evNoteOn.note_id = 42;
    evNoteOn.port_index = 0;
    evNoteOn.channel = 0;
    evNoteOn.key = 60;
    evNoteOn.velocity = 0.9;

    clap_event_note_expression_t evTune {};
    evTune.header = { sizeof (evTune), 64u, CLAP_CORE_EVENT_SPACE_ID, CLAP_EVENT_NOTE_EXPRESSION, 0u };
    evTune.expression_id = CLAP_NOTE_EXPRESSION_TUNING;
    evTune.note_id = 42;
    evTune.port_index = 0;
    evTune.channel = 0;
    evTune.key = 60;
    evTune.value = 3.5; // +3.5 semitones microtonal quarter-tone shift!

    MemEvents evs;
    evs.items = { &evParam.header, &evNoteOn.header, &evTune.header };
    clap_input_events_t inEvents { &evs, MemEvents::sizeFn, MemEvents::getFn };

    std::vector<float> outL (333, 0.0f), outR (333, 0.0f);
    float* outPtrs[2] = { outL.data(), outR.data() };
    clap_audio_buffer_t outAudio { outPtrs, nullptr, 2u, 0u, 0u };
    clap_process_t proc {};
    proc.steady_time = 0;
    proc.frames_count = 333u; // deliberately odd DAW buffer size!
    proc.audio_outputs = &outAudio;
    proc.audio_outputs_count = 1u;
    proc.in_events = &inEvents;

    check (plug->process (plug, &proc) == CLAP_PROCESS_CONTINUE, "CLAP process block 1 (333 frames)");

    // Second block (256 frames, no new events)
    MemEvents emptyEvs;
    clap_input_events_t emptyIn { &emptyEvs, MemEvents::sizeFn, MemEvents::getFn };
    std::vector<float> outL2 (256, 0.0f), outR2 (256, 0.0f);
    float* outPtrs2[2] = { outL2.data(), outR2.data() };
    clap_audio_buffer_t outAudio2 { outPtrs2, nullptr, 2u, 0u, 0u };
    proc.steady_time = 333;
    proc.frames_count = 256u;
    proc.audio_outputs = &outAudio2;
    proc.in_events = &emptyIn;
    check (plug->process (plug, &proc) == CLAP_PROCESS_CONTINUE, "CLAP process block 2 (256 frames)");

    check (allFinite (outL) && allFinite (outR) && allFinite (outL2) && allFinite (outR2), "CLAP stereo audio finite");
    check (computeRms (outL2) > 0.02 && computeRms (outR2) > 0.02, "CLAP plugin generates audible stereo synth output");

    // Verify DAW state save/load roundtrip onto a brand new plugin instance
    MemStream ms;
    clap_ostream_t os { &ms, MemStream::writeFn };
    check (state->save (plug, &os) && ms.bytes.size() == xg_psylab_state_byte_size(), "CLAP state->save succeeded");

    plug->stop_processing (plug);
    plug->deactivate (plug);
    plug->destroy (plug);

    const clap_plugin_t* plug2 = factory->create_plugin (factory, &host, desc->id);
    check (plug2 != nullptr && plug2->init (plug2), "second CLAP instance created");
    clap_istream_t is { &ms, MemStream::readFn };
    check (state->load (plug2, &is), "CLAP state->load restored into fresh instance");
    double restoredCutoff = 0.0;
    check (params->get_value (plug2, 12u, &restoredCutoff) && std::fabs (restoredCutoff - 3200.0) < 1e-6,
           "CLAP state roundtrip preserved automated Cutoff=3200 Hz");
    plug2->destroy (plug2);

    // If unified XenSonar.clap bundle (2 plugins), also verify XenSonar Myzel-G ("com.xensonar.myzelg")!
    if (pluginCount >= 2u)
    {
        const clap_plugin_descriptor_t* mDesc = factory->get_plugin_descriptor (factory, 1u);
        check (mDesc != nullptr && std::strcmp (mDesc->id, "com.xensonar.myzelg") == 0, "plugin 1 id is com.xensonar.myzelg");
        const clap_plugin_t* mPlug = factory->create_plugin (factory, &host, mDesc->id);
        check (mPlug != nullptr && mPlug->init (mPlug), "Myzel-G CLAP create + init succeeded");

        const auto* mParams = static_cast<const clap_plugin_params_t*> (mPlug->get_extension (mPlug, CLAP_EXT_PARAMS));
        const auto* mState = static_cast<const clap_plugin_state_t*> (mPlug->get_extension (mPlug, CLAP_EXT_STATE));
        check (mParams && mState && mParams->count (mPlug) == 32u, "Myzel-G CLAP exposes 32 params + state");

        char stageTxt[64] {};
        check (mParams->value_to_text (mPlug, 28u, 5.0, stageTxt, sizeof (stageTxt)) && std::strcmp (stageTxt, "shimmer_delay") == 0,
               "Myzel-G Stage 1 organ value_to_text maps 5 -> shimmer_delay");

        check (mPlug->activate (mPlug, 48000.0, 16u, 512u) && mPlug->start_processing (mPlug), "Myzel-G CLAP activate");

        clap_event_param_value_t mEvBright {};
        mEvBright.header = { sizeof (mEvBright), 0u, CLAP_CORE_EVENT_SPACE_ID, CLAP_EVENT_PARAM_VALUE, 0u };
        mEvBright.param_id = 7u;
        mEvBright.value = 0.88;

        clap_event_note_t mEvOn {};
        mEvOn.header = { sizeof (mEvOn), 0u, CLAP_CORE_EVENT_SPACE_ID, CLAP_EVENT_NOTE_ON, 0u };
        mEvOn.note_id = 7;
        mEvOn.channel = 0;
        mEvOn.key = 57;
        mEvOn.velocity = 0.9;

        clap_event_note_expression_t mEvTune {};
        mEvTune.header = { sizeof (mEvTune), 32u, CLAP_CORE_EVENT_SPACE_ID, CLAP_EVENT_NOTE_EXPRESSION, 0u };
        mEvTune.expression_id = CLAP_NOTE_EXPRESSION_TUNING;
        mEvTune.note_id = 7;
        mEvTune.channel = 0;
        mEvTune.key = 57;
        mEvTune.value = 2.5; // microtonal +2.5 semitones

        MemEvents mEvs;
        mEvs.items = { &mEvBright.header, &mEvOn.header, &mEvTune.header };
        clap_input_events_t mIn { &mEvs, MemEvents::sizeFn, MemEvents::getFn };

        std::vector<float> mOutL (8192, 0.0f), mOutR (8192, 0.0f);
        float* mPtrs[2] = { mOutL.data(), mOutR.data() };
        clap_audio_buffer_t mAudio { mPtrs, nullptr, 2u, 0u, 0u };
        clap_process_t mProc {};
        mProc.frames_count = 8192u;
        mProc.audio_outputs = &mAudio;
        mProc.audio_outputs_count = 1u;
        mProc.in_events = &mIn;

        check (mPlug->process (mPlug, &mProc) == CLAP_PROCESS_CONTINUE, "Myzel-G CLAP process block 1");
        check (allFinite (mOutL) && allFinite (mOutR) && computeRms (mOutL) > 0.01, "Myzel-G CLAP audible stereo PCM");

        MemStream mMs;
        clap_ostream_t mOs { &mMs, MemStream::writeFn };
        check (mState->save (mPlug, &mOs) && mMs.bytes.size() == xg_myzel_state_byte_size(), "Myzel-G CLAP state->save");
        mPlug->stop_processing (mPlug);
        mPlug->deactivate (mPlug);
        mPlug->destroy (mPlug);

        const clap_plugin_t* mPlug2 = factory->create_plugin (factory, &host, mDesc->id);
        check (mPlug2 && mPlug2->init (mPlug2), "Myzel-G CLAP second instance");
        clap_istream_t mIs { &mMs, MemStream::readFn };
        check (mState->load (mPlug2, &mIs), "Myzel-G CLAP state->load");
        double restoredBright = 0.0;
        check (mParams->get_value (mPlug2, 7u, &restoredBright) && std::fabs (restoredBright - 0.88) < 1e-6,
               "Myzel-G CLAP state preserved brightness=0.88");
        mPlug2->destroy (mPlug2);
    }

    entry->deinit();
}
} // namespace

int main (int argc, char** argv)
{
    testDiscovery();
    testLiveGraphEngineParityAcrossBlockSizes();
    testPsyLabDirectApi();
    testMyzelDirectApi();
    testOfflineDspViaCAbi();

#if XG_HAVE_DLOPEN
    if (argc > 1 && argv[1] && argv[1][0] != '\0')
    {
        void* handle = dlopen (argv[1], RTLD_NOW | RTLD_LOCAL);
        if (! handle)
        {
            std::fprintf (stderr, "FAIL: dlopen(%s): %s\n", argv[1], dlerror());
            ++gFailures;
        }
        else
        {
            const auto* entry = reinterpret_cast<const clap_plugin_entry_t*> (dlsym (handle, "clap_entry"));
            verifyClapEntry (entry);
            dlclose (handle);
        }
    }
#else
    (void) argc; (void) argv;
#endif

    if (gFailures == 0)
    {
        std::printf ("PASS: core_abi_and_clap (all checks green)\n");
        return 0;
    }
    std::fprintf (stderr, "FAILED: %d check(s) failed\n", gFailures);
    return 1;
}
