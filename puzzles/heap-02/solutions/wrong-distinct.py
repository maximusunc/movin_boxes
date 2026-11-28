# Mistake: drops repeated weights with a set, so two parcels of the same weight count once.
import heapq


def solve(weights, k):
    return heapq.nlargest(k, set(weights))
