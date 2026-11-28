# Mistake: returns where the SKU would go when it's missing, instead of -1.
def solve(skus, target):
    lo, hi = 0, len(skus) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        sku = skus[mid]
        if sku == target:
            return mid
        if sku < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return lo
