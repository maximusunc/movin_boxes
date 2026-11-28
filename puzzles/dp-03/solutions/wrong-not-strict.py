# Mistake: uses bisect_right, so a box as tall as the top extends the stack. Each box must be
# strictly taller than the one before.
from bisect import bisect_right


def solve(heights):
    tops = []
    for h in heights:
        k = bisect_right(tops, h)
        if k == len(tops):
            tops.append(h)
        else:
            tops[k] = h
    return len(tops)
