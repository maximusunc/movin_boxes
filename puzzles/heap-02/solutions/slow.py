# Correct but wasteful: scans every parcel k times, taking the heaviest one not yet taken.
def solve(weights, k):
    taken = [False] * len(weights)
    result = []
    for _ in range(k):
        best = None
        for i in range(len(weights)):
            if not taken[i] and (best is None or weights[i] > weights[best]):
                best = i
        taken[best] = True
        result.append(weights[best])
    return result
