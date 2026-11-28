# Mistake: remembers which stations have a belt, and returns the first belt whose two ends
# were both seen before. Two seen stations can still be in separate networks.
def solve(n, belts):
    seen = set()
    for belt in belts:
        a, b = belt
        if a in seen and b in seen:
            return belt
        seen.add(a)
        seen.add(b)
    return []
