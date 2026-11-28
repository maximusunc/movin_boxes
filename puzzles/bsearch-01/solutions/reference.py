def solve(skus, target):
    lo, hi = 0, len(skus) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        sku = skus[mid]  # one read per step
        if sku == target:
            return mid
        if sku < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1
