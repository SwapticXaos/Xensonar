#include "LocalServer.h"
#include "Log.h"
#include <cstring>
#include <iostream>

#if JUCE_WINDOWS
 #include <winsock2.h>
#else
 #include <sys/socket.h>
 #include <netinet/in.h>
 #include <netinet/tcp.h>
 #include <cerrno>
#endif

static juce::String makeSessionToken()
{
    auto& rng = juce::Random::getSystemRandom();
    juce::String t;
    for (int i = 0; i < 4; ++i)
        t << juce::String::toHexString ((juce::uint32) rng.nextInt()).paddedLeft ('0', 8);
    return t;
}

LocalServer::LocalServer (Lookup l)
    : juce::Thread ("XenSonar local server"), lookup (std::move (l)), token (makeSessionToken())
{
}

LocalServer::~LocalServer()
{
    beginShutdown (-1, -1);
}

bool LocalServer::beginShutdown (int acceptTimeoutMs, int workerTimeoutMs)
{
    if (shutdownCompleted)
        return true;

    if (! shuttingDown.exchange (true, std::memory_order_acq_rel))
    {
        setPostHandler (nullptr);
        shutdownCoordinator->beginShutdown();
        signalThreadShouldExit();
        listener.close();
    }

    // A timed stopThread() may forcibly kill the accept thread. Wait for its
    // normal return before draining the pool, since it is the job producer.
    if (acceptTimeoutMs < 0)
        waitForThreadToExit();
    else if (! waitForThreadToExit (acceptTimeoutMs))
        return false;

    shutdownCompleted = workers.removeAllJobs (true, workerTimeoutMs);
    return shutdownCompleted;
}

void LocalServer::setPostHandler (PostHandler h)
{
    const juce::ScopedLock sl (handlerLock);
    postHandler = std::move (h);
}

bool LocalServer::start()
{
    if (shuttingDown.load (std::memory_order_acquire))
        return false;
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
    while (! threadShouldExit() && ! shuttingDown.load (std::memory_order_acquire))
    {
        std::unique_ptr<juce::StreamingSocket> client (listener.waitForNextConnection());
        if (client == nullptr)
            continue;
        if (threadShouldExit() || shuttingDown.load (std::memory_order_acquire))
        {
            client->close();
            break;
        }
        {
            const auto h = client->getRawSocketHandle();
            int one = 1;
            int sockBuf = 1 << 20; // 1 MiB loopback send/recv buffers for multi-MB DSP & zero-stall PCM streaming
           #if JUCE_WINDOWS
            ::setsockopt ((SOCKET) h, IPPROTO_TCP, TCP_NODELAY, reinterpret_cast<const char*> (&one), sizeof (one));
            ::setsockopt ((SOCKET) h, SOL_SOCKET, SO_SNDBUF, reinterpret_cast<const char*> (&sockBuf), sizeof (sockBuf));
            ::setsockopt ((SOCKET) h, SOL_SOCKET, SO_RCVBUF, reinterpret_cast<const char*> (&sockBuf), sizeof (sockBuf));
           #else
            ::setsockopt (h, IPPROTO_TCP, TCP_NODELAY, &one, sizeof (one));
            ::setsockopt (h, SOL_SOCKET, SO_SNDBUF, &sockBuf, sizeof (sockBuf));
            ::setsockopt (h, SOL_SOCKET, SO_RCVBUF, &sockBuf, sizeof (sockBuf));
           #endif
        }
        // A job cancelled before it starts must still release its connection.
        std::shared_ptr<juce::StreamingSocket> owned (std::move (client));
        workers.addJob ([this, owned = std::move (owned)]
        {
            if (! isShuttingDown())
                handle (owned);
        });
    }
}

/* StreamingSocket::write calls send() once: a send interrupted by a signal (EINTR; WebKit's helper processes raise
   SIGCHLD) or a full buffer (EAGAIN) returned an error and the 10 MB page arrived cut off (seen on the CI runner:
   readyState complete, half the scripts, the app never mounted). This loop retries those cases, never raises SIGPIPE
   when the WebView drops a connection, and gives up only on a real error. */
