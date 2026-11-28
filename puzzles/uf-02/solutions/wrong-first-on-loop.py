# Mistake: finds the loop correctly, but returns the first belt on it instead of the last.
def solve(n, belts):
    links = [[] for _ in range(n)]
    for a, b in belts:
        links[a].append(b)
        links[b].append(a)
    degree = [len(x) for x in links]
    todo = [s for s in range(n) if degree[s] == 1]
    while todo:
        s = todo.pop()
        degree[s] = 0
        for t in links[s]:
            if degree[t] > 0:
                degree[t] -= 1
                if degree[t] == 1:
                    todo.append(t)
    for belt in belts:
        a, b = belt
        if degree[a] > 0 and degree[b] > 0:
            return belt
    return []
