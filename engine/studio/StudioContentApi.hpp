#pragma once

#include "football/SharedContracts.hpp"

#include <cstdint>
#include <string>
#include <vector>

namespace cf::studio {

struct StudioPackDefinition {
    std::string id;
    std::string title;
    uint32_t coinCost{5000};
    bool realMoneyEnabled{false}; // Enforced false in v1 fair economy
    std::vector<std::string> playerIds;
};

struct StudioAssetEntry {
    std::string assetId;
    std::string kind; // "model_glb", "animation_glb", "stadium", "kit"
    std::string relativePath;
    uint32_t version{1};
};

struct ContentValidationReport {
    bool valid{true};
    std::vector<std::string> errors;
};

[[nodiscard]] ContentValidationReport ValidatePlayerEntry(
    const std::string& id,
    const football::PlayerAttributes& attrs,
    double heightCm);

[[nodiscard]] ContentValidationReport ValidatePackDefinition(const StudioPackDefinition& pack);
[[nodiscard]] ContentValidationReport ValidateAssetManifest(const std::vector<StudioAssetEntry>& entries);

} // namespace cf::studio
