def solve(root):
    def check(node, low, high):
        if node is None:
            return True
        label = node.val  # read once, keep it
        if (low is not None and label <= low) or (high is not None and label >= high):
            return False
        return check(node.left, low, label) and check(node.right, label, high)

    return check(root, None, None)
