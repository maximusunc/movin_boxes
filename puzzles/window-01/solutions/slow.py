# Correct but wasteful: adds up every stretch of k hours from scratch.
def solve(orders, k):
    best = 0
    for start in range(len(orders) - k + 1):
        total = 0
        for i in range(start, start + k):
            total += orders[i]
        best = max(best, total)
    return best
