# Mistake: sorts and slices off the last k, but weights[-0:] is the whole list,
# so k = 0 returns every parcel.
def solve(weights, k):
    return sorted(weights)[-k:]
