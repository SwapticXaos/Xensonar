#pragma once
#include "clap_min_abi.h"

namespace xensonar_clap
{
const clap_plugin_descriptor_t* psyLabDescriptor() noexcept;
const clap_plugin_t* createPsyLabPlugin (const clap_host_t* host) noexcept;

const clap_plugin_descriptor_t* myzelGDescriptor() noexcept;
const clap_plugin_t* createMyzelGPlugin (const clap_host_t* host) noexcept;
}
