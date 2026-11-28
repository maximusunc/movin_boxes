# Mistake: a dock freed at 5 isn't reused by a truck arriving at 5, so back-to-back
# trucks each get their own dock.
import heapq


def solve(trucks):
    busy_until = []
    for arrive, leave in sorted(trucks):
        if busy_until and busy_until[0] < arrive:
            heapq.heapreplace(busy_until, leave)
        else:
            heapq.heappush(busy_until, leave)
    return len(busy_until)
