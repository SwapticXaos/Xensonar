#pragma once
#include <juce_core/juce_core.h>
#include "ServerRequestState.h"

/* Serves the embedded web instrument on http://127.0.0.1:<port>/.
   Why not the WebView's custom scheme: a custom scheme (juce://) is not a secure context on Linux / macOS, and the
   instrument needs one (AudioWorklet, crypto.subtle). Loopback http is a secure context everywhere, and the server can
   send COOP / COEP, so the page is cross-origin isolated and SharedArrayBuffer is available (Entrophon's fast path).
   The port is fixed (first free of a small list) so the page's origin — and with it localStorage / IndexedDB — stays
   the same from launch to launch. Bound to the loopback interface only. */
class LocalServer : private juce::Thread
{
public:
    struct File { const char* data; int size; juce::String mime; };
    using Lookup = std::function<std::optional<File> (const juce::String& path)>;

    struct PostRequest
    {
        juce::String path;
        juce::String query;
        juce::StringPairArray headers;
        juce::File tempFile;       // populated for /__xen_save (streamed directly to disk)
        juce::MemoryBlock body;    // populated for /__xen_buffer (raw Float32 channels)
    };

    struct PostResponse
    {
        int status = 200;
        juce::String contentType = "application/json; charset=utf-8";
        juce::String body;
        juce::MemoryBlock binaryBody;
        juce::StringPairArray extraHeaders;
    };

    using PostHandler = std::function<PostResponse (PostRequest&&)>;

    explicit LocalServer (Lookup lookup);
    ~LocalServer() override;

    bool start();                       // false: no port of the list could be bound
    // Called on the application thread. False means dependencies must stay alive and draining can be retried.
    bool beginShutdown (int acceptTimeoutMs = 2000, int workerTimeoutMs = 3000);
    void setPostHandler (PostHandler h);
    int getPort() const noexcept                { return port; }
    const juce::String& getToken() const noexcept { return token; }
    bool isShuttingDown() const noexcept        { return shuttingDown.load (std::memory_order_acquire); }
    std::shared_ptr<xen::ShutdownCoordinator> getShutdownCoordinator() const noexcept { return shutdownCoordinator; }
    xen::ShutdownCoordinator::LifetimeToken getLifetimeToken() const noexcept { return shutdownCoordinator->lifetimeToken(); }
    juce::String getRootUrl() const             { return "http://127.0.0.1:" + juce::String (port) + "/"; }

    static constexpr int preferredPorts[] = { 47613, 47614, 47615, 47616, 47617 };

private:
    void run() override;
    void handle (std::shared_ptr<juce::StreamingSocket> client);
    bool sendAll (juce::StreamingSocket&, const void*, int);
    void finish (juce::StreamingSocket&);
    bool sendResponse (juce::StreamingSocket&, int, const juce::String&, const juce::String&,
                       const juce::MemoryBlock* = nullptr, const juce::StringPairArray* = nullptr,
                       bool keepAlive = false);
    bool handlePost (juce::StreamingSocket& client, const juce::String& path, const juce::String& query,
                     const juce::StringPairArray& headers, juce::MemoryBlock& requestBuffer,
                     size_t headerEnd, bool allowKeepAlive);

    // Destruction order (reverse of declaration): workers -> listener -> handler/lookup -> shutdown flags/coordinator.
    std::shared_ptr<xen::ShutdownCoordinator> shutdownCoordinator { std::make_shared<xen::ShutdownCoordinator>() };
    std::atomic<bool> shuttingDown { false };
    bool shutdownCompleted = false; // application thread only
    Lookup lookup;
    juce::CriticalSection handlerLock;
    PostHandler postHandler;
    juce::String token;
    int port = 0;
    juce::StreamingSocket listener;
    juce::ThreadPool workers { 16 };
};
