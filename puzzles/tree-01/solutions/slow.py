# Correct but wasteful: walks from the root to every node separately to find its level.
def solve(root):
    if root is None:
        return 0
    paths, todo = [], [((), root)]
    while todo:
        path, node = todo.pop()
        paths.append(path)
        if node.left is not None:
            todo.append((path + ("L",), node.left))
        if node.right is not None:
            todo.append((path + ("R",), node.right))
    best = 0
    for path in paths:
        node, d = root, 1
        for step in path:
            node = node.left if step == "L" else node.right
            d += 1
        best = max(best, d)
    return best
