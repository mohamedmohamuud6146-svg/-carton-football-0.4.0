#include "core/Log.hpp"

#include <cstdio>
#include <mutex>

namespace cf::core {

namespace {
std::mutex gLogMutex;

const char* LevelToString(LogLevel level) {
    switch (level) {
        case LogLevel::Debug: return "DEBUG";
        case LogLevel::Info:  return "INFO";
        case LogLevel::Warn:  return "WARN";
        case LogLevel::Error: return "ERROR";
    }
    return "INFO";
}
} // namespace

void LogMessage(LogLevel level, std::string_view tag, std::string_view message) {
    std::lock_guard<std::mutex> lock(gLogMutex);
    FILE* stream = (level == LogLevel::Error || level == LogLevel::Warn) ? stderr : stdout;
    std::fprintf(stream, "[CF][%s][%.*s] %.*s\n",
                 LevelToString(level),
                 static_cast<int>(tag.size()), tag.data(),
                 static_cast<int>(message.size()), message.data());
}

} // namespace cf::core
