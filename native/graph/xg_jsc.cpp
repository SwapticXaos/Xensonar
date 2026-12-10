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
        statePtr = p;
        JSObjectSetProperty (ctx, global, Str ("__xenState"), st, kJSPropertyAttributeNone, nullptr);
        stateArray = st;
        JSValueProtect (ctx, stateArray);
        hooks[0] = { this, 0 };
        hooks[1] = { this, 1 };
        hooks[2] = { this, 2 };
        hooks[3] = { this, 3 };
        hooks[4] = { this, 4 };
        JSObjectSetProperty (ctx, global, Str ("__xenPost"), JSObjectMake (ctx, hookClass, &hooks[0]), kJSPropertyAttributeNone, nullptr);
        JSObjectSetProperty (ctx, global, Str ("__xenLog"), JSObjectMake (ctx, hookClass, &hooks[1]), kJSPropertyAttributeNone, nullptr);
        JSObjectSetProperty (ctx, global, Str ("__xenUnb64"), JSObjectMake (ctx, hookClass, &hooks[2]), kJSPropertyAttributeNone, nullptr);
        JSObjectSetProperty (ctx, global, Str ("__xenB64"), JSObjectMake (ctx, hookClass, &hooks[3]), kJSPropertyAttributeNone, nullptr);
        JSObjectSetProperty (ctx, global, Str ("__xenTakeBlob"), JSObjectMake (ctx, hookClass, &hooks[4]), kJSPropertyAttributeNone, nullptr);
        std::string error;
        if (! evaluate (kPrelude, error)) emitLog (2, "prelude: " + error);
        constructFn = function ("__xenConstruct");
        messageFn = function ("__xenMessage");
        processName = JSStringCreateWithUTF8CString ("process");
        lengthName = JSStringCreateWithUTF8CString ("length");
    }

    ~JscHost() override
    {
        for (JSObjectRef f : { constructFn, messageFn, stateArray }) if (f) JSValueUnprotect (ctx, f);
        JSStringRelease (processName);
        JSStringRelease (lengthName);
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
        JSValueRef fn = JSObjectGetProperty (ctx, p->obj, processName, nullptr);
        if (fn && JSValueIsObject (ctx, fn) && JSObjectIsFunction (ctx, (JSObjectRef) fn))
        {
            p->processFn = (JSObjectRef) fn;
            JSValueProtect (ctx, p->processFn);
        }
        p->inputs = JSObjectMakeArray (ctx, 0, nullptr, nullptr);   JSValueProtect (ctx, p->inputs);
        p->outputs = JSObjectMakeArray (ctx, 0, nullptr, nullptr);  JSValueProtect (ctx, p->outputs);
        p->params = JSObjectMake (ctx, nullptr, nullptr);           JSValueProtect (ctx, p->params);
        return p;
    }

    int process (void* handle, WorkletIO& io, std::string& error) override
    {
        auto& p = *static_cast<Proc*> (handle);
        // the arrays are made again only when a channel count changes, as in Chromium
        shape (p.inputs, p.inShape, p.inArrays, p.inPtrs, io.inputs.size(), [&] (size_t i) { return io.inputs[i] ? io.inputs[i]->channels : 0; });
        shape (p.outputs, p.outShape, p.outArrays, p.outPtrs, io.outputs.size(), [&] (size_t i) { return io.outputs[i]->channels; });
        for (size_t i = 0; i < io.inputs.size(); ++i)
        {
            const bool inSilent = ! io.inputs[i] || io.inputs[i]->silent;
            auto& ptrs = p.inPtrs[i];
            for (size_t c = 0; c < ptrs.size(); ++c)
            {
                if (float* dst = ptrs[c])
                {
                    if (inSilent) std::memset (dst, 0, sizeof (float) * kQuantum);
                    else std::memcpy (dst, io.inputs[i]->ch ((int) c), sizeof (float) * kQuantum);
                }
            }
        }
        for (size_t i = 0; i < p.outPtrs.size(); ++i)
            if (i >= io.outUsed.size() || io.outUsed[i])
                for (float* ptr : p.outPtrs[i])
                    if (ptr) std::memset (ptr, 0, sizeof (float) * kQuantum);
        if (p.paramArrays.size() != io.params.size())
        {
            for (auto& pa : p.paramArrays) { JSValueUnprotect (ctx, pa.full); JSValueUnprotect (ctx, pa.single); JSStringRelease (pa.name); }
            p.paramArrays.clear();
            for (auto& v : io.params)
            {
                float* fullPtr = nullptr;
                float* singlePtr = nullptr;
                JSObjectRef fullArr = makeFloatArray (kQuantum, fullPtr);
                JSObjectRef singleArr = makeFloatArray (1, singlePtr);
                ParamArrays pa { fullArr, singleArr, fullPtr, singlePtr, JSStringCreateWithUTF8CString (v.name->c_str()), 0 };
                JSValueProtect (ctx, pa.full); JSValueProtect (ctx, pa.single);
                p.paramArrays.push_back (pa);
            }
        }
        for (size_t k = 0; k < io.params.size(); ++k)
        {
            auto& pa = p.paramArrays[k];
            const bool isSingle = io.params[k].count == 1;
            JSObjectRef a = isSingle ? pa.single : pa.full;
            float* dst = isSingle ? pa.singlePtr : pa.fullPtr;
            if (! dst) dst = bytes (a);
            if (dst) std::memcpy (dst, io.params[k].values, sizeof (float) * io.params[k].count);
            if (pa.shown != io.params[k].count)
            {
                JSObjectSetProperty (ctx, p.params, pa.name, a, kJSPropertyAttributeNone, nullptr);
                pa.shown = io.params[k].count;
            }
        }
        JSValueRef ex = nullptr;
        JSObjectRef fn = p.processFn;
        if (! fn)
        {
            JSValueRef v = JSObjectGetProperty (ctx, p.obj, processName, &ex);
            if (ex || ! v || ! JSValueIsObject (ctx, v) || ! JSObjectIsFunction (ctx, (JSObjectRef) v))
            {
                error = ex ? describe (ctx, ex) : "the processor has no process() method";
                return -1;
            }
            fn = (JSObjectRef) v;
            p.processFn = fn;
            JSValueProtect (ctx, p.processFn);
        }
        JSValueRef args[] = { p.inputs, p.outputs, p.params };
        JSValueRef r = JSObjectCallAsFunction (ctx, fn, p.obj, 3, args, &ex);
        if (ex) { error = describe (ctx, ex); return -1; }
        for (size_t i = 0; i < io.outputs.size(); ++i)
        {
            if (i < io.outUsed.size() && ! io.outUsed[i])
            {
                io.outputs[i]->silent = true;
                continue;
            }
            uint32_t nonZero = 0;
            const auto& ptrs = p.outPtrs[i];
            for (size_t c = 0; c < ptrs.size(); ++c)
            {
                const float* src = ptrs[c];
                float* dst = io.outputs[i]->ch ((int) c);
                if (src)
                {
                    std::memcpy (dst, src, sizeof (float) * kQuantum);
                    for (int k = 0; k < kQuantum; ++k)
                    {
                        uint32_t bits = 0;
                        std::memcpy (&bits, src + k, sizeof (bits));
                        nonZero |= (bits & 0x7fffffffu);
                    }
                }
                else
                {
                    std::memset (dst, 0, sizeof (float) * kQuantum);
                }
            }
            io.outputs[i]->silent = (nonZero == 0);
        }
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
        if (p->processFn) JSValueUnprotect (ctx, p->processFn);
        for (JSObjectRef o : { p->obj, p->inputs, p->outputs, p->params }) JSValueUnprotect (ctx, o);
        for (auto* list : { &p->inArrays, &p->outArrays })
            for (auto& chans : *list) for (JSObjectRef a : chans) JSValueUnprotect (ctx, a);
        for (auto& pa : p->paramArrays) { JSValueUnprotect (ctx, pa.full); JSValueUnprotect (ctx, pa.single); JSStringRelease (pa.name); }
        delete p;
    }

    void setTime (uint64_t frame) override
    {
        if (frame == lastFrame) return;
        lastFrame = frame;
        if (statePtr) statePtr[0] = (double) frame;
        else if (auto* s = static_cast<double*> (JSObjectGetTypedArrayBytesPtr (ctx, stateArray, nullptr))) s[0] = (double) frame;
    }

