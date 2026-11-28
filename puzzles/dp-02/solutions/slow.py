# Correct but wasteful: builds every total you can reach with 1 pallet, then 2, then 3...
# rereading every size for every total at every step, until it reaches total.
def solve(sizes, total):
    reach, count = {0}, 0
    while total not in reach:
        count += 1
        nxt = set()
        for t in reach:
            for i in range(len(sizes)):
                if t + sizes[i] <= total:
                    nxt.add(t + sizes[i])
        if nxt <= reach:
            return -1  # nothing new: total can't be reached
        reach = reach | nxt
    return count
