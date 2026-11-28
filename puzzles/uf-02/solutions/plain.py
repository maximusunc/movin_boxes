# Correct: builds the connections, trims stations with a single belt until only the loop is
# left, then scans the belts again from the end for one with both ends on the loop.
# Reads the belt list up to twice: silver.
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
    for i in range(len(belts) - 1, -1, -1):
        a, b = belts[i]
        if degree[a] > 0 and degree[b] > 0:
            return belts[i]
    return []
