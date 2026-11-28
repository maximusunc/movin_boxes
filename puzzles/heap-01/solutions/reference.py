import heapq


def solve(trucks):
    busy_until = []  # min-heap: when each dock in use frees up
    for arrive, leave in sorted(trucks):  # read each truck once, then work on the copy
        if busy_until and busy_until[0] <= arrive:
            heapq.heapreplace(busy_until, leave)
        else:
            heapq.heappush(busy_until, leave)
    return len(busy_until)
