# Mistake: only checks the dock that was taken most recently instead of the one that
# frees up soonest, so an earlier free dock is missed.
def solve(trucks):
    docks = []  # when each dock frees up, in the order they were opened
    for arrive, leave in sorted(trucks):
        if docks and docks[-1] <= arrive:
            docks[-1] = leave
        else:
            docks.append(leave)
    return len(docks)
