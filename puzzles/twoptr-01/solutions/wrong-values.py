# Mistake: returns the two weights instead of their positions.
def solve(weights, target):
    i, j = 0, len(weights) - 1
    while i < j:
        total = weights[i] + weights[j]
        if total == target:
            return [weights[i], weights[j]]
        if total < target:
            i += 1
        else:
            j -= 1
    return []
