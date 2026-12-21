#pragma once

#include <atomic>
#include <condition_variable>
#include <cstddef>
#include <functional>
#include <mutex>
#include <queue>
#include <thread>
#include <vector>

namespace cf::core {

/**
 * Multi-threaded worker pool for AI jobs, physics pre-passes, animation sampling, and asset streaming.
 * Uses explicit task submission and deterministic wait barriers to avoid shared-state data races.
 */
class JobSystem {
public:
    explicit JobSystem(size_t workerCount = 0);
    ~JobSystem();

    JobSystem(const JobSystem&) = delete;
    JobSystem& operator=(const JobSystem&) = delete;

    void Dispatch(std::function<void()> task);
    void ParallelFor(size_t count, const std::function<void(size_t)>& fn);
    void WaitIdle();

    [[nodiscard]] size_t WorkerCount() const { return workers_.size(); }

private:
    void WorkerLoop();

    std::vector<std::thread> workers_;
    std::queue<std::function<void()>> queue_;
    std::mutex mutex_;
    std::condition_variable cvWork_;
    std::condition_variable cvIdle_;
    size_t inFlight_{0};
    std::atomic<bool> stop_{false};
};

} // namespace cf::core
