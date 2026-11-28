# Correct binary search, but reads the middle SKU twice on most steps (once to compare for
# equal, again to pick a side): silver.
def solve(skus, target):
    lo, hi = 0, len(skus) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if skus[mid] == target:
            return mid
        if skus[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1
