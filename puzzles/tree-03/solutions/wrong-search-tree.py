# Mistake: treats the chart as a search tree (smaller ids on the left), but ids aren't ordered.
def solve(root, a, b):
    node = root
    while node is not None:
        if a < node.val and b < node.val:
            node = node.left
        elif a > node.val and b > node.val:
            node = node.right
        else:
            return node.val
    return None
