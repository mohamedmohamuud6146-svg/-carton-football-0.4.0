#pragma once

#include <cstdint>

namespace cf::core {

/**
 * Deterministic Mulberry32 PRNG matching src/game/simulation/SimulationRng.ts bit-for-bit.
 * Guarantees reproducible matches, replays, and cross-platform network lockstep.
 */
class DeterministicRng {
public:
    explicit DeterministicRng(uint32_t seed = 1337u);

    [[nodiscard]] double Next();
    [[nodiscard]] double Range(double minVal, double maxVal);
    [[nodiscard]] int32_t Int(int32_t minInclusive, int32_t maxInclusive);
    [[nodiscard]] bool Chance(double probability);
    [[nodiscard]] double Signed();

    [[nodiscard]] uint32_t GetSeed() const { return initialSeed_; }
    [[nodiscard]] uint32_t GetState() const { return state_; }
    void Reset(uint32_t seed);
    void Reset();

private:
    uint32_t initialSeed_;
    uint32_t state_;
};

} // namespace cf::core
