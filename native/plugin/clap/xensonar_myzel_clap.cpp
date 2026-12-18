/* CORE-ABI-01 / CLAP-02: XenSonar Myzel-G CLAP 1.2 Spatial Organ & Cosmos Synth Plugin.
 * Wraps the shared, JUCE-free C++20 engine (xg_c_api.h / libxg) directly:
 *   - 28 core Myzel-G parameters + 4 spatial organ stage controls (32 automatable params)
 *   - Native microtonal pitch via CLAP_NOTE_EXPRESSION_TUNING + MIDI pitch bend
 *   - Stereo audio output
 *   - Portable DAW preset / project state serialization (clap.state)
 *   - Zero heap allocations inside process(). */

#include "clap_min_abi.h"
#include "xensonar_clap_internal.h"
#include "xg_c_api.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <new>

namespace
{
constexpr const char* kMyzelPluginId = "com.xensonar.myzelg";
constexpr uint32_t kCoreParamCount = 28u;
constexpr uint32_t kStageParamBase = 28u;
constexpr uint32_t kTotalParamCount = 32u; // 28 core + stage0(kind, strength) + stage1(kind, strength)
constexpr double kMidiBendRangeSemitones = 2.0;

inline double midiNoteToHz (int key, double tuningSemitones) noexcept
{
    return 440.0 * std::pow (2.0, ((double) key + tuningSemitones - 69.0) / 12.0);
}

inline void copyStr (char* dst, size_t cap, const char* src) noexcept
{
    if (! dst || cap == 0) return;
    if (! src) { dst[0] = '\0'; return; }
    const size_t n = std::min (cap - 1, std::strlen (src));
    if (n > 0) std::memcpy (dst, src, n);
    dst[n] = '\0';
}

struct MyzelClapInstance
{
    clap_plugin_t plugin {};
    const clap_host_t* host = nullptr;
    xg_myzel_t* synth = nullptr;
    double sampleRate = 48000.0;

    bool noteHeld = false;
    int32_t heldNoteId = -1;
    int16_t heldChannel = 0;
    int16_t heldKey = 60;
    double heldTuningSemitones = 0.0;
    double channelBendSemitones = 0.0;

    std::array<double, kTotalParamCount> cachedParams {};

    MyzelClapInstance()
    {
        for (uint32_t i = 0; i < kCoreParamCount; ++i)
        {
            xg_myzel_param_info_t info {};
            if (xg_myzel_param_info (i, &info) == XG_OK)
                cachedParams[i] = info.default_val;
        }
        // Stage 0 defaults: resonator (0), strength 0.35; Stage 1: bypassed (-1), strength 0.0
        cachedParams[28] = 0.0;
        cachedParams[29] = 0.35;
        cachedParams[30] = -1.0;
        cachedParams[31] = 0.0;
    }

    ~MyzelClapInstance()
    {
        if (synth)
        {
            xg_myzel_destroy (synth);
            synth = nullptr;
        }
    }

    void syncStage (uint32_t slot) noexcept
    {
        if (! synth || slot > 1u) return;
        const int32_t kind = static_cast<int32_t> (std::llround (cachedParams[kStageParamBase + slot * 2u]));
        const double str = cachedParams[kStageParamBase + slot * 2u + 1u];
        xg_myzel_set_stage (synth, slot, kind, str, 0.5, 0.5);
    }

    void applyParam (uint32_t id, double value) noexcept
    {
        if (id >= kTotalParamCount || ! std::isfinite (value)) return;
        if (id < kCoreParamCount)
        {
            xg_myzel_param_info_t info {};
            if (xg_myzel_param_info (id, &info) != XG_OK) return;
            const double clamped = std::clamp (value, info.min_val, info.max_val);
            cachedParams[id] = clamped;
            if (synth) xg_myzel_set_param (synth, id, clamped);
            return;
        }
        if (id == 28u || id == 30u)
        {
            const double maxK = static_cast<double> (xg_myzel_organ_kind_count()) - 1.0;
            cachedParams[id] = std::round (std::clamp (value, -1.0, maxK));
            syncStage (id == 28u ? 0u : 1u);
        }
        else
        {
            cachedParams[id] = std::clamp (value, 0.0, 1.0);
            syncStage (id == 29u ? 0u : 1u);
        }
    }