private:
    struct ParamArrays { JSObjectRef full, single; float* fullPtr; float* singlePtr; JSStringRef name; size_t shown; };
    struct Proc
    {
        JSObjectRef obj = nullptr, processFn = nullptr, inputs = nullptr, outputs = nullptr, params = nullptr;
        std::vector<int> inShape, outShape;
        std::vector<std::vector<JSObjectRef>> inArrays, outArrays;   // reachable from inputs / outputs
        std::vector<std::vector<float*>> inPtrs, outPtrs;            // direct zero-copy backing pointers
        std::vector<ParamArrays> paramArrays;
        int node = 0;
    };
    struct Hook { JscHost* host; int kind; };

    static void freeFloatArray (void* p, void*) { delete[] static_cast<float*> (p); }

    JSObjectRef makeFloatArray (size_t count, float*& outPtr)
    {
        auto* mem = new float[count]();
        JSValueRef ex = nullptr;
        JSObjectRef a = JSObjectMakeTypedArrayWithBytesNoCopy (ctx, kJSTypedArrayTypeFloat32Array, mem,
                                                               sizeof (float) * count, &JscHost::freeFloatArray, nullptr, &ex);
        if (ex || ! a)
        {
            delete[] mem;
            a = JSObjectMakeTypedArray (ctx, kJSTypedArrayTypeFloat32Array, count, nullptr);
            outPtr = a ? bytes (a) : nullptr;
            return a;
        }
        outPtr = mem;
        return a;
    }

    float* bytes (JSObjectRef a) { return static_cast<float*> (JSObjectGetTypedArrayBytesPtr (ctx, a, nullptr)); }

    template <typename ChannelsOf>
    void shape (JSObjectRef list, std::vector<int>& current, std::vector<std::vector<JSObjectRef>>& arrays,
                std::vector<std::vector<float*>>& ptrs, size_t count, ChannelsOf channelsOf)
    {
        bool same = current.size() == count;
        for (size_t i = 0; same && i < count; ++i) same = current[i] == channelsOf (i);
        if (same) return;
        current.resize (count);
        arrays.resize (count);
        ptrs.resize (count);
        JSObjectSetProperty (ctx, list, lengthName, JSValueMakeNumber (ctx, 0), kJSPropertyAttributeNone, nullptr);
        for (size_t i = 0; i < count; ++i)
        {
            current[i] = channelsOf (i);
            for (JSObjectRef old : arrays[i]) JSValueUnprotect (ctx, old);
            arrays[i].clear();
            ptrs[i].clear();
            std::vector<JSValueRef> chans;
            for (int c = 0; c < current[i]; ++c)
            {
                float* mem = nullptr;
                JSObjectRef a = makeFloatArray (kQuantum, mem);
                JSValueProtect (ctx, a);   // ours even if the processor replaces the entry in its arrays
                arrays[i].push_back (a);
                ptrs[i].push_back (mem);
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

    static JSValueRef nativeUnb64 (JSContextRef c, JSValueRef arg)
    {
        static const uint8_t kDec[256] = {
            0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0, 0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
            0,0,0,0,0,0,0,0,0,0,0,62,0,0,0,63, 52,53,54,55,56,57,58,59,60,61,0,0,0,0,0,0,
            0,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14, 15,16,17,18,19,20,21,22,23,24,25,0,0,0,0,0,
            0,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40, 41,42,43,44,45,46,47,48,49,50,51,0,0,0,0,0,
            0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0, 0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
            0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0, 0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
            0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0, 0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,
            0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0, 0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0
        };
        JSStringRef s = JSValueToStringCopy (c, arg, nullptr);
        if (! s) return JSObjectMakeTypedArray (c, kJSTypedArrayTypeUint8Array, 0, nullptr);
        const size_t rawLen = JSStringGetLength (s);
        const JSChar* chars = JSStringGetCharactersPtr (s);
        size_t n = rawLen;
        while (n > 0 && chars[n - 1] == '=') --n;
        const size_t outLen = (n * 3) >> 2;
        JSValueRef ex = nullptr;
        JSObjectRef arr = JSObjectMakeTypedArray (c, kJSTypedArrayTypeUint8Array, outLen, &ex);
        if (ex || ! arr) { JSStringRelease (s); return JSObjectMakeTypedArray (c, kJSTypedArrayTypeUint8Array, 0, nullptr); }
        auto* out = static_cast<uint8_t*> (JSObjectGetTypedArrayBytesPtr (c, arr, nullptr));
        if (! out) { JSStringRelease (s); return arr; }
        size_t i = 0, o = 0;
        for (; i + 4 <= n; i += 4)
        {
            const uint32_t v = ((uint32_t) kDec[chars[i] & 0xff] << 18)
                             | ((uint32_t) kDec[chars[i + 1] & 0xff] << 12)
                             | ((uint32_t) kDec[chars[i + 2] & 0xff] << 6)
                             | ((uint32_t) kDec[chars[i + 3] & 0xff]);
            out[o++] = (uint8_t) (v >> 16);
            out[o++] = (uint8_t) ((v >> 8) & 0xff);
            out[o++] = (uint8_t) (v & 0xff);
        }
        const size_t rem = n - i;
        if (rem >= 2)
        {
            const uint32_t v = ((uint32_t) kDec[chars[i] & 0xff] << 18)
                             | ((uint32_t) kDec[chars[i + 1] & 0xff] << 12)
                             | (rem > 2 ? ((uint32_t) kDec[chars[i + 2] & 0xff] << 6) : 0u);
            out[o++] = (uint8_t) (v >> 16);
            if (rem > 2) out[o++] = (uint8_t) ((v >> 8) & 0xff);
        }
        JSStringRelease (s);
        return arr;
    }

    static JSValueRef nativeB64 (JSContextRef c, JSValueRef arg)
    {
        static const char kEnc[65] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        if (! arg || ! JSValueIsObject (c, arg)) return JSValueMakeString (c, Str (""));
        JSObjectRef obj = (JSObjectRef) arg;
        JSValueRef ex = nullptr;
        const size_t len = JSObjectGetTypedArrayByteLength (c, obj, &ex);
        if (ex || len == 0) return JSValueMakeString (c, Str (""));
        // JSObjectGetTypedArrayBytesPtr already returns the view's start pointer (byteOffset applied).
        const auto* u = static_cast<const uint8_t*> (JSObjectGetTypedArrayBytesPtr (c, obj, &ex));
        if (ex || ! u) return JSValueMakeString (c, Str (""));
        std::string out;
        out.resize (((len + 2) / 3) * 4);
        size_t i = 0, o = 0;
        for (; i + 2 < len; i += 3)
        {
            const uint32_t v = ((uint32_t) u[i] << 16) | ((uint32_t) u[i + 1] << 8) | (uint32_t) u[i + 2];
            out[o++] = kEnc[(v >> 18) & 63];
            out[o++] = kEnc[(v >> 12) & 63];
            out[o++] = kEnc[(v >> 6) & 63];
            out[o++] = kEnc[v & 63];
        }
        if (i < len)
        {
            const bool two = i + 1 < len;
            const uint32_t v = ((uint32_t) u[i] << 16) | (two ? ((uint32_t) u[i + 1] << 8) : 0u);
            out[o++] = kEnc[(v >> 18) & 63];
            out[o++] = kEnc[(v >> 12) & 63];
            out[o++] = two ? kEnc[(v >> 6) & 63] : '=';
            out[o++] = '=';
        }
        JSStringRef s = JSStringCreateWithUTF8CString (out.c_str());
        JSValueRef rv = JSValueMakeString (c, s);
        JSStringRelease (s);
        return rv;
    }

    static void freeByteArray (void*, void* ctxPtr)
    {
        delete static_cast<std::shared_ptr<Context::BlobStorage>*> (ctxPtr);
    }

    static JSValueRef nativeTakeBlob (JscHost* host, JSContextRef c, JSValueRef arg)
    {
        if (! host || ! arg) return JSObjectMakeTypedArray (c, kJSTypedArrayTypeUint8Array, 0, nullptr);
        const int id = (int) JSValueToNumber (c, arg, nullptr);
        auto b = host->graph.takeBlob (id);
        if (! b.storage || ! b.data() || b.size() == 0)
            return JSObjectMakeTypedArray (c, kJSTypedArrayTypeUint8Array, 0, nullptr);
        void* ptr = b.data();
        const size_t sz = b.size();
        auto* holder = new std::shared_ptr<Context::BlobStorage> (std::move (b.storage));
        JSValueRef ex = nullptr;
        JSObjectRef arr = JSObjectMakeTypedArrayWithBytesNoCopy (c, kJSTypedArrayTypeUint8Array, ptr, sz,
                                                                 &JscHost::freeByteArray, holder, &ex);
        if (ex || ! arr)
        {
            delete holder;
            return JSObjectMakeTypedArray (c, kJSTypedArrayTypeUint8Array, 0, nullptr);
        }
        return arr;
    }

    static JSValueRef hook (JSContextRef c, JSObjectRef fn, JSObjectRef, size_t argc, const JSValueRef argv[], JSValueRef*)
    {
        auto* h = static_cast<Hook*> (JSObjectGetPrivate (fn));
        if (! h) return JSValueMakeUndefined (c);
        if (h->kind == 2) return argc >= 1 ? nativeUnb64 (c, argv[0]) : JSObjectMakeTypedArray (c, kJSTypedArrayTypeUint8Array, 0, nullptr);
        if (h->kind == 3) return argc >= 1 ? nativeB64 (c, argv[0]) : JSValueMakeString (c, Str (""));
        if (h->kind == 4) return argc >= 1 ? nativeTakeBlob (h->host, c, argv[0]) : JSObjectMakeTypedArray (c, kJSTypedArrayTypeUint8Array, 0, nullptr);
        if (argc < 2) return JSValueMakeUndefined (c);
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
    double* statePtr = nullptr;
    uint64_t lastFrame = ~0ull;
    JSStringRef processName = nullptr, lengthName = nullptr;
    Hook hooks[5];
};
}

std::unique_ptr<ScriptHost> makeJavaScriptCoreHost (Context& c) { return std::make_unique<JscHost> (c); }

void warmUpJavaScriptCore()
{
    JSGlobalContextRef c = JSGlobalContextCreate (nullptr);
    JSGlobalContextRelease (c);
}
}
