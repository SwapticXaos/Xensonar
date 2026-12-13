#pragma once

#include <array>
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <optional>
#include <string_view>

namespace xen
{
// P07: UTF-8 byte length of a JSON-encoded string literal (compact payload JSON before WebView wrapping).
// Counts actual UTF-8 bytes of valid non-ASCII sequences rather than UTF-16 code units or ASCII-only length.
inline size_t jsonEscapedStringUtf8Bytes (std::string_view utf8) noexcept
{
    size_t bytes = 2; // opening and closing quotes
    for (unsigned char ch : utf8)
    {
        switch (ch)
        {
            case '"':
            case '\\':
            case '\b':
            case '\f':
            case '\n':
            case '\r':
            case '\t':
                bytes += 2;
                break;
            default:
                if (ch < 0x20)
                    bytes += 6; // \u00XX
                else
                    bytes += 1; // raw UTF-8 byte (multi-byte codepoints contribute all their UTF-8 bytes)
                break;
        }
    }
    return bytes;
}

// P07: Windowed throughput tracker for native-to-page IPC event batches.
// - Always tracks eventsPerSec.
// - Tracks eventBytesPerSec (UTF-8 bytes of payload JSON before WebView wrapping) only when enabled;
//   outside diagnostics mode, bytes remain explicitly unmeasured (std::nullopt).
// - Handles empty intervals, coalesced batches, >1s rollovers, and monotonic clock jumps safely.
class EventThroughputTracker
{
public:
    explicit EventThroughputTracker (bool measureBytesEnabled) noexcept
        : measureBytes (measureBytesEnabled)
    {
    }

    bool isBytesMeasured() const noexcept { return measureBytes; }
    double getEventsPerSec() const noexcept { return eventsPerSec; }

    std::optional<double> getEventBytesPerSec() const noexcept
    {
        if (! measureBytes)
            return std::nullopt;
        return eventBytesPerSec;
    }

    void recordBatch (size_t eventCountInBatch, size_t payloadUtf8Bytes) noexcept
    {
        if (eventCountInBatch == 0)
            return;
        accEvents += static_cast<double> (eventCountInBatch);
        if (measureBytes)
            accBytes += static_cast<double> (payloadUtf8Bytes);
    }

    bool rolloverIfDue (double nowMs) noexcept
    {
        if (! initialized)
        {
            windowStartMs = nowMs;
            initialized = true;
            return false;
        }
        if (nowMs < windowStartMs)
        {
            // Guard against non-monotonic clock jumps.
            windowStartMs = nowMs;
            accEvents = 0.0;
            accBytes = 0.0;
            return false;
        }
        const double elapsedMs = nowMs - windowStartMs;
        if (elapsedMs < 1000.0)
            return false;

        const double secs = elapsedMs / 1000.0;
        eventsPerSec = accEvents / secs;
        if (measureBytes)
            eventBytesPerSec = accBytes / secs;
        accEvents = 0.0;
        accBytes = 0.0;
        windowStartMs = nowMs;
        return true;
    }

private:
    const bool measureBytes;
    bool initialized = false;
    double windowStartMs = 0.0;
    double accEvents = 0.0;
    double accBytes = 0.0;
    double eventsPerSec = 0.0;
    double eventBytesPerSec = 0.0;
};

// P07: Pre-allocated SPSC diagnostic ring buffer for audio callback telemetry.
// Performs zero heap allocations, zero JSON serialization, and zero IPC in push().
template <size_t Capacity = 256>
class DiagnosticBlockTraceRing
{
    static_assert ((Capacity & (Capacity - 1)) == 0 && Capacity >= 2, "Capacity must be a power of 2 >= 2");

public:
    struct BlockRecord
    {
        uint64_t blockId = 0;
        int frames = 0;
        double sampleRate = 0.0;
        double budgetMs = 0.0;
        double wallMs = 0.0;
        double cpuMs = -1.0;
        uint32_t activeContexts = 0;
        uint32_t overruns = 0;
    };

    bool push (const BlockRecord& rec) noexcept
    {
        const uint64_t w = writeIndex.load (std::memory_order_relaxed);
        const uint64_t r = readIndex.load (std::memory_order_acquire);
        if (w - r >= Capacity)
        {
            overflows.fetch_add (1, std::memory_order_relaxed);
            return false;
        }
        slots[w & (Capacity - 1)] = rec;
        writeIndex.store (w + 1, std::memory_order_release);
        return true;
    }

    bool pop (BlockRecord& out) noexcept
    {
        const uint64_t r = readIndex.load (std::memory_order_relaxed);
        const uint64_t w = writeIndex.load (std::memory_order_acquire);
        if (r == w)
            return false;
        out = slots[r & (Capacity - 1)];
        readIndex.store (r + 1, std::memory_order_release);
        return true;
    }

    uint64_t getOverflowCount() const noexcept
    {
        return overflows.load (std::memory_order_relaxed);
    }

private:
    std::array<BlockRecord, Capacity> slots {};
    std::atomic<uint64_t> writeIndex { 0 };
    std::atomic<uint64_t> readIndex { 0 };
    std::atomic<uint64_t> overflows { 0 };
};
} // namespace xen
