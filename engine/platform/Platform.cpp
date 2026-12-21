#include "platform/Platform.hpp"

#include <chrono>
#include <cstdlib>
#include <thread>

namespace cf::platform {

PlatformInfo GetPlatformInfo() {
    PlatformInfo info;
#if defined(_WIN32) || defined(CF_PLATFORM_WINDOWS)
    info.os = TargetOS::Windows;
    info.osName = "Windows";
    info.isMobile = false;
#elif defined(__ANDROID__) || defined(CF_PLATFORM_ANDROID)
    info.os = TargetOS::Android;
    info.osName = "Android";
    info.isMobile = true;
#else
    info.os = TargetOS::Linux;
    info.osName = "Linux";
    info.isMobile = false;
#endif

#if defined(__aarch64__) || defined(_M_ARM64)
    info.arch = "arm64";
#elif defined(__x86_64__) || defined(_M_X64)
    info.arch = "x64";
#else
    info.arch = "unknown";
#endif

    const unsigned int cores = std::thread::hardware_concurrency();
    info.logicalCores = cores > 0 ? static_cast<uint32_t>(cores) : 1u;
    return info;
}

double GetMonotonicTimeSeconds() {
    using Clock = std::chrono::steady_clock;
    static const auto start = Clock::now();
    const auto elapsed = std::chrono::duration<double>(Clock::now() - start);
    return elapsed.count();
}

std::string GetDefaultUserDataPath() {
#if defined(_WIN32) || defined(CF_PLATFORM_WINDOWS)
    if (const char* appData = std::getenv("LOCALAPPDATA")) {
        return std::string(appData) + "\\CartoonFootball";
    }
    return "CartoonFootball";
#elif defined(__ANDROID__) || defined(CF_PLATFORM_ANDROID)
    return "/data/data/com.cartoonfootball.propitch/files";
#else
    if (const char* xdg = std::getenv("XDG_DATA_HOME")) {
        return std::string(xdg) + "/cartoon-football";
    }
    if (const char* home = std::getenv("HOME")) {
        return std::string(home) + "/.local/share/cartoon-football";
    }
    return "./cartoon-football-data";
#endif
}

} // namespace cf::platform
