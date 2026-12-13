#ifdef NDEBUG
#undef NDEBUG // Keep test checks and their setup active in Release builds.
#endif
#include "../Source/EventTelemetry.h"
#include <cassert>
#include <cmath>
#include <iostream>
#include <string>
#include <vector>

namespace
{
bool approx (double a, double b, double eps = 1e-6)
{
    return std::fabs (a - b) <= eps;
}

void testNonAsciiUtf8ByteAccounting()
{
    // ASCII: "abc" -> 5 bytes including quotes
    assert (xen::jsonEscapedStringUtf8Bytes ("abc") == 5);
    // Non-ASCII UTF-8: "äöüß" is 4 chars = 8 UTF-8 bytes -> 10 bytes with quotes
    const std::string umlauts = "\xC3\xA4\xC3\xB6\xC3\xBC\xC3\x9F";
    assert (umlauts.size() == 8);
    assert (xen::jsonEscapedStringUtf8Bytes (umlauts) == 10);
    // 4-byte emoji + escaped quote + newline
    const std::string mixed = "\xF0\x9F\x8E\xB5\"a\n";
    assert (xen::jsonEscapedStringUtf8Bytes (mixed) == 2 + 4 + 2 + 1 + 2);
    // Control char 0x01 escapes to \u0001 (6 bytes)
    const std::string ctrl (1, '\x01');
    assert (xen::jsonEscapedStringUtf8Bytes (ctrl) == 2 + 6);

    xen::EventThroughputTracker tracker (true);
    tracker.rolloverIfDue (1000.0); // anchor
    const std::string jsonPayload = std::string ("[{\"type\":\"message\",\"text\":") + "\"" + umlauts + "\"}]";
    tracker.recordBatch (1, jsonPayload.size());
    assert (! tracker.rolloverIfDue (1999.0));
    assert (tracker.rolloverIfDue (2000.0));
    assert (tracker.isBytesMeasured());
    assert (tracker.getEventBytesPerSec().has_value());
    assert (approx (*tracker.getEventBytesPerSec(), static_cast<double> (jsonPayload.size())));
    assert (approx (tracker.getEventsPerSec(), 1.0));
}

void testEmptyIntervalAndWindowRollover()
{
    xen::EventThroughputTracker tracker (true);
    tracker.rolloverIfDue (500.0);
    tracker.recordBatch (5, 2500);
    assert (tracker.rolloverIfDue (1500.0));
    assert (approx (tracker.getEventsPerSec(), 5.0));
    assert (approx (*tracker.getEventBytesPerSec(), 2500.0));

    // Empty interval of 2.0 seconds -> rates drop cleanly to 0.0
    assert (tracker.rolloverIfDue (3500.0));
    assert (approx (tracker.getEventsPerSec(), 0.0));
    assert (approx (*tracker.getEventBytesPerSec(), 0.0));

    // Coalesced low-priority batch over a 1.25s window: 3 events, 1250 bytes -> 2.4 ev/s, 1000 B/s
    tracker.recordBatch (2, 800);
    tracker.recordBatch (1, 450);
    assert (tracker.rolloverIfDue (4750.0));
    assert (approx (tracker.getEventsPerSec(), 3.0 / 1.25));
    assert (approx (*tracker.getEventBytesPerSec(), 1250.0 / 1.25));

    // Backward clock jump re-anchors cleanly without negative or NaN rates
    tracker.recordBatch (10, 4000);
    assert (! tracker.rolloverIfDue (100.0));
    tracker.recordBatch (4, 1000);
    assert (tracker.rolloverIfDue (1100.0));
    assert (approx (tracker.getEventsPerSec(), 4.0));
    assert (approx (*tracker.getEventBytesPerSec(), 1000.0));
}

void testUnmeasuredModeOutsideDiagnostics()
{
    xen::EventThroughputTracker tracker (false);
    assert (! tracker.isBytesMeasured());
    assert (! tracker.getEventBytesPerSec().has_value());

    tracker.rolloverIfDue (100.0);
    tracker.recordBatch (12, 99999);
    assert (tracker.rolloverIfDue (1100.0));
    assert (approx (tracker.getEventsPerSec(), 12.0));
    assert (! tracker.getEventBytesPerSec().has_value());
}

void testDiagnosticBlockTraceRing()
{
    xen::DiagnosticBlockTraceRing<4> ring;
    for (uint64_t i = 1; i <= 4; ++i)
        assert (ring.push ({ i, 128, 48000.0, 2.667, 0.4, 0.3, 1, 0 }));
    assert (ring.getOverflowCount() == 0);
    // 5th push overflows cleanly without blocking or allocating
    assert (! ring.push ({ 5, 128, 48000.0, 2.667, 0.5, 0.4, 1, 0 }));
    assert (ring.getOverflowCount() == 1);

    xen::DiagnosticBlockTraceRing<4>::BlockRecord out {};
    for (uint64_t i = 1; i <= 4; ++i)
    {
        assert (ring.pop (out));
        assert (out.blockId == i);
    }
    assert (! ring.pop (out));
}
} // namespace

int main()
{
    testNonAsciiUtf8ByteAccounting();
    testEmptyIntervalAndWindowRollover();
    testUnmeasuredModeOutsideDiagnostics();
    testDiagnosticBlockTraceRing();
    std::cout << "event_telemetry: all tests passed\n";
    return 0;
}
