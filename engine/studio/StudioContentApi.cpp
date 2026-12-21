#include "studio/StudioContentApi.hpp"

#include <unordered_set>

namespace cf::studio {

static bool ValidStat(uint8_t v) { return v >= 30 && v <= 99; }

ContentValidationReport ValidatePlayerEntry(
    const std::string& id,
    const football::PlayerAttributes& attrs,
    double heightCm) {
    ContentValidationReport rep;
    if (id.empty()) rep.errors.push_back("empty_player_id");
    if (!ValidStat(attrs.pac) || !ValidStat(attrs.acc) || !ValidStat(attrs.sho) ||
        !ValidStat(attrs.pas) || !ValidStat(attrs.dri) || !ValidStat(attrs.def) ||
        !ValidStat(attrs.phy) || !ValidStat(attrs.sta) || !ValidStat(attrs.cur) || !ValidStat(attrs.pos)) {
        rep.errors.push_back("attribute_out_of_range_30_99");
    }
    if (attrs.weakFoot < 1 || attrs.weakFoot > 5) {
        rep.errors.push_back("weak_foot_must_be_1_to_5");
    }
    if (heightCm < 150.0 || heightCm > 215.0) {
        rep.errors.push_back("height_out_of_range_150_215cm");
    }
    rep.valid = rep.errors.empty();
    return rep;
}

ContentValidationReport ValidatePackDefinition(const StudioPackDefinition& pack) {
    ContentValidationReport rep;
    if (pack.id.empty()) rep.errors.push_back("empty_pack_id");
    if (pack.realMoneyEnabled) rep.errors.push_back("real_money_packs_disabled_in_v1");
    if (pack.coinCost == 0) rep.errors.push_back("pack_coin_cost_must_be_positive");
    if (pack.playerIds.empty()) rep.errors.push_back("pack_must_contain_players");
    rep.valid = rep.errors.empty();
    return rep;
}

ContentValidationReport ValidateAssetManifest(const std::vector<StudioAssetEntry>& entries) {
    ContentValidationReport rep;
    std::unordered_set<std::string> seen;
    for (const auto& e : entries) {
        if (e.assetId.empty() || !seen.insert(e.assetId).second) {
            rep.errors.push_back("duplicate_or_empty_asset_id");
        }
        if (e.relativePath.empty() || e.relativePath.find("..") != std::string::npos) {
            rep.errors.push_back("unsafe_asset_path");
        }
    }
    rep.valid = rep.errors.empty();
    return rep;
}

} // namespace cf::studio
