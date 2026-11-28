def solve(weights, target):
    i, j = 0, len(weights) - 1
    if j < 1:
        return []
    lo, hi = weights[i], weights[j]  # read each weight at most once
    while i < j:
        total = lo + hi
        if total == target:
            return [i, j]
        if total < target:
            i += 1
            if i < j:
                lo = weights[i]
        else:
            j -= 1
            if i < j:
                hi = weights[j]
    return []
