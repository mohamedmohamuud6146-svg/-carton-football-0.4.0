#pragma once

#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <type_traits>
#include <unordered_map>
#include <utility>
#include <vector>

namespace cf::core {

using EntityId = uint32_t;
inline constexpr EntityId kInvalidEntity = 0u;

/**
 * Lightweight Data-Oriented dense component store (SoA-friendly contiguous vector).
 */
template <typename Component>
class ComponentPool {
public:
    Component& Emplace(EntityId entity, Component value) {
        if (auto it = indexByEntity_.find(entity); it != indexByEntity_.end()) {
            components_[it->second] = std::move(value);
            return components_[it->second];
        }
        const size_t idx = components_.size();
        entities_.push_back(entity);
        components_.push_back(std::move(value));
        indexByEntity_.emplace(entity, idx);
        return components_[idx];
    }

    [[nodiscard]] bool Has(EntityId entity) const {
        return indexByEntity_.find(entity) != indexByEntity_.end();
    }

    [[nodiscard]] Component* Get(EntityId entity) {
        auto it = indexByEntity_.find(entity);
        return it == indexByEntity_.end() ? nullptr : &components_[it->second];
    }

    [[nodiscard]] const Component* Get(EntityId entity) const {
        auto it = indexByEntity_.find(entity);
        return it == indexByEntity_.end() ? nullptr : &components_[it->second];
    }

    bool Remove(EntityId entity) {
        auto it = indexByEntity_.find(entity);
        if (it == indexByEntity_.end()) return false;
        const size_t idx = it->second;
        const size_t lastIdx = components_.size() - 1;
        if (idx != lastIdx) {
            components_[idx] = std::move(components_[lastIdx]);
            entities_[idx] = entities_[lastIdx];
            indexByEntity_[entities_[idx]] = idx;
        }
        components_.pop_back();
        entities_.pop_back();
        indexByEntity_.erase(it);
        return true;
    }

    [[nodiscard]] size_t Size() const { return components_.size(); }
    [[nodiscard]] const std::vector<EntityId>& Entities() const { return entities_; }
    [[nodiscard]] std::vector<Component>& Data() { return components_; }
    [[nodiscard]] const std::vector<Component>& Data() const { return components_; }

private:
    std::vector<EntityId> entities_;
    std::vector<Component> components_;
    std::unordered_map<EntityId, size_t> indexByEntity_;
};

class EntityRegistry {
public:
    EntityId CreateEntity() {
        if (!recycled_.empty()) {
            const EntityId id = recycled_.back();
            recycled_.pop_back();
            return id;
        }
        return nextId_++;
    }

    void DestroyEntity(EntityId id) {
        if (id == kInvalidEntity) return;
        recycled_.push_back(id);
    }

    [[nodiscard]] size_t ActiveRecycledCount() const { return recycled_.size(); }

private:
    EntityId nextId_{1u};
    std::vector<EntityId> recycled_;
};

} // namespace cf::core
