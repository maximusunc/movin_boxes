# Mistake: follows belts in one direction only, so a station reached "backwards" starts a new network.
def solve(n, belts):
    links = [[] for _ in range(n)]
    for a, b in belts:
        links[a].append(b)
    seen, networks = [False] * n, 0
    for s in range(n):
        if not seen[s]:
            networks += 1
            seen[s] = True
            todo = [s]
            while todo:
                x = todo.pop()
                for y in links[x]:
                    if not seen[y]:
                        seen[y] = True
                        todo.append(y)
    return networks
