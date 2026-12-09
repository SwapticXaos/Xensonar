#pragma once
// Native C++ AudioWorklet processors for hot-path XenSonar worklets (zero JSC/GC overhead on the audio thread).
// Implements bit-faithful, protocol-identical C++ engines for `xensonar-raw-resident-v1` (Root-Follow-Loop)
// and `xen-drum-voices` (resident drum voices), while preserving identical JS MessagePort semantics.
#include "xg_script.h"
#include <memory>
#include <string>

namespace xg
{
class NativeWorkletProcessor
{
public:
    virtual ~NativeWorkletProcessor() = default;
    virtual void portMessage (const std::string& json, uint64_t frame) = 0;
    // 1: keep alive, 0: processor finished cleanly, -1: fatal error
    virtual int process (WorkletIO& io, uint64_t frame) = 0;
};

std::unique_ptr<NativeWorkletProcessor> createNativeWorkletProcessor (
    Context& ctx, int nodeId, const std::string& name, const std::string& optionsJson);
}
