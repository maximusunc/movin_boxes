def solve(items, capacity):
    weights, values = [], []
    for w, v in items:  # read each item once
        weights.append(w)
        values.append(v)
    n = len(weights)
    # best[i][c]: the most value from the first i items within capacity c.
    best = [[0] * (capacity + 1) for _ in range(n + 1)]
    for i in range(1, n + 1):
        w, v = weights[i - 1], values[i - 1]
        row, prev = best[i], best[i - 1]
        for c in range(capacity + 1):
            row[c] = prev[c]
            if w <= c and prev[c - w] + v > row[c]:
                row[c] = prev[c - w] + v
    # Walk back through the table to see which items made the difference.
    chosen, c = [], capacity
    for i in range(n, 0, -1):
        if best[i][c] != best[i - 1][c]:
            chosen.append(i - 1)
            c -= weights[i - 1]
    return chosen[::-1]
