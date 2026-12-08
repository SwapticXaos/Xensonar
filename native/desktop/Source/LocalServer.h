#pragma once
#include <JuceHeader.h>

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

    explicit LocalServer (Lookup lookup);
    ~LocalServer() override;

    bool start();                       // false: no port of the list could be bound
    int getPort() const noexcept        { return port; }
    juce::String getRootUrl() const     { return "http://127.0.0.1:" + juce::String (port) + "/"; }

    static constexpr int preferredPorts[] = { 47613, 47614, 47615, 47616, 47617 };

private:
    void run() override;
    void handle (std::unique_ptr<juce::StreamingSocket> client);

    Lookup lookup;
    juce::StreamingSocket listener;
    int port = 0;
};
