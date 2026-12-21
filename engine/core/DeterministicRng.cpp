#include "core/DeterministicRng.hpp"

#include <algorithm>
#include <cmath>

namespace cf::core {

DeterministicRng::DeterministicRng(uint32_t seed)
    : initialSeed_(seed), state_(seed) {}

double DeterministicRng::Next() {
    state_ += 0x6D2B79F5u;
    uint32_t t = state_;
    t = (t ^ (t >> 15)) * (t | 1u);
    t ^= t + (t ^ (t >> 7)) * (t | 61u);
    const uint32_t result = t ^ (t >> 14);
    return static_cast<double>(result) / 4294967296.0;
}

double DeterministicRng::Range(double minVal, double maxVal) {
    return minVal + (maxVal - minVal) * Next();
}

int32_t DeterministicRng::Int(int32_t minInclusive, int32_t maxInclusive) {
    if (maxInclusive <= minInclusive) return minInclusive;
    const double span = static_cast<double>(maxInclusive - minInclusive + 1);
    return minInclusive + static_cast<int32_t>(std::floor(Next() * span));
}

bool DeterministicRng::Chance(double probability) {
    if (probability <= 0.0) return false;
    if (probability >= 1.0) return true;
    return Next() < probability;
}

double DeterministicRng::Signed() {
    return Next() * 2.0 - 1.0;
}

void DeterministicRng::Reset(uint32_t seed) {
    initialSeed_ = seed;
    state_ = seed;
}

void DeterministicRng::Reset() {
    state_ = initialSeed_;
}

} // namespace cf::core
