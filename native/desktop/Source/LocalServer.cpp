#include "LocalServer.h"
#include "Log.h"
#include <iostream>

#if JUCE_WINDOWS
 #include <winsock2.h>
#else
 #include <sys/socket.h>
 #include <cerrno>
#endif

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
            xenLog ("server listening on 127.0.0.1:" + juce::String (p));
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

/* StreamingSocket::write calls send() once: a send interrupted by a signal (EINTR; WebKit's helper processes raise
   SIGCHLD) or a full buffer (EAGAIN) returned an error and the 10 MB page arrived cut off (seen on the CI runner:
   readyState complete, half the scripts, the app never mounted). This loop retries those cases, never raises SIGPIPE
   when the WebView drops a connection, and gives up only on a real error. */
static bool sendAll (juce::StreamingSocket& s, const void* data, int size)
{
    auto* p = static_cast<const char*> (data);
    const auto h = s.getRawSocketHandle();
   #if JUCE_MAC || JUCE_IOS
    int one = 1;
    ::setsockopt (h, SOL_SOCKET, SO_NOSIGPIPE, &one, sizeof (one));
   #endif
    int stalls = 0;
    while (size > 0)
    {
        const int chunk = juce::jmin (size, 1 << 20);
       #if JUCE_WINDOWS
        const int n = ::send ((SOCKET) h, p, chunk, 0);
        const bool retry = n < 0 && WSAGetLastError() == WSAEWOULDBLOCK;
        const bool interrupted = n < 0 && WSAGetLastError() == WSAEINTR;
       #else
        #ifdef MSG_NOSIGNAL
        const int n = (int) ::send (h, p, (size_t) chunk, MSG_NOSIGNAL);
        #else
        const int n = (int) ::send (h, p, (size_t) chunk, 0);
        #endif
        const bool retry = n < 0 && (errno == EAGAIN || errno == EWOULDBLOCK);
        const bool interrupted = n < 0 && errno == EINTR;
       #endif
        if (n > 0)
        {
            p += n;
            size -= n;
            stalls = 0;
            continue;
        }
        if (interrupted)
            continue;
        if (retry && ++stalls < 200)
        {
            s.waitUntilReady (false, 100);
            continue;
        }
        std::cerr << "XEN-SERVER send failed, " << size << " bytes left" << std::endl;
        return false;
    }
    return true;
}

/* Close gracefully: end our side, then read until the client closes (or 2 s), so the close never turns into a reset
   that could discard data still on its way. */
static void finish (juce::StreamingSocket& s)
{
    const auto h = s.getRawSocketHandle();
   #if JUCE_WINDOWS
    ::shutdown ((SOCKET) h, SD_SEND);
   #else
    ::shutdown (h, SHUT_WR);
   #endif
    char sink[4096];
    for (int i = 0; i < 20 && s.waitUntilReady (true, 100) == 1; ++i)
        if (s.read (sink, (int) sizeof (sink), false) <= 0)
            break;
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
        finish (*client);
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
    const bool sent = sendAll (*client, header.toRawUTF8(), (int) header.getNumBytesAsUTF8())
                      && (method != "GET" || sendAll (*client, file->data, file->size));
    xenLog ("served " + method + " " + path + " " + juce::String (file->size) + " bytes" + (sent ? "" : " FAILED"));
    finish (*client);
}
