// ScriptHost on JavaScriptCore (Linux: the libjavascriptcoregtk that WebKitGTK brings; macOS: the system framework).
// One JSGlobalContext per audio context, used from the audio thread; the JSC API serialises access through its VM lock,
// so the message thread may release processors (WorkletNode destruction) at any time.
#include "xg_jsc.h"
#include "xg_script.h"
#include <JavaScriptCore/JavaScript.h>
#include <cstring>

namespace xg
{
namespace
{
const char* const kPrelude =
#include "xg_jsc_prelude.inc"
    ;

struct Str
{
    JSStringRef s;
    explicit Str (const char* c) : s (JSStringCreateWithUTF8CString (c)) {}
    explicit Str (const std::string& c) : s (JSStringCreateWithUTF8CString (c.c_str())) {}
    ~Str() { JSStringRelease (s); }
    operator JSStringRef() const { return s; }
};

std::string toUtf8 (JSContextRef ctx, JSValueRef v)
{
    if (! v) return {};
    JSStringRef s = JSValueToStringCopy (ctx, v, nullptr);
    if (! s) return {};
    std::string out (JSStringGetMaximumUTF8CStringSize (s), '\0');
    out.resize (JSStringGetUTF8CString (s, out.data(), out.size()) - 1);
    JSStringRelease (s);
    return out;
}

std::string describe (JSContextRef ctx, JSValueRef exception)
{
    std::string m = toUtf8 (ctx, exception);
    if (JSValueIsObject (ctx, exception))
    {
        JSValueRef stack = JSObjectGetProperty (ctx, (JSObjectRef) exception, Str ("stack"), nullptr);
        if (stack && JSValueIsString (ctx, stack)) m += " | " + toUtf8 (ctx, stack).substr (0, 600);
    }
    return m;
}

class JscHost : public ScriptHost
{
public:
    explicit JscHost (Context& c) : graph (c)
    {
        JSClassDefinition def = kJSClassDefinitionEmpty;
        def.className = "XenNativeHook";
        def.callAsFunction = &JscHost::hook;
        hookClass = JSClassCreate (&def);
        ctx = JSGlobalContextCreate (nullptr);
        JSGlobalContextSetName (ctx, Str ("XenSonar AudioWorkletGlobalScope"));
        JSObjectRef global = JSContextGetGlobalObject (ctx);
        JSValueRef ex = nullptr;
        JSObjectRef st = JSObjectMakeTypedArray (ctx, kJSTypedArrayTypeFloat64Array, 2, &ex);
        auto* p = static_cast<double*> (JSObjectGetTypedArrayBytesPtr (ctx, st, nullptr));
        p[0] = 0; p[1] = c.sampleRate;
        JSObjectSetProperty (ctx, global, Str ("__xenState"), st, kJSPropertyAttributeNone, nullptr);
        stateArray = st;
        JSValueProtect (ctx, stateArray);
        hooks[0] = { this, 0 };
        hooks[1] = { this, 1 };
        JSObjectSetProperty (ctx, global, Str ("__xenPost"), JSObjectMake (ctx, hookClass, &hooks[0]), kJSPropertyAttributeNone, nullptr);
        JSObjectSetProperty (ctx, global, Str ("__xenLog"), JSObjectMake (ctx, hookClass, &hooks[1]), kJSPropertyAttributeNone, nullptr);
        std::string error;
        if (! evaluate (kPrelude, error)) emitLog (2, "prelude: " + error);
        constructFn = function ("__xenConstruct");
        messageFn = function ("__xenMessage");
        processName = JSStringCreateWithUTF8CString ("process");
    }

    ~JscHost() override
    {
        for (JSObjectRef f : { constructFn, messageFn, stateArray }) if (f) JSValueUnprotect (ctx, f);
        JSStringRelease (processName);
        JSGlobalContextRelease (ctx);
        JSClassRelease (hookClass);
    }

    bool evaluate (const std::string& code, std::string& error) override
    {
        JSValueRef ex = nullptr;
        JSEvaluateScript (ctx, Str (code), nullptr, nullptr, 1, &ex);
        if (ex) { error = describe (ctx, ex); return false; }
        return true;
    }

    void* construct (int nodeId, const std::string& name, const std::string& optionsJson, std::string& error) override
    {
        if (! constructFn) { error = "AudioWorkletGlobalScope failed to start"; return nullptr; }
        JSValueRef args[] = { JSValueMakeNumber (ctx, nodeId), JSValueMakeString (ctx, Str (name)), JSValueMakeString (ctx, Str (optionsJson)) };
        JSValueRef ex = nullptr;
        JSValueRef obj = JSObjectCallAsFunction (ctx, constructFn, nullptr, 3, args, &ex);
        if (ex || ! obj || ! JSValueIsObject (ctx, obj)) { error = ex ? describe (ctx, ex) : "the processor constructor returned no object"; return nullptr; }
        auto* p = new Proc();
        p->obj = (JSObjectRef) obj;
        p->node = nodeId;
        JSValueProtect (ctx, p->obj);
        p->inputs = JSObjectMakeArray (ctx, 0, nullptr, nullptr);   JSValueProtect (ctx, p->inputs);
        p->outputs = JSObjectMakeArray (ctx, 0, nullptr, nullptr);  JSValueProtect (ctx, p->outputs);
        p->params = JSObjectMake (ctx, nullptr, nullptr);           JSValueProtect (ctx, p->params);
        return p;
    }

