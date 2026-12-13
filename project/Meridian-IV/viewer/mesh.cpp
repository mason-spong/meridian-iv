// Native version of build.py's angle-weighted smoothing for binary STL.
// Compiled on demand for little-endian hosts. The caller checks STL lengths.
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

namespace {
struct Point {
    float x, y, z;
    bool operator==(Point p) const { return x == p.x && y == p.y && z == p.z; }
};
static_assert(sizeof(Point) == 12, "STL vertex layout");

struct Vec {
    double x, y, z;
    Vec operator/(double s) const { return {x / s, y / s, z / s}; }
};
Vec operator-(Point a, Point b) {
    return {double(a.x) - b.x, double(a.y) - b.y, double(a.z) - b.z};
}
Vec cross(Vec a, Vec b) {
    return {a.y*b.z - a.z*b.y, a.z*b.x - a.x*b.z, a.x*b.y - a.y*b.x};
}
double dot(Vec a, Vec b) { return a.x*b.x + a.y*b.y + a.z*b.z; }

struct Group {
    Point point;
    uint32_t next;
    Vec first, sum;
};

uint32_t bits(float x) {
    uint32_t u;
    memcpy(&u, &x, sizeof u);
    return x == 0 ? 0 : u;  // +0 and -0 compare equal
}
uint32_t hash(Point p) {
    uint32_t h = bits(p.x)*73856093u ^ bits(p.y)*19349663u ^ bits(p.z)*83492791u;
    return h ^ (h >> 16);
}
}  // namespace

// Output requires at most 8 + 66 * count + 2 bytes. Return zero on failure.
extern "C" size_t pack_mesh(const unsigned char *stl, uint32_t count, unsigned char *out) {
    const size_t max_points = 3ull * count;
    size_t buckets = 1;
    while (buckets < count) buckets *= 2;
    auto *heads = static_cast<uint32_t *>(calloc(buckets, sizeof(uint32_t)));
    auto *groups = static_cast<Group *>(malloc(max_points * sizeof(Group)));
    auto *indices = static_cast<uint32_t *>(malloc(max_points * sizeof(uint32_t)));
    if (!heads || !groups || !indices) {
        free(heads);
        free(groups);
        free(indices);
        return 0;
    }
    const double threshold = cos(29.0 * (3.141592653589793 / 180.0));
    uint32_t vertices = 0, corners = 0;
    for (uint32_t i = 0; i < count; ++i) {
        // STL records are 50 bytes long and may be unaligned.
        Point p[3];
        memcpy(p, stl + 84 + 50ull * i + 12, sizeof p);
        Vec n = cross(p[1] - p[0], p[2] - p[0]);
        double area = sqrt(dot(n, n));
        // Let Python handle malformed input instead of quantizing NaN.
        if (!isfinite(area)) {
            vertices = corners = 0;
            break;
        }
        if (area < 1e-12) continue;
        n = n / area;
        for (int j = 0; j < 3; ++j) {
            Point v = p[j];
            double angle = atan2(area, dot(p[(j+2)%3] - v, p[(j+1)%3] - v));
            // Append to the chain so the earliest compatible face wins, even
            // when the vertex belongs to several different smoothing groups.
            uint32_t *link = &heads[hash(v) & (buckets - 1)];
            while (*link) {
                Group &g = groups[*link - 1];
                if (g.point == v && dot(g.first, n) >= threshold) break;
                link = &g.next;
            }
            if (!*link) {
                groups[vertices] = {v, 0, n, {}};
                *link = ++vertices;
            }
            uint32_t index = *link - 1;
            Vec &s = groups[index].sum;
            s.x += n.x * angle;
            s.y += n.y * angle;
            s.z += n.z * angle;
            indices[corners++] = index;
        }
    }

    memcpy(out, &vertices, 4);
    memcpy(out + 4, &corners, 4);
    auto *positions = out + 8;
    auto *elements = positions + vertices * sizeof(Point);
    memcpy(elements, indices, corners * sizeof(uint32_t));
    auto *normals = elements + corners * sizeof(uint32_t);
    for (uint32_t i = 0; i < vertices; ++i) {
        memcpy(positions + i * sizeof(Point), &groups[i].point, sizeof(Point));
        Vec n = groups[i].sum;
        double scale = 32767.0 / fmax(1e-9, sqrt(dot(n, n)));
        int16_t snorm[] = {int16_t(nearbyint(n.x * scale)), int16_t(nearbyint(n.y * scale)),
                           int16_t(nearbyint(n.z * scale))};
        memcpy(normals, snorm, sizeof snorm);
        normals += sizeof snorm;
    }
    if (vertices % 2) {
        memset(normals, 0, 2);
        normals += 2;
    }
    free(heads);
    free(groups);
    free(indices);
    return corners ? size_t(normals - out) : 0;
}
