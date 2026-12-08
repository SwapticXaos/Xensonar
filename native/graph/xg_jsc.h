#pragma once
// AudioWorklet support on JavaScriptCore (built when XG_HAVE_JSC is set; see CMakeLists.txt).
#include "xg_script.h"

namespace xg
{
class Context;
class ScriptHost;
std::unique_ptr<ScriptHost> makeJavaScriptCoreHost (Context&);   // set as Context::scriptFactory
void warmUpJavaScriptCore();                                     // once on the main thread, before audio starts
}
