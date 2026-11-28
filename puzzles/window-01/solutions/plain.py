# Correct sliding window, but reads each hour twice: once when it joins the stretch and
# again when it drops out: silver.
def solve(orders, k):
    total = 0
    for i in range(k):
        total += orders[i]
    best = total
    for i in range(k, len(orders)):
        total += orders[i] - orders[i - k]
        best = max(best, total)
    return best
