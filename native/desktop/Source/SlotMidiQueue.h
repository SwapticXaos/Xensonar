#pragma once
/* Lock-free audio-thread MIDI injector queue with multi-producer serialization and
   NoteOff/Panic saturation headroom (P12.2).
   Header-only and JUCE-free so both AudioEngine.h and standalone C++20/ASan/TSan tests share it. */
#include <array>
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <cstring>
#include <mutex>

namespace xen
{
class SlotMidiQueue
{
public:
    static constexpr size_t kCapacity = 2048;          // power of 2
    static constexpr size_t kMask = kCapacity - 1;
    static constexpr size_t kPriorityReserve = 64;     // reserved for NoteOff & Panic (CC 120/121/123)
    static constexpr size_t kMaxShortBytes = 16;

    struct Event
    {
        uint8_t bytes[kMaxShortBytes] {};
        uint8_t size = 0;
        double stampSec = 0.0;
        uint64_t seq = 0;
    };

    static bool isReleaseOrPanic (const uint8_t* data, size_t size) noexcept
    {
        if (! data || size == 0) return false;
        const uint8_t st = data[0] & 0xF0u;
        if (st == 0x80u) return true;                                  // Note Off
        if (st == 0x90u && size >= 3 && data[2] == 0) return true;     // Note On vel 0
        if (st == 0xB0u && size >= 2)
        {
            const uint8_t cc = data[1];
            if (cc == 120 || cc == 121 || cc == 123) return true;      // AllSoundOff / ResetAll / AllNotesOff
        }
        return false;
    }

    void reset (double sampleRateIn)
    {
        std::lock_guard<std::mutex> lock (producerMutex);
        sampleRate.store (sampleRateIn > 0.0 ? sampleRateIn : 48000.0, std::memory_order_release);
        lastStampSec = 0.0;
        nextSeq = 1;
        // Clear pending entries cleanly while audio is stopped/re-preparing.
        const size_t w = writeIdx.load (std::memory_order_relaxed);
        readIdx.store (w, std::memory_order_release);
        dropped.store (0, std::memory_order_relaxed);
    }

    // Thread-safe for multiple concurrent producers (UI thread, MIDI input callback, etc.).
    // Audio thread never acquires producerMutex.
    bool push (const uint8_t* data, size_t size, double stampSec)
    {
        if (! data || size == 0 || size > kMaxShortBytes)
            return false;

        std::lock_guard<std::mutex> lock (producerMutex);
        const size_t w = writeIdx.load (std::memory_order_relaxed);
        const size_t r = readIdx.load (std::memory_order_acquire);
        const size_t used = (w - r) & kMask;
        const bool priority = isReleaseOrPanic (data, size);
        const size_t limit = priority ? (kCapacity - 1) : (kCapacity - 1 - kPriorityReserve);

        if (used >= limit)
        {
            dropped.fetch_add (1, std::memory_order_relaxed);
            return false;
        }

        if (stampSec <= lastStampSec)
            stampSec = lastStampSec + 1.0e-6;
        lastStampSec = stampSec;

        Event& slot = ring[w];
        std::memcpy (slot.bytes, data, size);
        slot.size = static_cast<uint8_t> (size);
        slot.stampSec = stampSec;
        slot.seq = nextSeq++;

        writeIdx.store ((w + 1) & kMask, std::memory_order_release);
        return true;
    }

    // Completely lock-free & allocation-free drain on the audio thread.
    // Preserves strict FIFO order (RPN -> RPN Null -> CC74 -> PitchBend -> NoteOn -> NoteOff)
    // and clamps sample offsets to [0, numSamples - 1].
    template <typename Callback>
    size_t drain (int numSamples, double blockNowSec, Callback&& cb) noexcept (noexcept (cb (std::declval<const Event&>(), 0)))
    {
        const size_t rStart = readIdx.load (std::memory_order_relaxed);
        const size_t wEnd = writeIdx.load (std::memory_order_acquire);
        if (rStart == wEnd)
            return 0;

        const double sr = sampleRate.load (std::memory_order_acquire);
        const int maxSample = numSamples > 1 ? (numSamples - 1) : 0;
        size_t count = 0;
        size_t r = rStart;
        const double blockStartSec = blockNowSec - (numSamples > 0 ? (double) numSamples / sr : 0.0);

        while (r != wEnd)
        {
            const Event& ev = ring[r];
            int sampleOffset = 0;
            if (maxSample > 0 && blockNowSec > 0.0 && ev.stampSec > blockStartSec)
            {
                const double rel = (ev.stampSec - blockStartSec) * sr;
                if (rel >= (double) maxSample) sampleOffset = maxSample;
                else if (rel > 0.0) sampleOffset = static_cast<int> (rel);
            }
            cb (ev, sampleOffset);
            r = (r + 1) & kMask;
            ++count;
        }
        readIdx.store (r, std::memory_order_release);
        return count;
    }

    size_t sizeApprox() const noexcept
    {
        const size_t w = writeIdx.load (std::memory_order_acquire);
        const size_t r = readIdx.load (std::memory_order_acquire);
        return (w - r) & kMask;
    }

    uint64_t droppedCount() const noexcept { return dropped.load (std::memory_order_relaxed); }
    double lastStamp() const
    {
        std::lock_guard<std::mutex> lock (producerMutex);
        return lastStampSec;
    }

private:
    std::array<Event, kCapacity> ring {};
    std::atomic<size_t> writeIdx { 0 };
    std::atomic<size_t> readIdx { 0 };
    std::atomic<double> sampleRate { 48000.0 };
    std::atomic<uint64_t> dropped { 0 };
    mutable std::mutex producerMutex;
    double lastStampSec = 0.0;
    uint64_t nextSeq = 1;
};
} // namespace xen
