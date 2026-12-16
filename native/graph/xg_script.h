#pragma once
/* AudioWorklet support (NATIVE-GRAPH-01): the graph side, independent of any JS engine.

   A ScriptHost is one AudioWorkletGlobalScope (one per context, as in the browser). It runs on the audio thread:
   modules are evaluated, processors constructed, process() called and port messages delivered between or during
   quanta, as Chromium does on its audio rendering thread. The desktop shell supplies a JavaScriptCore host
   (xg_jsc.cpp) on Linux and macOS; without one, worklets are not available.

   Port messages travel as JSON text in which typed arrays, ArrayBuffers and WebAssembly modules are tagged objects
   ({"\u0001":"Float32Array","b":"<base64>"}, see the encoders in xg_jsc.cpp and native_audio_shim.js). */
#include "xg_node.h"

namespace xg
{
struct WorkletIO
{
    struct ParamValues { const std::string* name; const float* values; size_t count; };   // count 1 or kQuantum
    std::vector<const Bus*> inputs;          // nullptr: input not connected (the processor sees [])
    std::vector<Bus*> outputs;
    std::vector<uint8_t> outUsed;            // 1: output has downstream fanout, 0: unconnected
    std::vector<ParamValues> params;
};

class ScriptHost
{
public:
    virtual ~ScriptHost() = default;
    virtual bool evaluate (const std::string& code, std::string& error) = 0;
    // a processor instance; nullptr on error (error filled)
    virtual void* construct (int nodeId, const std::string& name, const std::string& optionsJson, std::string& error) = 0;
    // 1: keep alive, 0: process() returned false, -1: it threw (error filled)
    virtual int process (void* processor, WorkletIO& io, std::string& error) = 0;
    virtual void message (void* processor, const std::string& json) = 0;
    virtual void destroy (void* processor) = 0;
    virtual void setTime (uint64_t frame) = 0;   // currentFrame / currentTime of the next quantum
};

class NativeWorkletProcessor;
struct JVal;

/* AudioWorkletNode. Options (create command): name, numberOfInputs, numberOfOutputs, outputChannelCount [..],
   params [[name, default, min, max, "a-rate"|"k-rate"], ...], parameterData {name: value}, processorOptions (JSON
   text, tagged as above). Follows Blink's AudioWorkletHandler: the processor counts as a started source while it is
   alive; process() returning false or throwing ends it for good (silence, tail 0); a parameter's array has 128
   values when it is sample accurate (a-rate) and differs within the quantum, else one value; with one input, one
   output and no outputChannelCount the output follows the input's channel count. */
class WorkletNode : public Node
{
public:
    struct ParamSpec { std::string name; float def, min, max; bool audioRate; };
    WorkletNode (Context& c, std::string name, int numInputs, int numOutputs, std::vector<int> outputChannelCount,
                 std::vector<ParamSpec> params, std::map<std::string, float> parameterData, std::string processorOptions);
    ~WorkletNode() override;
    const std::string& getProcessorName() const noexcept { return processorName; }
    // Message thread: pre-construct a native C++ worklet processor so the audio thread does zero allocation on start.
    bool prepareNative();
    bool hasPreparedNative() const noexcept { return nativeProc != nullptr; }
    void process() override;
    bool needsAutomaticPull() const override { return true; }
    bool requiresTailProcessing() const override { return true; }
    double tailTime() const override;
    bool propagatesSilence() const override;
    void portMessage (const std::string& json, const std::shared_ptr<const JVal>& parsed = {});     // audio thread (command)

private:
    struct PendingMessage { std::string json; std::shared_ptr<const JVal> parsed; };
    void construct();
    void finish (bool error, const std::string& message);
    const std::string processorName, options;
    const bool dynamicChannels;
    std::vector<std::pair<std::string, Param*>> paramList;
    std::vector<std::vector<float>> paramValues;
    std::vector<PendingMessage> pendingMessages;
    std::shared_ptr<NativeWorkletProcessor> nativeProc;
    void* processor = nullptr;
    enum class State { Pending, Running, Finished } state = State::Pending;
    WorkletIO io;
};
}

namespace xg
{
/* MediaStreamAudioDestinationNode: 1 input (stereo, explicit), no output. While `active` (the page uses its
   .stream), the input goes to the page in chunks of kChunk frames (OutEvent Pcm, interleaved stereo), where a
   web view context turns it into a real MediaStream. */
class StreamOutNode : public Node
{
public:
    static constexpr int kChunk = 2048;
    explicit StreamOutNode (Context& c);
    void process() override;
    bool setProp (const std::string& name, Value& v) override;
    bool needsAutomaticPull() const override { return true; }
    bool propagatesSilence() const override { return false; }

private:
    bool active = false;
    std::vector<float> chunk;
    int fill = 0;
};

/* MediaStreamAudioSourceNode: no input, 1 stereo output fed with PCM from the page (["pcm", node, base64 float32
   interleaved stereo]). Plays after a short cushion (kCushion frames), silence when it runs dry. */
class StreamInNode : public Node
{
public:
    static constexpr int kRing = 1 << 15, kCushion = 2048;
    explicit StreamInNode (Context& c);
    void process() override;
    bool propagatesSilence() const override { return false; }
    void push (const std::vector<float>& interleaved);         // audio thread (command)

private:
    std::vector<float> ring;                                   // interleaved stereo
    size_t readPos = 0, writePos = 0;
    bool primed = false;
};
}
