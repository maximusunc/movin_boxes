# Correct two pointers, but re-reads both weights on every step: silver.
def solve(weights, target):
    i, j = 0, len(weights) - 1
    while i < j:
        total = weights[i] + weights[j]
        if total == target:
            return [i, j]
        if total < target:
            i += 1
        else:
            j -= 1
    return []
