import heapq


def solve(weights, k):
    if k == 0:
        return []
    heaviest = []  # min-heap of the k heaviest so far; heaviest[0] is the lightest of them
    for w in weights:  # read each weight once
        if len(heaviest) < k:
            heapq.heappush(heaviest, w)
        elif w > heaviest[0]:
            heapq.heapreplace(heaviest, w)
    return heaviest