    void processEvent (const clap_event_header_t* hdr) noexcept
    {
        if (! hdr || hdr->space_id != CLAP_CORE_EVENT_SPACE_ID) return;
        switch (hdr->type)
        {
            case CLAP_EVENT_NOTE_ON:
            {
                const auto* ev = reinterpret_cast<const clap_event_note_t*> (hdr);
                noteHeld = true;
                heldNoteId = ev->note_id;
                heldChannel = ev->channel;
                heldKey = ev->key;
                heldTuningSemitones = 0.0;
                const double hz = midiNoteToHz (ev->key, channelBendSemitones);
                if (synth) xg_myzel_note_on_hz (synth, hz, ev->velocity);
                break;
            }
            case CLAP_EVENT_NOTE_OFF:
            case CLAP_EVENT_NOTE_CHOKE:
            {
                const auto* ev = reinterpret_cast<const clap_event_note_t*> (hdr);
                const bool match = ! noteHeld
                    || (ev->note_id >= 0 && ev->note_id == heldNoteId)
                    || ((ev->note_id < 0 || heldNoteId < 0) && (ev->key < 0 || ev->key == heldKey));
                if (match)
                {
                    noteHeld = false;
                    if (synth) xg_myzel_note_off (synth);
                }
                break;
            }
            case CLAP_EVENT_NOTE_EXPRESSION:
            {
                const auto* ev = reinterpret_cast<const clap_event_note_expression_t*> (hdr);
                if (ev->expression_id == CLAP_NOTE_EXPRESSION_TUNING && noteHeld && std::isfinite (ev->value))
                {
                    const bool match = (ev->note_id < 0 || ev->note_id == heldNoteId)
                                       && (ev->key < 0 || ev->key == heldKey);
                    if (match)
                    {
                        heldTuningSemitones = ev->value;
                        const double hz = midiNoteToHz (heldKey, heldTuningSemitones + channelBendSemitones);
                        if (synth) xg_myzel_note_bend_hz (synth, hz);
                    }
                }
                break;
            }
            case CLAP_EVENT_PARAM_VALUE:
            {
                const auto* ev = reinterpret_cast<const clap_event_param_value_t*> (hdr);
                applyParam (ev->param_id, ev->value);
                break;
            }
            case CLAP_EVENT_MIDI:
            {
                const auto* ev = reinterpret_cast<const clap_event_midi_t*> (hdr);
                const uint8_t status = ev->data[0] & 0xF0u;
                const int16_t ch = static_cast<int16_t> (ev->data[0] & 0x0Fu);
                if (status == 0x90u && ev->data[2] > 0u)
                {
                    noteHeld = true;
                    heldNoteId = -1;
                    heldChannel = ch;
                    heldKey = ev->data[1];
                    heldTuningSemitones = 0.0;
                    const double hz = midiNoteToHz (heldKey, channelBendSemitones);
                    if (synth) xg_myzel_note_on_hz (synth, hz, (double) ev->data[2] / 127.0);
                }
                else if (status == 0x80u || (status == 0x90u && ev->data[2] == 0u))
                {
                    if (ev->data[1] == heldKey)
                    {
                        noteHeld = false;
                        if (synth) xg_myzel_note_off (synth);
                    }
                }
                else if (status == 0xE0u)
                {
                    const int raw = (static_cast<int> (ev->data[2]) << 7) | static_cast<int> (ev->data[1]);
                    channelBendSemitones = ((double) raw - 8192.0) / 8192.0 * kMidiBendRangeSemitones;
                    if (noteHeld && synth)
                        xg_myzel_note_bend_hz (synth, midiNoteToHz (heldKey, heldTuningSemitones + channelBendSemitones));
                }
                else if (status == 0xB0u && (ev->data[1] == 123u || ev->data[1] == 120u))
                {
                    noteHeld = false;
                    if (synth) xg_myzel_note_off (synth);
                }
                break;
            }
            default:
                break;
        }
    }
};

uint32_t CLAP_ABI myzAudioPortsCount (const clap_plugin_t*, bool is_input)
{
    return is_input ? 0u : 1u;
}

bool CLAP_ABI myzAudioPortsGet (const clap_plugin_t*, uint32_t index, bool is_input, clap_audio_port_info_t* info)
{
    if (! info || is_input || index != 0u) return false;
    std::memset (info, 0, sizeof (*info));
    info->id = 0u;
    copyStr (info->name, sizeof (info->name), "Main Out");
    info->flags = CLAP_AUDIO_PORT_IS_MAIN;
    info->channel_count = 2u;
    info->port_type = CLAP_PORT_STEREO;
    info->in_place_pair = CLAP_INVALID_ID;
    return true;
}

const clap_plugin_audio_ports_t kMyzAudioPorts = { myzAudioPortsCount, myzAudioPortsGet };

uint32_t CLAP_ABI myzNotePortsCount (const clap_plugin_t*, bool is_input) { return is_input ? 1u : 0u; }

bool CLAP_ABI myzNotePortsGet (const clap_plugin_t*, uint32_t index, bool is_input, clap_note_port_info_t* info)
{
    if (! info || ! is_input || index != 0u) return false;
    std::memset (info, 0, sizeof (*info));
    info->id = 0u;
    info->supported_dialects = CLAP_NOTE_DIALECT_CLAP | CLAP_NOTE_DIALECT_MIDI;
    info->preferred_dialect = CLAP_NOTE_DIALECT_CLAP;
    copyStr (info->name, sizeof (info->name), "Microtonal Note In");
    return true;
}

const clap_plugin_note_ports_t kMyzNotePorts = { myzNotePortsCount, myzNotePortsGet };

uint32_t CLAP_ABI myzParamsCount (const clap_plugin_t*) { return kTotalParamCount; }

bool CLAP_ABI myzParamsGetInfo (const clap_plugin_t*, uint32_t idx, clap_param_info_t* out)
{
    if (! out || idx >= kTotalParamCount) return false;
    std::memset (out, 0, sizeof (*out));
    out->id = idx;
    if (idx < kCoreParamCount)
    {
        xg_myzel_param_info_t info {};
        if (xg_myzel_param_info (idx, &info) != XG_OK) return false;
        out->flags = CLAP_PARAM_IS_AUTOMATABLE;
        copyStr (out->name, sizeof (out->name), info.name);
        copyStr (out->module, sizeof (out->module), info.group);
        out->min_value = info.min_val;
        out->max_value = info.max_val;
        out->default_value = info.default_val;
        return true;
    }
    const double maxK = static_cast<double> (xg_myzel_organ_kind_count()) - 1.0;
    copyStr (out->module, sizeof (out->module), "Organ Stages");
    if (idx == 28u) { out->flags = CLAP_PARAM_IS_AUTOMATABLE | CLAP_PARAM_IS_STEPPED; copyStr (out->name, sizeof (out->name), "Stage 1 Organ"); out->min_value = -1.0; out->max_value = maxK; out->default_value = 0.0; }
    else if (idx == 29u) { out->flags = CLAP_PARAM_IS_AUTOMATABLE; copyStr (out->name, sizeof (out->name), "Stage 1 Strength"); out->min_value = 0.0; out->max_value = 1.0; out->default_value = 0.35; }
    else if (idx == 30u) { out->flags = CLAP_PARAM_IS_AUTOMATABLE | CLAP_PARAM_IS_STEPPED; copyStr (out->name, sizeof (out->name), "Stage 2 Organ"); out->min_value = -1.0; out->max_value = maxK; out->default_value = -1.0; }
    else { out->flags = CLAP_PARAM_IS_AUTOMATABLE; copyStr (out->name, sizeof (out->name), "Stage 2 Strength"); out->min_value = 0.0; out->max_value = 1.0; out->default_value = 0.0; }
    return true;
}

bool CLAP_ABI myzParamsGetValue (const clap_plugin_t* plugin, clap_id id, double* out)
{
    if (! plugin || ! plugin->plugin_data || ! out || id >= kTotalParamCount) return false;
    auto* self = static_cast<MyzelClapInstance*> (plugin->plugin_data);
    *out = (id < kCoreParamCount && self->synth) ? xg_myzel_get_param (self->synth, id) : self->cachedParams[id];
    return true;
}

bool CLAP_ABI myzParamsValueToText (const clap_plugin_t*, clap_id id, double val, char* buf, uint32_t cap)
{
    if (! buf || cap == 0u || id >= kTotalParamCount) return false;
    if (id == 28u || id == 30u)
    {
        const int32_t k = static_cast<int32_t> (std::llround (val));
        const char* name = (k >= 0) ? xg_myzel_organ_kind_name (static_cast<uint32_t> (k)) : nullptr;
        copyStr (buf, cap, name ? name : "bypass");
        return true;
    }
    if (id < kCoreParamCount)
    {
        xg_myzel_param_info_t info {};
        if (xg_myzel_param_info (id, &info) == XG_OK && info.unit && info.unit[0] != '\0')
        {
            std::snprintf (buf, cap, "%.1f %s", val, info.unit);
            return true;
        }
    }
    std::snprintf (buf, cap, "%.3f", val);
    return true;
}

bool CLAP_ABI myzParamsTextToValue (const clap_plugin_t*, clap_id id, const char* text, double* out)
{
    if (! text || ! out || id >= kTotalParamCount) return false;
    char* end = nullptr;
    const double v = std::strtod (text, &end);
    if (end == text || ! std::isfinite (v)) return false;
    clap_param_info_t pi {};
    if (! myzParamsGetInfo (nullptr, id, &pi)) return false;
    *out = std::clamp (v, pi.min_value, pi.max_value);
    return true;
}

void CLAP_ABI myzParamsFlush (const clap_plugin_t* plugin, const clap_input_events_t* in, const clap_output_events_t*)
{
    if (! plugin || ! plugin->plugin_data || ! in || ! in->size || ! in->get) return;
    auto* self = static_cast<MyzelClapInstance*> (plugin->plugin_data);
    const uint32_t count = in->size (in);
    for (uint32_t i = 0; i < count; ++i)
        self->processEvent (in->get (in, i));
}

const clap_plugin_params_t kMyzParams = {
    myzParamsCount, myzParamsGetInfo, myzParamsGetValue, myzParamsValueToText, myzParamsTextToValue, myzParamsFlush
};

bool CLAP_ABI myzStateSave (const clap_plugin_t* plugin, const clap_ostream_t* stream)
{
    if (! plugin || ! plugin->plugin_data || ! stream || ! stream->write) return false;
    auto* self = static_cast<MyzelClapInstance*> (plugin->plugin_data);
    xg_myzel_t* tmp = nullptr;
    xg_myzel_t* src = self->synth;
    if (! src)
    {
        tmp = xg_myzel_create (self->sampleRate);
        if (! tmp) return false;
        for (uint32_t i = 0; i < kCoreParamCount; ++i)
            xg_myzel_set_param (tmp, i, self->cachedParams[i]);
        xg_myzel_set_stage (tmp, 0u, static_cast<int32_t> (std::llround (self->cachedParams[28])), self->cachedParams[29], 0.5, 0.5);
        xg_myzel_set_stage (tmp, 1u, static_cast<int32_t> (std::llround (self->cachedParams[30])), self->cachedParams[31], 0.5, 0.5);
        src = tmp;
    }
    const size_t need = xg_myzel_state_byte_size();
    uint8_t stackBuf[512] {};
    if (need > sizeof (stackBuf)) { if (tmp) xg_myzel_destroy (tmp); return false; }
    size_t written = 0;
    const int32_t rc = xg_myzel_save_state (src, stackBuf, need, &written);
    if (tmp) xg_myzel_destroy (tmp);
    if (rc != XG_OK || written != need) return false;
    size_t sent = 0;
    while (sent < written)
    {
        const int64_t n = stream->write (stream, stackBuf + sent, written - sent);
        if (n <= 0) return false;
        sent += static_cast<size_t> (n);
    }
    return true;
}

bool CLAP_ABI myzStateLoad (const clap_plugin_t* plugin, const clap_istream_t* stream)
{
    if (! plugin || ! plugin->plugin_data || ! stream || ! stream->read) return false;
    auto* self = static_cast<MyzelClapInstance*> (plugin->plugin_data);
    const size_t need = xg_myzel_state_byte_size();
    uint8_t stackBuf[512] {};
    if (need > sizeof (stackBuf)) return false;
    size_t got = 0;
    while (got < need)
    {
        const int64_t n = stream->read (stream, stackBuf + got, need - got);
        if (n <= 0) return false;
        got += static_cast<size_t> (n);
    }
    xg_myzel_t* tmp = nullptr;
    xg_myzel_t* dst = self->synth;
    if (! dst)
    {
        tmp = xg_myzel_create (self->sampleRate);
        if (! tmp) return false;
        dst = tmp;
    }
    const int32_t rc = xg_myzel_load_state (dst, stackBuf, need);
    if (rc == XG_OK)
    {
        for (uint32_t i = 0; i < kCoreParamCount; ++i)
            self->cachedParams[i] = xg_myzel_get_param (dst, i);
    }
    if (tmp) xg_myzel_destroy (tmp);
    return rc == XG_OK;
}

const clap_plugin_state_t kMyzState = { myzStateSave, myzStateLoad };

bool CLAP_ABI myzInit (const clap_plugin_t* p) { return p && p->plugin_data; }
void CLAP_ABI myzDestroy (const clap_plugin_t* p) { if (p && p->plugin_data) delete static_cast<MyzelClapInstance*> (p->plugin_data); }

bool CLAP_ABI myzActivate (const clap_plugin_t* p, double sr, uint32_t, uint32_t)
{
    if (! p || ! p->plugin_data) return false;
    auto* self = static_cast<MyzelClapInstance*> (p->plugin_data);
    self->sampleRate = (sr >= 8000.0 && sr <= 384000.0) ? sr : 48000.0;
    if (self->synth) { xg_myzel_destroy (self->synth); self->synth = nullptr; }
    self->synth = xg_myzel_create (self->sampleRate);
    if (! self->synth) return false;
    for (uint32_t i = 0; i < kCoreParamCount; ++i)
        xg_myzel_set_param (self->synth, i, self->cachedParams[i]);
    self->syncStage (0u);
    self->syncStage (1u);
    self->noteHeld = false;
    return true;
}

void CLAP_ABI myzDeactivate (const clap_plugin_t* p)
{
    if (! p || ! p->plugin_data) return;
    auto* self = static_cast<MyzelClapInstance*> (p->plugin_data);
    if (self->synth) { xg_myzel_destroy (self->synth); self->synth = nullptr; }
    self->noteHeld = false;
}

bool CLAP_ABI myzStart (const clap_plugin_t*) { return true; }
void CLAP_ABI myzStop (const clap_plugin_t*) {}
void CLAP_ABI myzReset (const clap_plugin_t* p)
{
    if (! p || ! p->plugin_data) return;
    auto* self = static_cast<MyzelClapInstance*> (p->plugin_data);
    if (self->synth) xg_myzel_reset (self->synth);
    self->noteHeld = false;
}

clap_process_status CLAP_ABI myzProcess (const clap_plugin_t* p, const clap_process_t* process)
{
    if (! p || ! p->plugin_data || ! process) return CLAP_PROCESS_ERROR;
    auto* self = static_cast<MyzelClapInstance*> (p->plugin_data);
    if (! self->synth) return CLAP_PROCESS_ERROR;
    const uint32_t nFrames = process->frames_count;
    if (nFrames == 0u) return CLAP_PROCESS_CONTINUE;

    float* outL = nullptr;
    float* outR = nullptr;
    if (process->audio_outputs_count > 0u && process->audio_outputs && process->audio_outputs[0].data32)
    {
        outL = process->audio_outputs[0].channel_count >= 1u ? process->audio_outputs[0].data32[0] : nullptr;
        outR = process->audio_outputs[0].channel_count >= 2u ? process->audio_outputs[0].data32[1] : nullptr;
    }

    const uint32_t evCount = (process->in_events && process->in_events->size && process->in_events->get)
        ? process->in_events->size (process->in_events) : 0u;
    uint32_t evIdx = 0u, pos = 0u;

    while (pos < nFrames)
    {
        while (evIdx < evCount)
        {
            const clap_event_header_t* hdr = process->in_events->get (process->in_events, evIdx);
            if (! hdr || hdr->time > pos) break;
            self->processEvent (hdr);
            ++evIdx;
        }
        uint32_t nextT = nFrames;
        if (evIdx < evCount)
        {
            const clap_event_header_t* nextHdr = process->in_events->get (process->in_events, evIdx);
            if (nextHdr && nextHdr->time < nextT) nextT = nextHdr->time;
        }
        const uint32_t slice = nextT > pos ? (nextT - pos) : (nFrames - pos);
        if (outL)
            xg_myzel_process_stereo (self->synth, outL + pos, outR ? outR + pos : nullptr, slice);
        pos += slice;
    }
    while (evIdx < evCount)
    {
        self->processEvent (process->in_events->get (process->in_events, evIdx));
        ++evIdx;
    }
    return CLAP_PROCESS_CONTINUE;
}

const void* CLAP_ABI myzGetExt (const clap_plugin_t*, const char* id)
{
    if (! id) return nullptr;
    if (std::strcmp (id, CLAP_EXT_AUDIO_PORTS) == 0) return &kMyzAudioPorts;
    if (std::strcmp (id, CLAP_EXT_NOTE_PORTS) == 0) return &kMyzNotePorts;
    if (std::strcmp (id, CLAP_EXT_PARAMS) == 0) return &kMyzParams;
    if (std::strcmp (id, CLAP_EXT_STATE) == 0) return &kMyzState;
    return nullptr;
}

void CLAP_ABI myzOnMainThread (const clap_plugin_t*) {}

const char* const kMyzFeatures[] = {
    CLAP_PLUGIN_FEATURE_INSTRUMENT,
    CLAP_PLUGIN_FEATURE_SYNTHESIZER,
    CLAP_PLUGIN_FEATURE_STEREO,
    nullptr
};

const clap_plugin_descriptor_t kMyzDescriptor = {
    CLAP_VERSION_INIT,
    kMyzelPluginId,
    "XenSonar Myzel-G",
    "XenSonar",
    "https://github.com/xensonar",
    "https://github.com/xensonar",
    "https://github.com/xensonar",
    "1.0.0",
    "Microtonal spatial organ & Cosmos harmonic synth with morphing resonator/formant/shimmer stages from XenSonar.",
    kMyzFeatures
};
} // namespace

namespace xensonar_clap
{
const clap_plugin_descriptor_t* myzelGDescriptor() noexcept { return &kMyzDescriptor; }

const clap_plugin_t* createMyzelGPlugin (const clap_host_t* host) noexcept
{
    auto* inst = new (std::nothrow) MyzelClapInstance();
    if (! inst) return nullptr;
    inst->host = host;
    inst->plugin.desc = &kMyzDescriptor;
    inst->plugin.plugin_data = inst;
    inst->plugin.init = myzInit;
    inst->plugin.destroy = myzDestroy;
    inst->plugin.activate = myzActivate;
    inst->plugin.deactivate = myzDeactivate;
    inst->plugin.start_processing = myzStart;
    inst->plugin.stop_processing = myzStop;
    inst->plugin.reset = myzReset;
    inst->plugin.process = myzProcess;
    inst->plugin.get_extension = myzGetExt;
    inst->plugin.on_main_thread = myzOnMainThread;
    return &inst->plugin;
}
} // namespace xensonar_clap
