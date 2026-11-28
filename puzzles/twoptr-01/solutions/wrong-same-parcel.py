# Mistake: lets one parcel pair with itself (i == j).
def solve(weights, target):
    i, j = 0, len(weights) - 1
    while i <= j:
        total = weights[i] + weights[j]
        if total == target:
            return [i, j]
        if total < target:
            i += 1
        else:
            j -= 1
    return []
