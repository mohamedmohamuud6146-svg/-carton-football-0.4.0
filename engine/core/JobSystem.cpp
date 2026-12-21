#include "core/JobSystem.hpp"

#include <algorithm>
#include <utility>

namespace cf::core {

JobSystem::JobSystem(size_t workerCount) {
    const size_t hw = static_cast<size_t>(std::thread::hardware_concurrency());
    const size_t count = workerCount > 0 ? workerCount : std::max<size_t>(1, hw > 1 ? hw - 1 : 1);
    workers_.reserve(count);
    for (size_t i = 0; i < count; ++i) {
        workers_.emplace_back([this]() { WorkerLoop(); });
    }
}

JobSystem::~JobSystem() {
    {
        std::lock_guard<std::mutex> lock(mutex_);
        stop_.store(true, std::memory_order_release);
    }
    cvWork_.notify_all();
    for (auto& t : workers_) {
        if (t.joinable()) {
            t.join();
        }
    }
}

void JobSystem::Dispatch(std::function<void()> task) {
    {
        std::lock_guard<std::mutex> lock(mutex_);
        queue_.push(std::move(task));
        ++inFlight_;
    }
    cvWork_.notify_one();
}

void JobSystem::ParallelFor(size_t count, const std::function<void(size_t)>& fn) {
    if (count == 0) return;
    if (count == 1 || workers_.empty()) {
        for (size_t i = 0; i < count; ++i) {
            fn(i);
        }
        return;
    }
    for (size_t i = 0; i < count; ++i) {
        Dispatch([&fn, i]() { fn(i); });
    }
    WaitIdle();
}

void JobSystem::WaitIdle() {
    std::unique_lock<std::mutex> lock(mutex_);
    cvIdle_.wait(lock, [this]() { return queue_.empty() && inFlight_ == 0; });
}

void JobSystem::WorkerLoop() {
    while (true) {
        std::function<void()> task;
        {
            std::unique_lock<std::mutex> lock(mutex_);
            cvWork_.wait(lock, [this]() { return stop_.load(std::memory_order_acquire) || !queue_.empty(); });
            if (stop_.load(std::memory_order_acquire) && queue_.empty()) {
                return;
            }
            task = std::move(queue_.front());
            queue_.pop();
        }

        task();

        {
            std::lock_guard<std::mutex> lock(mutex_);
            --inFlight_;
            if (queue_.empty() && inFlight_ == 0) {
                cvIdle_.notify_all();
            }
        }
    }
}

} // namespace cf::core
