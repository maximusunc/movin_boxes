# Correct but wasteful: top-down recursion with memo, reading the item on every call.
from functools import lru_cache


def solve(items, capacity):
    n = len(items)

    @lru_cache(maxsize=None)
    def best(i, c):
        if i == n:
            return 0
        w, v = items[i]
        skip = best(i + 1, c)
        if w <= c:
            return max(skip, v + best(i + 1, c - w))
        return skip

    chosen, c = [], capacity
    for i in range(n):
        w, v = items[i]
        if best(i, c) != best(i + 1, c):
            chosen.append(i)
            c -= w
    return chosen
