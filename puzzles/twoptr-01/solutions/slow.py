# Correct but wasteful: tries every pair.
def solve(weights, target):
    n = len(weights)
    for i in range(n):
        for j in range(i + 1, n):
            if weights[i] + weights[j] == target:
                return [i, j]
    return []
