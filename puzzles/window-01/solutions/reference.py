def solve(orders, k):
    hours = list(orders)  # read every hour exactly once
    total = sum(hours[:k])
    best = total
    for i in range(k, len(hours)):
        total += hours[i] - hours[i - k]
        best = max(best, total)
    return best
