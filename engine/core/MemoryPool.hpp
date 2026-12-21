#pragma once

#include <cstddef>
#include <cstdint>
#include <new>
#include <utility>
#include <vector>

namespace cf::core {

/**
 * Fixed-capacity object pool for Data-Oriented Design (zero heap allocation during match ticks).
 */
template <typename T>
class MemoryPool {
public:
    explicit MemoryPool(size_t capacity)
        : storage_(capacity), active_(capacity, 0) {
        freeList_.reserve(capacity);
        for (size_t i = capacity; i > 0; --i) {
            freeList_.push_back(i - 1);
        }
    }

    ~MemoryPool() {
        Clear();
    }

    MemoryPool(const MemoryPool&) = delete;
    MemoryPool& operator=(const MemoryPool&) = delete;

    template <typename... Args>
    T* Acquire(Args&&... args) {
        if (freeList_.empty()) {
            return nullptr;
        }
        const size_t idx = freeList_.back();
        freeList_.pop_back();
        active_[idx] = 1;
        return new (&storage_[idx]) T(std::forward<Args>(args)...);
    }

    bool Release(T* ptr) {
        if (!ptr) return false;
        const auto* base = reinterpret_cast<const Slot*>(storage_.data());
        const auto* target = reinterpret_cast<const Slot*>(ptr);
        if (target < base || target >= base + storage_.size()) {
            return false;
        }
        const size_t idx = static_cast<size_t>(target - base);
        if (!active_[idx]) {
            return false;
        }
        ptr->~T();
        active_[idx] = 0;
        freeList_.push_back(idx);
        return true;
    }

    void Clear() {
        for (size_t i = 0; i < storage_.size(); ++i) {
            if (active_[i]) {
                reinterpret_cast<T*>(&storage_[i])->~T();
                active_[i] = 0;
            }
        }
        freeList_.clear();
        for (size_t i = storage_.size(); i > 0; --i) {
            freeList_.push_back(i - 1);
        }
    }

    [[nodiscard]] size_t Capacity() const { return storage_.size(); }
    [[nodiscard]] size_t ActiveCount() const { return storage_.size() - freeList_.size(); }
    [[nodiscard]] size_t FreeCount() const { return freeList_.size(); }

private:
    struct alignas(alignof(T)) Slot {
        std::byte bytes[sizeof(T)];
    };

    std::vector<Slot> storage_;
    std::vector<uint8_t> active_;
    std::vector<size_t> freeList_;
};

} // namespace cf::core
