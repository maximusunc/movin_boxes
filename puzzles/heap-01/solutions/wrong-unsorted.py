# Mistake: assumes the trucks arrive in order and skips the sort, so a dock can be
# handed to a truck that came earlier than the one that just left.
import heapq


def solve(trucks):
    busy_until = []
    for arrive, leave in trucks:
        if busy_until and busy_until[0] <= arrive:
            heapq.heapreplace(busy_until, leave)
        else:
            heapq.heappush(busy_until, leave)
    return len(busy_until)
