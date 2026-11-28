# Correct but wasteful: for every arrival time, counts how many trucks are at a dock
# right then by checking every truck again.
def solve(trucks):
    best = 0
    for i in range(len(trucks)):
        moment = trucks[i][0]
        here = 0
        for j in range(len(trucks)):
            arrive, leave = trucks[j]
            if arrive <= moment < leave:
                here += 1
        best = max(best, here)
    return best
