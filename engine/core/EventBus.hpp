#pragma once

#include <functional>
#include <mutex>
#include <utility>
#include <vector>

namespace cf::core {

/**
 * Thread-safe typed EventBus isolating Game, Physics, AI, Audio, and Replay threads.
 */
template <typename EventT>
class EventBus {
public:
    using Listener = std::function<void(const EventT&)>;

    void Emit(EventT event) {
        std::vector<Listener> listenersCopy;
        {
            std::lock_guard<std::mutex> lock(mutex_);
            queue_.push_back(std::move(event));
            listenersCopy = listeners_;
        }
        const EventT& back = queue_.back();
        for (const auto& cb : listenersCopy) {
            cb(back);
        }
    }

    void Subscribe(Listener listener) {
        std::lock_guard<std::mutex> lock(mutex_);
        listeners_.push_back(std::move(listener));
    }

    std::vector<EventT> Drain() {
        std::lock_guard<std::mutex> lock(mutex_);
        std::vector<EventT> out;
        out.swap(queue_);
        return out;
    }

    [[nodiscard]] size_t PendingCount() const {
        std::lock_guard<std::mutex> lock(mutex_);
        return queue_.size();
    }

    void Clear() {
        std::lock_guard<std::mutex> lock(mutex_);
        queue_.clear();
    }

private:
    mutable std::mutex mutex_;
    std::vector<EventT> queue_;
    std::vector<Listener> listeners_;
};

} // namespace cf::core
