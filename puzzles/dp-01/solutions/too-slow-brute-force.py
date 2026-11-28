# Correct idea, far too slow: tries every subset of items. Fine for a handful of items,
# hopeless for twenty-four (16 million subsets). It must run out of steps.
def solve(items, capacity):
    n = len(items)
    best_value, best_pick = 0, []

    def go(i, weight, value, picked):
        nonlocal best_value, best_pick
        if weight > capacity:
            return
        if i == n:
            if value > best_value:
                best_value, best_pick = value, list(picked)
            return
        w, v = items[i]
        picked.append(i)
        go(i + 1, weight + w, value + v, picked)
        picked.pop()
        go(i + 1, weight, value, picked)

    go(0, 0, 0, [])
    return best_pick
