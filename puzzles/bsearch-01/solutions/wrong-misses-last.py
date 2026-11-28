# Mistake: loops while lo < hi, so it stops before checking the last SKU left (lo == hi).
def solve(skus, target):
    lo, hi = 0, len(skus) - 1
    while lo < hi:
        mid = (lo + hi) // 2
        sku = skus[mid]
        if sku == target:
            return mid
        if sku < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1
