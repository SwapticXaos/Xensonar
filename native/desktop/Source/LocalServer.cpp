#include "LocalServer.h"

LocalServer::LocalServer (Lookup l) : juce::Thread ("XenSonar local server"), lookup (std::move (l)) {}

LocalServer::~LocalServer()
{
    signalThreadShouldExit();
    listener.close();
    stopThread (2000);
}

bool LocalServer::start()
{
    for (auto p : preferredPorts)
        if (listener.createListener (p, "127.0.0.1"))
        {
            port = p;
            startThread();
            return true;
        }
    return false;
}

void LocalServer::run()
{
    while (! threadShouldExit())
    {
        std::unique_ptr<juce::StreamingSocket> client (listener.waitForNextConnection());
        if (client == nullptr)
            continue;
        // Requests are tiny and few (one page plus favicon); serve them on this thread.
        handle (std::move (client));
    }
}

static bool sendAll (juce::StreamingSocket& s, const void* data, int size)
{
    auto* p = static_cast<const char*> (data);
    while (size > 0)
    {
        const int n = s.write (p, size);
        if (n <= 0)
            return false;
        p += n;
        size -= n;
    }
    return true;
}

void LocalServer::handle (std::unique_ptr<juce::StreamingSocket> client)
{
    juce::MemoryBlock request;
    char buffer[4096];
    while (request.getSize() < 65536)
    {
        if (client->waitUntilReady (true, 2000) != 1)
            return;
        const int n = client->read (buffer, (int) sizeof (buffer), false);
        if (n <= 0)
            return;
        request.append (buffer, (size_t) n);
        if (request.toString().contains ("\r\n\r\n"))
            break;
    }

    const auto head = request.toString().upToFirstOccurrenceOf ("\r\n", false, false);
    const auto method = head.upToFirstOccurrenceOf (" ", false, false);
    auto path = head.fromFirstOccurrenceOf (" ", false, false).upToFirstOccurrenceOf (" ", false, false)
                    .upToFirstOccurrenceOf ("?", false, false).upToFirstOccurrenceOf ("#", false, false);
    if (path.isEmpty() || path == "/")
        path = "/index.html";

    const auto file = (method == "GET" || method == "HEAD") ? lookup (path) : std::nullopt;
    juce::String header;
    if (! file)
    {
        header << "HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
        sendAll (*client, header.toRawUTF8(), (int) header.getNumBytesAsUTF8());
        return;
    }
    header << "HTTP/1.1 200 OK\r\n"
           << "Content-Type: " << file->mime << "\r\n"
           << "Content-Length: " << file->size << "\r\n"
           << "Cache-Control: no-store\r\n"
           << "Cross-Origin-Opener-Policy: same-origin\r\n"
           << "Cross-Origin-Embedder-Policy: require-corp\r\n"
           << "Cross-Origin-Resource-Policy: same-origin\r\n"
           << "X-Content-Type-Options: nosniff\r\n"
           << "Connection: close\r\n\r\n";
    if (sendAll (*client, header.toRawUTF8(), (int) header.getNumBytesAsUTF8()) && method == "GET")
        sendAll (*client, file->data, file->size);
}
