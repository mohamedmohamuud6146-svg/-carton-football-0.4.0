#pragma once

#include <string_view>

namespace cf::core {

enum class LogLevel {
    Debug,
    Info,
    Warn,
    Error,
};

void LogMessage(LogLevel level, std::string_view tag, std::string_view message);

} // namespace cf::core
