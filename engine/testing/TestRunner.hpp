#pragma once

#include <cmath>
#include <cstdio>
#include <functional>
#include <string>
#include <vector>

namespace cf::testing {

struct TestCase {
    std::string name;
    std::function<void()> fn;
};

class TestContext {
public:
    void Expect(bool cond, const char* expr, int line) {
        if (!cond) {
            ++failures_;
            std::fprintf(stderr, "  [FAIL] line %d: %s\n", line, expr);
        }
    }

    void ExpectNear(double a, double b, double eps, const char* expr, int line) {
        if (std::abs(a - b) > eps) {
            ++failures_;
            std::fprintf(stderr, "  [FAIL] line %d: %s (got %.6f, expected %.6f, eps %.6f)\n", line, expr, a, b, eps);
        }
    }

    [[nodiscard]] int Failures() const { return failures_; }

private:
    int failures_{0};
};

class TestSuite {
public:
    void Add(std::string name, std::function<void(TestContext&)> fn) {
        tests_.push_back({std::move(name), std::move(fn)});
    }

    int RunAll() const {
        int passed = 0;
        int failed = 0;
        std::printf("Running %zu CARTOON FOOTBALL C++20 tests...\n", tests_.size());
        for (const auto& t : tests_) {
            TestContext ctx;
            t.fn(ctx);
            if (ctx.Failures() == 0) {
                ++passed;
                std::printf("  [PASS] %s\n", t.name.c_str());
            } else {
                ++failed;
                std::printf("  [FAIL] %s (%d assertions failed)\n", t.name.c_str(), ctx.Failures());
            }
        }
        std::printf("Summary: %d/%zu passed, %d failed\n", passed, tests_.size(), failed);
        return failed == 0 ? 0 : 1;
    }

private:
    struct Entry {
        std::string name;
        std::function<void(TestContext&)> fn;
    };
    std::vector<Entry> tests_;
};

#define CF_EXPECT(ctx, cond) (ctx).Expect((cond), #cond, __LINE__)
#define CF_EXPECT_NEAR(ctx, a, b, eps) (ctx).ExpectNear((a), (b), (eps), #a " ~= " #b, __LINE__)

} // namespace cf::testing
