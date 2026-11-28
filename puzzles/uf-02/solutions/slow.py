# Correct but wasteful: tries taking out each belt, last first, and checks whether every
# station can still reach station 0. Rereads the whole belt list for every try.
def solve(n, belts):
    for skip in range(len(belts) - 1, -1, -1):
        reached, changed = {0}, True
        while changed:
            changed = False
            for i in range(len(belts)):
                if i == skip:
                    continue
                a, b = belts[i]
                if (a in reached) != (b in reached):
                    reached.add(a)
                    reached.add(b)
                    changed = True
        if len(reached) == n:
            return belts[skip]
    return []
