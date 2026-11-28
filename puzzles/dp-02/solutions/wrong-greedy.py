# Mistake: always takes the biggest pallet that still fits. Fast, but with sizes like
# 1, 3, 4 it makes 6 as 4 + 1 + 1 instead of 3 + 3, and it can miss totals that are possible.
def solve(sizes, total):
    count, left = 0, total
    for s in sorted(sizes, reverse=True):
        count += left // s
        left %= s
    return count if left == 0 else -1
