#include "core/FixedClock.hpp"

#include <algorithm>
#include <cmath>

namespace cf::core {

FixedClock::FixedClock(double fixedDt, double maxFrameDt, int32_t maxStepsPerFrame)
    : fixedDt_(fixedDt > 1e-6 ? fixedDt : 1.0 / 60.0),
      maxFrameDt_(maxFrameDt > 0.0 ? maxFrameDt : 0.05),
      maxStepsPerFrame_(maxStepsPerFrame > 0 ? maxStepsPerFrame : 8) {}

ClockAdvanceResult FixedClock::Advance(double rawDeltaSeconds, double timeScale) {
    ClockAdvanceResult res;
    res.fixedDt = fixedDt_;

    if (!std::isfinite(rawDeltaSeconds) || rawDeltaSeconds <= 0.0 || !std::isfinite(timeScale) || timeScale <= 0.0) {
        res.alpha = accumulator_ / fixedDt_;
        return res;
    }

    res.clampedDelta = std::min(rawDeltaSeconds, maxFrameDt_) * timeScale;
    accumulator_ += res.clampedDelta;

    while (accumulator_ + 1e-12 >= fixedDt_ && res.steps < maxStepsPerFrame_) {
        accumulator_ = std::max(0.0, accumulator_ - fixedDt_);
        ++res.steps;
        ++totalSteps_;
    }

    if (res.steps == maxStepsPerFrame_ && accumulator_ > fixedDt_) {
        accumulator_ = std::fmod(accumulator_, fixedDt_);
    }

    res.alpha = std::clamp(accumulator_ / fixedDt_, 0.0, 1.0);
    return res;
}

void FixedClock::Reset() {
    accumulator_ = 0.0;
    totalSteps_ = 0;
}

} // namespace cf::core
