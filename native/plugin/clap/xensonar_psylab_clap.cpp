/* CORE-ABI-01 / CLAP-01: XenSonar PsyLab CLAP 1.2 Instrument & FX Plugin.
 * Wraps the shared, JUCE-free C++20 engine (xg_c_api.h / libxg) directly:
 *   - All 56 PsyLab parameters exposed for DAW automation
 *   - Native per-note microtonal tuning via CLAP_NOTE_EXPRESSION_TUNING + MIDI pitch bend
 *   - Stereo audio output + optional stereo FX input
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
constexpr const char* kPluginId = "com.xensonar.psylab";
constexpr int kMaxTrackedVoices = 32;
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

struct TrackedVoice
{
    bool active = false;
    int32_t clapNoteId = -1;
    int32_t synthNoteId = 0;
    int16_t channel = 0;
    int16_t key = 60;
    double tuningSemitones = 0.0;
};

struct PsyLabClapInstance
{
    clap_plugin_t plugin {};
    const clap_host_t* host = nullptr;
    xg_psylab_t* synth = nullptr;
    double sampleRate = 48000.0;
    int32_t nextSynthId = 1;

    // Pre-allocated voice tracker and cached parameter values (zero alloc in process/get_value)
    std::array<TrackedVoice, kMaxTrackedVoices> voices {};
    std::array<double, 16> channelBendSemitones {};
    std::array<double, 56> cachedParams {};

    PsyLabClapInstance()
    {
        const uint32_t count = std::min<uint32_t> (56u, xg_psylab_param_count());
        for (uint32_t i = 0; i < count; ++i)
        {
            xg_psylab_param_info_t info {};
            if (xg_psylab_param_info (i, &info) == XG_OK)
                cachedParams[i] = info.default_val;
        }
    }

    ~PsyLabClapInstance()
    {
        if (synth)
        {
            xg_psylab_destroy (synth);
            synth = nullptr;
        }
    }

    void resetVoices() noexcept
    {
        for (auto& v : voices) v.active = false;
        channelBendSemitones.fill (0.0);
    }

    TrackedVoice* allocateVoiceSlot (int32_t clapNoteId, int16_t channel, int16_t key) noexcept
    {
        for (auto& v : voices)
            if (! v.active) return &v;
        // Reuse matching note if already active, else slot 0
        for (auto& v : voices)
            if (v.channel == channel && v.key == key && (clapNoteId < 0 || v.clapNoteId == clapNoteId))
                return &v;
        return &voices[0];
    }

    void handleNoteOn (int32_t clapNoteId, int16_t channel, int16_t key, double vel) noexcept
    {
        if (! synth) return;
        const int ch = std::clamp<int> (channel, 0, 15);
        TrackedVoice* slot = allocateVoiceSlot (clapNoteId, channel, key);
        const int32_t sid = (clapNoteId >= 0) ? clapNoteId : (nextSynthId++);
        slot->active = true;
        slot->clapNoteId = clapNoteId;
        slot->synthNoteId = sid;
        slot->channel = channel;
        slot->key = key;
        slot->tuningSemitones = 0.0;
        const double hz = midiNoteToHz (key, channelBendSemitones[(size_t) ch]);
        xg_psylab_note_on_hz (synth, sid, hz, vel);
    }

    void handleNoteOff (int32_t clapNoteId, int16_t channel, int16_t key, bool fast) noexcept
    {
        if (! synth) return;
        for (auto& v : voices)
        {
            if (! v.active) continue;
            const bool idMatch = (clapNoteId >= 0 && v.clapNoteId == clapNoteId);
            const bool keyMatch = (clapNoteId < 0 || v.clapNoteId < 0)
                                  && (channel < 0 || v.channel == channel)
                                  && (key < 0 || v.key == key);
            if (idMatch || keyMatch)
            {
                xg_psylab_note_off (synth, v.synthNoteId, fast ? 1 : 0);
                v.active = false;
            }
        }
    }

    void handleTuningExpression (int32_t clapNoteId, int16_t channel, int16_t key, double semitones) noexcept
    {
        if (! synth || ! std::isfinite (semitones)) return;
        for (auto& v : voices)
        {
            if (! v.active) continue;
            const bool idMatch = (clapNoteId >= 0 && v.clapNoteId == clapNoteId);
            const bool wildcardMatch = (clapNoteId < 0)
                                       && (channel < 0 || v.channel == channel)
                                       && (key < 0 || v.key == key);
            if (idMatch || wildcardMatch)
            {
                v.tuningSemitones = semitones;
                const int ch = std::clamp<int> (v.channel, 0, 15);
                const double hz = midiNoteToHz (v.key, v.tuningSemitones + channelBendSemitones[(size_t) ch]);
                xg_psylab_note_bend_hz (synth, v.synthNoteId, hz);
            }
        }
    }

    void handleChannelPitchBend (int16_t channel, double semitones) noexcept
    {
        if (! synth || ! std::isfinite (semitones)) return;
        const int ch = std::clamp<int> (channel, 0, 15);
        channelBendSemitones[(size_t) ch] = semitones;
        for (auto& v : voices)
        {
            if (! v.active || v.channel != ch) continue;
            const double hz = midiNoteToHz (v.key, v.tuningSemitones + semitones);
            xg_psylab_note_bend_hz (synth, v.synthNoteId, hz);
        }
    }

    void applyParam (uint32_t idx, double value) noexcept
    {
        if (idx >= cachedParams.size() || ! std::isfinite (value)) return;
        xg_psylab_param_info_t info {};
        if (xg_psylab_param_info (idx, &info) != XG_OK) return;
        const double clamped = std::clamp (value, info.min_val, info.max_val);
        cachedParams[idx] = clamped;
        if (synth)
            xg_psylab_set_param (synth, idx, clamped);
    }

    void processEvent (const clap_event_header_t* hdr) noexcept
    {
        if (! hdr || hdr->space_id != CLAP_CORE_EVENT_SPACE_ID) return;
        switch (hdr->type)
        {
            case CLAP_EVENT_NOTE_ON:
            {
                const auto* ev = reinterpret_cast<const clap_event_note_t*> (hdr);
                handleNoteOn (ev->note_id, ev->channel, ev->key, ev->velocity);
                break;
            }
            case CLAP_EVENT_NOTE_OFF:
            {
                const auto* ev = reinterpret_cast<const clap_event_note_t*> (hdr);
                handleNoteOff (ev->note_id, ev->channel, ev->key, false);
                break;
            }
            case CLAP_EVENT_NOTE_CHOKE:
            {
                const auto* ev = reinterpret_cast<const clap_event_note_t*> (hdr);
                handleNoteOff (ev->note_id, ev->channel, ev->key, true);
                break;
            }
            case CLAP_EVENT_NOTE_EXPRESSION:
            {
                const auto* ev = reinterpret_cast<const clap_event_note_expression_t*> (hdr);
                if (ev->expression_id == CLAP_NOTE_EXPRESSION_TUNING)
                    handleTuningExpression (ev->note_id, ev->channel, ev->key, ev->value);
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
                    handleNoteOn (-1, ch, ev->data[1], (double) ev->data[2] / 127.0);
                }
                else if (status == 0x80u || (status == 0x90u && ev->data[2] == 0u))
                {
                    handleNoteOff (-1, ch, ev->data[1], false);
                }
                else if (status == 0xE0u)
                {
                    const int raw = (static_cast<int> (ev->data[2]) << 7) | static_cast<int> (ev->data[1]);
                    const double norm = (static_cast<double> (raw) - 8192.0) / 8192.0;
                    handleChannelPitchBend (ch, norm * kMidiBendRangeSemitones);
                }
                else if (status == 0xB0u)
                {
                    if (ev->data[1] == 123u || ev->data[1] == 120u)
                    {
                        if (synth) xg_psylab_all_notes_off (synth);
                        resetVoices();
                    }
                    else if (ev->data[1] == 1u || ev->data[1] == 74u)
                    {
                        // Mod wheel / MPE Slide -> PsyLab Pad Y macro (param 37)
                        applyParam (37u, (double) ev->data[2] / 127.0);
                    }
                }
                break;
            }
            default:
                break;
        }
    }
};

/* ------------------------------------------------------------------ Extensions */

