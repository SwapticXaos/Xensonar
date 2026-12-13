// Lock-free SlotMidiQueue tests (P12.2):
// Checks FIFO ordering for RPN/Bend/NoteOn/NoteOff, multi-producer serialization,
// saturation headroom reserving NoteOff and Panic (CC 120/123) so zero voices hang.
#include "../Source/SlotMidiQueue.h"
#include <atomic>
#include <cstdio>
#include <thread>
#include <vector>

namespace
{
int failures = 0;

void check (bool cond, const char* msg)
{
    if (! cond)
    {
        std::fprintf (stderr, "FAIL: %s\n", msg);
        ++failures;
    }
}

void testFifoOrderRpnBendNoteOnOff()
{
    xen::SlotMidiQueue q;
    q.reset (48000.0);

    // Same-timestamp burst: RPN MSB/LSB -> Data Entry -> RPN Null -> PitchBend -> NoteOn -> NoteOff
    const uint8_t seq[][3] = {
        { 0xB1, 101, 0 },     // RPN MSB
        { 0xB1, 100, 0 },     // RPN LSB
        { 0xB1, 6, 48 },      // Data Entry (48 semitones)
        { 0xB1, 101, 127 },   // RPN Null MSB
        { 0xB1, 100, 127 },   // RPN Null LSB
        { 0xE1, 0, 64 },      // PitchBend center
        { 0x91, 60, 100 },    // NoteOn
        { 0x81, 60, 0 },      // NoteOff
    };
    for (const auto& m : seq)
        check (q.push (m, 3, 1.0), "push burst message");

    std::vector<xen::SlotMidiQueue::Event> out;
    const size_t n = q.drain (128, 1.002, [&] (const xen::SlotMidiQueue::Event& ev, int offset) {
        check (offset >= 0 && offset < 128, "sample offset clamped to block");
        out.push_back (ev);
    });
    check (n == 8 && out.size() == 8, "drained all 8 burst messages");
    for (size_t i = 0; i < 8; ++i)
    {
        check (out[i].bytes[0] == seq[i][0] && out[i].bytes[1] == seq[i][1] && out[i].bytes[2] == seq[i][2],
               "exact FIFO byte order preserved");
        if (i > 0)
            check (out[i].seq > out[i - 1].seq && out[i].stampSec > out[i - 1].stampSec,
                   "strictly monotonic seq and timestamp");
    }
}

void testSaturationReservesNoteOffAndPanic()
{
    xen::SlotMidiQueue q;
    q.reset (48000.0);

    // Saturate with continuous PitchBend bursts beyond capacity
    const uint8_t bend[3] = { 0xE2, 0x10, 0x40 };
    size_t accepted = 0;
    for (size_t i = 0; i < xen::SlotMidiQueue::kCapacity + 500; ++i)
        if (q.push (bend, 3, 2.0)) ++accepted;

    check (accepted == xen::SlotMidiQueue::kCapacity - 1 - xen::SlotMidiQueue::kPriorityReserve,
           "regular messages stop at priority reserve boundary");
    check (q.droppedCount() > 0, "dropped regular messages counted");

    // Even when saturated, NoteOff and Panic (CC 123 AllNotesOff + CC 120 AllSoundOff) MUST succeed!
    const uint8_t noteOff[3] = { 0x82, 60, 0 };
    const uint8_t noteOnVel0[3] = { 0x92, 62, 0 };
    const uint8_t allNotesOff[3] = { 0xB0, 123, 0 };
    const uint8_t allSoundOff[3] = { 0xB0, 120, 0 };
    check (q.push (noteOff, 3, 2.0), "NoteOff succeeds under saturation");
    check (q.push (noteOnVel0, 3, 2.0), "NoteOn vel=0 succeeds under saturation");
    check (q.push (allNotesOff, 3, 2.0), "AllNotesOff Panic succeeds under saturation");
    check (q.push (allSoundOff, 3, 2.0), "AllSoundOff Panic succeeds under saturation");

    int sawReleaseOrPanic = 0;
    q.drain (256, 2.005, [&] (const xen::SlotMidiQueue::Event& ev, int) {
        if (xen::SlotMidiQueue::isReleaseOrPanic (ev.bytes, ev.size)) ++sawReleaseOrPanic;
    });
    check (sawReleaseOrPanic == 4, "all 4 NoteOff/Panic events delivered with zero stuck voices");
    check (q.sizeApprox() == 0, "queue empty after drain");
}

void testMultiProducerLockFreeConsumer()
{
    xen::SlotMidiQueue q;
    q.reset (48000.0);

    constexpr int kProducers = 3;
    constexpr int kPerProducer = 400;
    std::atomic<bool> done { false };
    std::atomic<size_t> drainedTotal { 0 };
    uint64_t lastSeq = 0;

    std::thread consumer ([&] {
        while (! done.load (std::memory_order_acquire) || q.sizeApprox() > 0)
        {
            q.drain (128, 10.0, [&] (const xen::SlotMidiQueue::Event& ev, int) {
                if (ev.seq <= lastSeq) check (false, "concurrent sequence monotonicity violated");
                lastSeq = ev.seq;
                drainedTotal.fetch_add (1, std::memory_order_relaxed);
            });
            std::this_thread::yield();
        }
    });

    std::vector<std::thread> producers;
    for (int p = 0; p < kProducers; ++p)
    {
        producers.emplace_back ([&, p] {
            for (int i = 0; i < kPerProducer; ++i)
            {
                uint8_t msg[3] = { static_cast<uint8_t> (0x90 | (p + 1)), static_cast<uint8_t> (i & 127), 80 };
                while (! q.push (msg, 3, 10.0)) std::this_thread::yield();
            }
        });
    }
    for (auto& t : producers) t.join();
    done.store (true, std::memory_order_release);
    consumer.join();

    check (drainedTotal.load() == (size_t) (kProducers * kPerProducer), "all multi-producer messages delivered");
}
} // namespace

int main()
{
    testFifoOrderRpnBendNoteOnOff();
    testSaturationReservesNoteOffAndPanic();
    testMultiProducerLockFreeConsumer();
    if (failures > 0)
    {
        std::fprintf (stderr, "slot_midi_queue: %d failure(s)\n", failures);
        return 1;
    }
    std::puts ("slot_midi_queue: PASS");
    return 0;
}