bool LocalServer::sendAll (juce::StreamingSocket& s, const void* data, int size)
{
    auto* p = static_cast<const char*> (data);
    const auto h = s.getRawSocketHandle();
   #if JUCE_MAC || JUCE_IOS
    int one = 1;
    ::setsockopt (h, SOL_SOCKET, SO_NOSIGPIPE, &one, sizeof (one));
   #elif JUCE_WINDOWS
    DWORD sndTimeoutMs = 200;
    ::setsockopt ((SOCKET) h, SOL_SOCKET, SO_SNDTIMEO, reinterpret_cast<const char*> (&sndTimeoutMs), sizeof (sndTimeoutMs));
   #endif
    int stalls = 0;
    while (size > 0 && ! isShuttingDown())
    {
        const int chunk = juce::jmin (size, 1 << 20);
       #if JUCE_WINDOWS
        const int n = ::send ((SOCKET) h, p, chunk, 0);
        const int wsaErr = (n < 0) ? WSAGetLastError() : 0;
        const bool retry = n < 0 && (wsaErr == WSAEWOULDBLOCK || wsaErr == WSAETIMEDOUT);
        const bool interrupted = n < 0 && wsaErr == WSAEINTR;
       #else
        #ifdef MSG_NOSIGNAL
        const int n = (int) ::send (h, p, (size_t) chunk, MSG_DONTWAIT | MSG_NOSIGNAL);
        #else
        const int n = (int) ::send (h, p, (size_t) chunk, MSG_DONTWAIT);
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
    return size == 0;
}

/* Close gracefully: end our side, then read until the client closes (or 2 s), so the close never turns into a reset
   that could discard data still on its way. */
void LocalServer::finish (juce::StreamingSocket& s)
{
    const auto h = s.getRawSocketHandle();
   #if JUCE_WINDOWS
    ::shutdown ((SOCKET) h, SD_SEND);
   #else
    ::shutdown (h, SHUT_WR);
   #endif
    char sink[4096];
    for (int i = 0; i < 20 && ! isShuttingDown() && s.waitUntilReady (true, 100) == 1; ++i)
        if (s.read (sink, (int) sizeof (sink), false) <= 0)
            break;
}

static juce::String statusText (int status)
{
    switch (status)
    {
        case 200: return "OK";
        case 204: return "No Content";
        case 400: return "Bad Request";
        case 403: return "Forbidden";
        case 404: return "Not Found";
        case 409: return "Conflict";
        case 413: return "Payload Too Large";
        case 415: return "Unsupported Media Type";
        case 500: return "Internal Server Error";
        case 503: return "Service Unavailable";
        default:  return "Error";
    }
}

bool LocalServer::sendResponse (juce::StreamingSocket& client, int status, const juce::String& mime, const juce::String& body,
                          const juce::MemoryBlock* binaryBody, const juce::StringPairArray* extraHeaders,
                          bool keepAlive)
{
    const bool useKeepAlive = keepAlive && ! isShuttingDown();
    const bool isBin = (binaryBody != nullptr && binaryBody->getSize() > 0);
    const bool isNoContent = (status == 204);
    const size_t bodyLen = isNoContent ? 0 : (isBin ? binaryBody->getSize() : body.getNumBytesAsUTF8());
    juce::String header;
    header << "HTTP/1.1 " << status << " " << statusText (status) << "\r\n";
    if (! isNoContent)
    {
        header << "Content-Type: " << mime << "\r\n"
               << "Content-Length: " << (juce::int64) bodyLen << "\r\n";
    }
    header << "Cache-Control: no-store\r\n"
           << "Cross-Origin-Resource-Policy: same-origin\r\n"
           << "X-Content-Type-Options: nosniff\r\n";
    if (extraHeaders != nullptr)
    {
        for (const auto& k : extraHeaders->getAllKeys())
            header << k << ": " << extraHeaders->getValue (k, {}) << "\r\n";
    }
    if (useKeepAlive)
        header << "Connection: keep-alive\r\nKeep-Alive: timeout=5, max=2000\r\n\r\n";
    else
        header << "Connection: close\r\n\r\n";
    if (! sendAll (client, header.toRawUTF8(), (int) header.getNumBytesAsUTF8()))
        return false;
    if (bodyLen > 0)
    {
        const char* ptr = isBin ? static_cast<const char*> (binaryBody->getData()) : body.toRawUTF8();
        size_t sent = 0;
        while (sent < bodyLen)
        {
            const int chunk = (int) std::min<size_t> (bodyLen - sent, 1 << 20);
            if (! sendAll (client, ptr + sent, chunk)) return false;
            sent += (size_t) chunk;
        }
    }
    if (! useKeepAlive)
        finish (client);
    return true;
}

static size_t findHeaderEnd (const char* data, size_t size)
{
    if (size < 4) return size;
    for (size_t i = 0; i + 3 < size; ++i)
        if (data[i] == '\r' && data[i + 1] == '\n' && data[i + 2] == '\r' && data[i + 3] == '\n')
            return i + 4;
    return size;
}

static juce::StringPairArray parseHeaders (const juce::String& headerBlock)
{
    juce::StringPairArray out;
    juce::StringArray lines;
    lines.addLines (headerBlock);
    for (int i = 1; i < lines.size(); ++i)
    {
        const auto& line = lines[i];
        const int colon = line.indexOfChar (':');
        if (colon > 0)
            out.set (line.substring (0, colon).trim().toLowerCase(), line.substring (colon + 1).trim());
    }
    return out;
}

static bool isKeepAliveHotPostPath (const juce::String& path)
{
    return path == "/__xen_pcm"
        || path == "/__xen_rpc"
        || path == "/__xen_rpc_batch"
        || path == "/__xen_buffer"
        || path == "/__xen_blob"
        || path == "/__xen_dsp_stretch"
        || path == "/__xen_dsp_morph"
        || path == "/__xen_dsp_extract"
        || path == "/__xen_dsp_timbre"
        || path == "/__xen_dsp_spectrogram"
        || path == "/__xen_dsp_cancel"
        || path == "/__xen_encode_flac"
        || path == "/__xen_decode"
        || path == "/__xen_vst_render"
        || path == "/__xen_selftest_trace";
}

bool LocalServer::handlePost (juce::StreamingSocket& client, const juce::String& path, const juce::String& query,
                              const juce::StringPairArray& headers, juce::MemoryBlock& requestBuffer,
                              size_t headerEnd, bool allowKeepAlive)
{
    const auto* initialBody = static_cast<const char*> (requestBuffer.getData()) + headerEnd;
    const size_t initialBodySize = requestBuffer.getSize() - headerEnd;
    const bool hotKeepAlive = allowKeepAlive && isKeepAliveHotPostPath (path)
                              && ! headers.getValue ("connection", {}).containsIgnoreCase ("close");

    if (shuttingDown.load (std::memory_order_acquire))
    {
        sendResponse (client, 503, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"shutting down\"}");
        return false;
    }

    if (headers.getValue ("x-xen-token", {}) != token)
    {
        sendResponse (client, 403, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"forbidden\"}");
        return false;
    }

    // Diagnostic-only loopback endpoint. Token was checked above; do not
    // dispatch to the JUCE message thread or read audio state here.
    if (path == "/__xen_selftest_trace")
    {
        if (juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_SELFTEST", {}).isEmpty()
            || juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_SELFTEST_DIAGNOSTICS", {}) != "1")
        {
            sendResponse (client, 404, "application/json", "{\"ok\":false}");
            return false;
        }
        const auto phase = headers.getValue ("x-xen-diagnostic", {});
        if (phase.isEmpty() || phase.length() > 160
            || ! phase.containsOnly ("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_:")
            || initialBodySize != 0 || headers.getValue ("content-length", "0") != "0")
        {
            sendResponse (client, 400, "application/json", "{\"ok\":false}");
            return false;
        }
        requestBuffer.setSize (0, false);
        xenLog ("self-test diagnostic JS " + phase);
        return sendResponse (client, 200, "application/json", "{\"ok\":true}", nullptr, nullptr, hotKeepAlive) && hotKeepAlive;
    }

    const auto lenStr = headers.getValue ("content-length", {});
    if (lenStr.isEmpty() || ! lenStr.containsOnly ("0123456789"))
    {
        sendResponse (client, 400, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"missing content-length\"}");
        return false;
    }
    const juce::int64 contentLength = lenStr.getLargeIntValue();
    const bool toTempFile = (path == "/__xen_save");
    const bool toMemory   = (path == "/__xen_rpc" || path == "/__xen_rpc_batch" || path == "/__xen_pcm" || path == "/__xen_buffer" || path == "/__xen_blob" || path == "/__xen_dsp_stretch" || path == "/__xen_dsp_morph" || path == "/__xen_dsp_extract" || path == "/__xen_dsp_timbre" || path == "/__xen_dsp_spectrogram" || path == "/__xen_dsp_cancel" || path == "/__xen_encode_flac" || path == "/__xen_decode" || path == "/__xen_vst_render");
    if (! toTempFile && ! toMemory)
    {
        sendResponse (client, 404, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"not found\"}");
        return false;
    }
    const juce::int64 maxBytes = (path == "/__xen_dsp_cancel")
        ? (64LL * 1024)
        : ((path == "/__xen_rpc" || path == "/__xen_rpc_batch" || path == "/__xen_pcm")
            ? (16LL * 1024 * 1024)
            : ((toTempFile || path == "/__xen_decode" || path == "/__xen_encode_flac" || path == "/__xen_dsp_morph" || path == "/__xen_dsp_extract" || path == "/__xen_dsp_timbre" || path == "/__xen_dsp_spectrogram" || path == "/__xen_vst_render") ? (512LL * 1024 * 1024) : (256LL * 1024 * 1024)));
    if (contentLength < 0 || contentLength > maxBytes)
    {
        sendResponse (client, 413, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"payload too large\"}");
        return false;
    }

    if (headers.getValue ("expect", {}).equalsIgnoreCase ("100-continue"))
    {
        const char cont[] = "HTTP/1.1 100 Continue\r\n\r\n";
        sendAll (client, cont, (int) sizeof (cont) - 1);
    }

    PostRequest req;
    req.path = path;
    req.query = query;
    req.headers = headers;

    juce::int64 received = 0;
    std::unique_ptr<juce::FileOutputStream> fileOut;
    if (toTempFile)
    {
        req.tempFile = juce::File::createTempFile (".xensave");
        fileOut = req.tempFile.createOutputStream();
        if (fileOut == nullptr || ! fileOut->openedOk())
        {
            req.tempFile.deleteFile();
            sendResponse (client, 500, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"temp file failed\"}");
            return false;
        }
    }
    else
    {
        req.body.ensureSize ((size_t) contentLength, false);
        req.body.setSize (0, false);
    }

    auto consume = [&] (const char* bytes, size_t n) -> bool
    {
        const size_t take = (size_t) std::min<juce::int64> ((juce::int64) n, contentLength - received);
        if (take == 0) return true;
        if (toTempFile)
        {
            if (! fileOut->write (bytes, take))
                return false;
        }
        else
        {
            req.body.append (bytes, take);
        }
        received += (juce::int64) take;
        return true;
    };

    const size_t initialTake = (size_t) std::min<juce::int64> ((juce::int64) initialBodySize, contentLength);
    if (initialTake > 0 && ! consume (initialBody, initialTake))
    {
        fileOut = nullptr;
        if (toTempFile) req.tempFile.deleteFile();
        sendResponse (client, 500, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"write failed\"}");
        return false;
    }

    // Preserve any pipelined leftover bytes belonging to the next keep-alive request on this socket.
    const size_t leftoverBytes = initialBodySize - initialTake;
    if (leftoverBytes > 0)
    {
        std::memmove (requestBuffer.getData(), initialBody + initialTake, leftoverBytes);
        requestBuffer.setSize (leftoverBytes, false);
    }
    else
    {
        requestBuffer.setSize (0, false);
    }

    constexpr juce::int64 kReadChunkBytes = 262144; // 256 KiB read chunks cut syscalls 4x on multi-MB DSP/FLAC uploads
    juce::HeapBlock<char> chunk ((size_t) kReadChunkBytes);
    int idleSlices = 0;
    while (received < contentLength && ! shuttingDown.load (std::memory_order_acquire))
    {
        const int ready = client.waitUntilReady (true, 100);
        if (ready == 0)
        {
            if (++idleSlices >= 100) // 10 s idle timeout while staying responsive to shutdown every 100 ms
                break;
            continue;
        }
        if (ready < 0)
            break;
        idleSlices = 0;
        const int want = (int) std::min<juce::int64> (kReadChunkBytes, contentLength - received);
        const int n = client.read (chunk.getData(), want, false);
        if (n <= 0)
            break;
        if (! consume (chunk.getData(), (size_t) n))
            break;
    }

    if (fileOut != nullptr)
    {
        fileOut->flush();
        fileOut = nullptr;
    }

    if (shuttingDown.load (std::memory_order_acquire))
    {
        if (toTempFile && req.tempFile.existsAsFile()) req.tempFile.deleteFile();
        sendResponse (client, 503, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"shutting down\"}");
        return false;
    }

    if (received < contentLength)
    {
        if (toTempFile) req.tempFile.deleteFile();
        sendResponse (client, 400, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"incomplete body\"}");
        return false;
    }

    PostHandler handler;
    {
        const juce::ScopedLock sl (handlerLock);
        handler = postHandler;
    }
    if (! handler || shuttingDown.load (std::memory_order_acquire))
    {
        if (toTempFile) req.tempFile.deleteFile();
        sendResponse (client, 503, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"unavailable\"}");
        return false;
    }

    const juce::File tempFileToClean = req.tempFile;
    const auto resp = handler (std::move (req));
    if (toTempFile && tempFileToClean.existsAsFile())
        tempFileToClean.deleteFile();
    const bool keepOpen = hotKeepAlive && resp.status < 500;
    const bool ok = sendResponse (client, resp.status, resp.contentType, resp.body,
                                  resp.binaryBody.getSize() > 0 ? &resp.binaryBody : nullptr,
                                  resp.extraHeaders.size() > 0 ? &resp.extraHeaders : nullptr,
                                  keepOpen);
    return ok && keepOpen;
}

void LocalServer::handle (std::shared_ptr<juce::StreamingSocket> client)
{
    juce::MemoryBlock request;
    char buffer[4096];
    constexpr int maxKeepAliveRequests = 2000;

    for (int reqIndex = 0; reqIndex < maxKeepAliveRequests && ! shuttingDown.load (std::memory_order_acquire); ++reqIndex)
    {
        size_t headerEnd = 0;
        const int maxIdleSlices = (reqIndex == 0) ? 20 : 50; // 2 s first-request timeout, 5 s keep-alive idle timeout (100 ms shutdown slices)
        int idleSlices = 0;

        while (request.getSize() < 65536 && ! shuttingDown.load (std::memory_order_acquire))
        {
            if (request.getSize() >= 4)
            {
                const auto* raw = static_cast<const char*> (request.getData());
                const size_t pos = findHeaderEnd (raw, request.getSize());
                if (pos < request.getSize() || (pos == request.getSize()
                    && std::memcmp (raw + request.getSize() - 4, "\r\n\r\n", 4) == 0))
                {
                    headerEnd = pos;
                    break;
                }
            }
            const int ready = client->waitUntilReady (true, 100);
            if (ready == 0)
            {
                // Under worker pressure (>= 8 active/queued jobs), release idle keep-alive sockets
                // quickly (200 ms) so bursty /__xen_rpc_batch / /__xen_pcm / /__xen_dsp_cancel
                // connections never starve behind 16 idle sockets for 5 seconds.
                const int activeMaxIdle = (reqIndex > 0 && workers.getNumJobs() >= 8) ? 2 : maxIdleSlices;
                if (++idleSlices >= activeMaxIdle)
                    return;
                continue;
            }
            if (ready < 0)
                return;
            idleSlices = 0;
            const int n = client->read (buffer, (int) sizeof (buffer), false);
            if (n <= 0)
                return;
            request.append (buffer, (size_t) n);
        }
        if (headerEnd == 0 && request.getSize() >= 4 && ! shuttingDown.load (std::memory_order_acquire))
        {
            const auto* raw = static_cast<const char*> (request.getData());
            const size_t pos = findHeaderEnd (raw, request.getSize());
            if (pos < request.getSize() || (pos == request.getSize()
                && std::memcmp (raw + request.getSize() - 4, "\r\n\r\n", 4) == 0))
                headerEnd = pos;
        }
        if (headerEnd == 0 || shuttingDown.load (std::memory_order_acquire))
            return;

        const juce::String headerBlock = juce::String::fromUTF8 (static_cast<const char*> (request.getData()), (int) headerEnd);
        const auto head = headerBlock.upToFirstOccurrenceOf ("\r\n", false, false);
        const auto method = head.upToFirstOccurrenceOf (" ", false, false);
        const auto target = head.fromFirstOccurrenceOf (" ", false, false).upToFirstOccurrenceOf (" ", false, false)
                                .upToFirstOccurrenceOf ("#", false, false);
        auto path = target.upToFirstOccurrenceOf ("?", false, false);
        const auto query = target.containsChar ('?') ? target.fromFirstOccurrenceOf ("?", false, false) : juce::String();
        const bool isHttp11 = head.contains ("HTTP/1.1");

        if (method == "POST")
        {
            const auto headers = parseHeaders (headerBlock);
            const bool allowKeepAlive = isHttp11 && (reqIndex + 1 < maxKeepAliveRequests);
            if (handlePost (*client, path, query, headers, request, headerEnd, allowKeepAlive))
                continue;
            return;
        }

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
        return;
    }
}
