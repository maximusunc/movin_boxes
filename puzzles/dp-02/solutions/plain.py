# Correct bottom-up table, but reads sizes[i] again for every total instead of copying the
# list once: silver.
def solve(sizes, total):
    INF = float("inf")
    fewest = [0] + [INF] * total
    for t in range(1, total + 1):
        for i in range(len(sizes)):
            if sizes[i] <= t:
                fewest[t] = min(fewest[t], fewest[t - sizes[i]] + 1)
    return fewest[total] if fewest[total] != INF else -1
