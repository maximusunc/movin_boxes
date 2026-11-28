# Mistake: pushes everything into a min-heap and pops k times, which gives the k lightest.
import heapq


def solve(weights, k):
    heap = list(weights)
    heapq.heapify(heap)
    return [heapq.heappop(heap) for _ in range(k)]
