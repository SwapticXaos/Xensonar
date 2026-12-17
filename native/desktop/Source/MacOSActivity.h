#pragma once
#include <memory>

// Prevents macOS App Nap from throttling real-time CoreAudio callbacks, MIDI delivery,
// and WKWebView timers whenever XenSonar is unfocused or running on a headless display.
// Empty RAII no-op on Linux and Windows.
class MacOSActivity
{
public:
    MacOSActivity();
    ~MacOSActivity();

    MacOSActivity (const MacOSActivity&) = delete;
    MacOSActivity& operator= (const MacOSActivity&) = delete;

private:
   #if defined(__APPLE__)
    struct Impl;
    std::unique_ptr<Impl> impl;
   #endif
};

#if ! defined(__APPLE__)
inline MacOSActivity::MacOSActivity() = default;
inline MacOSActivity::~MacOSActivity() = default;
#endif