uint32_t CLAP_ABI extAudioPortsCount (const clap_plugin_t*, bool is_input)
{
    return is_input ? 1u : 1u; // 1 stereo FX input + 1 stereo main output
}

bool CLAP_ABI extAudioPortsGet (const clap_plugin_t*, uint32_t index, bool is_input, clap_audio_port_info_t* info)
{
    if (! info || index != 0u) return false;
    std::memset (info, 0, sizeof (*info));
    info->id = is_input ? 1u : 0u;
    copyStr (info->name, sizeof (info->name), is_input ? "FX In" : "Main Out");
    info->flags = CLAP_AUDIO_PORT_IS_MAIN;
    info->channel_count = 2u;
    info->port_type = CLAP_PORT_STEREO;
    info->in_place_pair = CLAP_INVALID_ID;
    return true;
}

const clap_plugin_audio_ports_t kExtAudioPorts = {
    extAudioPortsCount,
    extAudioPortsGet
};

uint32_t CLAP_ABI extNotePortsCount (const clap_plugin_t*, bool is_input)
{
    return is_input ? 1u : 0u;
}

bool CLAP_ABI extNotePortsGet (const clap_plugin_t*, uint32_t index, bool is_input, clap_note_port_info_t* info)
{
    if (! info || ! is_input || index != 0u) return false;
    std::memset (info, 0, sizeof (*info));
    info->id = 0u;
    info->supported_dialects = CLAP_NOTE_DIALECT_CLAP | CLAP_NOTE_DIALECT_MIDI;
    info->preferred_dialect = CLAP_NOTE_DIALECT_CLAP;
    copyStr (info->name, sizeof (info->name), "Microtonal Note In");
    return true;
}

