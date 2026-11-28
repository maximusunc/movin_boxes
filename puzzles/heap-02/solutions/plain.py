# Correct size-k heap, but reads weights[i] again each time it's compared and again
# when it's added: more reads than needed.
import heapq


def solve(weights, k):
    if k == 0:
        return []
    heaviest = []
    for i in range(len(weights)):
        if len(heaviest) < k:
            heapq.heappush(heaviest, weights[i])
        elif weights[i] > heaviest[0]:
            heapq.heapreplace(heaviest, weights[i])
    return heaviest