    int process (void* handle, WorkletIO& io, std::string& error) override
    {
        auto& p = *static_cast<Proc*> (handle);
        // the arrays are made again only when a channel count changes, as in Chromium
        shape (p.inputs, p.inShape, p.inArrays, io.inputs.size(), [&] (size_t i) { return io.inputs[i] ? io.inputs[i]->channels : 0; });
        shape (p.outputs, p.outShape, p.outArrays, io.outputs.size(), [&] (size_t i) { return io.outputs[i]->channels; });
        for (size_t i = 0; i < io.inputs.size(); ++i)
            for (size_t c = 0; c < p.inArrays[i].size(); ++c)
                std::memcpy (bytes (p.inArrays[i][c]), io.inputs[i]->ch ((int) c), sizeof (float) * kQuantum);
        for (auto& out : p.outArrays)
            for (JSObjectRef a : out) std::memset (bytes (a), 0, sizeof (float) * kQuantum);
        if (p.paramArrays.size() != io.params.size())
        {
            for (auto& pa : p.paramArrays) { JSValueUnprotect (ctx, pa.full); JSValueUnprotect (ctx, pa.single); }
            p.paramArrays.clear();
            for (auto& v : io.params)
            {
                ParamArrays pa { JSObjectMakeTypedArray (ctx, kJSTypedArrayTypeFloat32Array, kQuantum, nullptr),
                                 JSObjectMakeTypedArray (ctx, kJSTypedArrayTypeFloat32Array, 1, nullptr),
                                 JSStringCreateWithUTF8CString (v.name->c_str()), 0 };
                JSValueProtect (ctx, pa.full); JSValueProtect (ctx, pa.single);
                p.paramArrays.push_back (pa);
            }
        }
        for (size_t k = 0; k < io.params.size(); ++k)
        {
            auto& pa = p.paramArrays[k];
            JSObjectRef a = io.params[k].count == 1 ? pa.single : pa.full;
            std::memcpy (bytes (a), io.params[k].values, sizeof (float) * io.params[k].count);
            if (pa.shown != io.params[k].count)
            {
                JSObjectSetProperty (ctx, p.params, pa.name, a, kJSPropertyAttributeNone, nullptr);
                pa.shown = io.params[k].count;
            }
        }
        JSValueRef ex = nullptr;
        JSValueRef fn = JSObjectGetProperty (ctx, p.obj, processName, &ex);
        if (ex || ! fn || ! JSValueIsObject (ctx, fn) || ! JSObjectIsFunction (ctx, (JSObjectRef) fn))
        {
            error = ex ? describe (ctx, ex) : "the processor has no process() method";
            return -1;
        }
        JSValueRef args[] = { p.inputs, p.outputs, p.params };
        JSValueRef r = JSObjectCallAsFunction (ctx, (JSObjectRef) fn, p.obj, 3, args, &ex);
        if (ex) { error = describe (ctx, ex); return -1; }
        for (size_t i = 0; i < io.outputs.size(); ++i)
            for (size_t c = 0; c < p.outArrays[i].size(); ++c)
                if (const float* src = bytes (p.outArrays[i][c]))
                    std::memcpy (io.outputs[i]->ch ((int) c), src, sizeof (float) * kQuantum);
        return JSValueToBoolean (ctx, r) ? 1 : 0;
    }

    void message (void* handle, const std::string& json) override
    {
        auto& p = *static_cast<Proc*> (handle);
        if (! messageFn) return;
        JSValueRef args[] = { p.obj, JSValueMakeString (ctx, Str (json)) };
        JSValueRef ex = nullptr;
        JSObjectCallAsFunction (ctx, messageFn, nullptr, 2, args, &ex);
        if (ex) emitLog (2, "port message handler: " + describe (ctx, ex), p.node);
    }

    void destroy (void* handle) override
    {
        auto* p = static_cast<Proc*> (handle);
        for (JSObjectRef o : { p->obj, p->inputs, p->outputs, p->params }) JSValueUnprotect (ctx, o);
        for (auto* list : { &p->inArrays, &p->outArrays })
            for (auto& chans : *list) for (JSObjectRef a : chans) JSValueUnprotect (ctx, a);
        for (auto& pa : p->paramArrays) { JSValueUnprotect (ctx, pa.full); JSValueUnprotect (ctx, pa.single); JSStringRelease (pa.name); }
        delete p;
    }

