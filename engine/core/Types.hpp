#pragma once

#include <algorithm>
#include <cmath>
#include <cstdint>

namespace cf::core {

inline constexpr double kFixedSimDt = 1.0 / 60.0;
inline constexpr double kDefaultMaxFrameDt = 0.05;
inline constexpr double kBallRadius = 0.18;
inline constexpr double kBallMass = 0.43;
inline constexpr double kPlayerBaseHeight = 1.85;
inline constexpr double kPi = 3.14159265358979323846;

struct Vec3 {
    double x{0.0};
    double y{0.0};
    double z{0.0};

    constexpr Vec3() = default;
    constexpr Vec3(double x_, double y_, double z_) : x(x_), y(y_), z(z_) {}

    constexpr Vec3 operator+(const Vec3& o) const { return {x + o.x, y + o.y, z + o.z}; }
    constexpr Vec3 operator-(const Vec3& o) const { return {x - o.x, y - o.y, z - o.z}; }
    constexpr Vec3 operator*(double s) const { return {x * s, y * s, z * s}; }

    Vec3& operator+=(const Vec3& o) {
        x += o.x;
        y += o.y;
        z += o.z;
        return *this;
    }

    Vec3& operator*=(double s) {
        x *= s;
        y *= s;
        z *= s;
        return *this;
    }

    [[nodiscard]] double LengthSq() const { return x * x + y * y + z * z; }
    [[nodiscard]] double Length() const { return std::sqrt(LengthSq()); }
    [[nodiscard]] double LengthXZ() const { return std::hypot(x, z); }
};

[[nodiscard]] inline double Dot(const Vec3& a, const Vec3& b) {
    return a.x * b.x + a.y * b.y + a.z * b.z;
}

[[nodiscard]] inline Vec3 Cross(const Vec3& a, const Vec3& b) {
    return {
        a.y * b.z - a.z * b.y,
        a.z * b.x - a.x * b.z,
        a.x * b.y - a.y * b.x,
    };
}

[[nodiscard]] inline double Clamp(double v, double minVal, double maxVal) {
    return std::max(minVal, std::min(maxVal, v));
}

[[nodiscard]] inline double Lerp(double a, double b, double t) {
    return a + (b - a) * t;
}

[[nodiscard]] inline double NormalizeAngleDiff(double targetYaw, double currentYaw) {
    double d = std::fmod(targetYaw - currentYaw + kPi, 2.0 * kPi);
    if (d < 0.0) d += 2.0 * kPi;
    return d - kPi;
}

} // namespace cf::core
