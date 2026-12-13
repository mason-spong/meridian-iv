// Only called for the seven SHA-256 verified Bambu Studio slices. Offline only.
// Match the records in optics/assembled.py without creating a Python tuple
// for every linear segment. ctypes calls for different plates are independent.
#include "../optics/bead.c"
#include <string.h>
#include <stdbool.h>

typedef struct {
    int id, capacity, count;
    float *rows;
} Object;

#define STARTS(s) (end - p >= (long)sizeof(s) - 1 && !memcmp(p, s, sizeof(s) - 1))
#define IS(s) (end - p == (long)sizeof(s) - 1 && STARTS(s))

// The input is NUL-terminated by Python. Decimal fields in these slices
// have no exponents (the E field is an extrusion distance).
static double number(const char **cur, const char *end) {
    const char *p = *cur;
    while (p < end && *p == ' ')
        p++;
    bool neg = p < end && *p == '-';
    if (neg || (p < end && *p == '+')) p++;
    double v = 0, d = 1;
    while (p < end && *p >= '0' && *p <= '9')
        v = v * 10 + (*p++ - '0');
    if (p < end && *p == '.') {
        p++;
        while (p < end && *p >= '0' && *p <= '9') {
            v = v * 10 + (*p++ - '0');
            d *= 10;
        }
    }
    *cur = p;
    return neg ? -v / d : v / d;
}

const char *extract(const char *data, size_t size, Object *objects, int count) {
    Object *obj = count == 1 ? objects : NULL;
    double x = 0, y = 0, z = 0, width = 0, h = 0, layer = 0;
    int tool = 0;
    bool relative = false, extrude = false, active = false, outer = false, printing = false;
    const char *limit = data + size;
    for (const char *line = data; line < limit;) {
        const char *p = line, *end = memchr(line, '\n', limit - line);
        if (!end) end = limit;
        line = end < limit ? end + 1 : limit;
        if (end > p && end[-1] == '\r') end--;
        if (STARTS("; ")) {
            p += 2;
            if (STARTS("Z_HEIGHT:")) {
                p += 9;
                double next = number(&p, end);
                if (next <= layer) return "non-increasing layer";
                layer = next;
                printing = false;
            } else if (STARTS("LAYER_HEIGHT:")) {
                p += 13;
                h = number(&p, end);
            } else if (STARTS("LINE_WIDTH:")) {
                p += 11;
                width = number(&p, end);
            } else if (STARTS("FEATURE: ")) {
                p += 9;
                outer = IS("Outer wall");
                active = !(IS("Custom") || IS("Prime tower") || IS("Brim") || IS("Skirt") ||
                           IS("Flush") || IS("Support") || IS("Support interface") ||
                           IS("Support transition") || IS("Ironing"));
                printing = false;
            } else if (STARTS("start printing object, unique label id:")) {
                p += sizeof("start printing object, unique label id:") - 1;
                int id = number(&p, end);
                obj = NULL;
                for (int i = 0; i < count; i++)
                    if (objects[i].id == id) obj = objects + i;
                if (!obj) return "unknown object";
            }
            continue;
        }
        while (p < end && (*p == ' ' || *p == '\t'))
            p++;
        if (end - p < 2 || (*p != 'G' && *p != 'M' && *p != 'T')) continue;
        char cmd = *p++;
        if (*p < '0' || *p > '9') continue;
        int op = 0;
        while (p < end && *p >= '0' && *p <= '9')
            op = op * 10 + (*p++ - '0');
        if (p < end && *p != ' ' && *p != '\t' && *p != ';') continue;
        if (cmd == 'T') {
            tool = op;
            printing = false;
            continue;
        }
        if (cmd == 'M') {
            if (op == 82 || op == 83) extrude = op == 83;
            continue;
        }
        if (op == 90 || op == 91) {
            relative = op == 91;
            continue;
        }
        if (op == 92) {
            for (; p < end && *p != ';'; p++)
                if (*p == 'X' || *p == 'Y' || *p == 'Z') return "XYZ reset";
        }
        if (op > 3) continue;
        double a = x, b = y, e = 0, i = 0, j = 0;
        bool ij = false, bad_arc = false;
        while (p < end && *p != ';') {
            switch (*p++) {
            case 'X':
                a = (relative ? x : 0) + number(&p, end);
                break;
            case 'Y':
                b = (relative ? y : 0) + number(&p, end);
                break;
            case 'Z':
                z = (relative ? z : 0) + number(&p, end);
                break;
            case 'E':
                e = number(&p, end);
                break;
            case 'I':
                i = number(&p, end);
                ij = true;
                break;
            case 'J':
                j = number(&p, end);
                ij = true;
                break;
            case 'R':
                bad_arc = true;
                break;
            case 'P':
                if (number(&p, end) != 1) bad_arc = true;
                break;
            }
        }
        if (active && layer && e > 0 && (op >= 2 || x != a || y != b)) {
            if (!obj || !extrude || relative || width <= 0 || h <= 0 || z <= 0 || tool >= 6)
                return "invalid printing state";
            int n = 1;
            double cx = x + i, cy = y + j, r = 0, s = 0, q = 0;
            if (op >= 2) {
                if (!ij || bad_arc) return "expected single I/J arc";
                r = hypot(x - cx, y - cy);
                if (!r || fabs(r - hypot(a - cx, b - cy)) > .05) return "invalid arc";
                s = atan2(y - cy, x - cx);
                double d = op == 3 ? 1 : -1, tau = 6.283185307179586;
                q = fmod(d * (atan2(b - cy, a - cx) - s), tau);
                if (q <= 0) q += tau;
                q *= d;
                n = fmax(2, ceil(fabs(q) * fmax(10, r / .19)));
            }
            int mix = -1;
            for (int k = 1; k <= n; k++) {
                double u = k == n ? a : cx + r * cos(s + q * k / n);
                double v = k == n ? b : cy + r * sin(s + q * k / n);
                if (x == u && y == v) continue;
                if (obj->count >= obj->capacity) return "excess records";
                float row[10] = {x, y, u, v, width, z, h, tool, !printing && outer, mix};
                memcpy(obj->rows + 10 * obj->count++, row, sizeof(row));
                printing = true;
                x = u;
                y = v;
            }
        } else if (x != a || y != b || e < 0)
            printing = false;
        x = a;
        y = b;
    }
    for (int i = 0; i < count; i++)
        if (objects[i].count != objects[i].capacity) return "missing records";
    return NULL;
}

