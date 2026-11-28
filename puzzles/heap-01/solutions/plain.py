# Correct heap of end times, but sorts positions by reading the trucks for every sort key,
# then reads each truck again to place it: twice the reads.
import heapq


def solve(trucks):
    order = sorted(range(len(trucks)), key=lambda i: trucks[i][0])
    busy_until = []
    for i in order:
        if busy_until and busy_until[0] <= trucks[i][0]:
            heapq.heapreplace(busy_until, trucks[i][1])
        else:
            heapq.heappush(busy_until, trucks[i][1])
    return len(busy_until)
