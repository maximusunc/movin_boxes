# Mistake: assumes every belt joins two separate networks, so loops are counted twice.
def solve(n, belts):
    return max(1, n - len(belts)) if n else 0
