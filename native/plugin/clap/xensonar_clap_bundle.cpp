/* CORE-ABI-01: Unified XenSonar.clap multi-plugin CLAP 1.2 bundle.
 * Exposes both XenSonar PsyLab ("com.xensonar.psylab") and XenSonar Myzel-G ("com.xensonar.myzelg")
 * from a single JUCE-free C++20 libxg core binary. */

#include "xensonar_clap_internal.h"
#include <cstring>

namespace
{
uint32_t CLAP_ABI bundleGetPluginCount (const clap_plugin_factory_t*) { return 2u; }

const clap_plugin_descriptor_t* CLAP_ABI bundleGetPluginDescriptor (const clap_plugin_factory_t*, uint32_t index)
{
    if (index == 0u) return xensonar_clap::psyLabDescriptor();
    if (index == 1u) return xensonar_clap::myzelGDescriptor();
    return nullptr;
}

const clap_plugin_t* CLAP_ABI bundleCreatePlugin (const clap_plugin_factory_t*,
                                                  const clap_host_t* host,
                                                  const char* plugin_id)
{
    if (! host || ! plugin_id || ! clap_version_is_compatible (host->clap_version))
        return nullptr;
    if (std::strcmp (plugin_id, xensonar_clap::psyLabDescriptor()->id) == 0)
        return xensonar_clap::createPsyLabPlugin (host);
    if (std::strcmp (plugin_id, xensonar_clap::myzelGDescriptor()->id) == 0)
        return xensonar_clap::createMyzelGPlugin (host);
    return nullptr;
}

const clap_plugin_factory_t kBundleFactory = {
    bundleGetPluginCount,
    bundleGetPluginDescriptor,
    bundleCreatePlugin
};

bool CLAP_ABI bundleInit (const char*) { return true; }
void CLAP_ABI bundleDeinit (void) {}

const void* CLAP_ABI bundleGetFactory (const char* factory_id)
{
    if (! factory_id) return nullptr;
    if (std::strcmp (factory_id, CLAP_PLUGIN_FACTORY_ID) == 0)
        return &kBundleFactory;
    return nullptr;
}
} // namespace

extern "C" {
CLAP_EXPORT extern const clap_plugin_entry_t clap_entry = {
    CLAP_VERSION_INIT,
    bundleInit,
    bundleDeinit,
    bundleGetFactory
};
}
