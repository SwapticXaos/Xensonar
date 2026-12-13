#pragma once
#include <juce_core/juce_core.h>

/* XEN_DESKTOP_LOG=<file>: a plain progress log (start, server, page, self-test) for machines where nobody can look at the
   window, e.g. the CI runners. Off when the variable is not set. */
inline void xenLog (const juce::String& line)
{
    static const juce::String path = juce::SystemStats::getEnvironmentVariable ("XEN_DESKTOP_LOG", {});
    if (path.isEmpty())
        return;
    static juce::CriticalSection lock;
    const juce::ScopedLock sl (lock);
    juce::File (path).appendText (juce::String (juce::Time::getMillisecondCounter()) + " ms  " + line + "\n");
}