const clap_plugin_note_ports_t kExtNotePorts = {
    extNotePortsCount,
    extNotePortsGet
};

uint32_t CLAP_ABI extParamsCount (const clap_plugin_t*)
{
    return xg_psylab_param_count();
}

bool CLAP_ABI extParamsGetInfo (const clap_plugin_t*, uint32_t param_index, clap_param_info_t* out)
{
    if (! out) return false;
    xg_psylab_param_info_t info {};
    if (xg_psylab_param_info (param_index, &info) != XG_OK) return false;
    std::memset (out, 0, sizeof (*out));
    out->id = info.index;
    out->flags = CLAP_PARAM_IS_AUTOMATABLE;
    out->cookie = nullptr;
    copyStr (out->name, sizeof (out->name), info.name);
    copyStr (out->module, sizeof (out->module), info.group);
    out->min_value = info.min_val;
    out->max_value = info.max_val;
    out->default_value = info.default_val;
    return true;
}

bool CLAP_ABI extParamsGetValue (const clap_plugin_t* plugin, clap_id param_id, double* out_value)
{
    if (! plugin || ! plugin->plugin_data || ! out_value) return false;
    auto* self = static_cast<PsyLabClapInstance*> (plugin->plugin_data);
    if (param_id >= self->cachedParams.size()) return false;
    *out_value = self->synth ? xg_psylab_get_param (self->synth, param_id) : self->cachedParams[param_id];
    return true;
}

bool CLAP_ABI extParamsValueToText (const clap_plugin_t*, clap_id param_id, double value, char* buf, uint32_t cap)
{
    if (! buf || cap == 0u) return false;
    xg_psylab_param_info_t info {};
    if (xg_psylab_param_info (param_id, &info) != XG_OK) return false;
    const double a = std::fabs (value);
    const char* unit = (info.unit && info.unit[0] != '\0') ? info.unit : "";
    if (unit[0] != '\0')
    {
        if (a >= 1000.0) std::snprintf (buf, cap, "%.0f %s", value, unit);
        else if (a >= 100.0) std::snprintf (buf, cap, "%.1f %s", value, unit);
        else if (a >= 10.0) std::snprintf (buf, cap, "%.2f %s", value, unit);
        else std::snprintf (buf, cap, "%.3f %s", value, unit);
    }
    else
    {
        if (a >= 100.0) std::snprintf (buf, cap, "%.1f", value);
        else if (a >= 10.0) std::snprintf (buf, cap, "%.2f", value);
        else std::snprintf (buf, cap, "%.3f", value);
    }
    return true;
}

