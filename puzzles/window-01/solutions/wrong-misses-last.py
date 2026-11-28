# Mistake: off by one on where the stretch can start, so the last k hours are never checked.
def solve(orders, k):
    best = 0
    for start in range(len(orders) - k):
        best = max(best, sum(orders[start:start + k]))
    return best
