# Mistake: off by one on the stretch length, so each total covers k + 1 hours.
def solve(orders, k):
    best = 0
    for start in range(len(orders) - k + 1):
        best = max(best, sum(orders[start:start + k + 1]))
    return best
