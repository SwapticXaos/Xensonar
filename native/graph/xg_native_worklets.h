#pragma once
// Native C++ AudioWorklet processors for hot-path XenSonar worklets (zero JSC/GC overhead on the audio thread).
// Implements bit-faithful, protocol-identical C++ engines for `xensonar-raw-resident-v1` (Root-Follow-Loop)
// and `xen-drum-voices` (resident drum voices), while preserving identical JS MessagePort semantics.
#include "xg_script.h"
#include <limits>
#include <memory>
#include <string>
#include <utility>
#include <vector>

namespace xg
{
// Compact JSON tree parsed on the message thread for zero-allocation audio-thread delivery to native worklets.
struct JVal
{
    enum class T { Null, Num, Str, Bool, Arr, Obj } t = T::Null;
    double n = 0.0;
    std::string s;
    std::vector<JVal> a;
    std::vector<std::pair<std::string, JVal>> o;

    bool isNull() const { return t == T::Null; }
    bool isNum() const { return t == T::Num; }
    bool isStr() const { return t == T::Str; }
    bool isBool() const { return t == T::Bool; }
    bool isArr() const { return t == T::Arr; }
    bool isObj() const { return t == T::Obj; }
    double num (double d = 0.0) const { return t == T::Num ? n : t == T::Bool ? n : d; }
    bool boolean (bool d = false) const { return t == T::Bool ? (n != 0.0) : t == T::Num ? (n != 0.0) : d; }
    const JVal* field (const char* key) const
    {
        if (t != T::Obj) return nullptr;
        for (const auto& [k, v] : o)
            if (k == key) return &v;
        return nullptr;
    }
    double numField (const char* key, double d = std::numeric_limits<double>::quiet_NaN()) const
    {
        const JVal* v = field (key);
        return v && (v->t == T::Num || v->t == T::Bool) ? v->n : d;
    }
    const std::string* strFieldPtr (const char* key) const
    {
        const JVal* v = field (key);
        return v && v->t == T::Str ? &v->s : nullptr;
    }
    bool strFieldEq (const char* key, const char* expected) const
    {
        const std::string* p = strFieldPtr (key);
        return p != nullptr && *p == expected;
    }
    bool strFieldEq (const char* key, const std::string& expected) const
    {
        const std::string* p = strFieldPtr (key);
        return p != nullptr && *p == expected;
    }
    std::string strField (const char* key) const
    {
        const JVal* v = field (key);
        return v && v->t == T::Str ? v->s : std::string();
    }
};

bool isNativeWorkletName (const std::string& name);
std::shared_ptr<const JVal> parseWorkletJson (const std::string& json);
bool parseWorkletJsonVal (const std::string& text, JVal& out);
std::string workletJsonEscape (const std::string& s);
std::string workletFmtNum (double v);
void emitWorkletMsg (Context& ctx, int nodeId, const std::string& payloadJson);

class NativeWorkletProcessor
{
public:
    virtual ~NativeWorkletProcessor() = default;
    // Called once on the audio thread when the WorkletNode transitions Pending -> Running.
    virtual void onStart() {}
    virtual void portMessage (const std::string& json, uint64_t frame) = 0;
    virtual void portMessageParsed (const JVal& msg, uint64_t frame) = 0;
    // 1: keep alive, 0: processor finished cleanly, -1: fatal error
    virtual int process (WorkletIO& io, uint64_t frame) = 0;
};

std::unique_ptr<NativeWorkletProcessor> createMyzelGProcessor (
    Context& ctx, int nodeId, const std::string& optionsJson);

std::unique_ptr<NativeWorkletProcessor> createPsyLabProcessor (
    Context& ctx, int nodeId, const std::string& optionsJson);

std::unique_ptr<NativeWorkletProcessor> createMasterPcmCaptureProcessor (
    Context& ctx, int nodeId, const std::string& optionsJson);

std::unique_ptr<NativeWorkletProcessor> createStemsCaptureProcessor (
    Context& ctx, int nodeId, const std::string& optionsJson);

std::unique_ptr<NativeWorkletProcessor> createMultitrackCaptureProcessor (
    Context& ctx, int nodeId, const std::string& optionsJson);

std::unique_ptr<NativeWorkletProcessor> createNativeWorkletProcessor (
    Context& ctx, int nodeId, const std::string& name, const std::string& optionsJson);
}