bool CLAP_ABI extParamsTextToValue (const clap_plugin_t*, clap_id param_id, const char* text, double* out_value)
{
    if (! text || ! out_value) return false;
    xg_psylab_param_info_t info {};
    if (xg_psylab_param_info (param_id, &info) != XG_OK) return false;
    char* end = nullptr;
    const double v = std::strtod (text, &end);
    if (end == text || ! std::isfinite (v)) return false;
    *out_value = std::clamp (v, info.min_val, info.max_val);
    return true;
}

void CLAP_ABI extParamsFlush (const clap_plugin_t* plugin,
                              const clap_input_events_t* in,
                              const clap_output_events_t*)
{
    if (! plugin || ! plugin->plugin_data || ! in || ! in->size || ! in->get) return;
    auto* self = static_cast<PsyLabClapInstance*> (plugin->plugin_data);
    const uint32_t count = in->size (in);
    for (uint32_t i = 0; i < count; ++i)
        self->processEvent (in->get (in, i));
}

const clap_plugin_params_t kExtParams = {
    extParamsCount,
    extParamsGetInfo,
    extParamsGetValue,
    extParamsValueToText,
    extParamsTextToValue,
    extParamsFlush
};

bool CLAP_ABI extStateSave (const clap_plugin_t* plugin, const clap_ostream_t* stream)
{
    if (! plugin || ! plugin->plugin_data || ! stream || ! stream->write) return false;
    auto* self = static_cast<PsyLabClapInstance*> (plugin->plugin_data);

    // Ensure we serialize even if saved before activate()
    xg_psylab_t* tmp = nullptr;
    xg_psylab_t* src = self->synth;
    if (! src)
    {
        tmp = xg_psylab_create (self->sampleRate, 1);
        if (! tmp) return false;
        for (uint32_t i = 0; i < self->cachedParams.size(); ++i)
            xg_psylab_set_param (tmp, i, self->cachedParams[i]);
        src = tmp;
    }

    const size_t need = xg_psylab_state_byte_size();
    uint8_t stackBuf[1024] {};
    if (need > sizeof (stackBuf))
    {
        if (tmp) xg_psylab_destroy (tmp);
        return false;
    }
    size_t written = 0;
    const int32_t rc = xg_psylab_save_state (src, stackBuf, need, &written);
    if (tmp) xg_psylab_destroy (tmp);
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

bool CLAP_ABI extStateLoad (const clap_plugin_t* plugin, const clap_istream_t* stream)
{
    if (! plugin || ! plugin->plugin_data || ! stream || ! stream->read) return false;
    auto* self = static_cast<PsyLabClapInstance*> (plugin->plugin_data);

    const size_t need = xg_psylab_state_byte_size();
    uint8_t stackBuf[1024] {};
    if (need > sizeof (stackBuf)) return false;

    size_t got = 0;
    while (got < need)
    {
        const int64_t n = stream->read (stream, stackBuf + got, need - got);
        if (n <= 0) return false;
        got += static_cast<size_t> (n);
    }

    xg_psylab_t* tmp = nullptr;
    xg_psylab_t* dst = self->synth;
    if (! dst)
    {
        tmp = xg_psylab_create (self->sampleRate, 1);
        if (! tmp) return false;
        dst = tmp;
    }
    const int32_t rc = xg_psylab_load_state (dst, stackBuf, need);
    if (rc == XG_OK)
    {
        for (uint32_t i = 0; i < self->cachedParams.size(); ++i)
            self->cachedParams[i] = xg_psylab_get_param (dst, i);
    }
    if (tmp) xg_psylab_destroy (tmp);
    return rc == XG_OK;
}

const clap_plugin_state_t kExtState = {
    extStateSave,
    extStateLoad
};

/* ------------------------------------------------------------------ Plugin Lifecycle */

bool CLAP_ABI pluginInit (const clap_plugin_t* plugin)
{
    return plugin != nullptr && plugin->plugin_data != nullptr;
}

void CLAP_ABI pluginDestroy (const clap_plugin_t* plugin)
{
    if (! plugin || ! plugin->plugin_data) return;
    auto* self = static_cast<PsyLabClapInstance*> (plugin->plugin_data);
    delete self;
}

bool CLAP_ABI pluginActivate (const clap_plugin_t* plugin,
                              double sample_rate,
                              uint32_t min_frames_count,
                              uint32_t max_frames_count)
{
    (void) min_frames_count;
    (void) max_frames_count;
    if (! plugin || ! plugin->plugin_data) return false;
    auto* self = static_cast<PsyLabClapInstance*> (plugin->plugin_data);
    self->sampleRate = (sample_rate >= 8000.0 && sample_rate <= 384000.0) ? sample_rate : 48000.0;
    if (self->synth)
    {
        xg_psylab_destroy (self->synth);
        self->synth = nullptr;
    }
    self->synth = xg_psylab_create (self->sampleRate, 1);
    if (! self->synth) return false;
    for (uint32_t i = 0; i < self->cachedParams.size(); ++i)
        xg_psylab_set_param (self->synth, i, self->cachedParams[i]);
    self->resetVoices();
    return true;
}

void CLAP_ABI pluginDeactivate (const clap_plugin_t* plugin)
{
    if (! plugin || ! plugin->plugin_data) return;
    auto* self = static_cast<PsyLabClapInstance*> (plugin->plugin_data);
    if (self->synth)
    {
        xg_psylab_destroy (self->synth);
        self->synth = nullptr;
    }
    self->resetVoices();
}

bool CLAP_ABI pluginStartProcessing (const clap_plugin_t*) { return true; }
void CLAP_ABI pluginStopProcessing (const clap_plugin_t*) {}

void CLAP_ABI pluginReset (const clap_plugin_t* plugin)
{
    if (! plugin || ! plugin->plugin_data) return;
    auto* self = static_cast<PsyLabClapInstance*> (plugin->plugin_data);
    if (self->synth) xg_psylab_reset (self->synth);
    self->resetVoices();
}

clap_process_status CLAP_ABI pluginProcess (const clap_plugin_t* plugin, const clap_process_t* process)
{
    if (! plugin || ! plugin->plugin_data || ! process) return CLAP_PROCESS_ERROR;
    auto* self = static_cast<PsyLabClapInstance*> (plugin->plugin_data);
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

    const float* inL = nullptr;
    const float* inR = nullptr;
    if (process->audio_inputs_count > 0u && process->audio_inputs && process->audio_inputs[0].data32)
    {
        const uint64_t cm = process->audio_inputs[0].constant_mask;
        const bool allConst = (process->audio_inputs[0].channel_count == 2u && (cm & 3u) == 3u);
        if (! allConst)
        {
            inL = process->audio_inputs[0].channel_count >= 1u ? process->audio_inputs[0].data32[0] : nullptr;
            inR = process->audio_inputs[0].channel_count >= 2u ? process->audio_inputs[0].data32[1] : nullptr;
        }
    }

    const uint32_t evCount = (process->in_events && process->in_events->size && process->in_events->get)
        ? process->in_events->size (process->in_events) : 0u;
    uint32_t evIdx = 0u;
    uint32_t pos = 0u;

    while (pos < nFrames)
    {
        // Dispatch all events at or before `pos`
        while (evIdx < evCount)
        {
            const clap_event_header_t* hdr = process->in_events->get (process->in_events, evIdx);
            if (! hdr || hdr->time > pos) break;
            self->processEvent (hdr);
            ++evIdx;
        }

        uint32_t nextEventFrame = nFrames;
        if (evIdx < evCount)
        {
            const clap_event_header_t* nextHdr = process->in_events->get (process->in_events, evIdx);
            if (nextHdr && nextHdr->time < nextEventFrame)
                nextEventFrame = nextHdr->time;
        }
        const uint32_t slice = nextEventFrame > pos ? (nextEventFrame - pos) : (nFrames - pos);
        if (outL)
        {
            xg_psylab_process_stereo (self->synth,
                                      inL ? inL + pos : nullptr,
                                      inR ? inR + pos : nullptr,
                                      outL + pos,
                                      outR ? outR + pos : nullptr,
                                      slice);
        }
        pos += slice;
    }

    // Drain any trailing events stamped at >= nFrames
    while (evIdx < evCount)
    {
        self->processEvent (process->in_events->get (process->in_events, evIdx));
        ++evIdx;
    }

    return CLAP_PROCESS_CONTINUE;
}

const void* CLAP_ABI pluginGetExtension (const clap_plugin_t*, const char* id)
{
    if (! id) return nullptr;
    if (std::strcmp (id, CLAP_EXT_AUDIO_PORTS) == 0) return &kExtAudioPorts;
    if (std::strcmp (id, CLAP_EXT_NOTE_PORTS) == 0) return &kExtNotePorts;
    if (std::strcmp (id, CLAP_EXT_PARAMS) == 0) return &kExtParams;
    if (std::strcmp (id, CLAP_EXT_STATE) == 0) return &kExtState;
    return nullptr;
}

void CLAP_ABI pluginOnMainThread (const clap_plugin_t*) {}

/* ------------------------------------------------------------------ Factory & Entry */

const char* const kPluginFeatures[] = {
    CLAP_PLUGIN_FEATURE_INSTRUMENT,
    CLAP_PLUGIN_FEATURE_SYNTHESIZER,
    CLAP_PLUGIN_FEATURE_AUDIO_EFFECT,
    CLAP_PLUGIN_FEATURE_STEREO,
    nullptr
};

const clap_plugin_descriptor_t kPluginDescriptor = {
    CLAP_VERSION_INIT,
    kPluginId,
    "XenSonar PsyLab",
    "XenSonar",
    "https://github.com/xensonar",
    "https://github.com/xensonar",
    "https://github.com/xensonar",
    "1.0.0",
    "Microtonal 3-operator Hydra FM, Shepard Escher stack, vocal formant, Hilbert spiral & Lorenz chaos synth/FX from XenSonar.",
    kPluginFeatures
};

const clap_plugin_t* CLAP_ABI factoryCreatePlugin (const clap_plugin_factory_t*,
                                                   const clap_host_t* host,
                                                   const char* plugin_id)
{
    if (! host || ! plugin_id || ! clap_version_is_compatible (host->clap_version))
        return nullptr;
    if (std::strcmp (plugin_id, kPluginId) != 0)
        return nullptr;

    auto* inst = new (std::nothrow) PsyLabClapInstance();
    if (! inst) return nullptr;
    inst->host = host;
    inst->plugin.desc = &kPluginDescriptor;
    inst->plugin.plugin_data = inst;
    inst->plugin.init = pluginInit;
    inst->plugin.destroy = pluginDestroy;
    inst->plugin.activate = pluginActivate;
    inst->plugin.deactivate = pluginDeactivate;
    inst->plugin.start_processing = pluginStartProcessing;
    inst->plugin.stop_processing = pluginStopProcessing;
    inst->plugin.reset = pluginReset;
    inst->plugin.process = pluginProcess;
    inst->plugin.get_extension = pluginGetExtension;
    inst->plugin.on_main_thread = pluginOnMainThread;
    return &inst->plugin;
}
} // namespace

