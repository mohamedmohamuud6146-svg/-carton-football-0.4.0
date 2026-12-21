#pragma once

#include <cstdint>

namespace cf::core {

struct ClockAdvanceResult {
    int32_t steps{0};
    double fixedDt{0.0};
    double alpha{0.0};
    double clampedDelta{0.0};
};

class FixedClock {
public:
    explicit FixedClock(double fixedDt = 1.0 / 60.0, double maxFrameDt = 0.05, int32_t maxStepsPerFrame = 8);

    ClockAdvanceResult Advance(double rawDeltaSeconds, double timeScale = 1.0);
    void Reset();

    [[nodiscard]] double GetFixedDt() const { return fixedDt_; }
    [[nodiscard]] double GetAccumulator() const { return accumulator_; }
    [[nodiscard]] uint64_t GetTotalSteps() const { return totalSteps_; }

private:
    double fixedDt_;
    double maxFrameDt_;
    int32_t maxStepsPerFrame_;
    double accumulator_{0.0};
    uint64_t totalSteps_{0};
};

} // namespace cf::core