    void setTime (uint64_t frame) override
    {
        if (auto* s = static_cast<double*> (JSObjectGetTypedArrayBytesPtr (ctx, stateArray, nullptr))) s[0] = (double) frame;
    }

private:
    struct ParamArrays { JSObjectRef full, single; JSStringRef name; size_t shown; };
    struct Proc
    {
        JSObjectRef obj = nullptr, inputs = nullptr, outputs = nullptr, params = nullptr;
        std::vector<int> inShape, outShape;
        std::vector<std::vector<JSObjectRef>> inArrays, outArrays;   // reachable from inputs / outputs
        std::vector<ParamArrays> paramArrays;
        int node = 0;
    };
    struct Hook { JscHost* host; int kind; };

    float* bytes (JSObjectRef a) { return static_cast<float*> (JSObjectGetTypedArrayBytesPtr (ctx, a, nullptr)); }

    template <typename ChannelsOf>
    void shape (JSObjectRef list, std::vector<int>& current, std::vector<std::vector<JSObjectRef>>& arrays, size_t count, ChannelsOf channelsOf)
    {
        bool same = current.size() == count;
        for (size_t i = 0; same && i < count; ++i) same = current[i] == channelsOf (i);
        if (same) return;
        current.resize (count);
        arrays.resize (count);
        JSObjectSetProperty (ctx, list, Str ("length"), JSValueMakeNumber (ctx, 0), kJSPropertyAttributeNone, nullptr);
        for (size_t i = 0; i < count; ++i)
        {
            current[i] = channelsOf (i);
            for (JSObjectRef old : arrays[i]) JSValueUnprotect (ctx, old);
            arrays[i].clear();
            std::vector<JSValueRef> chans;
            for (int c = 0; c < current[i]; ++c)
            {
                JSObjectRef a = JSObjectMakeTypedArray (ctx, kJSTypedArrayTypeFloat32Array, kQuantum, nullptr);
                JSValueProtect (ctx, a);   // ours even if the processor replaces the entry in its arrays
                arrays[i].push_back (a);
                chans.push_back (a);
            }
            JSObjectRef channelList = JSObjectMakeArray (ctx, chans.size(), chans.data(), nullptr);
            JSObjectSetPropertyAtIndex (ctx, list, (unsigned) i, channelList, nullptr);
        }
    }

    JSObjectRef function (const char* name)
    {
        JSValueRef v = JSObjectGetProperty (ctx, JSContextGetGlobalObject (ctx), Str (name), nullptr);
        if (! v || ! JSValueIsObject (ctx, v)) return nullptr;
        JSValueProtect (ctx, v);
        return (JSObjectRef) v;
    }

    void emitLog (int level, const std::string& text, int node = 0)
    {
        OutEvent e { OutEvent::Kind::Message };
        e.node = node;
        std::string m;
        for (char ch : text.substr (0, 2000)) { if (ch == '"' || ch == '\\') m += '\\'; m += (ch == '\n' || ch == '\r') ? ' ' : ch; }
        e.text = "{\"k\":\"log\",\"l\":" + std::to_string (level) + ",\"m\":\"" + m + "\"}";
        graph.emit (std::move (e));
    }

    static JSValueRef hook (JSContextRef c, JSObjectRef fn, JSObjectRef, size_t argc, const JSValueRef argv[], JSValueRef*)
    {
        auto* h = static_cast<Hook*> (JSObjectGetPrivate (fn));
        if (! h || argc < 2) return JSValueMakeUndefined (c);
        if (h->kind == 0)
        {
            // port.postMessage from a processor: the text is already JSON (encoded in the prelude)
            OutEvent e { OutEvent::Kind::Message };
            e.node = (int) JSValueToNumber (c, argv[0], nullptr);
            e.text = "{\"k\":\"m\",\"d\":" + toUtf8 (c, argv[1]) + "}";
            h->host->graph.emit (std::move (e));
        }
        else h->host->emitLog ((int) JSValueToNumber (c, argv[0], nullptr), toUtf8 (c, argv[1]));
        return JSValueMakeUndefined (c);
    }

    Context& graph;
    JSClassRef hookClass = nullptr;
    JSGlobalContextRef ctx = nullptr;
    JSObjectRef stateArray = nullptr, constructFn = nullptr, messageFn = nullptr;
    JSStringRef processName = nullptr;
    Hook hooks[2];
};
}

std::unique_ptr<ScriptHost> makeJavaScriptCoreHost (Context& c) { return std::make_unique<JscHost> (c); }

void warmUpJavaScriptCore()
{
    JSGlobalContextRef c = JSGlobalContextCreate (nullptr);
    JSGlobalContextRelease (c);
}
}