// Visit nominal layers from the exposed face inward, retaining original
// print order and the bead kernel's overlap decisions within each layer.
// Cache a conservative lower bound per 8x8 tile once every pixel is filled.
// The footprint includes seam excess (.032), jitter (.006) and rounding.
// No change to pixel density, bead geometry, surface sampling or packing.
enum { TILE = 8 };
static bool hidden(float *frame, int n, float *tiles, double *a, double *cfg) {
    int stride = (n + TILE - 1) / TILE;
    double scale = n / cfg[3], face = cfg[6], r = a[4] * .5 + .04;
    // Bound long diagonals in short pieces so their boxes stay tight.
    double x = a[0] - cfg[0], y = (cfg[1] - a[1]) * face;
    double dx = a[2] - a[0], dy = (a[1] - a[3]) * face;
    int pieces = 1 + (int)(fmin(fabs(dx), fabs(dy)) * scale / (2 * TILE));
    dx /= pieces;
    dy /= pieces;
    for (int step = 0; step < pieces; step++, x += dx, y += dy) {
        double x0 = fmin(x, x + dx), x1 = fmax(x, x + dx), y0 = y, y1 = y + dy;
        int left = fmax(0, n * .5 + (x0 - r) * scale - 1) / TILE;
        int right = fmin(n - 1, n * .5 + (x1 + r) * scale + 1) / TILE;
        int top = fmax(0, n * .5 + (fmin(y0, y1) - r) * scale - 1) / TILE;
        int bottom = fmin(n - 1, n * .5 + (fmax(y0, y1) + r) * scale + 1) / TILE;
        float front = face * a[5] + (face < 0 ? a[6] : 0) + .002;
        for (int y = top; y <= bottom; y++)
            for (int x = left; x <= right; x++) {
                float *tile = tiles + y * stride + x;
                if (*tile > front) continue;
                int i = x * TILE, j = y * TILE;
                if (i + TILE > n || j + TILE > n) return false;
                float lo = 1e6;
                for (int k = 0; k < TILE; k++) {
                    float *row = frame + 9 * ((j + k) * n + i);
                    for (int l = 0; l < TILE; l++) {
                        float depth = row[l * 9];
                        if (depth <= front) return false;
                        lo = fminf(lo, depth);
                    }
                }
                *tile = lo;
            }
    }
    return true;
}

void visible(float *frame, int n, const float *rows, int count, double *cfg) {
    int stride = (n + TILE - 1) / TILE;
    float *tiles = malloc(stride * stride * sizeof(float));
    if (tiles)
        for (int i = 0; i < stride * stride; i++)
            tiles[i] = -1e5f;
    for (int i = 0; i < n * n; i++)
        frame[9 * i] = -1e5f;
    // From below, use the original sequence in a single batch. From
    // above, walk batches backward, retaining all sublayers in each batch.
    for (int hi = count, lo; hi > 0; hi = lo) {
        lo = 0;
        if (cfg[6] > 0) {
            // Group records sharing the same print Z.
            int layer = (lrintf(rows[(hi - 1) * 10 + 5] * 100));
            lo = hi - 1;
            while (lo > 0 && (lrintf(rows[(lo - 1) * 10 + 5] * 100)) == layer)
                lo--;
        }
        for (int k = lo; k < hi; k++) {
            double a[10];
            for (int i = 0; i < 10; i++)
                a[i] = rows[10 * k + i];
            if (!tiles || !hidden(frame, n, tiles, a, cfg)) cast(frame, n, a, 1, cfg);
        }
    }
    free(tiles);
}