namespace xensonar_clap
{
const clap_plugin_descriptor_t* psyLabDescriptor() noexcept { return &kPluginDescriptor; }

const clap_plugin_t* createPsyLabPlugin (const clap_host_t* host) noexcept
{
    return factoryCreatePlugin (nullptr, host, kPluginId);
}
} // namespace xensonar_clap

#ifndef XENSONAR_CLAP_BUNDLE
namespace
{
uint32_t CLAP_ABI factoryGetPluginCount (const clap_plugin_factory_t*) { return 1u; }

const clap_plugin_descriptor_t* CLAP_ABI factoryGetPluginDescriptor (const clap_plugin_factory_t*, uint32_t index)
{
    return index == 0u ? &kPluginDescriptor : nullptr;
}

const clap_plugin_factory_t kPluginFactory = {
    factoryGetPluginCount,
    factoryGetPluginDescriptor,
    factoryCreatePlugin
};

bool CLAP_ABI entryInit (const char*) { return true; }
void CLAP_ABI entryDeinit (void) {}

const void* CLAP_ABI entryGetFactory (const char* factory_id)
{
    if (! factory_id) return nullptr;
    if (std::strcmp (factory_id, CLAP_PLUGIN_FACTORY_ID) == 0)
        return &kPluginFactory;
    return nullptr;
}
} // namespace

extern "C" {
CLAP_EXPORT extern const clap_plugin_entry_t clap_entry = {
    CLAP_VERSION_INIT,
    entryInit,
    entryDeinit,
    entryGetFactory
};
}
#endif
