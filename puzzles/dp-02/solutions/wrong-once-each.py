# Mistake: fills the table from high totals down, the 0/1 knapsack way, so each size is
# used at most once. Totals that need the same size twice come out wrong or impossible.
def solve(sizes, total):
    INF = float("inf")
    fewest = [0] + [INF] * total
    for s in sizes:
        for t in range(total, s - 1, -1):
            fewest[t] = min(fewest[t], fewest[t - s] + 1)
    return fewest[total] if fewest[total] != INF else -1
