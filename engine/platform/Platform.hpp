#pragma once

#include <cstdint>
#include <string>

namespace cf::platform {

enum class TargetOS {
    Windows,
    Android,
    Linux,
};

struct PlatformInfo {
    TargetOS os{TargetOS::Linux};
    const char* osName{"Linux"};
    const char* arch{"x64"};
    uint32_t logicalCores{1};
    bool isMobile{false};
};

[[nodiscard]] PlatformInfo GetPlatformInfo();
[[nodiscard]] double GetMonotonicTimeSeconds();
[[nodiscard]] std::string GetDefaultUserDataPath();

} // namespace cf::platform
