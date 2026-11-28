# Correct level-by-level count, but checks each child before reading it again: silver.
def solve(root):
    if root is None:
        return 0
    level, levels = [root], 0
    while level:
        levels += 1
        nxt = []
        for node in level:
            if node.left:
                nxt.append(node.left)
            if node.right:
                nxt.append(node.right)
        level = nxt
    return levels
